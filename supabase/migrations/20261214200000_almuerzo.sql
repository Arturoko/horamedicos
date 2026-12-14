-- Hora de almuerzo al publicar horas: las horas que caen en el almuerzo
-- quedan creadas pero bloqueadas ("Almuerzo"), así los pacientes las ven tachadas.
-- Si ya existían horas libres en ese horario, también se bloquean.
-- Las horas con reserva no se tocan.

drop function if exists public.create_slots(uuid, date, date, int[], time, time, int);

create function public.create_slots(
  p_professional_id uuid,
  p_from date,
  p_to date,
  p_weekdays int[],      -- 1 = lunes … 7 = domingo
  p_start time,
  p_end time,
  p_minutes int,
  p_lunch_start time default null,
  p_lunch_end time default null
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int;
  v_lunch int := 0;
  v_skipped int := 0;
  v_has_lunch boolean := p_lunch_start is not null and p_lunch_end is not null;
begin
  if not public.can_manage_professional(p_professional_id) then
    raise exception 'No puedes gestionar la agenda de este profesional.';
  end if;
  if p_minutes is null or p_minutes < 5 or p_minutes > 240 then
    raise exception 'La duración debe estar entre 5 y 240 minutos.';
  end if;
  if p_to < p_from or p_to > p_from + 120 then
    raise exception 'El rango de fechas debe ser de hasta 120 días.';
  end if;
  if p_end <= p_start then
    raise exception 'La hora de término debe ser posterior a la de inicio.';
  end if;
  if (p_lunch_start is null) <> (p_lunch_end is null) then
    raise exception 'Indica el inicio y el término del almuerzo.';
  end if;
  if v_has_lunch and p_lunch_end <= p_lunch_start then
    raise exception 'El término del almuerzo debe ser posterior a su inicio.';
  end if;

  with dias as (
    select d::date as dia
    from generate_series(p_from, p_to, interval '1 day') d
    where extract(isodow from d)::int = any (p_weekdays)
  ),
  horas as (
    select t as inicio
    from dias,
         generate_series(dia + p_start, dia + p_end - make_interval(mins => p_minutes),
                         make_interval(mins => p_minutes)) t
  ),
  nuevas as (
    insert into public.slots (professional_id, starts_at, ends_at, blocked, block_reason)
    select p_professional_id,
           inicio at time zone 'America/Santiago',
           (inicio + make_interval(mins => p_minutes)) at time zone 'America/Santiago',
           en_almuerzo,
           case when en_almuerzo then 'Almuerzo' end
    from (
      select inicio,
             coalesce(v_has_lunch
                      and inicio::time < p_lunch_end
                      and (inicio + make_interval(mins => p_minutes))::time > p_lunch_start, false) as en_almuerzo
      from horas
    ) h
    where inicio at time zone 'America/Santiago' > now()
    on conflict (professional_id, starts_at) do nothing
    returning 1
  )
  select count(*) into v_count from nuevas;

  if v_has_lunch then
    -- Horas que ya existían en ese horario: bloquear las libres, contar las que tienen reserva.
    with existentes as (
      select s.id,
             exists (select 1 from public.appointments a where a.slot_id = s.id and a.status = 'confirmed') as reservada
      from public.slots s
      where s.professional_id = p_professional_id
        and s.starts_at > now()
        and not s.blocked
        and (s.starts_at at time zone 'America/Santiago')::date between p_from and p_to
        and extract(isodow from s.starts_at at time zone 'America/Santiago')::int = any (p_weekdays)
        and (s.starts_at at time zone 'America/Santiago')::time < p_lunch_end
        and (s.ends_at at time zone 'America/Santiago')::time > p_lunch_start
    ),
    bloqueadas as (
      update public.slots s
         set blocked = true, block_reason = 'Almuerzo'
        from existentes e
       where s.id = e.id and not e.reservada
      returning 1
    )
    select (select count(*) from bloqueadas),
           (select count(*) from existentes where reservada)
      into v_lunch, v_skipped;
  end if;

  return jsonb_build_object('creadas', v_count, 'almuerzo_existentes', v_lunch, 'con_reserva', v_skipped);
end;
$$;

revoke execute on function public.create_slots(uuid, date, date, int[], time, time, int, time, time) from public, anon;
grant execute on function public.create_slots(uuid, date, date, int[], time, time, int, time, time) to authenticated;
