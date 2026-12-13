-- Hora Médico: esquema inicial
-- Pacientes (profiles), profesionales, horas disponibles (slots) y reservas (appointments).

create extension if not exists pgcrypto;

-- Perfiles de pacientes ------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  rut text,
  phone text,
  prevision text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Cada paciente ve su perfil"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Cada paciente edita su perfil"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Crea el perfil automáticamente al registrarse.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, prevision)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'prevision'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profesionales --------------------------------------------------------------
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  specialty text not null,
  bio text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.professionals enable row level security;

create policy "Todos ven los profesionales activos"
  on public.professionals for select to anon, authenticated
  using (active);

-- Horas de atención ----------------------------------------------------------
create table public.slots (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at),
  unique (professional_id, starts_at)
);

create index slots_professional_starts_idx on public.slots (professional_id, starts_at);

alter table public.slots enable row level security;

create policy "Todos ven las horas"
  on public.slots for select to anon, authenticated
  using (true);

-- Reservas -------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.slots (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  prevision text,
  notes text,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);

-- Una hora solo puede tener una reserva vigente.
create unique index appointments_one_active_per_slot
  on public.appointments (slot_id) where status = 'confirmed';

create index appointments_patient_idx on public.appointments (patient_id);

alter table public.appointments enable row level security;

create policy "Cada paciente ve sus reservas"
  on public.appointments for select to authenticated
  using ((select auth.uid()) = patient_id);
-- Las reservas se crean y cancelan solo con las funciones de abajo.

-- Horas libres de un profesional (sin mostrar quién reservó las otras).
create function public.available_slots(p_professional_id uuid)
returns setof public.slots
language sql
stable
security definer
set search_path = ''
as $$
  select s.*
  from public.slots s
  join public.professionals p on p.id = s.professional_id and p.active
  where s.professional_id = p_professional_id
    and s.starts_at > now()
    and not exists (
      select 1 from public.appointments a
      where a.slot_id = s.id and a.status = 'confirmed'
    )
  order by s.starts_at;
$$;

-- Reserva una hora para el paciente con sesión iniciada.
create function public.book_slot(p_slot_id uuid, p_prevision text, p_notes text default null)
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
  where s.id = p_slot_id and s.starts_at > now()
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

-- Cancela una reserva propia que aún no ocurre.
create function public.cancel_appointment(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.appointments a
  set status = 'cancelled', cancelled_at = now()
  from public.slots s
  where a.id = p_appointment_id
    and a.slot_id = s.id
    and a.patient_id = auth.uid()
    and a.status = 'confirmed'
    and s.starts_at > now();

  if not found then
    raise exception 'No se pudo cancelar esa reserva.';
  end if;
end;
$$;

revoke execute on function public.book_slot(uuid, text, text) from public, anon;
revoke execute on function public.cancel_appointment(uuid) from public, anon;
grant execute on function public.book_slot(uuid, text, text) to authenticated;
grant execute on function public.cancel_appointment(uuid) to authenticated;
grant execute on function public.available_slots(uuid) to anon, authenticated;

-- Permisos de la API (los proyectos nuevos de Supabase no los dan por defecto).
-- RLS sigue filtrando qué filas ve cada uno.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.professionals, public.slots to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.appointments to authenticated;
grant all on public.profiles, public.professionals, public.slots, public.appointments to service_role;
