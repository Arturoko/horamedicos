-- Datos de contacto del paciente de una reserva, para enviarle el correo de la reserva
-- (confirmación reenviada o cancelación hecha por la consulta).
-- Solo para quien gestiona al profesional de esa reserva, y solo si el paciente tiene cuenta.
create function public.appointment_patient_contact(p_appointment_id uuid)
returns table (email text, full_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text, p.full_name
  from public.appointments a
  join public.slots s on s.id = a.slot_id
  join auth.users u on u.id = a.patient_id
  left join public.profiles p on p.id = a.patient_id
  where a.id = p_appointment_id
    and public.can_manage_professional(s.professional_id);
$$;

revoke execute on function public.appointment_patient_contact(uuid) from public, anon;
grant execute on function public.appointment_patient_contact(uuid) to authenticated;
