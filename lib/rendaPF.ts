/**
 * "Quanto vou receber?" — formas de uma pessoa física receber um valor e o líquido de cada uma (regras de 2026).
 *
 * Fontes das regras (conferir a cada início de ano):
 * - IRPF mensal e anual, redutores até R$ 7.350/mês e R$ 88.200/ano: Lei 15.270/2025 (tabelas progressivas sem alteração).
 * - Lucros e dividendos: retenção de 10% sobre o TOTAL quando uma mesma empresa paga mais de R$ 50 mil no mês à mesma pessoa.
 *   Transição: lucros apurados até 2025, com distribuição aprovada até 31/12/2025 e paga de 2026 a 2028, seguem isentos.
 * - Imposto mínimo anual (IRPFM): renda acima de R$ 600 mil, chegando a 10% em R$ 1,2 milhão.
 * - JCP: IRRF exclusivo de 17,5% desde 01/2026 (LC 224/2025); dedutível do IRPJ/CSLL só no Lucro Real.
 * - INSS 2026: Portaria Interministerial MPS/MF nº 13/2026 (teto R$ 8.475,55; salário mínimo R$ 1.621,00).
 * - MEI 2026: limite de R$ 81 mil/ano; DAS de serviços R$ 86,05; MEI não pode ser sócio de outra empresa.
 * - Declaração: dependente R$ 2.275,08/ano; educação R$ 3.561,50 por pessoa; PGBL até 12% dos tributáveis;
 *   desconto simplificado de 20% limitado a R$ 17.640,00 no ano-calendário 2026 (confirmar no programa da DIRPF 2027).
 */

export const REGRAS_2026 = {
  salarioMinimo: 1621,
  tetoInss: 8475.55,
  dependenteMes: 189.59,
  dependenteAno: 2275.08,
  educacaoPorPessoa: 3561.5,
  pgblLimite: 0.12,
  descontoSimplificadoMes: 607.2,
  descontoSimplificadoAno: 17640,
  limiteLucrosMes: 50000,
  aliquotaLucros: 0.1,
  aliquotaJcp: 0.175,
  limiteMeiAno: 81000,
  dasMeiServicos: 86.05,
  presuncaoMeiServicos: 0.32,
  irpfmPiso: 600000,
  irpfmTeto: 1200000,
}

const R = REGRAS_2026
const arred = (v: number) => Math.round(v * 100) / 100

/* ---------------- Tabelas ---------------- */

const TABELA_IR_MES: [limite: number, aliquota: number, deducao: number][] = [
  [2428.8, 0, 0],
  [2826.65, 0.075, 182.16],
  [3751.05, 0.15, 394.16],
  [4664.68, 0.225, 675.49],
  [Infinity, 0.275, 908.73],
]

const TABELA_IR_ANO: [limite: number, aliquota: number, deducao: number][] = [
  [28467.2, 0, 0],
  [33919.8, 0.075, 2135.04],
  [45012.6, 0.15, 4729.91],
  [55976.16, 0.225, 8105.85],
  [Infinity, 0.275, 10904.66],
]

const FAIXAS_INSS_CLT: [limite: number, aliquota: number][] = [
  [1621, 0.075],
  [2902.84, 0.09],
  [4354.27, 0.12],
  [8475.55, 0.14],
]

export function inssClt(salario: number) {
  let total = 0
  let anterior = 0
  for (const [limite, aliq] of FAIXAS_INSS_CLT) {
    if (salario <= anterior) break
    total += (Math.min(salario, limite) - anterior) * aliq
    anterior = limite
  }
  return arred(total)
}

/** Sócio (pró-labore) e autônomo (RPA): 11% até o teto. */
export const inssContribuinteIndividual = (valor: number) => arred(Math.min(valor, R.tetoInss) * 0.11)

/**
 * IR retido no mês. `rendimento` é o bruto tributável (base do redutor da Lei 15.270).
 * Deduções legais do mês (INSS, dependentes, pensão) são trocadas pelo desconto simplificado quando ele for maior.
 */
export function irMensal(rendimento: number, inss: number, dependentes = 0, pensao = 0) {
  if (rendimento <= 0) return { imposto: 0, base: 0, aliquota: 0, reducao: 0 }
  const deducoes = Math.max(inss + dependentes * R.dependenteMes + pensao, R.descontoSimplificadoMes)
  const base = Math.max(0, rendimento - deducoes)
  const faixa = TABELA_IR_MES.find(([lim]) => base <= lim)!
  const bruto = Math.max(0, base * faixa[1] - faixa[2])
  let reducao = 0
  if (rendimento <= 5000) reducao = Math.min(312.89, bruto)
  else if (rendimento <= 7350) reducao = Math.max(0, 978.62 - 0.133145 * rendimento)
  reducao = Math.min(reducao, bruto)
  return { imposto: arred(bruto - reducao), base: arred(base), aliquota: faixa[1], reducao: arred(reducao) }
}

/** IR sobre o 13º (tributação exclusiva, tabela mensal, sem desconto simplificado). */
function irDecimoTerceiro(valor: number, inss: number, dependentes: number, pensao: number) {
  const base = Math.max(0, valor - inss - dependentes * R.dependenteMes - pensao)
  const faixa = TABELA_IR_MES.find(([lim]) => base <= lim)!
  const bruto = Math.max(0, base * faixa[1] - faixa[2])
  let reducao = 0
  if (valor <= 5000) reducao = Math.min(312.89, bruto)
  else if (valor <= 7350) reducao = Math.max(0, 978.62 - 0.133145 * valor)
  return arred(Math.max(0, bruto - Math.min(reducao, bruto)))
}

export interface DeducoesAnuais {
  dependentes: number
  pensaoMes: number
  pgblMes: number
  medicasAno: number
  educacaoAno: number
}

/** IR devido na declaração anual: compara deduções legais × desconto simplificado e aplica o redutor anual. */
export function irAnual(tributaveis: number, inssAno: number, d: DeducoesAnuais) {
  if (tributaveis <= 0) return { devido: 0, modelo: 'simplificada' as const, deducoes: 0 }
  const educacao = Math.min(Math.max(0, d.educacaoAno), R.educacaoPorPessoa * (1 + d.dependentes))
  const pgbl = Math.min(Math.max(0, d.pgblMes) * 12, tributaveis * R.pgblLimite)
  const legais = inssAno + d.dependentes * R.dependenteAno + Math.max(0, d.pensaoMes) * 12 + pgbl + Math.max(0, d.medicasAno) + educacao
  const simplificado = Math.min(tributaveis * 0.2, R.descontoSimplificadoAno)
  const completa = legais > simplificado
  const deducoes = completa ? legais : simplificado
  const base = Math.max(0, tributaveis - deducoes)
  const faixa = TABELA_IR_ANO.find(([lim]) => base <= lim)!
  const bruto = Math.max(0, base * faixa[1] - faixa[2])
  let reducao = 0
  if (tributaveis <= 60000) reducao = Math.min(2694.15, bruto)
  else if (tributaveis <= 88200) reducao = Math.max(0, 8429.73 - 0.095575 * tributaveis)
  return { devido: arred(Math.max(0, bruto - Math.min(reducao, bruto))), modelo: completa ? ('completa' as const) : ('simplificada' as const), deducoes: arred(deducoes) }
}

/* ---------------- Simples Nacional (PJ de serviços) ---------------- */

const ANEXO_III: [number, number, number][] = [
  [180000, 0.06, 0], [360000, 0.112, 9360], [720000, 0.135, 17640],
  [1800000, 0.16, 35640], [3600000, 0.21, 125640], [4800000, 0.33, 648000],
]
const ANEXO_V: [number, number, number][] = [
  [180000, 0.155, 0], [360000, 0.18, 4500], [720000, 0.195, 9900],
  [1800000, 0.205, 17100], [3600000, 0.23, 62100], [4800000, 0.305, 540000],
]

/** Alíquota efetiva do DAS para a receita bruta dos últimos 12 meses. */
export function aliquotaSimples(rbt12: number, anexo: 'III' | 'V') {
  const t = anexo === 'III' ? ANEXO_III : ANEXO_V
  if (rbt12 <= 0) return t[0][1]
  if (rbt12 > 4800000) return NaN
  const [, aliq, ded] = t.find(([lim]) => rbt12 <= lim)!
  return (rbt12 * aliq - ded) / rbt12
}

/* ---------------- Entrada e resultado ---------------- */

export type Relacao = 'socio' | 'autonomo' | 'empregado' | 'empresa'
export type Trabalho = 'sim' | 'nao' | 'nao-sei'
export type RegimePagador = 'simples' | 'presumido' | 'real' | 'nao-sei'
export type FormaId = 'lucros' | 'misto' | 'prolabore' | 'jcp' | 'clt' | 'rpa' | 'pj' | 'mei'
export type Enquadramento = 'indicada' | 'possivel' | 'exige-mudanca' | 'nao-cabe'

export interface EntradaRenda {
  valor: number
  recorrente: boolean // todo mês (true) ou pagamento único (false)
  relacao: Relacao
  trabalha: Trabalho
  emiteNota: boolean
  participacao: number // % do capital (só sócio)
  lucroEmpresaMes: number // lucro mensal estimado da empresa (opcional, 0 = não sei)
  lucrosAte2025: boolean // lucros de resultados até 2025, distribuição aprovada até 31/12/2025
  regimePagador: RegimePagador
  dependentes: number
  proLaboreMisto: number
  custoCnpjMes: number
  outrasRendasAno: number
  pensaoMes: number
  pgblMes: number
  medicasAno: number
  educacaoAno: number
  issRpa: number // % do ISS retido do autônomo no município
}

export const ENTRADA_PADRAO: EntradaRenda = {
  valor: 14000,
  recorrente: true,
  relacao: 'socio',
  trabalha: 'nao-sei',
  emiteNota: false,
  participacao: 1,
  lucroEmpresaMes: 0,
  lucrosAte2025: false,
  regimePagador: 'nao-sei',
  dependentes: 0,
  proLaboreMisto: R.salarioMinimo,
  custoCnpjMes: 0,
  outrasRendasAno: 0,
  pensaoMes: 0,
  pgblMes: 0,
  medicasAno: 0,
  educacaoAno: 0,
  issRpa: 0,
}

/** Completa entradas salvas em versões anteriores com os campos novos. */
export const normalizarEntrada = (e: Partial<EntradaRenda>): EntradaRenda => ({ ...ENTRADA_PADRAO, ...e })

export interface Desconto { rotulo: string; valor: number }

export interface VisaoAnual {
  bruto: number
  inss: number
  irRetido: number
  irExclusivo: number // 13º, JCP
  outros: number // DAS, ISS, custos do CNPJ
  ajusteDeclaracao: number // + paga na declaração, − restitui
  modeloDeclaracao: 'completa' | 'simplificada' | null
  irpfm: number
  liquido: number
  fgts: number
}

export interface FormaResultado {
  id: FormaId
  nome: string
  resumo: string
  precisa: string
  enquadramento: Enquadramento
  motivo: string
  bruto: number
  descontos: Desconto[]
  liquido: number
  custoPagador: number
  custoEstimado: boolean
  custoObs?: string
  extra?: string
  disponivel: boolean
  anual: VisaoAnual
}

export interface ResultadoRenda {
  formas: FormaResultado[]
  indicada: FormaResultado | null
  alertas: { tom: 'atencao' | 'risco' | 'info'; texto: string }[]
  rendaAnual: number
  meses: number
  irpfm: { aplica: boolean; aliquota: number; estimativa: number }
  lucroNecessario: number | null
}

const total = (d: Desconto[]) => arred(d.reduce((s, x) => s + x.valor, 0))

const aliquotaIrpfm = (renda: number) => (renda > R.irpfmPiso ? Math.min(0.1, (renda / 60000 - 10) / 100) : 0)

/** Dados para montar a visão anual de uma forma. */
interface BaseAnual {
  tributavelMes: number // rendimento sujeito à declaração anual
  inssMes: number
  irRetidoMes: number
  outrosMes: number
  isentoMes: number // lucros etc. (entram só na base do IRPFM)
  exclusivoAno?: { bruto: number; inss: number; ir: number } // 13º
  jcpMes?: number
  irLucrosMes?: number
  fgtsMes?: number
  brutoExtraAno?: number // férias + 1/3 e 13º somados ao bruto anual
  feriasTributavelAno?: number
  forcarSemIrpfm?: boolean
}

function montarAnual(e: EntradaRenda, meses: number, b: BaseAnual): VisaoAnual {
  const ded: DeducoesAnuais = { dependentes: e.dependentes, pensaoMes: e.pensaoMes, pgblMes: e.pgblMes, medicasAno: e.medicasAno, educacaoAno: e.educacaoAno }
  const tributaveis = b.tributavelMes * meses + (b.feriasTributavelAno ?? 0)
  const inssAno = b.inssMes * meses + (b.exclusivoAno?.inss ?? 0)
  const inssDedutivel = b.inssMes * meses
  const irRetido = b.irRetidoMes * meses + (b.irLucrosMes ?? 0) * meses
  const irExclusivo = (b.exclusivoAno?.ir ?? 0) + arred((b.jcpMes ?? 0) * R.aliquotaJcp) * meses
  const anual = irAnual(tributaveis, inssDedutivel, ded)
  const ajuste = tributaveis > 0 ? arred(anual.devido - b.irRetidoMes * meses) : 0
  const bruto = arred((b.tributavelMes + b.isentoMes + (b.jcpMes ?? 0)) * meses + (b.brutoExtraAno ?? 0))
  // Imposto mínimo: base = renda total do ano (desta forma + outras rendas); abate todo o IR pago.
  const rendaIrpfm = bruto + Math.max(0, e.outrasRendasAno)
  const aliq = b.forcarSemIrpfm ? 0 : aliquotaIrpfm(rendaIrpfm)
  const irPago = anual.devido + (b.irLucrosMes ?? 0) * meses + irExclusivo
  const irpfm = aliq > 0 ? arred(Math.max(0, rendaIrpfm * aliq - irPago)) : 0
  const outros = arred(b.outrosMes * meses)
  const liquido = arred(bruto - inssAno - irRetido - irExclusivo - outros - ajuste - irpfm)
  return {
    bruto,
    inss: arred(inssAno),
    irRetido: arred(irRetido),
    irExclusivo: arred(irExclusivo),
    outros,
    ajusteDeclaracao: ajuste,
    modeloDeclaracao: tributaveis > 0 ? anual.modelo : null,
    irpfm,
    liquido,
    fgts: arred((b.fgtsMes ?? 0) * meses + (b.fgtsMes ? (b.fgtsMes * (1 + 1 / 3)) : 0)),
  }
}

export function simularRenda(entrada: EntradaRenda): ResultadoRenda {
  const e = normalizarEntrada(entrada)
  const v = Math.max(0, e.valor)
  const meses = e.recorrente ? 12 : 1
  const patronal = e.regimePagador === 'simples' ? 0 : 0.2
  const socio = e.relacao === 'socio'
  const trabalha = e.trabalha === 'sim'
  const custoIncerto = e.regimePagador === 'nao-sei'
  const formas: FormaResultado[] = []
  const irLucros = (valor: number) => (!e.lucrosAte2025 && valor > R.limiteLucrosMes ? arred(valor * R.aliquotaLucros) : 0)

  /* 1. Distribuição de lucros */
  {
    const retido = irLucros(v)
    const d: Desconto[] = retido ? [{ rotulo: 'IR retido (10% sobre o total)', valor: retido }] : []
    formas.push({
      id: 'lucros',
      nome: 'Distribuição de lucros',
      resumo: 'Você recebe parte do lucro da empresa como sócio.',
      precisa: 'Ser sócio e a empresa ter lucro apurado',
      enquadramento: socio ? (trabalha ? 'possivel' : 'indicada') : 'exige-mudanca',
      motivo: socio
        ? trabalha
          ? 'Sócio que trabalha na empresa também deve ter pró-labore; só lucros pode ser questionado.'
          : 'Sócio que não trabalha no dia a dia pode receber só lucros.'
        : 'Só para quem é sócio da empresa que paga.',
      bruto: v,
      descontos: d,
      liquido: arred(v - total(d)),
      custoPagador: v,
      custoEstimado: false,
      extra: e.lucrosAte2025
        ? 'Regra de transição: lucros de até 2025, com distribuição aprovada até 31/12/2025 e paga de 2026 a 2028, não têm retenção.'
        : retido ? undefined : 'Isento: até R$ 50 mil por mês da mesma empresa não há retenção.',
      disponivel: true,
      anual: montarAnual(e, meses, { tributavelMes: 0, inssMes: 0, irRetidoMes: 0, outrosMes: 0, isentoMes: v, irLucrosMes: retido, forcarSemIrpfm: false }),
    })
  }

  /* 2. Misto: pró-labore + lucros */
  {
    const pl = Math.min(v, Math.max(0, e.proLaboreMisto))
    const lucros = arred(v - pl)
    const inss = inssContribuinteIndividual(pl)
    const ir = irMensal(pl, inss, e.dependentes, e.pensaoMes).imposto
    const irL = irLucros(lucros)
    const d: Desconto[] = [
      { rotulo: 'INSS 11% sobre o pró-labore', valor: inss },
      { rotulo: 'IR sobre o pró-labore', valor: ir },
      ...(irL ? [{ rotulo: 'IR retido sobre os lucros (10%)', valor: irL }] : []),
    ]
    formas.push({
      id: 'misto',
      nome: 'Pró-labore + lucros',
      resumo: `Pró-labore de ${brl(pl)} e ${brl(lucros)} como lucros.`,
      precisa: 'Ser sócio; empresa com lucro para a parte de lucros',
      enquadramento: socio ? (e.trabalha === 'nao' ? 'possivel' : 'indicada') : 'exige-mudanca',
      motivo: socio
        ? 'Forma mais usada por sócios que trabalham: o pró-labore garante INSS e o restante vem como lucro.'
        : 'Só para quem é sócio da empresa que paga.',
      bruto: v,
      descontos: d,
      liquido: arred(v - total(d)),
      custoPagador: arred(v + pl * patronal),
      custoEstimado: custoIncerto,
      extra: 'Conta para a aposentadoria pelo valor do pró-labore.',
      disponivel: true,
      anual: montarAnual(e, meses, { tributavelMes: pl, inssMes: inss, irRetidoMes: ir, outrosMes: 0, isentoMes: lucros, irLucrosMes: irL }),
    })
  }

  /* 3. Só pró-labore */
  {
    const inss = inssContribuinteIndividual(v)
    const ir = irMensal(v, inss, e.dependentes, e.pensaoMes)
    const d: Desconto[] = [
      { rotulo: 'INSS 11% (até o teto)', valor: inss },
      { rotulo: `IR (faixa de ${(ir.aliquota * 100).toLocaleString('pt-BR')}%)`, valor: ir.imposto },
    ]
    formas.push({
      id: 'prolabore',
      nome: 'Só pró-labore',
      resumo: 'Todo o valor como remuneração de sócio.',
      precisa: 'Ser sócio que trabalha ou administra',
      enquadramento: socio ? 'possivel' : 'exige-mudanca',
      motivo: socio ? 'Permitido, mas costuma ter o menor líquido para o sócio.' : 'Só para quem é sócio.',
      bruto: v,
      descontos: d,
      liquido: arred(v - total(d)),
      custoPagador: arred(v * (1 + patronal)),
      custoEstimado: custoIncerto,
      disponivel: true,
      anual: montarAnual(e, meses, { tributavelMes: v, inssMes: inss, irRetidoMes: ir.imposto, outrosMes: 0, isentoMes: 0 }),
    })
  }

  /* 4. Juros sobre capital próprio */
  {
    const ir = arred(v * R.aliquotaJcp)
    const real = e.regimePagador === 'real'
    formas.push({
      id: 'jcp',
      nome: 'Juros sobre capital próprio (JCP)',
      resumo: 'Remuneração do capital investido, com IR exclusivo de 17,5% na fonte.',
      precisa: 'Ser sócio; empresa no Lucro Real, com lucros e patrimônio líquido suficientes',
      enquadramento: !socio ? 'exige-mudanca' : real ? 'possivel' : 'exige-mudanca',
      motivo: !socio
        ? 'Só para sócios ou acionistas.'
        : real
          ? 'Para a empresa no Lucro Real, o JCP reduz IRPJ e CSLL; o valor fica limitado à TJLP sobre o patrimônio líquido.'
          : 'Só compensa para empresa no Lucro Real; nos outros regimes não reduz o imposto da empresa.',
      bruto: v,
      descontos: [{ rotulo: 'IR exclusivo na fonte (17,5%)', valor: ir }],
      liquido: arred(v - ir),
      custoPagador: real ? arred(v * 0.66) : v,
      custoEstimado: false,
      custoObs: real ? 'Já descontada a economia de 34% de IRPJ e CSLL da empresa.' : undefined,
      extra: 'Não sofre a retenção de 10% dos lucros. O limite depende da TJLP e do patrimônio líquido: peça o cálculo ao contador.',
      disponivel: true,
      anual: montarAnual(e, meses, { tributavelMes: 0, inssMes: 0, irRetidoMes: 0, outrosMes: 0, isentoMes: 0, jcpMes: v }),
    })
  }

  /* 5. CLT */
  {
    const inss = inssClt(v)
    const ir = irMensal(v, inss, e.dependentes, e.pensaoMes).imposto
    const d: Desconto[] = [
      { rotulo: 'INSS progressivo (7,5% a 14%)', valor: inss },
      { rotulo: 'IR', valor: ir },
    ]
    const liquido = arred(v - total(d))
    // Encargos da empresa (estimativa): FGTS 8% + 13º e férias + 1/3; fora do Simples, INSS patronal 20% + RAT/terceiros ≈ 6,8%.
    const encargos = 0.08 + (e.regimePagador === 'simples' ? 0 : 0.268)
    const custo = arred(v * (1 + 1 / 12 + 1 / 36) * (1 + encargos))
    // No ano: 12 salários + férias (1/3 a mais, tributável no ajuste) + 13º (tributação exclusiva)
    const umTerco = e.recorrente ? arred(v / 3) : 0
    const decimo = e.recorrente ? v : 0
    const inssDecimo = decimo ? inssClt(decimo) : 0
    const inssTerco = umTerco ? arred(inssClt(v + umTerco) - inss) : 0
    const irDecimo = decimo ? irDecimoTerceiro(decimo, inssDecimo, e.dependentes, e.pensaoMes) : 0
    const anual = montarAnual(e, meses, {
      tributavelMes: v, inssMes: inss, irRetidoMes: ir, outrosMes: 0, isentoMes: 0,
      exclusivoAno: decimo ? { bruto: decimo, inss: inssDecimo, ir: irDecimo } : undefined,
      brutoExtraAno: decimo + umTerco, feriasTributavelAno: umTerco, fgtsMes: arred(v * 0.08),
    })
    // o INSS do 1/3 de férias não entra no INSS mensal: soma aqui
    anual.inss = arred(anual.inss + inssTerco)
    anual.liquido = arred(anual.liquido - inssTerco)
    // IR retido no mês das férias sobre o 1/3 (sai do ajuste e entra no retido)
    if (umTerco) {
      const irTerco = arred(irMensal(v + umTerco, inss + inssTerco, e.dependentes, e.pensaoMes).imposto - ir)
      anual.irRetido = arred(anual.irRetido + irTerco)
      anual.ajusteDeclaracao = arred(anual.ajusteDeclaracao - irTerco)
    }
    if (!e.recorrente) anual.fgts = arred(v * 0.08)
    formas.push({
      id: 'clt',
      nome: 'Carteira assinada (CLT)',
      resumo: 'Empregado com salário, 13º, férias e FGTS.',
      precisa: 'Contrato de trabalho',
      enquadramento: e.relacao === 'empregado' ? 'indicada' : trabalha && socio ? 'possivel' : 'exige-mudanca',
      motivo: e.relacao === 'empregado'
        ? 'É a forma correta para quem trabalha com horário, chefe e rotina.'
        : 'Referência para comparar: o que você teria com os mesmos R$ como empregado.',
      bruto: v,
      descontos: d,
      liquido,
      custoPagador: custo,
      custoEstimado: true,
      extra: `Além do salário: FGTS de ${brl(v * 0.08)}/mês, 13º e férias + 1/3 (veja a visão anual).`,
      disponivel: true,
      anual,
    })
  }

  /* 6. Autônomo com RPA */
  {
    const inss = inssContribuinteIndividual(v)
    const ir = irMensal(v, inss, e.dependentes, e.pensaoMes).imposto
    const iss = arred(v * Math.min(5, Math.max(0, e.issRpa)) / 100)
    const d: Desconto[] = [
      { rotulo: 'INSS 11% (até o teto)', valor: inss },
      { rotulo: 'IR', valor: ir },
      ...(iss ? [{ rotulo: `ISS do município (${e.issRpa.toLocaleString('pt-BR')}%)`, valor: iss }] : []),
    ]
    formas.push({
      id: 'rpa',
      nome: 'Autônomo (RPA)',
      resumo: 'Serviço eventual pago por recibo, sem nota.',
      precisa: 'Serviço sem vínculo; ISS conforme o município',
      enquadramento: e.relacao === 'autonomo' ? 'indicada' : 'exige-mudanca',
      motivo: e.relacao === 'autonomo'
        ? 'Para serviço pontual, sem subordinação e sem emitir nota.'
        : 'Para quem presta serviço eventual, não para sócio.',
      bruto: v,
      descontos: d,
      liquido: arred(v - total(d)),
      custoPagador: arred(v * (1 + patronal)),
      custoEstimado: custoIncerto,
      extra: iss ? undefined : 'Alguns municípios retêm ISS do autônomo (2% a 5%): informe em "Mais detalhes".',
      disponivel: true,
      anual: montarAnual(e, meses, { tributavelMes: v, inssMes: inss, irRetidoMes: ir, outrosMes: iss, isentoMes: 0 }),
    })
  }

  /* 7. PJ no Simples (serviços com Fator R) */
  {
    const receitaAno = v * meses
    const rbt12 = v * 12
    const opcoes = (['III', 'V'] as const).map((anexo) => {
      const pl = anexo === 'III' ? Math.max(R.salarioMinimo, v * 0.28) : Math.min(v, R.salarioMinimo)
      const aliq = aliquotaSimples(rbt12, anexo)
      const das = arred(v * aliq)
      const inss = inssContribuinteIndividual(pl)
      const ir = irMensal(pl, inss, e.dependentes, e.pensaoMes).imposto
      const custos = Math.max(0, e.custoCnpjMes)
      const d: Desconto[] = [
        { rotulo: `DAS do Simples (Anexo ${anexo}, ${(aliq * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%)`, valor: das },
        { rotulo: 'INSS 11% sobre o pró-labore', valor: inss },
        { rotulo: 'IR sobre o pró-labore', valor: ir },
        ...(custos > 0 ? [{ rotulo: 'Custos do CNPJ (contador etc.)', valor: custos }] : []),
      ]
      const lucros = Math.max(0, v - das - pl - custos)
      return { anexo, pl, d, das, inss, ir, custos, lucros, liquido: arred(v - total(d)) }
    })
    const ok = Number.isFinite(aliquotaSimples(rbt12, 'III'))
    const m = opcoes.reduce((a, b) => (b.liquido > a.liquido ? b : a))
    const anual = montarAnual(e, meses, { tributavelMes: m.pl, inssMes: m.inss, irRetidoMes: m.ir, outrosMes: m.das + m.custos, isentoMes: m.lucros })
    anual.bruto = arred(v * meses)
    anual.liquido = arred(anual.bruto - anual.inss - anual.irRetido - anual.outros - anual.ajusteDeclaracao - anual.irpfm)
    formas.push({
      id: 'pj',
      nome: 'Empresa própria no Simples (PJ)',
      resumo: `Você emite nota pela sua empresa; melhor cenário: Anexo ${m.anexo} com pró-labore de ${brl(m.pl)}.`,
      precisa: 'Ter CNPJ, contabilidade e emitir nota fiscal',
      enquadramento: !ok ? 'nao-cabe' : e.relacao === 'empresa' || e.emiteNota ? 'indicada' : 'exige-mudanca',
      motivo: !ok
        ? 'Receita acima do limite do Simples (R$ 4,8 milhões/ano).'
        : e.relacao === 'empresa' || e.emiteNota
          ? 'Para quem presta serviço pela própria empresa e emite nota.'
          : 'Exige abrir empresa e emitir nota; ainda assim, o contrato não pode esconder um emprego.',
      bruto: v,
      descontos: m.d,
      liquido: m.liquido,
      custoPagador: v,
      custoEstimado: false,
      extra: `Considera serviço sujeito ao Fator R, receita anual de ${brl(receitaAno)} e lucros isentos com contabilidade regular.`,
      disponivel: ok,
      anual,
    })
  }

  /* 8. MEI */
  {
    const receitaAno = v * meses
    const acimaLimite = receitaAno > R.limiteMeiAno
    const d: Desconto[] = [{ rotulo: 'DAS-MEI (serviços)', valor: R.dasMeiServicos }]
    const naoCabe = acimaLimite || socio
    // Sem contabilidade, só 32% da receita (serviços) sai isenta; o restante do lucro é tributável na declaração.
    const isento = arred(v * R.presuncaoMeiServicos)
    const tributavel = Math.max(0, arred(v - R.dasMeiServicos - isento))
    const anual = montarAnual(e, meses, { tributavelMes: tributavel, inssMes: 0, irRetidoMes: 0, outrosMes: R.dasMeiServicos, isentoMes: isento })
    anual.bruto = arred(v * meses)
    anual.liquido = arred(anual.bruto - anual.outros - anual.ajusteDeclaracao - anual.irpfm)
    formas.push({
      id: 'mei',
      nome: 'MEI',
      resumo: 'Microempreendedor com imposto fixo mensal.',
      precisa: 'Faturar até R$ 81 mil/ano, atividade permitida e emitir nota',
      enquadramento: naoCabe ? 'nao-cabe' : e.relacao === 'empresa' || e.emiteNota ? 'indicada' : 'exige-mudanca',
      motivo: socio
        ? 'Quem é sócio de outra empresa não pode ser MEI.'
        : acimaLimite
          ? `Receita de ${brl(receitaAno)} no ano passa do limite de R$ 81 mil.`
          : 'Imposto fixo; exige CNPJ e nota fiscal.',
      bruto: v,
      descontos: d,
      liquido: arred(v - total(d)),
      custoPagador: v,
      custoEstimado: false,
      extra: 'Na declaração, só 32% da receita de serviços é isenta (sem contabilidade); o restante do lucro pode gerar IR no ajuste anual.',
      disponivel: !naoCabe,
      anual,
    })
  }

  const peso: Record<Enquadramento, number> = { indicada: 0, possivel: 1, 'exige-mudanca': 2, 'nao-cabe': 3 }
  formas.sort((a, b) => peso[a.enquadramento] - peso[b.enquadramento] || b.liquido - a.liquido)
  const indicada = formas.find((f) => f.enquadramento === 'indicada') ?? formas.find((f) => f.enquadramento === 'possivel') ?? null

  const rendaAnual = arred(v * meses + Math.max(0, e.outrasRendasAno))
  const aliqMin = aliquotaIrpfm(rendaAnual)
  const irpfm = { aplica: aliqMin > 0, aliquota: aliqMin, estimativa: arred(rendaAnual * aliqMin) }
  const lucroNecessario = socio && e.participacao > 0 ? arred(v / (e.participacao / 100)) : null

  const alertas: ResultadoRenda['alertas'] = []
  if (socio) {
    if (lucroNecessario) {
      const txt = `Com ${e.participacao.toLocaleString('pt-BR')}% de participação, receber ${brl(v)} de forma proporcional exige um lucro de ${brl(lucroNecessario)} na empresa${e.recorrente ? ' por mês' : ''}.`
      if (e.lucroEmpresaMes > 0 && e.lucroEmpresaMes < lucroNecessario) {
        alertas.push({ tom: 'risco', texto: `${txt} O lucro informado (${brl(e.lucroEmpresaMes)}) não cobre: a distribuição só é possível se o contrato social permitir divisão desproporcional.` })
      } else {
        alertas.push({ tom: 'atencao', texto: `${txt} Se for maior que a sua parte, o contrato social precisa prever distribuição desproporcional.` })
      }
    }
    alertas.push({ tom: 'atencao', texto: 'Lucro só pode ser distribuído se a empresa tiver lucro apurado na contabilidade. Sem isso, a Receita pode tratar o valor como remuneração e cobrar INSS e IR.' })
    if (e.trabalha !== 'nao') {
      alertas.push({ tom: 'risco', texto: 'Se você vai trabalhar com horário, chefe e metas, e a sociedade de pequena participação substitui uma contratação, isso pode ser visto como vínculo de emprego disfarçado: você perde FGTS, férias e 13º, e a empresa corre risco trabalhista e fiscal.' })
    }
    if (e.lucrosAte2025) {
      alertas.push({ tom: 'atencao', texto: 'Regra de transição: só vale para lucros apurados até 2025 com a distribuição aprovada em ata até 31/12/2025, pagos de 2026 a 2028 nos termos da ata. Sem esse documento, os lucros seguem a regra nova.' })
    }
    alertas.push({ tom: 'info', texto: 'Como sócio, você responde por obrigações da empresa em algumas situações. Leia o contrato social antes de assinar.' })
  }
  if (v > R.limiteLucrosMes && !e.lucrosAte2025) {
    alertas.push({ tom: 'atencao', texto: 'Acima de R$ 50 mil por mês da mesma empresa, os lucros têm retenção de 10% sobre o valor total, não só sobre o excedente.' })
  }
  if (irpfm.aplica) {
    alertas.push({ tom: 'atencao', texto: `Renda anual estimada de ${brl(rendaAnual)}: entra no imposto mínimo (IRPFM), com alíquota de ${(aliqMin * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%. A visão anual já desconta o IR pago e mostra a diferença estimada de cada forma.` })
  } else if (rendaAnual > 0) {
    alertas.push({ tom: 'info', texto: `Renda anual estimada de ${brl(rendaAnual)}: abaixo de R$ 600 mil, não há imposto mínimo anual (IRPFM).` })
  }
  if (custoIncerto) {
    alertas.push({ tom: 'info', texto: 'O custo para quem paga considera empresa fora do Simples (Presumido ou Real). Informe o regime para refinar.' })
  }

  return { formas, indicada, alertas, rendaAnual, meses, irpfm, lucroNecessario }
}

export const ITENS_COMO_CALCULAMOS = [
  'IR mensal pela tabela progressiva de 2026, com o redutor da Lei 15.270/2025 (zera até R$ 5.000 e reduz até R$ 7.350). Usa o desconto simplificado (R$ 607,20) quando ele é maior que INSS, dependentes e pensão.',
  'Declaração anual: compara deduções legais (INSS, dependentes, pensão, PGBL até 12%, saúde, educação até R$ 3.561,50 por pessoa) com o desconto simplificado de 20% (até R$ 17.640) e aplica o redutor anual (zera até R$ 60 mil e reduz até R$ 88.200). A diferença para o IR retido aparece como valor a pagar ou a restituir.',
  'Lucros: isentos até R$ 50 mil por mês da mesma empresa; acima disso, 10% retidos sobre o total. Lucros de até 2025 com ata aprovada até 31/12/2025 seguem isentos. Acima de R$ 600 mil por ano entra o imposto mínimo (IRPFM), de até 10%, descontado o IR já pago.',
  'JCP: IR exclusivo de 17,5% na fonte; para empresa no Lucro Real, reduz IRPJ e CSLL (34%).',
  'INSS do sócio e do autônomo: 11% até o teto de R$ 8.475,55. Do empregado: tabela progressiva de 7,5% a 14%, também sobre o 13º e o 1/3 de férias.',
  'CLT no ano: 12 salários, 13º (tributação exclusiva) e 1/3 de férias; o FGTS de 8% aparece à parte, pois fica depositado.',
  'Empresa própria: Simples Nacional de serviços com Fator R (Anexo III com pró-labore de 28% da receita, ou Anexo V); mostra o melhor dos dois.',
  'MEI: limite de R$ 81 mil por ano e DAS de serviços de R$ 86,05; sem contabilidade, só 32% da receita sai isenta na declaração. Sócio de outra empresa não pode ser MEI.',
  'Custo para quem paga: INSS patronal de 20% fora do Simples; na CLT, estimativa com FGTS, 13º, férias e encargos.',
]

/** Linhas da conta anual de uma forma (usada na tela e no relatório impresso). */
export function linhasAnuais(f: FormaResultado): { rotulo: string; valor: number; forte?: boolean }[] {
  const a = f.anual
  const l: { rotulo: string; valor: number; forte?: boolean }[] = [{ rotulo: 'Bruto no ano', valor: a.bruto }]
  if (a.inss > 0) l.push({ rotulo: '− INSS', valor: a.inss })
  if (a.irRetido > 0) l.push({ rotulo: '− IR retido na fonte', valor: a.irRetido })
  if (a.irExclusivo > 0) l.push({ rotulo: f.id === 'jcp' ? '− IR exclusivo (17,5%)' : '− IR exclusivo do 13º', valor: a.irExclusivo })
  if (a.outros > 0) l.push({ rotulo: f.id === 'rpa' ? '− ISS' : '− DAS e custos do CNPJ', valor: a.outros })
  if (a.modeloDeclaracao && a.ajusteDeclaracao !== 0) {
    l.push({ rotulo: `${a.ajusteDeclaracao > 0 ? '− IR a pagar' : '+ IR a restituir'} na declaração (${a.modeloDeclaracao})`, valor: Math.abs(a.ajusteDeclaracao) })
  }
  if (a.irpfm > 0) l.push({ rotulo: '− Imposto mínimo (IRPFM), estimativa', valor: a.irpfm })
  l.push({ rotulo: 'Líquido no ano', valor: a.liquido, forte: true })
  if (a.fgts > 0) l.push({ rotulo: 'FGTS depositado (à parte)', valor: a.fgts })
  return l
}

export function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
