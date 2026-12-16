-- Parâmetros GLOBAIS padrão (organization_id nulo). Valores de referência para simulação,
-- editáveis por organização. CBS 2027–2028 = 10,5% − 0,1 p.p.; IBS 2029–2032 = 10/20/30/40% de 16%.
insert into public.tax_parameters (organization_id, year, cbs_ref_rate, ibs_ref_rate, is_rate, is_editable_by_user) values
  (null, 2026, 0.9, 0.1, 0, true),
  (null, 2027, 10.4, 0.1, 0, true),
  (null, 2028, 10.4, 0.1, 0, true),
  (null, 2029, 10.5, 1.6, 0, true),
  (null, 2030, 10.5, 3.2, 0, true),
  (null, 2031, 10.5, 4.8, 0, true),
  (null, 2032, 10.5, 6.4, 0, true),
  (null, 2033, 10.5, 16.0, 0, true);

-- A carteira de demonstração (empresas fictícias) fica no front-end (lib/companies.ts)
-- e não é gravada no banco, para não misturar dados de teste com dados de clientes.
