-- Dados lidos de documentos (DRE e Extrato do Simples) na importação por PDF.
-- Os PDFs são lidos no navegador e NÃO são armazenados; só os números confirmados pela pessoa.
alter table public.companies
  add column net_margin_pct numeric(6,2) check (net_margin_pct between -100 and 100),
  add column simples_effective_rate numeric(6,3) check (simples_effective_rate between 0 and 100),
  add column data_source text not null default 'manual' check (data_source in ('manual', 'planilha', 'documentos')),
  add column missing_documents jsonb not null default '[]'::jsonb;

comment on column public.companies.net_margin_pct is 'Margem líquida (%) lida da DRE: lucro líquido ÷ receita líquida';
comment on column public.companies.simples_effective_rate is 'Alíquota efetiva do DAS (%) lida do Extrato do Simples: débito ÷ receita do período';
comment on column public.companies.missing_documents is 'Dados que não vieram dos documentos e qual documento resolveria: [{chave, dado, documento}]';
