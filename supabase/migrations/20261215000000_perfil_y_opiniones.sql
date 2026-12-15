-- Perfil del médico y opiniones de pacientes.

-- Perfil: formación (dónde estudió) y experiencia, escritas por el médico o su clínica.
alter table public.professionals
  add column education text check (char_length(education) <= 2000),
  add column experience text check (char_length(experience) <= 4000);

-- Opiniones: una por atención, solo de quien tuvo la hora.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  patient_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reviews_professional_idx on public.reviews (professional_id, created_at desc);
alter table public.reviews enable row level security;

create policy "Paciente ve sus opiniones"
  on public.reviews for select to authenticated
  using ((select auth.uid()) = patient_id);

create policy "Clínica y plataforma ven las opiniones de sus médicos"
  on public.reviews for select to authenticated
  using (exists (
    select 1 from public.professionals p
    where p.id = professional_id
      and (public.is_platform_admin() or public.is_clinic_admin(p.clinic_id))
  ));

grant select on public.reviews to authenticated;
grant all on public.reviews to service_role;

-- El paciente califica una hora suya que ya pasó. Si vuelve a calificar, se actualiza.
create function public.submit_review(p_appointment_id uuid, p_rating int, p_comment text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pro uuid;
  v_id uuid;
  v_comment text := nullif(trim(coalesce(p_comment, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Debes ingresar para opinar.';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'La nota debe ser de 1 a 5.';
  end if;
  if char_length(v_comment) > 1000 then
    raise exception 'El comentario puede tener hasta 1000 caracteres.';
  end if;

  select s.professional_id into v_pro
  from public.appointments a
  join public.slots s on s.id = a.slot_id
  where a.id = p_appointment_id
    and a.patient_id = auth.uid()
    and a.status = 'confirmed'
    and s.starts_at < now();
  if v_pro is null then
    raise exception 'Solo puedes opinar sobre una hora tuya que ya ocurrió.';
  end if;

  insert into public.reviews (appointment_id, professional_id, patient_id, rating, comment)
  values (p_appointment_id, v_pro, auth.uid(), p_rating, v_comment)
  on conflict (appointment_id) do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- Opiniones públicas de un médico: sin las ocultas, con nombre y la inicial del apellido.
create function public.professional_reviews(p_professional_id uuid)
returns table (id uuid, rating smallint, comment text, created_at timestamptz, author text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rating, r.comment, r.created_at,
         coalesce(
           nullif(
             trim(
               split_part(trim(pr.full_name), ' ', 1) || ' ' ||
               case when position(' ' in trim(pr.full_name)) > 0
                    then left(regexp_replace(trim(pr.full_name), '^.*\s', ''), 1) || '.'
                    else '' end
             ), ''),
           'Paciente') as author
  from public.reviews r
  join public.professionals p on p.id = r.professional_id and p.active
  left join public.profiles pr on pr.id = r.patient_id
  where r.professional_id = p_professional_id and not r.hidden
  order by r.created_at desc
  limit 100;
$$;

-- Ocultar o mostrar una opinión: plataforma o administrador de la clínica del médico.
create function public.set_review_hidden(p_review_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reviews r
  set hidden = p_hidden
  from public.professionals p
  where r.id = p_review_id
    and p.id = r.professional_id
    and (public.is_platform_admin() or public.is_clinic_admin(p.clinic_id));
  if not found then
    raise exception 'No puedes moderar esa opinión.';
  end if;
end;
$$;

revoke execute on function public.submit_review(uuid, int, text) from public, anon;
grant execute on function public.submit_review(uuid, int, text) to authenticated;
revoke execute on function public.professional_reviews(uuid) from public;
grant execute on function public.professional_reviews(uuid) to anon, authenticated;
revoke execute on function public.set_review_hidden(uuid, boolean) from public, anon;
grant execute on function public.set_review_hidden(uuid, boolean) to authenticated;
