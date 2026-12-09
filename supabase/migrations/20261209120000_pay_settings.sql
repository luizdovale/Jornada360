-- Dados de remuneração usados na tela "Estimativa de ganhos". Cada usuário só
-- enxerga e altera a própria linha (nem o administrador lê o salário dos outros).

create table if not exists public.pay_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  salary numeric(12,2) not null check (salary >= 0),
  hazard_pay boolean not null default false,
  night_premium boolean not null default true,
  overtime_rate integer not null default 50 check (overtime_rate between 0 and 300),
  holiday_rate integer not null default 100 check (holiday_rate between 0 and 300),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

alter table public.pay_settings enable row level security;

drop policy if exists pay_settings_own on public.pay_settings;
create policy pay_settings_own on public.pay_settings
  for all using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
