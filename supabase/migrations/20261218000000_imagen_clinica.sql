-- Página de la clínica personalizable: logo y foto de portada.
-- Los archivos van en Storage (público) dentro de una carpeta con el id de la clínica.
-- Solo los administradores de esa clínica (y el administrador de HoraMédicos) los cambian.

alter table public.clinics
  add column logo_path text
    check (logo_path is null or logo_path ~ ('^' || id::text || '/logo-[A-Za-z0-9._-]{1,60}$')),
  add column cover_path text
    check (cover_path is null or cover_path ~ ('^' || id::text || '/portada-[A-Za-z0-9._-]{1,60}$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagenes-clinicas', 'imagenes-clinicas', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function public.can_manage_clinic_image(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_clinic_admin(split_part(p_name, '/', 1)::uuid)
    else false
  end;
$$;
revoke execute on function public.can_manage_clinic_image(text) from public, anon;
grant execute on function public.can_manage_clinic_image(text) to authenticated;

create policy "Imágenes de clínicas: suben sus administradores"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'imagenes-clinicas' and public.can_manage_clinic_image(name));
create policy "Imágenes de clínicas: ven sus archivos sus administradores"
  on storage.objects for select to authenticated
  using (bucket_id = 'imagenes-clinicas' and public.can_manage_clinic_image(name));
create policy "Imágenes de clínicas: cambian sus administradores"
  on storage.objects for update to authenticated
  using (bucket_id = 'imagenes-clinicas' and public.can_manage_clinic_image(name))
  with check (bucket_id = 'imagenes-clinicas' and public.can_manage_clinic_image(name));
create policy "Imágenes de clínicas: borran sus administradores"
  on storage.objects for delete to authenticated
  using (bucket_id = 'imagenes-clinicas' and public.can_manage_clinic_image(name));
