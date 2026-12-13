-- Hora Médico: clínicas, especialidades y paneles de gestión.
--
-- Roles (todos son usuarios normales de Supabase Auth):
--   * administrador de la plataforma (platform_admins): crea clínicas y asigna sus administradores.
--   * administrador de clínica (clinic_members): gestiona los médicos y horarios de su clínica.
--   * médico (professionals.user_id): gestiona su propia agenda.
--   * paciente: cualquier usuario con sesión.
-- Los administradores y médicos se invitan por correo: al crear su cuenta (o al entrar
-- al panel, si ya la tenían) quedan vinculados con claim_roles().

-- Administradores de la plataforma ------------------------------------------
create table public.platform_admins (
  email text primary key check (email = lower(email)),
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

-- Clínicas -------------------------------------------------------------------
create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  address text,
  commune text,
  phone text,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.clinics enable row level security;

create table public.clinic_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  email text not null check (email = lower(email)),
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (clinic_id, email)
);
create index clinic_members_user_idx on public.clinic_members (user_id);
alter table public.clinic_members enable row level security;

-- Especialidades -------------------------------------------------------------
create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
alter table public.specialties enable row level security;

insert into public.specialties (name) values
  ('Medicina general'), ('Pediatría'), ('Ginecología'), ('Cardiología'),
  ('Dermatología'), ('Traumatología'), ('Oftalmología'), ('Otorrinolaringología'),
  ('Psiquiatría'), ('Psicología'), ('Nutrición'), ('Kinesiología'),
  ('Odontología'), ('Neurología'), ('Endocrinología'), ('Urología')
on conflict (name) do nothing;

-- Profesionales: clínica, especialidad y cuenta del médico ------------------
alter table public.professionals
  add column clinic_id uuid references public.clinics (id) on delete restrict,
  add column specialty_id uuid references public.specialties (id),
  add column email text check (email = lower(email)),
  add column user_id uuid unique references auth.users (id) on delete set null;

-- Pasa las especialidades escritas como texto a la tabla nueva.
insert into public.specialties (name)
select distinct initcap(trim(specialty)) from public.professionals
where specialty is not null and trim(specialty) <> ''
on conflict (name) do nothing;

update public.professionals p
set specialty_id = s.id
from public.specialties s
where lower(s.name) = lower(trim(p.specialty));

-- Los profesionales que ya existían quedan en una clínica de ejemplo.
do $$
declare
  v_clinic uuid;
begin
  if exists (select 1 from public.professionals where clinic_id is null) then
    insert into public.clinics (name, slug, commune, description)
    values ('Clínica Ejemplo', 'clinica-ejemplo', 'Santiago',
            'Ejemplo: clínica de prueba para mostrar cómo funciona el sitio.')
    returning id into v_clinic;
    update public.professionals set clinic_id = v_clinic where clinic_id is null;
  end if;
end;
$$;

alter table public.professionals
  alter column clinic_id set not null,
  alter column specialty_id set not null,
  drop column specialty;

create index professionals_clinic_idx on public.professionals (clinic_id);
create index professionals_specialty_idx on public.professionals (specialty_id);
create unique index professionals_email_per_clinic on public.professionals (clinic_id, email)
  where email is not null;

-- Funciones de permisos (security definer para no recursar en RLS) ----------
create function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create function public.is_clinic_admin(p_clinic_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.clinic_members
    where clinic_id = p_clinic_id and user_id = auth.uid()
  );
$$;

-- ¿Puede el usuario gestionar la agenda de este profesional?
create function public.can_manage_professional(p_professional_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.professionals p
    where p.id = p_professional_id
      and (p.user_id = auth.uid() or public.is_clinic_admin(p.clinic_id))
  );
$$;

-- Vincula la cuenta con sesión iniciada a las invitaciones hechas a su correo.
create function public.claim_roles()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_email text;
begin
  if v_user is null then
    return;
  end if;
  select lower(email) into v_email from auth.users
  where id = v_user and email_confirmed_at is not null;
  if v_email is null then
    return;
  end if;

  update public.platform_admins set user_id = v_user where email = v_email and user_id is null;
  update public.clinic_members set user_id = v_user where email = v_email and user_id is null;
  update public.professionals set user_id = v_user
  where email = v_email and user_id is null
    and not exists (select 1 from public.professionals where user_id = v_user);
end;
$$;

-- Políticas ------------------------------------------------------------------
create policy "Admins ven los admins de la plataforma"
  on public.platform_admins for select to authenticated
  using (public.is_platform_admin() or user_id = (select auth.uid()));

create policy "Todos ven las clínicas activas"
  on public.clinics for select to anon, authenticated
  using (active or public.is_clinic_admin(id));
create policy "La plataforma crea clínicas"
  on public.clinics for insert to authenticated
  with check (public.is_platform_admin());
create policy "La clínica edita sus datos"
  on public.clinics for update to authenticated
  using (public.is_clinic_admin(id))
  with check (public.is_clinic_admin(id));

create policy "Ver miembros de mis clínicas"
  on public.clinic_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_clinic_admin(clinic_id));
create policy "Agregar administradores a mi clínica"
  on public.clinic_members for insert to authenticated
  with check (public.is_clinic_admin(clinic_id));
create policy "Quitar administradores de mi clínica"
  on public.clinic_members for delete to authenticated
  using (public.is_clinic_admin(clinic_id));

create policy "Todos ven las especialidades"
  on public.specialties for select to anon, authenticated
  using (true);
create policy "Gestores agregan especialidades"
  on public.specialties for insert to authenticated
  with check (
    public.is_platform_admin()
    or exists (select 1 from public.clinic_members where user_id = (select auth.uid()))
  );

drop policy "Todos ven los profesionales activos" on public.professionals;
create policy "Todos ven los profesionales activos"
  on public.professionals for select to anon, authenticated
  using (
    (active and exists (select 1 from public.clinics c where c.id = clinic_id and c.active))
    or user_id = (select auth.uid())
    or public.is_clinic_admin(clinic_id)
  );
create policy "La clínica agrega médicos"
  on public.professionals for insert to authenticated
  with check (public.is_clinic_admin(clinic_id));
create policy "La clínica edita sus médicos"
  on public.professionals for update to authenticated
  using (public.is_clinic_admin(clinic_id))
  with check (public.is_clinic_admin(clinic_id));
create policy "El médico edita su ficha"
  on public.professionals for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- El médico solo puede cambiar su presentación, no su clínica, correo ni estado.
create function public.guard_professional_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null
     and old.user_id = auth.uid()
     and not public.is_clinic_admin(old.clinic_id)
     and (new.clinic_id, new.email, new.user_id, new.active, new.specialty_id, new.full_name)
         is distinct from (old.clinic_id, old.email, old.user_id, old.active, old.specialty_id, old.full_name)
  then
    raise exception 'Solo la clínica puede cambiar esos datos.';
  end if;
  return new;
end;
$$;
create trigger professionals_guard_update
  before update on public.professionals
  for each row execute function public.guard_professional_update();

create policy "Gestores crean horas"
  on public.slots for insert to authenticated
  with check (public.can_manage_professional(professional_id));
create policy "Gestores borran horas libres"
  on public.slots for delete to authenticated
  using (
    public.can_manage_professional(professional_id)
    and not exists (
      select 1 from public.appointments a where a.slot_id = slots.id and a.status = 'confirmed'
    )
  );

create policy "Médicos y clínicas ven sus reservas"
  on public.appointments for select to authenticated
  using (exists (
    select 1 from public.slots s
    where s.id = slot_id and public.can_manage_professional(s.professional_id)
  ));

create policy "Médicos y clínicas ven a sus pacientes"
  on public.profiles for select to authenticated
  using (exists (
    select 1 from public.appointments a
    join public.slots s on s.id = a.slot_id
    where a.patient_id = profiles.id and public.can_manage_professional(s.professional_id)
  ));

-- Agenda: crea horas en bloque (hora de Chile) --------------------------------
create function public.create_slots(
  p_professional_id uuid,
  p_from date,
  p_to date,
  p_weekdays int[],      -- 1 = lunes … 7 = domingo
  p_start time,
  p_end time,
  p_minutes int
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.can_manage_professional(p_professional_id) then
    raise exception 'No puedes gestionar la agenda de este profesional.';
  end if;
  if p_minutes is null or p_minutes < 5 or p_minutes > 240 then
    raise exception 'La duración debe estar entre 5 y 240 minutos.';
  end if;
  if p_to < p_from or p_to > p_from + 120 then
    raise exception 'El rango de fechas debe ser de hasta 120 días.';
  end if;
  if p_end <= p_start then
    raise exception 'La hora de término debe ser posterior a la de inicio.';
  end if;

  with dias as (
    select d::date as dia
    from generate_series(p_from, p_to, interval '1 day') d
    where extract(isodow from d)::int = any (p_weekdays)
  ),
  horas as (
    select t as inicio
    from dias,
         generate_series(dia + p_start, dia + p_end - make_interval(mins => p_minutes),
                         make_interval(mins => p_minutes)) t
  ),
  nuevas as (
    insert into public.slots (professional_id, starts_at, ends_at)
    select p_professional_id,
           inicio at time zone 'America/Santiago',
           (inicio + make_interval(mins => p_minutes)) at time zone 'America/Santiago'
    from horas
    where inicio at time zone 'America/Santiago' > now()
    on conflict (professional_id, starts_at) do nothing
    returning 1
  )
  select count(*) into v_count from nuevas;

  return v_count;
end;
$$;

-- Cancela una reserva desde el panel del médico o de la clínica.
create function public.staff_cancel_appointment(p_appointment_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.appointments a
  set status = 'cancelled', cancelled_at = now()
  from public.slots s
  where a.id = p_appointment_id
    and a.slot_id = s.id
    and a.status = 'confirmed'
    and public.can_manage_professional(s.professional_id);

  if not found then
    raise exception 'No se pudo cancelar esa reserva.';
  end if;
end;
$$;

-- Roles del usuario con sesión, para el menú y el panel.
create function public.my_roles()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'platform_admin', public.is_platform_admin(),
    'clinics', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.clinics c
      where public.is_clinic_admin(c.id)
    ), '[]'::jsonb),
    'professional', (
      select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'clinic_id', p.clinic_id)
      from public.professionals p where p.user_id = auth.uid()
    )
  );
$$;

-- Las horas de clínicas desactivadas no se ofrecen.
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
    and not exists (
      select 1 from public.appointments a
      where a.slot_id = s.id and a.status = 'confirmed'
    )
  order by s.starts_at;
$$;

-- Permisos de la API -----------------------------------------------------------
revoke execute on function public.claim_roles() from public, anon;
revoke execute on function public.create_slots(uuid, date, date, int[], time, time, int) from public, anon;
revoke execute on function public.staff_cancel_appointment(uuid) from public, anon;
grant execute on function public.claim_roles() to authenticated;
revoke execute on function public.my_roles() from public, anon;
grant execute on function public.my_roles() to authenticated;
grant execute on function public.create_slots(uuid, date, date, int[], time, time, int) to authenticated;
grant execute on function public.staff_cancel_appointment(uuid) to authenticated;
grant execute on function public.is_platform_admin() to anon, authenticated;
grant execute on function public.is_clinic_admin(uuid) to anon, authenticated;
grant execute on function public.can_manage_professional(uuid) to anon, authenticated;

grant select on public.clinics, public.specialties to anon, authenticated;
grant insert, update on public.clinics to authenticated;
grant select, insert, delete on public.clinic_members to authenticated;
grant insert on public.specialties to authenticated;
grant select on public.platform_admins to authenticated;
grant insert, update on public.professionals to authenticated;
grant insert, delete on public.slots to authenticated;
grant all on public.platform_admins, public.clinics, public.clinic_members, public.specialties
  to service_role;
