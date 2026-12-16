-- Produtos (NCM) das notas e redução média do cliente
alter table public.companies
  add column weighted_reduction numeric(5,2) check (weighted_reduction between 0 and 100);
comment on column public.companies.weighted_reduction is 'Redução média de CBS/IBS (%) ponderada pelos NCM vendidos nas notas; substitui rate_reduction quando preenchida';
alter table public.invoices
  add column items jsonb not null default '[]'::jsonb;
comment on column public.invoices.items is 'Itens da nota somados por NCM: [{ncm, descricao, valor}]';

-- Teste grátis de 7 dias e integração com gateway de pagamento
alter type public.subscription_status add value if not exists 'teste';
alter table public.organizations
  add column trial_ends_at timestamptz,
  add column gateway_customer_id text,
  add column gateway_subscription_id text;
