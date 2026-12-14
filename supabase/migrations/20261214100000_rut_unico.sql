-- RUT obligatorio al registrarse y único por paciente.
-- Las cuentas antiguas sin RUT siguen funcionando (rut queda null).

create or replace function public.rut_valido(value text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  body text;
  dv text;
  total int := 0;
  factor int := 2;
  expected int;
  i int;
begin
  if value is null or value !~ '^[0-9]{7,8}-[0-9K]$' then
    return false;
  end if;
  body := split_part(value, '-', 1);
  dv := split_part(value, '-', 2);
  for i in reverse length(body)..1 loop
    total := total + substr(body, i, 1)::int * factor;
    factor := case when factor = 7 then 2 else factor + 1 end;
  end loop;
  expected := 11 - (total % 11);
  return dv = case expected when 11 then '0' when 10 then 'K' else expected::text end;
end;
$$;

-- Normaliza los RUT que ya existan (K mayúscula, sin espacios).
update public.profiles set rut = upper(btrim(rut)) where rut is not null and rut <> upper(btrim(rut));

-- Copia el RUT de quienes se registraron antes de este cambio (si es válido y no está repetido).
update public.profiles p
set rut = m.rut
from (
  select u.id, upper(btrim(u.raw_user_meta_data ->> 'rut')) as rut
  from auth.users u
) m
where p.id = m.id
  and p.rut is null
  and public.rut_valido(m.rut)
  and not exists (select 1 from public.profiles o where o.rut = m.rut)
  and (select count(*) from auth.users u2 where upper(btrim(u2.raw_user_meta_data ->> 'rut')) = m.rut) = 1;

-- Formato y dígito verificador válidos (no se revisan filas antiguas).
alter table public.profiles
  add constraint profiles_rut_valido check (rut is null or public.rut_valido(rut)) not valid;

-- Un RUT por cuenta.
create unique index profiles_rut_unico on public.profiles (rut) where rut is not null;

-- El perfil nuevo guarda también el RUT del registro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, rut, phone, prevision)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    nullif(upper(btrim(new.raw_user_meta_data ->> 'rut')), ''),
    new.raw_user_meta_data ->> 'phone',
    new.raw_user_meta_data ->> 'prevision'
  );
  return new;
end;
$$;
