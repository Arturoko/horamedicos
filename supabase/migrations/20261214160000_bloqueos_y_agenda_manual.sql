-- Horas ocupadas visibles, bloqueos y reservas agendadas por el médico.
--   * El paciente ve también las horas tomadas o bloqueadas, como "Ocupado" (sin saber por quién).
--   * El médico o su clínica puede bloquear una hora o un rango de días, y desbloquearlos.
--   * El médico o su clínica puede agendar a mano a un paciente (tenga o no cuenta).

-- Bloqueos ---------------------------------------------------------------------
alter table public.slots
  add column blocked boolean not null default false,
  add column block_reason text;

-- Reservas manuales ----------------------------------------------------------------
alter table public.appointments
  alter column patient_id drop not null,
  add column manual_name text,
  add column manual_phone text,
  add column manual_rut text,
  add column created_by uuid references auth.users (id) on delete set null,
  add constraint appointments_paciente check (patient_id is not null or manual_name is not null);

-- Calendario público: todas las horas futuras, con si se pueden tomar o no.
create function public.slot_board(p_professional_id uuid)
returns table (id uuid, starts_at timestamptz, ends_at timestamptz, available boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.starts_at, s.ends_at,
         not s.blocked and not exists (
           select 1 from public.appointments a
           where a.slot_id = s.id and a.status = 'confirmed'
         ) as available
  from public.slots s
  join public.professionals p on p.id = s.professional_id and p.active
  join public.clinics c on c.id = p.clinic_id and c.active
  where s.professional_id = p_professional_id
    and s.starts_at > now()
  order by s.starts_at;
$$;

-- Las horas bloqueadas no se ofrecen.
create or replace function public.available_slots(p_professional_id uuid)
returns setof public.slots
language sql
stable
security definer
set search_path = ''
as $$
  select s.*
  from public.slots s
  join public.professionals p on p.id = s.professional_id and p.active
  join public.clinics c on c.id = p.clinic_id and c.active
  where s.professional_id = p_professional_id
    and s.starts_at > now()
    and not s.blocked
    and not exists (
      select 1 from public.appointments a
      where a.slot_id = s.id and a.status = 'confirmed'
    )
  order by s.starts_at;
$$;

-- No se puede reservar una hora bloqueada.
create or replace function public.book_slot(p_slot_id uuid, p_prevision text, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Debes iniciar sesión para reservar.';
  end if;

  perform 1 from public.slots s
  where s.id = p_slot_id and s.starts_at > now() and not s.blocked
  for update;
  if not found then
    raise exception 'Esa hora ya no está disponible.';
  end if;

  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;

  insert into public.appointments (slot_id, patient_id, prevision, notes)
  values (p_slot_id, v_user, nullif(p_prevision, ''), nullif(p_notes, ''))
  returning id into v_id;

  return v_id;
exception
  when unique_violation then
    raise exception 'Esa hora ya fue reservada por otra persona.';
end;
$$;

-- Bloquea o desbloquea horas sueltas (solo las que no tienen reserva).
create function public.set_slots_blocked(
  p_professional_id uuid,
  p_slot_ids uuid[],
  p_blocked boolean,
  p_reason text default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.can_manage_professional(p_professional_id) then
    raise exception 'No puedes gestionar la agenda de este profesional.';
  end if;

  update public.slots s
  set blocked = p_blocked,
      block_reason = case when p_blocked then nullif(btrim(p_reason), '') else null end
  where s.professional_id = p_professional_id
    and s.id = any (p_slot_ids)
    and s.blocked is distinct from p_blocked
    and not exists (
      select 1 from public.appointments a where a.slot_id = s.id and a.status = 'confirmed'
    );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Bloquea o desbloquea todas las horas libres de un rango de días (hora de Chile).
create function public.set_range_blocked(
  p_professional_id uuid,
  p_from date,
  p_to date,
  p_blocked boolean,
  p_reason text default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.can_manage_professional(p_professional_id) then
    raise exception 'No puedes gestionar la agenda de este profesional.';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to > p_from + 366 then
    raise exception 'El rango de fechas no es válido (máximo un año).';
  end if;

  update public.slots s
  set blocked = p_blocked,
      block_reason = case when p_blocked then nullif(btrim(p_reason), '') else null end
  where s.professional_id = p_professional_id
    and (s.starts_at at time zone 'America/Santiago')::date between p_from and p_to
    and s.starts_at > now()
    and s.blocked is distinct from p_blocked
    and not exists (
      select 1 from public.appointments a where a.slot_id = s.id and a.status = 'confirmed'
    );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- El médico o su clínica agenda a un paciente en una hora libre.
create function public.staff_book_slot(
  p_slot_id uuid,
  p_name text,
  p_phone text default null,
  p_rut text default null,
  p_prevision text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pro uuid;
  v_blocked boolean;
  v_rut text := nullif(upper(btrim(p_rut)), '');
  v_id uuid;
begin
  select s.professional_id, s.blocked into v_pro, v_blocked
  from public.slots s where s.id = p_slot_id
  for update;
  if v_pro is null or not public.can_manage_professional(v_pro) then
    raise exception 'No puedes gestionar esa hora.';
  end if;
  if v_blocked then
    raise exception 'Esa hora está bloqueada. Desbloquéala antes de agendar.';
  end if;
  if nullif(btrim(p_name), '') is null then
    raise exception 'Escribe el nombre del paciente.';
  end if;
  if v_rut is not null and not public.rut_valido(v_rut) then
    raise exception 'El RUT no es válido. Escríbelo sin puntos, con guion y dígito verificador.';
  end if;

  insert into public.appointments
    (slot_id, manual_name, manual_phone, manual_rut, prevision, notes, created_by)
  values
    (p_slot_id, btrim(p_name), nullif(btrim(p_phone), ''), v_rut,
     nullif(btrim(p_prevision), ''), nullif(btrim(p_notes), ''), auth.uid())
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'Esa hora ya tiene una reserva.';
end;
$$;

-- El calendario suscrito muestra también a los pacientes agendados a mano.
create or replace function public.calendar_feed(p_token uuid)
returns table (
  appointment_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  patient_name text,
  prevision text,
  professional_name text,
  clinic_name text,
  clinic_address text,
  clinic_commune text
)
language sql stable security definer set search_path = ''
as $$
  select a.id, s.starts_at, s.ends_at, coalesce(pr.full_name, a.manual_name), a.prevision,
         p.full_name, c.name, c.address, c.commune
  from public.calendar_feeds f
  join public.professionals p on p.id = f.professional_id
  join public.clinics c on c.id = p.clinic_id
  join public.slots s on s.professional_id = p.id
  join public.appointments a on a.slot_id = s.id and a.status = 'confirmed'
  left join public.profiles pr on pr.id = a.patient_id
  where f.token = p_token
    and s.starts_at > now() - interval '30 days'
    and s.starts_at < now() + interval '180 days'
  order by s.starts_at;
$$;

revoke execute on function public.slot_board(uuid) from public;
grant execute on function public.slot_board(uuid) to anon, authenticated;
revoke execute on function public.set_slots_blocked(uuid, uuid[], boolean, text) from public, anon;
grant execute on function public.set_slots_blocked(uuid, uuid[], boolean, text) to authenticated;
revoke execute on function public.set_range_blocked(uuid, date, date, boolean, text) from public, anon;
grant execute on function public.set_range_blocked(uuid, date, date, boolean, text) to authenticated;
revoke execute on function public.staff_book_slot(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.staff_book_slot(uuid, text, text, text, text, text) to authenticated;
