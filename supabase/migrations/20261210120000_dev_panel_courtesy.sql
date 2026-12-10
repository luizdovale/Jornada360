-- Painel DEV, segunda etapa: PRO de cortesia por período e mais dados na lista.
--
-- A cortesia fica numa coluna própria: nenhum fluxo de cobrança escreve nela, e
-- ela não altera plano, status nem vencimento de quem paga. Regra de PRO:
--   (regra de cobrança, como antes) ou courtesy_until > now()

begin;

alter table public.subscriptions
  add column if not exists courtesy_until timestamptz;

-- Libera (soma ao que ainda resta) ou, com days = 0, remove a cortesia.
create or replace function public.admin_set_courtesy(target_id uuid, days integer)
returns timestamptz
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_until timestamptz;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  if days is null or days < 0 or days > 366 then
    raise exception 'invalid number of days';
  end if;

  if days = 0 then
    update public.subscriptions as s
       set courtesy_until = null, updated_at = now()
     where s.user_id = target_id;
    return null;
  end if;

  insert into public.subscriptions as s (user_id, plan, status, courtesy_until, updated_at)
  values (target_id, 'free', 'inactive', now() + make_interval(days => days), now())
  on conflict (user_id) do update set
    courtesy_until = greatest(coalesce(s.courtesy_until, now()), now()) + make_interval(days => days),
    updated_at = now()
  returning s.courtesy_until into v_until;

  return v_until;
end;
$function$;

revoke all on function public.admin_set_courtesy(uuid, integer) from public, anon;
grant execute on function public.admin_set_courtesy(uuid, integer) to authenticated;

-- O tipo de retorno muda, então a função precisa ser recriada.
drop function if exists public.admin_list_users();

create function public.admin_list_users()
returns table(
  id uuid, email text, role text, created_at timestamp with time zone,
  journeys_count bigint, last_journey_date date, plan text, status text, avatar_url text,
  nome text, provider text, payment_method text, billing_interval text,
  current_period_end timestamptz, courtesy_until timestamptz, last_seen_at timestamptz
)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  return query
  select p.id, p.email, p.role, p.created_at,
    coalesce(j.cnt, 0) as journeys_count,
    j.last_date,
    s.plan,
    case
      when s.status = 'active' and s.provider = 'asaas'
           and (s.current_period_end is null or s.current_period_end + interval '3 days' <= now())
        then 'expired'
      when s.status = 'active' and s.provider = 'mercadopago' and s.payment_method = 'pix'
           and (s.current_period_end is null or s.current_period_end <= now())
        then 'expired'
      else s.status
    end,
    u.raw_user_meta_data->>'avatar_url',
    u.raw_user_meta_data->>'nome',
    s.provider,
    s.payment_method,
    s.billing_interval,
    s.current_period_end,
    s.courtesy_until,
    -- Último uso: o app renova a sessão enquanto está em uso; o login sozinho
    -- fica parado por meses em quem nunca sai da conta.
    greatest(u.last_sign_in_at, se.seen)
  from public.profiles p
  left join auth.users u on u.id = p.id
  left join (
    select jj.user_id, count(*) as cnt, max(jj.date) as last_date
    from public.journeys jj group by jj.user_id
  ) j on j.user_id = p.id
  left join (
    select x.user_id, max(greatest(x.created_at, x.updated_at, x.refreshed_at at time zone 'UTC')) as seen
    from auth.sessions x group by x.user_id
  ) se on se.user_id = p.id
  left join public.subscriptions s on s.user_id = p.id
  order by p.created_at desc;
end;
$function$;

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

commit;
