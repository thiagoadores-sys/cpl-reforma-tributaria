/**
 * Motor de cálculo — Reforma Tributária do Consumo (EC 132/2023, LC 214/2025)
 * CPL Soluções Empresariais
 *
 * IMPORTANTE: é um SIMULADOR. Todas as alíquotas são parâmetros editáveis e as
 * premissas do regime atual (ICMS, ISS, IPI, DAS) são estimativas por setor.
 * O escopo são os tributos sobre consumo (PIS/Cofins, IPI, ICMS, ISS, CBS, IBS e IS);
 * IRPJ/CSLL e encargos sobre folha ficam fora do cálculo.
 *
 * Todas as taxas no motor estão em PERCENTUAL (ex.: 10.5 = 10,5%).
 */

export const ANOS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033] as const
export type Ano = (typeof ANOS)[number]

export type Regime = 'mei' | 'simples' | 'presumido' | 'real'
export type Perfil = 'b2b' | 'b2c' | 'misto'
export type Setor =
  | 'comercio'
  | 'industria'
  | 'servicos'
  | 'tecnologia'
  | 'saude'
  | 'educacao'
  | 'construcao'
  | 'agro'
/** Redução de alíquota de regimes diferenciados (LC 214/2025): 0, 30%, 60% ou alíquota zero */
export type Reducao = 0 | 30 | 60 | 100

export const REGIMES: Record<Regime, string> = {
  mei: 'MEI',
  simples: 'Simples Nacional',
  presumido: 'Lucro Presumido',
  real: 'Lucro Real',
}

export const PERFIS: Record<Perfil, string> = { b2b: 'B2B', b2c: 'B2C', misto: 'Misto' }

export const REDUCOES: { valor: Reducao; rotulo: string }[] = [
  { valor: 0, rotulo: 'Alíquota padrão' },
  { valor: 30, rotulo: 'Redução de 30% (profissões regulamentadas)' },
  { valor: 60, rotulo: 'Redução de 60% (saúde, educação, agro etc.)' },
  { valor: 100, rotulo: 'Alíquota zero (cesta básica e casos previstos)' },
]

/** Premissas ESTIMADAS do regime atual por setor (editáveis na tela de parâmetros avançados). */
export interface PremissaSetor {
  rotulo: string
  icms: number // alíquota média efetiva de ICMS sobre a receita (%)
  iss: number // ISS (%)
  ipi: number // IPI (%)
  das: number // alíquota efetiva média do Simples Nacional (%)
  reducaoSugerida: Reducao
}

export const SETORES: Record<Setor, PremissaSetor> = {
  comercio: { rotulo: 'Comércio', icms: 18, iss: 0, ipi: 0, das: 7, reducaoSugerida: 0 },
  industria: { rotulo: 'Indústria', icms: 18, iss: 0, ipi: 5, das: 8.5, reducaoSugerida: 0 },
  servicos: { rotulo: 'Serviços em geral', icms: 0, iss: 5, ipi: 0, das: 13.5, reducaoSugerida: 0 },
  tecnologia: { rotulo: 'Tecnologia / Software', icms: 0, iss: 3, ipi: 0, das: 12, reducaoSugerida: 0 },
  saude: { rotulo: 'Saúde', icms: 0, iss: 3, ipi: 0, das: 13, reducaoSugerida: 60 },
  educacao: { rotulo: 'Educação', icms: 0, iss: 3, ipi: 0, das: 11, reducaoSugerida: 60 },
  construcao: { rotulo: 'Construção civil', icms: 0, iss: 4, ipi: 0, das: 10, reducaoSugerida: 0 },
  agro: { rotulo: 'Agronegócio', icms: 12, iss: 0, ipi: 0, das: 7, reducaoSugerida: 60 },
}

/** Parâmetros de referência — espelham a tabela `tax_parameters`. Tudo editável. */
export interface TaxParams {
  cbsRef: number // CBS de referência plena (padrão 10,5%)
  ibsRef: number // IBS de referência pleno (padrão 16,0%)
  isRef: number // Imposto Seletivo, só quando aplicável
  tetoCombinado: number // referência/alerta CBS+IBS (26,5%)
  cbsTeste2026: number // 0,9%
  ibsTeste2026: number // 0,1%
  ibsTransicao2728: number // 0,1%
  ajusteCbs2728: number // redução transitória da CBS em 2027–2028 (0,1 p.p.)
  pisCofinsPresumido: number // 3,65% (cumulativo)
  pisCofinsReal: number // 9,25% (não cumulativo)
  partePisCofinsNoDas: number // fatia do DAS que corresponde a PIS/Cofins (fração 0–1)
  parteIcmsIssNoDas: number // fatia do DAS que corresponde a ICMS/ISS (fração 0–1)
  meiDasAnual: number // valor fixo anual estimado do DAS-MEI (R$)
  /** Ajustes livres por ano (sobrepõem o cronograma calculado) */
  porAno: Partial<Record<Ano, { cbs?: number; ibs?: number }>>
}

export const PARAMS_PADRAO: TaxParams = {
  cbsRef: 10.5,
  ibsRef: 16.0,
  isRef: 0,
  tetoCombinado: 26.5,
  cbsTeste2026: 0.9,
  ibsTeste2026: 0.1,
  ibsTransicao2728: 0.1,
  ajusteCbs2728: 0.1,
  pisCofinsPresumido: 3.65,
  pisCofinsReal: 9.25,
  partePisCofinsNoDas: 0.15,
  parteIcmsIssNoDas: 0.3,
  meiDasAnual: 972, // [CONFIRMAR] ~ R$ 81/mês
  porAno: {},
}

/** Fração do ICMS/ISS mantida em cada ano (EC 132/2023). */
const FATOR_ICMS_ISS: Record<Ano, number> = {
  2026: 1, 2027: 1, 2028: 1, 2029: 0.9, 2030: 0.8, 2031: 0.7, 2032: 0.6, 2033: 0,
}
/** Fração do IBS de referência cobrada em cada ano (conforme o briefing). */
const FASE_IBS: Record<Ano, number> = {
  2026: 0, 2027: 0, 2028: 0, 2029: 0.1, 2030: 0.2, 2031: 0.3, 2032: 0.4, 2033: 1,
}

export interface AliquotasAno {
  ano: Ano
  cbs: number
  ibs: number
  fatorIcmsIss: number
  faseIbs: number // 0–1, usado para a parcela do DAS no Simples Híbrido
  pisCofinsAtivo: boolean
  ipiAtivo: boolean
  anoTeste: boolean
  descricao: string
}

export function aliquotasDoAno(p: TaxParams, ano: Ano): AliquotasAno {
  let cbs: number
  let ibs: number
  let descricao: string
  if (ano === 2026) {
    cbs = p.cbsTeste2026
    ibs = p.ibsTeste2026
    descricao = 'Ano de teste: CBS 0,9% e IBS 0,1% compensáveis com PIS/Cofins; tributos atuais mantidos.'
  } else if (ano <= 2028) {
    cbs = p.cbsRef - p.ajusteCbs2728
    ibs = p.ibsTransicao2728
    descricao = 'CBS substitui PIS/Cofins; IPI zerado (ressalvada a ZFM); IBS 0,1%; ICMS/ISS integrais.'
  } else if (ano <= 2032) {
    cbs = p.cbsRef
    ibs = p.ibsRef * FASE_IBS[ano]
    descricao = `ICMS/ISS em ${Math.round(FATOR_ICMS_ISS[ano] * 100)}%; IBS em ${Math.round(FASE_IBS[ano] * 100)}% da referência.`
  } else {
    cbs = p.cbsRef
    ibs = p.ibsRef
    descricao = 'ICMS e ISS extintos; CBS e IBS plenos.'
  }
  const ajuste = p.porAno[ano]
  if (ajuste?.cbs !== undefined) cbs = ajuste.cbs
  if (ajuste?.ibs !== undefined) ibs = ajuste.ibs
  return {
    ano,
    cbs: arred(cbs, 4),
    ibs: arred(ibs, 4),
    fatorIcmsIss: FATOR_ICMS_ISS[ano],
    faseIbs: ano >= 2027 && ano <= 2028 ? 0 : FASE_IBS[ano],
    pisCofinsAtivo: ano === 2026,
    ipiAtivo: ano === 2026,
    anoTeste: ano === 2026,
    descricao,
  }
}

/** Dados de uma empresa simulada (espelha a tabela `companies` + cenário). */
export interface EmpresaInput {
  regime: Regime
  setor: Setor
  perfil: Perfil
  faturamento: number // R$/ano
  compras: number // compras/insumos elegíveis a crédito, R$/ano
  pctFornecedoresCredito: number // % de fornecedores que geram crédito aproveitável
  perdaCreditoPct: number // perdas na cadeia (inadimplência do fornecedor, glosas etc.)
  pctRepasse: number // % do aumento de carga repassado ao preço
  margemAtualPct: number // margem líquida atual (%)
  simplesHibrido: boolean
  ressarcimentoRecente: boolean
  reducao: Reducao
  /** Redução média ponderada (%) calculada pelos produtos (NCM) das notas; quando existe, substitui `reducao` */
  reducaoMedia?: number
  isAplicavel: boolean
  splitPayment: boolean
  prazoMedioDias: number // prazo médio entre recebimento e recolhimento hoje
  custoCapitalPct: number // custo de oportunidade anual (%)
  /** Sobrepõe as premissas do setor (ICMS, ISS, IPI, DAS) */
  premissas?: Partial<Omit<PremissaSetor, 'rotulo' | 'reducaoSugerida'>>
}

export const EMPRESA_PADRAO: EmpresaInput = {
  regime: 'presumido',
  setor: 'comercio',
  perfil: 'b2b',
  faturamento: 4_800_000,
  compras: 2_600_000,
  pctFornecedoresCredito: 70,
  perdaCreditoPct: 5,
  pctRepasse: 50,
  margemAtualPct: 10,
  simplesHibrido: false,
  ressarcimentoRecente: false,
  reducao: 0,
  isAplicavel: false,
  splitPayment: true,
  prazoMedioDias: 30,
  custoCapitalPct: 12,
}

export interface Componentes {
  pisCofins: number
  ipi: number
  icms: number
  iss: number
  das: number
  cbs: number
  ibs: number
  is: number
}

export interface ResultadoAno {
  ano: Ano
  aliquotas: AliquotasAno
  debito: number // débito de saída CBS/IBS
  credito: number // crédito de entrada CBS/IBS
  cbsIbsLiquido: number // pode ser negativo (saldo credor)
  componentes: Componentes
  cargaTotal: number
  cargaPct: number // % sobre o faturamento
  cargaAtual: number // regime vigente antes da reforma
  delta: number // cargaTotal - cargaAtual
  receitaRepasse: number // parte do aumento repassada ao preço
  impactoMargem: number // parte absorvida (negativo = perda)
  novaMargemPct: number
  creditoTransferidoCliente: number // crédito que o cliente B2B aproveita
  splitCapitalGiro: number // necessidade adicional de capital de giro
  splitCustoAnual: number // custo financeiro anual dessa necessidade
  saldoCredor: number
  /** Faturamento (+ repasse ao preço) − carga total do ano */
  faturamentoLiquido: number
  faturamentoLiquidoAtual: number // faturamento − carga do regime atual
}

export interface ResultadoSimulacao {
  anos: ResultadoAno[]
  cargaAtual: Componentes & { total: number; pct: number; faturamentoLiquido: number }
  alertas: Alerta[]
}

export interface Alerta {
  tipo: 'info' | 'aviso' | 'critico'
  titulo: string
  texto: string
}

const zero = (): Componentes => ({ pisCofins: 0, ipi: 0, icms: 0, iss: 0, das: 0, cbs: 0, ibs: 0, is: 0 })
const soma = (c: Componentes) => c.pisCofins + c.ipi + c.icms + c.iss + c.das + c.cbs + c.ibs + c.is
const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v))
export function arred(v: number, casas = 2) {
  const f = 10 ** casas
  return Math.round(v * f) / f
}

function premissasDe(e: EmpresaInput) {
  return { ...SETORES[e.setor], ...e.premissas }
}

/** Carga sobre consumo no regime vigente (antes da reforma). */
export function cargaRegimeAtual(e: EmpresaInput, p: TaxParams): Componentes {
  const s = premissasDe(e)
  const c = zero()
  const aprov = clamp(e.pctFornecedoresCredito) / 100
  if (e.regime === 'mei') {
    c.das = p.meiDasAnual
    return c
  }
  if (e.regime === 'simples') {
    c.das = e.faturamento * (s.das / 100)
    return c
  }
  if (e.regime === 'presumido') {
    c.pisCofins = e.faturamento * (p.pisCofinsPresumido / 100)
  } else {
    c.pisCofins = Math.max(0, (e.faturamento - e.compras * aprov) * (p.pisCofinsReal / 100))
  }
  // ICMS e IPI não cumulativos: crédito sobre compras; ISS cumulativo
  c.icms = Math.max(0, (e.faturamento - e.compras) * (s.icms / 100))
  c.ipi = Math.max(0, (e.faturamento - e.compras) * (s.ipi / 100))
  c.iss = e.faturamento * (s.iss / 100)
  return c
}

/** Simula um ano da transição. */
export function simularAno(e: EmpresaInput, p: TaxParams, ano: Ano, atual?: Componentes): ResultadoAno {
  const a = aliquotasDoAno(p, ano)
  const base = atual ?? cargaRegimeAtual(e, p)
  const s = premissasDe(e)
  const c = zero()
  const fatorReducao = 1 - clamp(e.reducaoMedia ?? e.reducao) / 100
  const aprov = (clamp(e.pctFornecedoresCredito) / 100) * (1 - clamp(e.perdaCreditoPct) / 100)
  const taxaPlena = (a.cbs + a.ibs) / 100

  let debito = 0
  let credito = 0
  let creditoCliente = 0

  // Imposto Seletivo: só quando o produto/segmento se enquadra, a partir de 2027
  if (e.isAplicavel && ano >= 2027) c.is = e.faturamento * (p.isRef / 100)

  if (e.regime === 'mei') {
    // MEI recolhe valores fixos no DAS-MEI; a reforma mantém a sistemática simplificada
    c.das = p.meiDasAnual
  } else if (e.regime === 'simples') {
    const hibridoAtivo = e.simplesHibrido && ano >= 2027
    const parteCbsIbsNoDas = ano >= 2027 ? p.partePisCofinsNoDas + p.parteIcmsIssNoDas * a.faseIbs : 0
    if (hibridoAtivo) {
      // CBS/IBS saem do DAS e passam ao regime regular (com débito e crédito)
      c.das = e.faturamento * (s.das / 100) * (1 - parteCbsIbsNoDas)
      debito = e.faturamento * taxaPlena * fatorReducao
      credito = e.compras * taxaPlena * aprov
      c.cbs = ((debito - credito) * a.cbs) / (a.cbs + a.ibs || 1)
      c.ibs = debito - credito - c.cbs
      creditoCliente = debito
    } else {
      // DAS tradicional: carga praticamente estável; o cliente B2B só credita o que está no DAS
      c.das = e.faturamento * (s.das / 100)
      creditoCliente = e.faturamento * (s.das / 100) * parteCbsIbsNoDas
    }
  } else {
    // Presumido e Real: regime regular de CBS/IBS
    if (a.pisCofinsAtivo) c.pisCofins = base.pisCofins
    if (a.ipiAtivo) c.ipi = base.ipi
    c.icms = base.icms * a.fatorIcmsIss
    c.iss = base.iss * a.fatorIcmsIss
    if (!a.anoTeste) {
      // Base de CBS/IBS sem o ICMS e o ISS que ainda restam na transição (LC 214/2025; mesma regra da calculadora oficial)
      const baseVendas = Math.max(0, e.faturamento - c.icms - c.iss)
      const baseCompras = e.compras * (1 - (s.icms / 100) * a.fatorIcmsIss)
      debito = baseVendas * taxaPlena * fatorReducao
      credito = baseCompras * taxaPlena * aprov
      c.cbs = ((debito - credito) * a.cbs) / (a.cbs + a.ibs || 1)
      c.ibs = debito - credito - c.cbs
      creditoCliente = debito
    } else {
      // 2026: destaque informativo, compensável com PIS/Cofins (efeito líquido zero)
      debito = e.faturamento * taxaPlena
      credito = 0
    }
  }

  const cbsIbsLiquido = c.cbs + c.ibs
  const saldoCredor = cbsIbsLiquido < 0 ? -cbsIbsLiquido : 0
  // Saldo credor não vira carga negativa: fica como crédito a compensar/ressarcir
  if (cbsIbsLiquido < 0) {
    c.cbs = 0
    c.ibs = 0
  }

  const cargaTotal = soma(c)
  const cargaAtual = soma(base)
  const delta = cargaTotal - cargaAtual
  const repasse = clamp(e.pctRepasse) / 100
  const receitaRepasse = delta > 0 ? delta * repasse : 0
  const impactoMargem = delta > 0 ? -delta * (1 - repasse) : -delta // redução de carga vira margem
  const lucroAtual = e.faturamento * (e.margemAtualPct / 100)
  const novaReceita = e.faturamento + receitaRepasse
  const novaMargemPct = novaReceita > 0 ? ((lucroAtual + impactoMargem) / novaReceita) * 100 : 0

  // Split payment: o tributo é retido na liquidação, a empresa perde o "float" do prazo de recolhimento
  let splitCapitalGiro = 0
  let splitCustoAnual = 0
  if (e.splitPayment && ano >= 2027 && debito > 0) {
    splitCapitalGiro = (debito / 12) * (e.prazoMedioDias / 30)
    splitCustoAnual = splitCapitalGiro * (e.custoCapitalPct / 100)
  }

  return {
    ano,
    aliquotas: a,
    debito,
    credito,
    cbsIbsLiquido,
    componentes: c,
    cargaTotal,
    cargaPct: e.faturamento > 0 ? (cargaTotal / e.faturamento) * 100 : 0,
    cargaAtual,
    delta,
    receitaRepasse,
    impactoMargem,
    novaMargemPct,
    creditoTransferidoCliente: creditoCliente,
    splitCapitalGiro,
    splitCustoAnual,
    saldoCredor,
    faturamentoLiquido: novaReceita - cargaTotal,
    faturamentoLiquidoAtual: e.faturamento - cargaAtual,
  }
}

export function simular(e: EmpresaInput, p: TaxParams): ResultadoSimulacao {
  const atual = cargaRegimeAtual(e, p)
  const total = soma(atual)
  return {
    anos: ANOS.map((ano) => simularAno(e, p, ano, atual)),
    cargaAtual: { ...atual, total, pct: e.faturamento > 0 ? (total / e.faturamento) * 100 : 0, faturamentoLiquido: e.faturamento - total },
    alertas: alertas(e, p),
  }
}

/** Alertas legais e de consistência. */
export function alertas(e: EmpresaInput, p: TaxParams): Alerta[] {
  const out: Alerta[] = []
  const combinado = p.cbsRef + p.ibsRef
  if (combinado > p.tetoCombinado) {
    out.push({
      tipo: 'aviso',
      titulo: 'Acima da referência combinada',
      texto: `CBS + IBS = ${fmtPct(combinado)}, acima da referência de ${fmtPct(p.tetoCombinado)} usada como alerta.`,
    })
  }
  if (e.regime === 'simples' && e.simplesHibrido && e.ressarcimentoRecente) {
    out.push({
      tipo: 'critico',
      titulo: 'Decreto nº 13.194/2026 — retorno ao DAS vedado',
      texto:
        'Houve ressarcimento em dinheiro de créditos de CBS ou IBS no ano-calendário corrente ou anterior. ' +
        'A empresa não pode voltar a recolher CBS/IBS pelo DAS até o fim do ano seguinte ao ressarcimento.',
    })
  }
  if (e.regime !== 'simples' && e.simplesHibrido) {
    out.push({ tipo: 'aviso', titulo: 'Simples Híbrido', texto: 'O Simples Híbrido só se aplica a optantes do Simples Nacional.' })
  }
  if (e.regime === 'mei' && e.faturamento > 81_000) {
    out.push({ tipo: 'aviso', titulo: 'Limite do MEI', texto: 'Faturamento acima do limite anual do MEI (R$ 81 mil). Verifique o enquadramento.' })
  }
  if (e.regime === 'simples' && e.faturamento > 4_800_000) {
    out.push({ tipo: 'aviso', titulo: 'Limite do Simples', texto: 'Faturamento acima do teto do Simples Nacional (R$ 4,8 milhões).' })
  }
  if (e.compras > e.faturamento) {
    out.push({ tipo: 'info', titulo: 'Compras maiores que o faturamento', texto: 'A simulação tende a gerar saldo credor de CBS/IBS.' })
  }
  if (e.regime === 'simples' && e.perfil !== 'b2c' && !e.simplesHibrido) {
    out.push({
      tipo: 'info',
      titulo: 'Avalie o Simples Híbrido',
      texto: 'Clientes B2B só aproveitam como crédito a parcela de CBS/IBS embutida no DAS. O Simples Híbrido transfere crédito integral.',
    })
  }
  return out
}

// ---------- Cenários "E se?" ----------

export type CenarioId = 'base' | 'estresse' | 'otimista'

export interface AjusteCenario {
  perdaCreditoPp: number
  fornecedoresPp: number
  ibsPp: number
  cbsPp: number
  repassePp: number
}

export const CENARIOS: Record<CenarioId, { rotulo: string; descricao: string; ajuste: AjusteCenario }> = {
  base: { rotulo: 'Base', descricao: 'Premissas informadas', ajuste: { perdaCreditoPp: 0, fornecedoresPp: 0, ibsPp: 0, cbsPp: 0, repassePp: 0 } },
  estresse: {
    rotulo: 'Estresse',
    descricao: '+15 p.p. de perda de crédito, −20 p.p. de fornecedores com crédito, IBS +1 p.p., −20 p.p. de repasse',
    ajuste: { perdaCreditoPp: 15, fornecedoresPp: -20, ibsPp: 1, cbsPp: 0, repassePp: -20 },
  },
  otimista: {
    rotulo: 'Otimista',
    descricao: '−5 p.p. de perda, +15 p.p. de fornecedores com crédito, IBS −1 p.p., +20 p.p. de repasse',
    ajuste: { perdaCreditoPp: -5, fornecedoresPp: 15, ibsPp: -1, cbsPp: 0, repassePp: 20 },
  },
}

export function aplicarCenario(e: EmpresaInput, p: TaxParams, aj: AjusteCenario): { e: EmpresaInput; p: TaxParams } {
  return {
    e: {
      ...e,
      perdaCreditoPct: clamp(e.perdaCreditoPct + aj.perdaCreditoPp),
      pctFornecedoresCredito: clamp(e.pctFornecedoresCredito + aj.fornecedoresPp),
      pctRepasse: clamp(e.pctRepasse + aj.repassePp),
    },
    p: { ...p, ibsRef: Math.max(0, p.ibsRef + aj.ibsPp), cbsRef: Math.max(0, p.cbsRef + aj.cbsPp) },
  }
}

/** Slider "E se?" básico: muda a alíquota combinada mantendo a proporção CBS/IBS. */
export function comAliquotaCombinada(p: TaxParams, combinada: number): TaxParams {
  const total = p.cbsRef + p.ibsRef || 1
  return { ...p, cbsRef: arred((combinada * p.cbsRef) / total, 3), ibsRef: arred((combinada * p.ibsRef) / total, 3) }
}

// ---------- Markup ----------

export interface MarkupInput {
  custoUnitario: number
  despesasPct: number
  margemDesejadaPct: number
  cargaPct: number
}

/** Base de cálculo de CBS/IBS de uma venda: valor menos ICMS, ISS e PIS/Cofins destacados (LC 214/2025, art. 12). */
export function baseCbsIbs(valor: number, icms: number, iss: number, pisCofins: number) {
  return Math.max(0, valor - icms - iss - pisCofins)
}

export function calcularMarkup(m: MarkupInput) {
  const soma = m.despesasPct + m.margemDesejadaPct + m.cargaPct
  if (soma >= 100) return { valido: false as const, markup: 0, preco: 0 }
  const markup = 100 / (100 - soma)
  return { valido: true as const, markup, preco: m.custoUnitario * markup }
}

// ---------- Formatação ----------

export const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const fmtBRL2 = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const fmtPct = (v: number, casas = 1) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`
