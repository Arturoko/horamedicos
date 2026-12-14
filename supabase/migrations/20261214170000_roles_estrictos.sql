-- Tres niveles de cuenta, con los permisos cerrados en la base de datos.
--   * Administración (platform_admins): todo.
--   * Clínica (clinic_members): solo su clínica, sus médicos y sus agendas.
--   * Médico (professionals.user_id): solo su propia agenda.
-- Este archivo cierra huecos: nadie puede asignarse ni asignar cuentas a mano,
-- y una clínica no puede publicarse, ocultarse ni cambiar su dirección web sola.

-- Clínicas: solo la administración publica/oculta o cambia el slug. -------------
create function public.guard_clinic_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null
     and not public.is_platform_admin()
     and (new.active, new.slug) is distinct from (old.active, old.slug)
  then
    raise exception 'Solo la administración de HoraMédicos puede publicar, ocultar o cambiar la dirección de una clínica.';
  end if;
  return new;
end;
$$;
create trigger clinics_guard_update
  before update on public.clinics
  for each row execute function public.guard_clinic_update();

-- Médicos: la cuenta se vincula solo por invitación (claim_roles). -------------
-- Si la clínica cambia el correo del médico, la cuenta anterior pierde el acceso.
create function public.guard_professional_link()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_platform_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.user_id := null;
    return new;
  end if;
  if new.email is distinct from old.email then
    new.user_id := null;
  elsif new.user_id is distinct from old.user_id
        and new.user_id is not null
        and new.user_id <> auth.uid() then
    raise exception 'La cuenta de un médico se vincula sola cuando ingresa con su correo.';
  end if;
  return new;
end;
$$;
create trigger professionals_guard_link
  before insert or update on public.professionals
  for each row execute function public.guard_professional_link();

-- Administradores de clínica: igual, se vinculan solos al ingresar. -------------
create function public.guard_member_link()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_platform_admin() then
    new.user_id := null;
  end if;
  return new;
end;
$$;
create trigger clinic_members_guard_link
  before insert on public.clinic_members
  for each row execute function public.guard_member_link();

-- La clínica puede quitar un médico que nunca tuvo reservas. ---------------------
-- (Si ya tuvo pacientes, se oculta en vez de borrarlo, para no perder el historial.)
create policy "La clínica quita médicos sin reservas"
  on public.professionals for delete to authenticated
  using (
    public.is_clinic_admin(clinic_id)
    and not exists (
      select 1 from public.slots s join public.appointments a on a.slot_id = s.id
      where s.professional_id = professionals.id
    )
  );
grant delete on public.professionals to authenticated;
