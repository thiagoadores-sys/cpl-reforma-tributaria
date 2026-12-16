# CPL Soluções Empresariais — Simulador da Reforma Tributária

Plataforma SaaS para simular a Reforma Tributária do Consumo (EC 132/2023, LC 214/2025 e Decreto nº 13.194/2026) de 2026 a 2033.
Atende **empresas/MEIs/PMEs** (venda direta) e **escritórios contábeis** (multi-CNPJ, importação em lote e white-label) na mesma base de código.

- **Cliente:** CPL Soluções Empresariais
- **Tipo:** aplicação web SaaS (landing + simulador + carteira + checkout + relatório)
- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS 4 + Supabase + Vercel

## Premissas assumidas

1. **Marca:** o nome "TaxIntel" do briefing foi substituído pela marca **CPL Soluções Empresariais**. A paleta preto/laranja deu lugar às cores do logo: navy `#0B2545`, turquesa `#2DD4BF`, cinza-azulado `#9FB3C8` e branco, mantendo o modo escuro.
2. **Preços** (definidos pela CPL, por mês no ciclo mensal): Básico R$ 79,90, Intermediária R$ 210,00 e PRO R$ 570,00. O plano anual tem 15% de desconto em todos os planos (`lib/plans.ts`).
3. **IBS de referência 16%**, para somar 26,5% com a CBS de 10,5%. Todas as alíquotas são editáveis na tela.
4. **Regime atual:** ICMS, ISS, IPI e alíquota média do DAS são **médias estimadas por setor** (`SETORES` em `lib/taxEngine.ts`) e podem ser ajustadas na tela.
5. **Escopo do cálculo:** só tributos sobre consumo. IRPJ, CSLL e encargos sobre folha ficam de fora.
6. **Pagamentos simulados:** o PIX (BR Code com CRC válido, chave fictícia), o boleto (banco fictício 999, dígitos verificadores válidos) e os cartões são só para demonstração. A cobrança real depende de um gateway (ver Pendências).
7. **Acesso:** a simulação com dados reais, a importação, a carteira e o relatório são **exclusivos de quem tem login e assinatura ativa**. Visitantes e contas sem assinatura veem só a **demonstração** em `/simulador`: três empresas fictícias e genéricas (comércio, indústria e serviços no Simples), com os campos travados e chamadas para assinar.
   - Sem as variáveis do Supabase (ambiente de teste), o login comum entra sem assinatura. Contas de teste: `pro@cpl.teste`, `intermediaria@cpl.teste` e `basico@cpl.teste`, todas com a senha `Cplreforma@2027` (ou o botão "Entrar como assinante de teste (PRO)"); o checkout também ativa a assinatura simulada. No banco publicado existem as mesmas três contas, com a mesma senha e assinatura ativa (criadas direto no Supabase; apagar ou trocar a senha antes de abrir ao público).
   - Regra de senha no cadastro: mínimo de 8 caracteres, com número, letra maiúscula, letra minúscula e caractere especial. Configurar a mesma regra no Supabase (Authentication → Sign In / Providers → Email → Minimum password length = 8 e Password requirements = letras maiúsculas, minúsculas, números e símbolos), para valer também fora do formulário.
   - Com o Supabase, login e status da assinatura vêm só do banco: o que estiver salvo no navegador é descartado.
8. **Importação em lote:** recebe **CSV**. O modelo `.xlsx` serve para preencher (com listas de validação) e é salvo como CSV UTF-8 antes do envio.
9. **Nomes das tabelas** em inglês, como no briefing (a regra padrão do projeto usa português).

## Como rodar localmente

```bash
npm install
cp .env.example .env.local   # deixe vazio para o modo demonstração
npm run dev                  # http://localhost:3000
npm run test:engine          # testes do motor de cálculo
npm run test:documentos      # importação por PDF/ZIP e Excel
npm run planilha             # regenera public/planilha-base-cpl.(xlsx|csv) — requer python3 + openpyxl
```

## Importação de dados

Disponível só para assinantes ativos. Há duas formas, e as duas passam por conferência antes de entrar.

**1. Documentos em PDF (ZIP com uma pasta por empresa, ou PDFs soltos)** — `components/ImportarDocumentos.tsx`
- Reconhece o **Extrato do Simples (PGDAS-D)**, a **DRE** e o **balancete** em PDF gerado pelo sistema (`lib/documentos/extracao.ts`).
- Lê: CNPJ, razão social, regime, faturamento (RBT12 no Simples), compras (ou custo das vendas, sinalizado como estimativa), margem líquida e a **alíquota efetiva real do DAS**, que substitui a média do setor no cálculo.
- Setor e perfil de venda não constam nesses documentos: a pessoa escolhe na revisão. Cada valor mostra o documento e o rótulo de onde veio.
- PDF escaneado (sem texto) é detectado e fica pendente para digitação; OCR não está incluído.
- **Privacidade:** os PDFs são lidos no navegador (pdf.js + JSZip) e **não são enviados nem guardados**; só os números confirmados vão para o banco (`data_source = 'documentos'`).
- Exemplo fictício para testes: `public/exemplos/documentos-exemplo.zip` (`npm run pdfs-exemplo` regenera).
- **Calibração:** os padrões de texto foram feitos com layouts fictícios. Antes de lançar, teste com PDFs reais (anonimizados) de cada sistema contábil usado pelos clientes e ajuste os rótulos em `extracao.ts`.

**Documentos que faltam**
- Cada cliente recebe um status: **Pronta**, **Dados incompletos** (importa, mas usa estimativa onde faltou documento), **Pendente** (falta CNPJ, regime ou faturamento: só entra depois de preenchido) ou **Sem documentos** (pasta do ZIP vazia — não some da lista).
- A revisão gera uma **mensagem pronta** por cliente pedindo exatamente os documentos que faltam (copiar uma ou todas).
- Na carteira, clientes com dados incompletos ganham o selo "Dados incompletos" e aparecem em **Documentos pendentes**, com as mensagens.
- No simulador, o aviso **"Valores estimados — faltam documentos"** lista o que está estimado; some quando o dado é informado à mão ou o documento é importado. As pendências ficam salvas em `companies.missing_documents`.

**Google Drive**: a opção de escolher arquivos no Google Drive foi retirada a pedido da CPL. Os documentos são enviados do computador (PDF ou ZIP).

**2. Planilha Base (Excel .xlsx ou CSV)** — lida direto, sem precisar salvar como CSV.

**Tempos medidos** (navegador Chromium, documentos de exemplo; `npm run test:documentos`):

| Entrada | Volume | Tempo |
|---|---|---|
| Excel (.xlsx) | 1.000 empresas | ~0,2 s |
| CSV | 1.000 empresas | < 0,01 s |
| PDFs (ZIP) | 4 empresas · 6 PDFs | ~0,15 s |
| PDFs (ZIP) | 100 empresas · 206 PDFs · 406 páginas | ~1–1,4 s |

PDFs reais costumam ser mais pesados (fontes embutidas, tabelas, logos): estime de 10 a 100 ms por página. PDF escaneado exigiria OCR, de vários segundos por página.

## Banco de dados (Supabase)

```bash
supabase init                         # gera supabase/config.toml
supabase start                        # banco local (Docker)
supabase db reset                     # aplica migrations + seed
supabase link --project-ref <ref>
supabase db push
supabase gen types typescript --linked > lib/database.types.ts
```

**Quem vê o quê (RLS):**
- Cada usuário vê só a(s) organização(ões) da(s) qual(is) é membro, junto com as empresas, cenários, branding e pedidos delas.
- **Plano, ciclo e status da assinatura** só mudam pelo servidor (webhook do gateway com a chave secreta), nunca pelo navegador.
- **Básico/Intermediária:** 1 empresa. **PRO ativo:** carteira ilimitada, white-label e convite de membros.
- O visitante anônimo não lê nem grava nada.
- Os dados de cartão **nunca** são armazenados.

## Estrutura

```
app/                 páginas: / · /simulador · /carteira · /checkout · /relatorio · legais · sitemap/robots
components/          Header (Entrar no topo direito), LoginModal, PricingTable, Bloqueado (gatilho de upgrade),
                     Grafico, Carteira, Relatorio, checkout/, simulador/
lib/taxEngine.ts     motor de cálculo 2026–2033, cenários "E se?", Simples Híbrido, split payment, markup
lib/planilha.ts      Planilha Base: geração CSV, leitura e validação linha a linha
lib/validators.ts    CPF/CNPJ, Luhn, validade, CVV, CEP, e-mail, senha
lib/pagamentos.ts    PIX/boleto simulados
lib/store.tsx        estado global (Context + localStorage / Supabase)
supabase/            migration multi-tenant com RLS + seed de parâmetros
docs/ARQUITETURA.md  telas, estado global e fórmulas
```

## Deploy

Siga a skill **deploy-github-vercel-supabase**: repositório no GitHub, projeto no Supabase, variáveis na Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY`), domínio e checklist de go-live.

## Pendências do cliente

- [ ] `[INSERIR CNPJ DA CPL]`, `[INSERIR NOME E CRC]` do responsável técnico, `[INSERIR E-MAIL / WHATSAPP]` (rodapé)
- [ ] Depoimentos reais (com autorização por escrito): preencher a lista `DEPOIMENTOS` em `app/page.tsx`; a seção "Quem já usa" só aparece quando houver ao menos um
- [ ] Dados do controlador e do DPO na Política de Privacidade; revisão jurídica dos Termos de Uso
- [ ] Escolher o gateway de pagamento (Mercado Pago, Pagar.me, Asaas, Stripe…) e implementar o webhook que ativa a assinatura
- [ ] Validar com o time técnico da CPL as premissas setoriais (ICMS/ISS/IPI/DAS) e as fatias de PIS/Cofins e ICMS/ISS dentro do DAS
- [ ] Logo em SVG (hoje em PNG) para nitidez máxima

## Área do sistema (assinante logado)

- **Moldura de sistema**: barra lateral (Carteira · Simulador · Relatórios · Marca do relatório · Perfil · Login e senha · Assinatura · Forma de pagamento · Sair) e barra superior com o menu da conta. Visitantes continuam vendo o site de vendas.
- **Ficha do cliente** (`/carteira/cliente?id=`, PRO): envio de XML de NF-e, NFC-e e NFS-e nacional (soltos ou em ZIP), com cancelamentos e devoluções; faturamento e compras mês a mês, maiores clientes e fornecedores, tributos destacados e botão "Atualizar dados do cliente" (faturamento, compras e % de fornecedores fora do Simples pelo CRT). O XML não é guardado: só o resumo na tabela `invoices`. Notas fictícias para teste: `public/exemplos/notas-exemplo.zip` (`npm run notas-exemplo`; teste: `npm run test:notas`).
- **Relatório**: escolha do cliente da carteira, do ano e do cenário.
- **Minha conta** (`/conta`): perfil; e-mail e senha (confirma a senha atual; e-mail novo recebe link de confirmação); marca do relatório (upload da logo no Storage `logos/<org>/`, cores e rodapé, PRO); pedidos de troca de plano e cancelamento (tabela `subscription_requests`, atendidos pela CPL até o gateway ser integrado); forma de pagamento (tabela `payment_methods`, sem política de exclusão: só troca; guarda bandeira, final e validade, nunca o número nem o CVV).
- Supabase → Authentication: ativar também **Leaked password protection** (bloqueia senhas vazadas).

## Aba "Importar arquivos" (`/importar`)

- Mostra os **documentos necessários por regime** (MEI: DASN-SIMEI + DRE; Simples: PGDAS-D + DRE; Presumido: DRE; Real: DRE + balancete) e os formatos aceitos.
- PRO: importação de clientes (documentos ou Planilha Base) e envio de **notas fiscais por cliente**. Intermediária: importação da própria empresa. Básico: a aba não aparece.
- **CNAE principal** lido nos documentos sugere setor e perfil de venda (a pessoa confirma na revisão).
- **Documentos escaneados e fotos** (PDF de imagem, JPG, PNG, WEBP): lidos por OCR no navegador com Tesseract.js 5.1.1 carregado do jsDelivr (motor e idioma português ficam em cache). Valores lidos por OCR entram com confiança menor e aviso "confira". Se o OCR não carregar (sem internet), o documento aparece como ilegível e entra na lista de pendências.
- Pacote de teste com documentação completa: `public/exemplos/empresas-exemplo-completas.zip` (10 empresas: 4 regimes e 8 setores; `npm run empresas-exemplo`). Os testes (`npm run test:documentos`) usam o Tesseract de linha de comando quando instalado para validar a leitura de escaneados.

## Teste grátis e pagamento (Asaas)

- Cadastro começa com **7 dias grátis sem cartão** no plano escolhido (`organizations.subscription_status = 'teste'`, `trial_ends_at`). O RLS libera os recursos durante o teste (`org_has_tier`).
- Pagamento: **Minha conta → Assinatura → Assinar** chama `POST /api/pagamentos/assinar`, que cria cliente e assinatura no Asaas (`billingType: UNDEFINED`: PIX, boleto ou cartão escolhidos na página segura do Asaas) e redireciona para o link da cobrança. O site nunca recebe dados de cartão.
- Confirmação: o Asaas chama `POST /api/pagamentos/webhook` (eventos PAYMENT_CONFIRMED/RECEIVED → ativa; PAYMENT_OVERDUE → inadimplente; SUBSCRIPTION_DELETED → cancelada).
- Variáveis na Vercel (só servidor, nunca `NEXT_PUBLIC_`): `ASAAS_API_KEY`, `ASAAS_AMBIENTE` (`sandbox` ou `producao`), `ASAAS_WEBHOOK_TOKEN`, `SUPABASE_SECRET_KEY`.
- No painel do Asaas: Integrações → Webhooks → URL `https://<site>/api/pagamentos/webhook`, token = `ASAAS_WEBHOOK_TOKEN`, eventos de cobrança e assinatura.
- **Não testado com uma conta Asaas real** (sem chaves neste ambiente): testar no sandbox antes de ligar em produção.

## Formação de preço

O markup do simulador separa tributos **por dentro** (ICMS, ISS, PIS/Cofins, DAS; alíquotas cheias) e **por fora** (CBS, IBS e Imposto Seletivo, a partir de 2027) e mostra o preço final ao cliente, os tributos no preço e o custo efetivo para o cliente empresa (preço − crédito).

## Conferência com a calculadora oficial

- O motor exclui da base de CBS/IBS o ICMS e o ISS que ainda restam na transição (e PIS/Cofins em 2026), como a Calculadora de Tributos da Receita.
- No simulador, "Conferência com a calculadora oficial da Receita" envia uma venda de exemplo (sem dados do cliente) para `POST /calculadora/base-calculo/cbs-ibs-mercadorias` pela rota `POST /api/conferencia-oficial` e compara a base de cálculo.
- Padrão: API pública do piloto (`https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api`). Para usar a versão offline (código aberto da Receita, em Docker) num servidor próprio, defina `RFB_CALCULADORA_URL` (ex.: `http://servidor:8080/api`).
- **Não testado contra a API real** neste ambiente (sem internet): validar no primeiro uso; se a resposta não trouxer a base, ajustar `acharBase` conforme a documentação da versão.

## Relatório

Documento de diagnóstico em 8 seções (sumário executivo gerado pelos números, perfil do cliente, evolução da carga, comparação de regimes, preço e margem, split payment, pontos de atenção e próximos passos, premissas), capa com a marca do escritório e campos de assinatura. Imprime em A4 com as cores da marca.
