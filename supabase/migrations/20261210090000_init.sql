-- =====================================================================
-- CPL Soluções Empresariais — Simulador da Reforma Tributária
-- Schema multi-tenant com RLS (Supabase / PostgreSQL)
-- Nomes das tabelas seguem o briefing do projeto (em inglês).
-- =====================================================================

-- ---------- Tipos ----------
create type public.plan_tier as enum ('basica', 'intermediaria', 'pro');
create type public.billing_cycle as enum ('mensal', 'anual');
create type public.subscription_status as enum ('pendente', 'ativa', 'inadimplente', 'cancelada');
create type public.tax_regime as enum ('mei', 'simples', 'presumido', 'real');
create type public.customer_profile as enum ('b2b', 'b2c', 'misto');
create type public.member_role as enum ('owner', 'admin', 'member');
create type public.payment_method as enum ('pix', 'credito', 'debito', 'boleto');

-- ---------- Perfis ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  document text check (document ~ '^\d{11}$|^\d{14}$'), -- CPF ou CNPJ só dígitos
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Organizações (tenant) ----------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  plan_tier public.plan_tier not null default 'basica',
  billing_cycle public.billing_cycle not null default 'mensal',
  subscription_status public.subscription_status not null default 'pendente',
  is_accounting_firm boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index on public.organization_members (user_id);

-- ---------- White-label (PRO) ----------
create table public.branding_configs (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  custom_logo_url text check (custom_logo_url is null or custom_logo_url ~* '^https://'),
  primary_color text not null default '#2DD4BF' check (primary_color ~* '^#[0-9a-f]{6}$'),
  secondary_color text not null default '#0B2545' check (secondary_color ~* '^#[0-9a-f]{6}$'),
  report_footer_text text check (char_length(report_footer_text) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Empresas / carteira ----------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_code text check (char_length(client_code) <= 40),
  cnpj text not null check (cnpj ~ '^\d{14}$'),
  trade_name text not null check (char_length(trade_name) between 2 and 160),
  tax_regime public.tax_regime not null,
  sector text not null check (sector in ('comercio','industria','servicos','tecnologia','saude','educacao','construcao','agro')),
  customer_profile public.customer_profile not null default 'b2b',
  annual_revenue numeric(16,2) not null check (annual_revenue >= 0),
  eligible_purchases numeric(16,2) not null default 0 check (eligible_purchases >= 0),
  credit_supplier_ratio numeric(5,2) not null default 0 check (credit_supplier_ratio between 0 and 100),
  price_pass_through_base numeric(5,2) not null default 0 check (price_pass_through_base between 0 and 100),
  rate_reduction smallint not null default 0 check (rate_reduction in (0, 30, 60, 100)),
  selective_tax_applicable boolean not null default false,
  hybrid_simples_enabled boolean not null default false,
  recent_cash_refund boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, cnpj)
);
create index on public.companies (organization_id);

-- ---------- Parâmetros tributários (editáveis) ----------
-- organization_id nulo = padrão global (somente leitura para usuários);
-- linha com organization_id = ajuste próprio da organização.
create table public.tax_parameters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  year smallint not null check (year between 2026 and 2033),
  cbs_ref_rate numeric(6,3) not null check (cbs_ref_rate between 0 and 100),
  ibs_ref_rate numeric(6,3) not null check (ibs_ref_rate between 0 and 100),
  is_rate numeric(6,3) not null default 0 check (is_rate between 0 and 100),
  is_editable_by_user boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index tax_parameters_org_year on public.tax_parameters (coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), year);

-- ---------- Cenários "E se?" ----------
create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  price_pass_through_pct numeric(5,2) not null default 0 check (price_pass_through_pct between 0 and 100),
  credit_loss_pct numeric(5,2) not null default 0 check (credit_loss_pct between 0 and 100),
  custom_cbs_rate numeric(6,3) check (custom_cbs_rate between 0 and 100),
  custom_ibs_rate numeric(6,3) check (custom_ibs_rate between 0 and 100),
  split_payment_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.scenarios (company_id);

-- ---------- Pedidos de assinatura ----------
-- Gravados SOMENTE pelo servidor (webhook do gateway, com chave secreta).
-- Dados de cartão NUNCA são armazenados aqui.
create table public.checkout_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  plan_tier public.plan_tier not null,
  billing_cycle public.billing_cycle not null,
  payment_method public.payment_method not null,
  amount numeric(10,2) not null check (amount >= 0),
  discount numeric(10,2) not null default 0,
  status text not null default 'aguardando' check (status in ('aguardando','pago','falhou','estornado')),
  gateway_reference text,
  created_at timestamptz not null default now()
);
create index on public.checkout_orders (organization_id);

-- =====================================================================
-- Funções auxiliares (security definer evita recursão no RLS)
-- =====================================================================
create or replace function public.is_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
  );
$$;

create or replace function public.org_has_tier(org uuid, minimo public.plan_tier)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o
    where o.id = org and o.subscription_status = 'ativa' and o.plan_tier >= minimo
  );
$$;

-- Básico e Intermediária: 1 empresa. PRO: carteira ilimitada.
create or replace function public.can_add_company(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.org_has_tier(org, 'pro')
      or (select count(*) from public.companies c where c.organization_id = org) = 0;
$$;

-- Cadastro: cria perfil, organização (status pendente) e vínculo de dono.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  nova_org uuid;
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, document)
  values (new.id, meta ->> 'nome', nullif(regexp_replace(coalesce(meta ->> 'documento', ''), '\D', '', 'g'), ''));

  insert into public.organizations (name, plan_tier, billing_cycle, is_accounting_firm)
  values (
    coalesce(nullif(meta ->> 'organizacao', ''), meta ->> 'nome', 'Minha empresa'),
    coalesce((meta ->> 'plano')::public.plan_tier, 'basica'),
    coalesce((meta ->> 'ciclo')::public.billing_cycle, 'mensal'),
    coalesce((meta ->> 'escritorio')::boolean, false)
  )
  returning id into nova_org;

  insert into public.organization_members (organization_id, user_id, role) values (nova_org, new.id, 'owner');
  insert into public.branding_configs (organization_id) values (nova_org);
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Plano, ciclo e status de cobrança só mudam pelo servidor (webhook com chave secreta).
create or replace function public.protect_billing_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce((select auth.jwt()) ->> 'role', 'postgres') in ('authenticated', 'anon')
     and (new.plan_tier is distinct from old.plan_tier
       or new.billing_cycle is distinct from old.billing_cycle
       or new.subscription_status is distinct from old.subscription_status) then
    raise exception 'Plano e cobrança só podem ser alterados pelo checkout.';
  end if;
  return new;
end; $$;

create trigger organizations_protect_billing before update on public.organizations
  for each row execute function public.protect_billing_columns();

-- =====================================================================
-- RLS — toda tabela com políticas explícitas
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.branding_configs enable row level security;
alter table public.companies enable row level security;
alter table public.tax_parameters enable row level security;
alter table public.scenarios enable row level security;
alter table public.checkout_orders enable row level security;

-- profiles
create policy "le o proprio perfil" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "edita o proprio perfil" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()) and is_admin = false);

-- organizations (criação apenas pelo trigger de cadastro)
create policy "membro le a organizacao" on public.organizations
  for select to authenticated using (public.is_member(id));
create policy "admin edita a organizacao" on public.organizations
  for update to authenticated using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- organization_members
create policy "membro ve os colegas" on public.organization_members
  for select to authenticated using (public.is_member(organization_id));
create policy "admin adiciona membros" on public.organization_members
  for insert to authenticated with check (public.is_org_admin(organization_id) and public.org_has_tier(organization_id, 'pro'));
create policy "admin remove membros" on public.organization_members
  for delete to authenticated using (public.is_org_admin(organization_id) and user_id <> (select auth.uid()));

-- branding_configs (edição só no PRO ativo)
create policy "membro le o branding" on public.branding_configs
  for select to authenticated using (public.is_member(organization_id));
create policy "admin pro edita o branding" on public.branding_configs
  for update to authenticated
  using (public.is_org_admin(organization_id) and public.org_has_tier(organization_id, 'pro'))
  with check (public.is_org_admin(organization_id) and public.org_has_tier(organization_id, 'pro'));

-- companies
create policy "membro le empresas" on public.companies
  for select to authenticated using (public.is_member(organization_id));
create policy "membro cadastra empresa conforme plano" on public.companies
  for insert to authenticated with check (public.is_member(organization_id) and public.can_add_company(organization_id));
create policy "membro edita empresa" on public.companies
  for update to authenticated using (public.is_member(organization_id)) with check (public.is_member(organization_id));
create policy "admin exclui empresa" on public.companies
  for delete to authenticated using (public.is_org_admin(organization_id));

-- tax_parameters: padrão global visível a todos os logados; ajustes por organização
create policy "le parametros globais e da organizacao" on public.tax_parameters
  for select to authenticated using (organization_id is null or public.is_member(organization_id));
create policy "membro cria ajuste da organizacao" on public.tax_parameters
  for insert to authenticated with check (organization_id is not null and public.is_member(organization_id) and is_editable_by_user);
create policy "membro edita ajuste editavel" on public.tax_parameters
  for update to authenticated
  using (organization_id is not null and public.is_member(organization_id) and is_editable_by_user)
  with check (organization_id is not null and public.is_member(organization_id));
create policy "membro exclui ajuste" on public.tax_parameters
  for delete to authenticated using (organization_id is not null and public.is_member(organization_id));

-- scenarios (via empresa → organização)
create policy "membro le cenarios" on public.scenarios
  for select to authenticated using (exists (select 1 from public.companies c where c.id = company_id and public.is_member(c.organization_id)));
create policy "membro cria cenarios" on public.scenarios
  for insert to authenticated with check (exists (select 1 from public.companies c where c.id = company_id and public.is_member(c.organization_id)));
create policy "membro edita cenarios" on public.scenarios
  for update to authenticated
  using (exists (select 1 from public.companies c where c.id = company_id and public.is_member(c.organization_id)))
  with check (exists (select 1 from public.companies c where c.id = company_id and public.is_member(c.organization_id)));
create policy "membro exclui cenarios" on public.scenarios
  for delete to authenticated using (exists (select 1 from public.companies c where c.id = company_id and public.is_member(c.organization_id)));

-- checkout_orders: usuário só lê; escrita exclusiva do servidor (chave secreta ignora RLS)
create policy "membro le pedidos" on public.checkout_orders
  for select to authenticated using (public.is_member(organization_id));

-- Nenhuma política para o papel anon: visitante não lê nem grava dados.

-- ---------- Storage: logos do white-label ----------
insert into storage.buckets (id, name, public) values ('logos', 'logos', true)
on conflict (id) do nothing;

create policy "admin pro envia logo" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'logos'
    and public.is_org_admin(((storage.foldername(name))[1])::uuid)
    and public.org_has_tier(((storage.foldername(name))[1])::uuid, 'pro')
  );
create policy "admin pro troca logo" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and public.is_org_admin(((storage.foldername(name))[1])::uuid));
create policy "admin pro apaga logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and public.is_org_admin(((storage.foldername(name))[1])::uuid));
