-- Notas fiscais dos clientes da carteira (plano PRO).
-- O XML é lido no navegador e NÃO é guardado: só o resumo de cada nota (LGPD: mínimo necessário).
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  access_key text not null check (access_key ~ '^\d{40,60}$'),
  model text not null check (model in ('NF-e', 'NFC-e', 'NFS-e')),
  number text check (char_length(number) <= 20),
  issue_date date not null,
  kind text not null check (kind in ('venda', 'compra', 'devolucao_venda', 'devolucao_compra')),
  cancelled boolean not null default false,
  total numeric(16,2) not null check (total >= 0),
  counterpart_doc text check (counterpart_doc ~ '^(\d{11}|\d{14})?$'),
  counterpart_name text check (char_length(counterpart_name) <= 160),
  issuer_crt smallint check (issuer_crt between 1 and 4),
  taxes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (company_id, access_key)
);
create index on public.invoices (company_id, issue_date);
create index on public.invoices (organization_id);

comment on table public.invoices is 'Resumo das notas fiscais enviadas por cliente (sem o XML)';
comment on column public.invoices.issuer_crt is 'Regime do emitente nas compras: 1 Simples, 2 Simples com excesso, 3 normal, 4 MEI';

alter table public.invoices enable row level security;

-- A nota precisa pertencer a uma empresa da mesma organização
create or replace function public.company_in_org(company uuid, org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.companies c where c.id = company and c.organization_id = org);
$$;
revoke execute on function public.company_in_org(uuid, uuid) from public, anon;
grant execute on function public.company_in_org(uuid, uuid) to authenticated;

create policy "membro le notas" on public.invoices
  for select to authenticated using (public.is_member(organization_id));
create policy "membro pro envia notas" on public.invoices
  for insert to authenticated
  with check (public.is_member(organization_id) and public.org_has_tier(organization_id, 'pro') and public.company_in_org(company_id, organization_id));
create policy "membro marca cancelamento" on public.invoices
  for update to authenticated
  using (public.is_member(organization_id))
  with check (public.is_member(organization_id) and public.company_in_org(company_id, organization_id));
create policy "admin exclui notas" on public.invoices
  for delete to authenticated using (public.is_org_admin(organization_id));
