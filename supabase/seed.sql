-- Datos de ejemplo (aplicar después de todas las migraciones):
-- una clínica con 3 profesionales y horas de 30 minutos,
-- de lunes a viernes de 9:00 a 13:00 (hora de Chile), durante las próximas 2 semanas.
-- Para borrarlos: delete from public.clinics where slug = 'clinica-ejemplo';
-- (antes borra sus reservas si las tiene).

insert into public.clinics (name, slug, commune, description)
values ('Clínica Ejemplo', 'clinica-ejemplo', 'Santiago', 'Ejemplo: clínica de demostración.')
on conflict (slug) do nothing;

insert into public.professionals (clinic_id, specialty_id, full_name, bio)
select c.id, s.id, v.full_name, v.bio
from (values
  ('Dra. Camila Rojas', 'Medicina general', 'Ejemplo: atención de adultos y control preventivo.'),
  ('Dr. Matías Fuentes', 'Pediatría', 'Ejemplo: control de niño sano y consultas pediátricas.'),
  ('Dra. Valentina Soto', 'Ginecología', 'Ejemplo: control ginecológico y salud de la mujer.')
) as v(full_name, specialty, bio)
join public.specialties s on s.name = v.specialty
cross join (select id from public.clinics where slug = 'clinica-ejemplo') c
where not exists (
  select 1 from public.professionals p where p.clinic_id = c.id and p.full_name = v.full_name
);

insert into public.slots (professional_id, starts_at, ends_at)
select p.id,
       (d::date + time '09:00' + n * interval '30 minutes') at time zone 'America/Santiago',
       (d::date + time '09:30' + n * interval '30 minutes') at time zone 'America/Santiago'
from public.professionals p
join public.clinics c on c.id = p.clinic_id and c.slug = 'clinica-ejemplo'
cross join generate_series(current_date + 1, current_date + 14, interval '1 day') d
cross join generate_series(0, 7) n
where extract(isodow from d) < 6
on conflict do nothing;
