-- Foto del médico: archivo en Storage (público), ruta guardada en la ficha.

alter table public.professionals
  add column photo_path text
  check (photo_path is null or photo_path ~ ('^' || id::text || '/[A-Za-z0-9._-]{1,80}$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-medicos', 'fotos-medicos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- La carpeta de cada foto es el id del médico; solo quien gestiona ese médico la cambia.
create function public.can_manage_photo(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.can_manage_professional(split_part(p_name, '/', 1)::uuid)
    else false
  end;
$$;
revoke execute on function public.can_manage_photo(text) from public, anon;
grant execute on function public.can_manage_photo(text) to authenticated;

create policy "Fotos de médicos: suben quienes los gestionan"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-medicos' and public.can_manage_photo(name));
create policy "Fotos de médicos: ven sus archivos quienes los gestionan"
  on storage.objects for select to authenticated
  using (bucket_id = 'fotos-medicos' and public.can_manage_photo(name));
create policy "Fotos de médicos: cambian quienes los gestionan"
  on storage.objects for update to authenticated
  using (bucket_id = 'fotos-medicos' and public.can_manage_photo(name))
  with check (bucket_id = 'fotos-medicos' and public.can_manage_photo(name));
create policy "Fotos de médicos: borran quienes los gestionan"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-medicos' and public.can_manage_photo(name));
