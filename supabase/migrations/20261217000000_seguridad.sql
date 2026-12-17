-- Ajustes de seguridad (revisión del 17 de diciembre de 2026).
--   1. Una cuenta no puede acaparar horas: máximo 5 horas por venir en total y 2 con el mismo médico.
--   2. Largo máximo en los textos que escriben pacientes y consultas.
--   3. El correo y la cuenta de cada médico, y el motivo de las horas bloqueadas,
--      dejan de leerse desde la API pública: solo los ve quien gestiona a ese médico.

-- 1 y 2. Reservar con límites ----------------------------------------------------
create or replace function public.book_slot(p_slot_id uuid, p_prevision text, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_pro uuid;
  v_id uuid;
  v_total int;
  v_same int;
begin
  if v_user is null then
    raise exception 'Debes iniciar sesión para reservar.';
  end if;
  if char_length(coalesce(p_notes, '')) > 500 then
    raise exception 'El motivo puede tener hasta 500 caracteres.';
  end if;
  if char_length(coalesce(p_prevision, '')) > 60 then
    raise exception 'La previsión no es válida.';
  end if;

  -- Una reserva a la vez por cuenta, para que los límites no se salten con clics simultáneos.
  perform pg_advisory_xact_lock(hashtextextended('book_slot:' || v_user::text, 0));

  select s.professional_id into v_pro
  from public.slots s
  where s.id = p_slot_id and s.starts_at > now() and not s.blocked
  for update;
  if v_pro is null then
    raise exception 'Esa hora ya no está disponible.';
  end if;

  select count(*), count(*) filter (where s.professional_id = v_pro)
  into v_total, v_same
  from public.appointments a
  join public.slots s on s.id = a.slot_id
  where a.patient_id = v_user and a.status = 'confirmed' and s.starts_at > now();
  if v_total >= 5 then
    raise exception 'Ya tienes 5 horas por venir. Cancela una en Mis horas para reservar otra.';
  end if;
  if v_same >= 2 then
    raise exception 'Ya tienes 2 horas por venir con este profesional. Cancela una en Mis horas para reservar otra.';
  end if;

  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;

  insert into public.appointments (slot_id, patient_id, prevision, notes)
  values (p_slot_id, v_user, nullif(btrim(p_prevision), ''), nullif(btrim(p_notes), ''))
  returning id into v_id;

  return v_id;
exception
  when unique_violation then
    raise exception 'Esa hora ya fue reservada por otra persona.';
end;
$$;

-- Largos máximos (not valid: no revisa filas antiguas, sí todo lo nuevo).
alter table public.appointments
  add constraint appointments_largos check (
    char_length(notes) <= 1000
    and char_length(prevision) <= 60
    and char_length(manual_name) <= 120
    and char_length(manual_phone) <= 30
  ) not valid;

alter table public.profiles
  add constraint profiles_largos check (
    char_length(full_name) <= 120
    and char_length(phone) <= 30
    and char_length(prevision) <= 60
  ) not valid;

alter table public.professionals
  add constraint professionals_largos check (
    char_length(full_name) <= 120 and char_length(bio) <= 1000
  ) not valid;

alter table public.clinics
  add constraint clinics_largos check (
    char_length(name) <= 120 and char_length(description) <= 2000
    and char_length(address) <= 200 and char_length(phone) <= 30
  ) not valid;

-- El perfil nuevo recorta lo que venga del registro, para no fallar por un texto largo.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, rut, phone, prevision)
  values (
    new.id,
    left(btrim(new.raw_user_meta_data ->> 'full_name'), 120),
    nullif(upper(btrim(new.raw_user_meta_data ->> 'rut')), ''),
    left(btrim(new.raw_user_meta_data ->> 'phone'), 30),
    left(btrim(new.raw_user_meta_data ->> 'prevision'), 60)
  );
  return new;
end;
$$;

-- 3. Datos que no deben leerse desde la API pública ------------------------------
-- Médicos: todo menos correo y cuenta.
revoke select on public.professionals from anon, authenticated;
grant select (id, full_name, bio, active, created_at, clinic_id, specialty_id,
              education, experience, photo_path)
  on public.professionals to anon, authenticated;

-- Horas: todo menos el motivo del bloqueo.
revoke select on public.slots from anon, authenticated;
grant select (id, professional_id, starts_at, ends_at, blocked)
  on public.slots to anon, authenticated;

-- Correo y cuenta de los médicos de una clínica, para su panel.
create function public.clinic_professional_accounts(p_clinic_id uuid)
returns table (id uuid, email text, has_account boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.email, p.user_id is not null
  from public.professionals p
  where p.clinic_id = p_clinic_id and public.is_clinic_admin(p_clinic_id);
$$;

-- Motivos de bloqueo de la agenda de un médico, para su panel.
create function public.slot_block_reasons(p_professional_id uuid, p_from timestamptz, p_until timestamptz)
returns table (id uuid, block_reason text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.block_reason
  from public.slots s
  where s.professional_id = p_professional_id
    and s.blocked and s.block_reason is not null
    and s.starts_at >= p_from and s.starts_at < p_until
    and public.can_manage_professional(p_professional_id);
$$;

revoke execute on function public.clinic_professional_accounts(uuid) from public, anon;
grant execute on function public.clinic_professional_accounts(uuid) to authenticated;
revoke execute on function public.slot_block_reasons(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.slot_block_reasons(uuid, timestamptz, timestamptz) to authenticated;
