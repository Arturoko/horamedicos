-- Control de pagos de las clínicas por el servicio de HoraMédicos.
-- Solo registro y seguimiento: no cobra nada ni se conecta a medios de pago.
-- Solo el administrador de la plataforma puede ver o cambiar estos datos.

-- Plan de cada clínica: monto mensual y día del mes en que vence.
create table public.clinic_billing (
  clinic_id uuid primary key references public.clinics(id) on delete cascade,
  plan text check (char_length(plan) <= 80),
  monthly_amount integer not null default 0 check (monthly_amount >= 0),
  due_day smallint not null default 5 check (due_day between 1 and 28),
  active boolean not null default true,
  notes text check (char_length(notes) <= 1000),
  updated_at timestamptz not null default now()
);

-- Un cobro por clínica y período (mes). Montos en pesos chilenos, sin decimales.
create table public.clinic_payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  period date not null check (extract(day from period) = 1),
  amount integer not null check (amount >= 0),
  due_date date not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'pagado', 'anulado')),
  paid_at date,
  method text check (method in ('transferencia', 'efectivo', 'tarjeta', 'otro')),
  reference text check (char_length(reference) <= 120),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, period),
  check ((status = 'pagado') = (paid_at is not null))
);
create index clinic_payments_period_idx on public.clinic_payments (period);

alter table public.clinic_billing enable row level security;
alter table public.clinic_payments enable row level security;

create policy "admin gestiona planes" on public.clinic_billing
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "admin gestiona pagos" on public.clinic_payments
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

grant select, insert, update, delete on public.clinic_billing, public.clinic_payments to authenticated;
grant all on public.clinic_billing, public.clinic_payments to service_role;

-- Crea los cobros pendientes de un mes para todas las clínicas con plan activo y monto mayor a 0.
-- No toca los cobros que ya existen para ese mes. Devuelve cuántos creó.
create function public.generate_clinic_payments(p_period date)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_period date := date_trunc('month', p_period)::date;
  v_count int;
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador puede generar cobros.';
  end if;
  insert into public.clinic_payments (clinic_id, period, amount, due_date)
  select b.clinic_id, v_period, b.monthly_amount, v_period + (b.due_day - 1)
  from public.clinic_billing b
  where b.active and b.monthly_amount > 0
  on conflict (clinic_id, period) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.generate_clinic_payments(date) from public, anon;
grant execute on function public.generate_clinic_payments(date) to authenticated;
