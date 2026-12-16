# Arquitetura — Simulador da Reforma Tributária (CPL)

## 1. Telas

| Rota | Conteúdo | Plano mínimo |
|---|---|---|
| `/` | Landing: proposta de valor, públicos, cronograma, prova social, planos (mensal/anual), CTA | — |
| `/simulador` (visitante ou conta sem assinatura) | **Demonstração**: 3 empresas fictícias, dados travados, anos, cenários, faturamento líquido e curva; sem importação | — |
| `/simulador` (assinante) | Dados da própria empresa, seletor de ano 2026–2033, KPIs, alertas, tendência, slider "E se?" de alíquota | Básico |
| | Créditos de entrada, curva ano a ano, cenários Base/Estresse/Otimista, margem × repasse, markup, importação da empresa | Intermediária |
| | Seletor da carteira, regimes diferenciados/reduções, Imposto Seletivo, Simples Híbrido, split payment | PRO |
| `/carteira` | Só assinantes. Carteira multi-CNPJ (demo carregada), busca e filtros, importação em lote com validação linha a linha | PRO |
| `/checkout?plano=&ciclo=` | Cadastro + PIX, crédito, débito e boleto + resumo do pedido | — |
| `/relatorio` | Só assinantes. Resumo executivo para PDF (impressão); white-label (logo, cores, rodapé) | Básico / PRO |
| Modal "Entrar" | Fica no topo direito do cabeçalho, em todas as páginas | — |

Quando o plano não cobre um recurso, o componente `Bloqueado` mostra o recurso borrado, com um CTA de upgrade que abre o checkout já com o plano certo.

## 2. Estado global (`lib/store.tsx`)

`AppProvider` (React Context) guarda: usuário, assinatura, organização, `tierDemo`, parâmetros (`TaxParams`), carteira (`Empresa[]`), empresa selecionada, entrada da simulação (`EmpresaInput`), cenário, ano e branding.

- **Acesso** = login + assinatura ativa (`assinante`). Sem isso, a interface mostra só a demonstração com empresas fictícias (`lib/demo.ts`); os dados de verdade continuam protegidos pelo RLS no banco.
- **Persistência:** `localStorage` (modo demonstração) ou Supabase (organização, empresas e branding, protegidos por RLS).
- Os dados de cartão ficam só no estado local do componente de checkout e nunca são persistidos.

## 3. Motor de cálculo (`lib/taxEngine.ts`)

Todas as taxas estão em % e são editáveis.

**Cronograma (`aliquotasDoAno`):**

| Ano | CBS | IBS | PIS/Cofins | IPI | ICMS/ISS |
|---|---|---|---|---|---|
| 2026 | 0,9% teste | 0,1% teste | mantidos | mantido | 100% |
| 2027–28 | ref − 0,1 p.p. (10,4%) | 0,1% | extintos | zero (exceto ZFM) | 100% |
| 2029–32 | ref (10,5%) | 10/20/30/40% da ref | — | — | 90/80/70/60% |
| 2033 | ref | ref (16%) | — | — | extintos |

Em 2026, o teste é compensável, o que dá efeito líquido zero; isso não se aplica ao Simples Nacional.

**Fórmulas (regime regular):**
- Débito de saída = Faturamento × (CBS + IBS do ano) × (1 − redução setorial)
- Crédito de entrada = Compras elegíveis × (CBS + IBS) × % fornecedores com crédito × (1 − perdas)
- Carga líquida = Débito − Crédito + tributos remanescentes do ano + IS. Saldo negativo vira **saldo credor**.
- Δ = Carga do ano − carga do regime atual
- Repasse = Δ × % repasse
- Impacto na margem = −Δ × (1 − % repasse)
- Split payment: capital de giro = débito mensal × (prazo médio / 30); custo = capital × custo de capital

**Simples Nacional:**
- **Tradicional:** o DAS fica estável. O cliente B2B só credita a parcela de CBS/IBS embutida no DAS.
- **Híbrido (a partir de 2027):** DAS × (1 − fatia PIS/Cofins − fatia ICMS/ISS × fase do IBS) + CBS/IBS por fora, com débito e crédito. Nesse caso, o crédito vai integral para o cliente.
- **Alerta do Decreto nº 13.194/2026:** com Simples Híbrido + ressarcimento em dinheiro no ano corrente ou anterior, a empresa fica sem poder voltar ao DAS até o fim do ano seguinte.

**Cenários:**
- **Estresse:** +15 p.p. de perdas, −20 p.p. de fornecedores com crédito, IBS +1 p.p., −20 p.p. de repasse.
- **Otimista:** sentido inverso.
- **Slider livre:** altera a alíquota combinada mantendo a proporção entre CBS e IBS.

**Markup:** Markup = 100 / (100 − despesas% − margem% − carga%).

## 4. Banco (`supabase/migrations`)

Tabelas:
- `organizations` (tenant)
- `organization_members`
- `profiles`
- `branding_configs`
- `companies`
- `tax_parameters` (global + ajuste por organização)
- `scenarios`
- `checkout_orders`

Funções `security definer`: `is_member`, `is_org_admin`, `org_has_tier` e `can_add_company`.

Triggers:
- **Cadastro:** cria o perfil, a organização com status pendente e o vínculo de owner.
- **Proteção:** impede que plano e cobrança sejam alterados pelo navegador.

## 5. Importação por documentos

`lib/documentos/leitores.ts` abre ZIP/PDF/XLSX no navegador (pdf.js e JSZip injetados; um worker do pdf.js compartilhado e 4 PDFs lidos em paralelo). `lib/documentos/extracao.ts` classifica cada PDF (PGDAS-D, DRE, balancete), extrai os campos com origem e confiança e consolida por pasta do ZIP (uma empresa por pasta; sem pasta, agrupa por CNPJ). Prioridade entre documentos: confiança do campo → tipo (PGDAS-D > DRE > balancete) → período mais recente. A tela de revisão (`components/ImportarDocumentos.tsx`) só libera empresas sem pendências (CNPJ válido, razão social, regime, setor, perfil e faturamento).
