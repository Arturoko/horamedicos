-- Datos de ejemplo: 3 profesionales y horas de 30 minutos,
-- de lunes a viernes de 9:00 a 13:00 (hora de Chile), durante las próximas 2 semanas.
-- Puedes borrarlos y cargar tus profesionales reales desde el panel de Supabase.

insert into public.professionals (full_name, specialty, bio) values
  ('Dra. Camila Rojas', 'Medicina general', 'Atención de adultos y control preventivo.'),
  ('Dr. Matías Fuentes', 'Pediatría', 'Control de niño sano y consultas pediátricas.'),
  ('Dra. Valentina Soto', 'Ginecología', 'Control ginecológico y salud de la mujer.');

insert into public.slots (professional_id, starts_at, ends_at)
select p.id,
       (d::date + time '09:00' + n * interval '30 minutes') at time zone 'America/Santiago',
       (d::date + time '09:30' + n * interval '30 minutes') at time zone 'America/Santiago'
from public.professionals p
cross join generate_series(current_date + 1, current_date + 14, interval '1 day') d
cross join generate_series(0, 7) n
where extract(isodow from d) < 6
on conflict do nothing;
