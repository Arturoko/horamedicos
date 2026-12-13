-- Hora Médico: enlace de suscripción de calendario para cada médico.
-- Cada profesional tiene un enlace secreto (token) que Google Calendar, Apple o Outlook
-- consultan para mostrar sus reservas. El token se guarda aparte porque la tabla
-- professionals es pública.

create table public.calendar_feeds (
  professional_id uuid primary key references public.professionals (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;
-- Sin políticas: solo se accede con las funciones de abajo.

-- Devuelve el token del profesional, creándolo si no existe (médico o su clínica).
create function public.calendar_token(p_professional_id uuid, p_reset boolean default false)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_token uuid;
begin
  if not public.can_manage_professional(p_professional_id) then
    raise exception 'No puedes gestionar la agenda de este profesional.';
  end if;
  if p_reset then
    delete from public.calendar_feeds where professional_id = p_professional_id;
  end if;
  insert into public.calendar_feeds (professional_id) values (p_professional_id)
  on conflict (professional_id) do nothing;
  select token into v_token from public.calendar_feeds where professional_id = p_professional_id;
  return v_token;
end;
$$;

-- Reservas confirmadas del profesional dueño del token (últimos 30 días y próximos 180).
-- Solo nombre del paciente y previsión: nada de teléfono, RUT ni motivo.
create function public.calendar_feed(p_token uuid)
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
  select a.id, s.starts_at, s.ends_at, pr.full_name, a.prevision,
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

revoke execute on function public.calendar_token(uuid, boolean) from public, anon;
grant execute on function public.calendar_token(uuid, boolean) to authenticated;
revoke execute on function public.calendar_feed(uuid) from public;
grant execute on function public.calendar_feed(uuid) to anon, authenticated;
grant all on public.calendar_feeds to service_role;
