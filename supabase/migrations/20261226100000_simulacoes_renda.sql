-- Simulações salvas do "Quanto vou receber?" (pessoa física).
-- Guarda só as premissas informadas e um resumo do resultado; sem CPF ou dados pessoais além de um título livre.
create table public.income_simulations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  inputs jsonb not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.income_simulations (organization_id, created_at desc);
create index on public.income_simulations (company_id);

comment on table public.income_simulations is 'Simulações de renda de pessoa física salvas pelo assinante (premissas + resumo)';

alter table public.income_simulations enable row level security;

create policy "membro le simulacoes" on public.income_simulations
  for select to authenticated using (public.is_member(organization_id));
create policy "membro salva simulacao" on public.income_simulations
  for insert to authenticated
  with check (
    public.is_member(organization_id)
    and created_by = (select auth.uid())
    and (company_id is null or public.company_in_org(company_id, organization_id))
  );
create policy "autor ou admin exclui simulacao" on public.income_simulations
  for delete to authenticated
  using (public.is_member(organization_id) and (created_by = (select auth.uid()) or public.is_org_admin(organization_id)));
