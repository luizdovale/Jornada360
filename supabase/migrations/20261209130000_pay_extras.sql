-- Prêmios e diárias informados pelo motorista, um registro por ciclo
-- (period_start = primeiro dia do ciclo). Cada usuário só vê a própria linha.

create table if not exists public.pay_extras (
  user_id uuid not null references auth.users (id) on delete cascade,
  period_start date not null,
  bonus numeric(12,2) not null default 0 check (bonus >= 0),
  per_diem numeric(12,2) not null default 0 check (per_diem >= 0),
  updated_at timestamptz not null default timezone('utc'::text, now()),
  primary key (user_id, period_start)
);

alter table public.pay_extras enable row level security;

drop policy if exists pay_extras_own on public.pay_extras;
create policy pay_extras_own on public.pay_extras
  for all using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
