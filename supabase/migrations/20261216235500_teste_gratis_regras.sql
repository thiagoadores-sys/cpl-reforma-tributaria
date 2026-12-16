-- Assinatura ativa OU teste grátis dentro do prazo libera os recursos do plano
create or replace function public.org_has_tier(org uuid, minimo public.plan_tier)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o
    where o.id = org
      and o.plan_tier >= minimo
      and (o.subscription_status = 'ativa' or (o.subscription_status = 'teste' and o.trial_ends_at > now()))
  );
$$;

-- Cadastro: com "teste" no cadastro, começa 7 dias grátis no plano escolhido (sem cartão)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  nova_org uuid;
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  teste boolean := coalesce((meta ->> 'teste')::boolean, false);
begin
  insert into public.profiles (id, full_name, document)
  values (new.id, meta ->> 'nome', nullif(regexp_replace(coalesce(meta ->> 'documento', ''), '\D', '', 'g'), ''));

  insert into public.organizations (name, plan_tier, billing_cycle, is_accounting_firm, subscription_status, trial_ends_at)
  values (
    coalesce(nullif(meta ->> 'organizacao', ''), meta ->> 'nome', 'Minha empresa'),
    coalesce((meta ->> 'plano')::public.plan_tier, 'basica'),
    coalesce((meta ->> 'ciclo')::public.billing_cycle, 'mensal'),
    coalesce((meta ->> 'escritorio')::boolean, false),
    case when teste then 'teste'::public.subscription_status else 'pendente'::public.subscription_status end,
    case when teste then now() + interval '7 days' end
  )
  returning id into nova_org;

  insert into public.organization_members (organization_id, user_id, role) values (nova_org, new.id, 'owner');
  insert into public.branding_configs (organization_id) values (nova_org);
  return new;
end; $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Cobrança (plano, ciclo, status, prazo do teste e ids do gateway) só muda pelo servidor
create or replace function public.protect_billing_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce((select auth.jwt()) ->> 'role', 'postgres') in ('authenticated', 'anon')
     and (new.plan_tier is distinct from old.plan_tier
       or new.billing_cycle is distinct from old.billing_cycle
       or new.subscription_status is distinct from old.subscription_status
       or new.trial_ends_at is distinct from old.trial_ends_at
       or new.gateway_customer_id is distinct from old.gateway_customer_id
       or new.gateway_subscription_id is distinct from old.gateway_subscription_id) then
    raise exception 'Plano e cobrança só podem ser alterados pelo checkout.';
  end if;
  return new;
end; $$;
