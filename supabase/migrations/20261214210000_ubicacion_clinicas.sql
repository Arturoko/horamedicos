-- Ciudad y ubicación de cada clínica, para buscar por ciudad y por cercanía.
-- La clínica (o la administración) las carga desde el panel. Columnas opcionales.
alter table public.clinics
  add column if not exists city text,
  add column if not exists latitude double precision check (latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude between -180 and 180);

alter table public.clinics drop constraint if exists clinics_coords_juntas;
alter table public.clinics
  add constraint clinics_coords_juntas check ((latitude is null) = (longitude is null));
