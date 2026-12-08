-- Marca o dia de folga em que houve trabalho. Calculado como feriado (tudo a 100%),
-- mas identificado separadamente nas telas e no relatório.
alter table public.journeys
  add column if not exists is_folga_trabalhada boolean not null default false;
