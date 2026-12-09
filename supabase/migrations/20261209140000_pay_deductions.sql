-- Descontos informados em cada ciclo (INSS e IR são calculados pelo app),
-- gratificação separada dos prêmios e dependentes para o imposto de renda.
alter table public.pay_extras
  add column if not exists gratification numeric(12,2) not null default 0 check (gratification >= 0),
  add column if not exists advance numeric(12,2) not null default 0 check (advance >= 0),
  add column if not exists other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0);

alter table public.pay_settings
  add column if not exists dependents integer not null default 0 check (dependents between 0 and 20);
