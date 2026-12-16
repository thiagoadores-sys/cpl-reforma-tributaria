-- Minha conta: forma de pagamento e pedidos de troca/cancelamento de assinatura.

-- Forma de pagamento da organização. Dados de cartão NUNCA são guardados:
-- só bandeira, 4 últimos dígitos e validade (o número fica no gateway, como token).
-- Não há política de DELETE: a conta não pode ficar sem forma de pagamento, só trocar.
create table public.payment_methods (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  method public.payment_method not null,
  card_brand text check (char_length(card_brand) <= 20),
  card_last4 text check (card_last4 ~ '^\d{4}$'),
  card_exp text check (card_exp ~ '^(0[1-9]|1[0-2])/\d{2}$'),
  holder_name text check (char_length(holder_name) <= 120),
  gateway_token text, -- preenchido pelo servidor quando o gateway for integrado
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (method not in ('credito', 'debito') or (card_last4 is not null and card_exp is not null and card_brand is not null))
);
alter table public.payment_methods enable row level security;

create policy "membro le forma de pagamento" on public.payment_methods
  for select to authenticated using (public.is_member(organization_id));
create policy "admin cadastra forma de pagamento" on public.payment_methods
  for insert to authenticated with check (public.is_org_admin(organization_id) and gateway_token is null);
create policy "admin troca forma de pagamento" on public.payment_methods
  for update to authenticated
  using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id) and gateway_token is null);

-- Pedidos de troca de plano / cancelamento (atendidos pela CPL até o gateway estar integrado)
create table public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  requested_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('troca', 'cancelamento')),
  plan_tier public.plan_tier,
  billing_cycle public.billing_cycle,
  reason text check (char_length(reason) <= 500),
  status text not null default 'aberto' check (status in ('aberto', 'atendido', 'recusado')),
  created_at timestamptz not null default now(),
  check (kind = 'cancelamento' or (plan_tier is not null and billing_cycle is not null))
);
create index on public.subscription_requests (organization_id);
alter table public.subscription_requests enable row level security;

create policy "membro le pedidos de assinatura" on public.subscription_requests
  for select to authenticated using (public.is_member(organization_id));
create policy "admin abre pedido de assinatura" on public.subscription_requests
  for insert to authenticated
  with check (public.is_org_admin(organization_id) and requested_by = (select auth.uid()) and status = 'aberto');
