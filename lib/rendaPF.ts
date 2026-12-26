/**
 * "Quanto vou receber?" — formas de uma pessoa física receber um valor e o líquido de cada uma (regras de 2026).
 *
 * Fontes das regras (conferir a cada início de ano):
 * - IRPF mensal e redutor de até R$ 7.350: Lei 15.270/2025 (tabela progressiva sem alteração).
 * - Lucros e dividendos: retenção de 10% sobre o TOTAL quando uma mesma empresa paga mais de R$ 50 mil no mês à mesma pessoa (Lei 15.270/2025).
 * - Imposto mínimo anual (IRPFM): renda anual acima de R$ 600 mil, chegando a 10% em R$ 1,2 milhão.
 * - INSS 2026: Portaria Interministerial MPS/MF nº 13/2026 (teto R$ 8.475,55; salário mínimo R$ 1.621,00).
 * - MEI 2026: limite de R$ 81 mil/ano; DAS de serviços R$ 86,05; MEI não pode ser sócio de outra empresa.
 */

export const REGRAS_2026 = {
  salarioMinimo: 1621,
  tetoInss: 8475.55,
  dependente: 189.59,
  descontoSimplificado: 607.2,
  limiteLucrosMes: 50000,
  aliquotaLucros: 0.1,
  limiteMeiAno: 81000,
  dasMeiServicos: 86.05,
  irpfmPiso: 600000,
  irpfmTeto: 1200000,
}

const R = REGRAS_2026
const arred = (v: number) => Math.round(v * 100) / 100

/** Tabela mensal do IR (sem alteração em 2026). */
const TABELA_IR: [limite: number, aliquota: number, deducao: number][] = [
  [2428.8, 0, 0],
  [2826.65, 0.075, 182.16],
  [3751.05, 0.15, 394.16],
  [4664.68, 0.225, 675.49],
  [Infinity, 0.275, 908.73],
]

/** INSS do empregado (CLT), progressivo por faixa. */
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
 * IR retido no mês. `rendimento` é o bruto tributável (base do redutor da Lei 15.270);
 * as deduções legais (INSS + dependentes) são trocadas pelo desconto simplificado quando ele for maior.
 */
export function irMensal(rendimento: number, inss: number, dependentes = 0) {
  if (rendimento <= 0) return { imposto: 0, base: 0, aliquota: 0, reducao: 0 }
  const deducoes = Math.max(inss + dependentes * R.dependente, R.descontoSimplificado)
  const base = Math.max(0, rendimento - deducoes)
  const faixa = TABELA_IR.find(([lim]) => base <= lim)!
  const bruto = Math.max(0, base * faixa[1] - faixa[2])
  let reducao = 0
  if (rendimento <= 5000) reducao = Math.min(312.89, bruto)
  else if (rendimento <= 7350) reducao = Math.max(0, 978.62 - 0.133145 * rendimento)
  reducao = Math.min(reducao, bruto)
  return { imposto: arred(bruto - reducao), base: arred(base), aliquota: faixa[1], reducao: arred(reducao) }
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
export type RegimePagador = 'simples' | 'presumido-real' | 'nao-sei'
export type FormaId = 'lucros' | 'misto' | 'prolabore' | 'clt' | 'rpa' | 'pj' | 'mei'
export type Enquadramento = 'indicada' | 'possivel' | 'exige-mudanca' | 'nao-cabe'

export interface EntradaRenda {
  valor: number
  recorrente: boolean // todo mês (true) ou pagamento único (false)
  relacao: Relacao
  trabalha: Trabalho
  emiteNota: boolean
  participacao: number // % do capital (só sócio)
  lucroEmpresaMes: number // lucro mensal estimado da empresa (opcional, 0 = não sei)
  regimePagador: RegimePagador
  dependentes: number
  proLaboreMisto: number
  custoCnpjMes: number
  outrasRendasAno: number
}

export const ENTRADA_PADRAO: EntradaRenda = {
  valor: 14000,
  recorrente: true,
  relacao: 'socio',
  trabalha: 'nao-sei',
  emiteNota: false,
  participacao: 1,
  lucroEmpresaMes: 0,
  regimePagador: 'nao-sei',
  dependentes: 0,
  proLaboreMisto: R.salarioMinimo,
  custoCnpjMes: 0,
  outrasRendasAno: 0,
}

export interface Desconto { rotulo: string; valor: number }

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
  extra?: string
  disponivel: boolean
}

export interface ResultadoRenda {
  formas: FormaResultado[]
  indicada: FormaResultado | null
  alertas: { tom: 'atencao' | 'risco' | 'info'; texto: string }[]
  rendaAnual: number
  irpfm: { aplica: boolean; aliquota: number; estimativa: number }
  lucroNecessario: number | null
}

const total = (d: Desconto[]) => arred(d.reduce((s, x) => s + x.valor, 0))

function rotuloRegime(r: RegimePagador) {
  return r === 'simples' ? 'Simples Nacional' : r === 'presumido-real' ? 'Lucro Presumido ou Real' : 'regime não informado (considerado Presumido/Real)'
}

export function simularRenda(e: EntradaRenda): ResultadoRenda {
  const v = Math.max(0, e.valor)
  const meses = e.recorrente ? 12 : 1
  const patronal = e.regimePagador === 'simples' ? 0 : 0.2
  const socio = e.relacao === 'socio'
  const trabalha = e.trabalha === 'sim'
  const formas: FormaResultado[] = []

  /* 1. Distribuição de lucros */
  {
    const retido = v > R.limiteLucrosMes ? arred(v * R.aliquotaLucros) : 0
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
      extra: retido ? undefined : `Isento: até R$ 50 mil por mês da mesma empresa não há retenção.`,
      disponivel: true,
    })
  }

  /* 2. Misto: pró-labore + lucros */
  {
    const pl = Math.min(v, Math.max(0, e.proLaboreMisto))
    const lucros = arred(v - pl)
    const inss = inssContribuinteIndividual(pl)
    const ir = irMensal(pl, inss, e.dependentes).imposto
    const irLucros = lucros > R.limiteLucrosMes ? arred(lucros * R.aliquotaLucros) : 0
    const d: Desconto[] = [
      { rotulo: `INSS 11% sobre o pró-labore`, valor: inss },
      { rotulo: 'IR sobre o pró-labore', valor: ir },
      ...(irLucros ? [{ rotulo: 'IR retido sobre os lucros (10%)', valor: irLucros }] : []),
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
      custoEstimado: e.regimePagador === 'nao-sei',
      extra: 'Conta para a aposentadoria pelo valor do pró-labore.',
      disponivel: true,
    })
  }

  /* 3. Só pró-labore */
  {
    const inss = inssContribuinteIndividual(v)
    const ir = irMensal(v, inss, e.dependentes)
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
      custoEstimado: e.regimePagador === 'nao-sei',
      disponivel: true,
    })
  }

  /* 4. CLT */
  {
    const inss = inssClt(v)
    const ir = irMensal(v, inss, e.dependentes).imposto
    const d: Desconto[] = [
      { rotulo: 'INSS progressivo (7,5% a 14%)', valor: inss },
      { rotulo: 'IR', valor: ir },
    ]
    const liquido = arred(v - total(d))
    // Encargos da empresa (estimativa): FGTS 8% + provisão de 13º e férias + 1/3; fora do Simples, INSS patronal 20% + RAT/terceiros ≈ 6,8%.
    const encargos = 0.08 + (e.regimePagador === 'simples' ? 0 : 0.268)
    const custo = arred(v * (1 + 1 / 12 + 1 / 36) * (1 + encargos))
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
      extra: `Além disso: FGTS de ${brl(v * 0.08)}/mês, 13º e férias + 1/3 (≈ ${brl(liquido * (1 + 1 / 12 + 1 / 36))}/mês na média do ano).`,
      disponivel: true,
    })
  }

  /* 5. Autônomo com RPA */
  {
    const inss = inssContribuinteIndividual(v)
    const ir = irMensal(v, inss, e.dependentes).imposto
    const d: Desconto[] = [
      { rotulo: 'INSS 11% (até o teto)', valor: inss },
      { rotulo: 'IR', valor: ir },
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
      custoEstimado: e.regimePagador === 'nao-sei',
      extra: 'Alguns municípios também retêm ISS do autônomo; confira na sua cidade.',
      disponivel: true,
    })
  }

  /* 6. PJ no Simples (serviços com Fator R) */
  {
    const receitaAno = v * meses
    const rbt12 = v * 12
    // Anexo III exige folha (pró-labore) ≥ 28% da receita: compara com o Anexo V e pró-labore mínimo.
    const opcoes = (['III', 'V'] as const).map((anexo) => {
      const pl = anexo === 'III' ? Math.max(R.salarioMinimo, v * 0.28) : Math.min(v, R.salarioMinimo)
      const aliq = aliquotaSimples(rbt12, anexo)
      const das = arred(v * aliq)
      const inss = inssContribuinteIndividual(pl)
      const ir = irMensal(pl, inss, e.dependentes).imposto
      const d: Desconto[] = [
        { rotulo: `DAS do Simples (Anexo ${anexo}, ${(aliq * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%)`, valor: das },
        { rotulo: 'INSS 11% sobre o pró-labore', valor: inss },
        { rotulo: 'IR sobre o pró-labore', valor: ir },
        ...(e.custoCnpjMes > 0 ? [{ rotulo: 'Custos do CNPJ (contador etc.)', valor: e.custoCnpjMes }] : []),
      ]
      return { anexo, pl, d, liquido: arred(v - total(d)) }
    })
    const ok = Number.isFinite(aliquotaSimples(rbt12, 'III'))
    const melhor = opcoes.reduce((a, b) => (b.liquido > a.liquido ? b : a))
    formas.push({
      id: 'pj',
      nome: 'Empresa própria no Simples (PJ)',
      resumo: `Você emite nota pela sua empresa; melhor cenário: Anexo ${melhor.anexo} com pró-labore de ${brl(melhor.pl)}.`,
      precisa: 'Ter CNPJ e emitir nota fiscal',
      enquadramento: !ok ? 'nao-cabe' : e.relacao === 'empresa' || e.emiteNota ? 'indicada' : 'exige-mudanca',
      motivo: !ok
        ? 'Receita acima do limite do Simples (R$ 4,8 milhões/ano).'
        : e.relacao === 'empresa' || e.emiteNota
          ? 'Para quem presta serviço pela própria empresa e emite nota.'
          : 'Exige abrir empresa e emitir nota; ainda assim, o contrato não pode esconder um emprego.',
      bruto: v,
      descontos: melhor.d,
      liquido: melhor.liquido,
      custoPagador: v,
      custoEstimado: false,
      extra: `Considera atividade de serviço sujeita ao Fator R e receita anual de ${brl(receitaAno)}. Some os custos do CNPJ no campo próprio.`,
      disponivel: ok,
    })
  }

  /* 7. MEI */
  {
    const receitaAno = v * meses
    const acimaLimite = receitaAno > R.limiteMeiAno
    const d: Desconto[] = [{ rotulo: 'DAS-MEI (serviços)', valor: R.dasMeiServicos }]
    const naoCabe = acimaLimite || socio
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
      disponivel: !naoCabe,
    })
  }

  /* Ordem: indicadas, possíveis, exigem mudança, não cabem; dentro de cada grupo, maior líquido. */
  const peso: Record<Enquadramento, number> = { indicada: 0, possivel: 1, 'exige-mudanca': 2, 'nao-cabe': 3 }
  formas.sort((a, b) => peso[a.enquadramento] - peso[b.enquadramento] || b.liquido - a.liquido)
  const indicada = formas.find((f) => f.enquadramento === 'indicada') ?? formas.find((f) => f.enquadramento === 'possivel') ?? null

  /* Renda anual e imposto mínimo (estimativa simplificada) */
  const rendaAnual = arred(v * meses + Math.max(0, e.outrasRendasAno))
  let aliqMin = 0
  if (rendaAnual > R.irpfmPiso) aliqMin = Math.min(0.1, (rendaAnual / 60000 - 10) / 100)
  const irpfm = { aplica: aliqMin > 0, aliquota: aliqMin, estimativa: arred(rendaAnual * aliqMin) }

  /* Lucro necessário para a distribuição ser proporcional */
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
    alertas.push({ tom: 'info', texto: 'Como sócio, você responde por obrigações da empresa em algumas situações. Leia o contrato social antes de assinar.' })
  }
  if (v > R.limiteLucrosMes) {
    alertas.push({ tom: 'atencao', texto: 'Acima de R$ 50 mil por mês da mesma empresa, os lucros têm retenção de 10% sobre o valor total, não só sobre o excedente.' })
  }
  if (irpfm.aplica) {
    alertas.push({ tom: 'atencao', texto: `Renda anual estimada de ${brl(rendaAnual)}: entra no imposto mínimo (IRPFM), com alíquota de ${(aliqMin * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%. Do mínimo de ${brl(irpfm.estimativa)} se desconta o IR já pago no ano; a diferença, se houver, é paga na declaração.` })
  } else if (rendaAnual > 0) {
    alertas.push({ tom: 'info', texto: `Renda anual estimada de ${brl(rendaAnual)}: abaixo de R$ 600 mil, não há imposto mínimo anual (IRPFM).` })
  }
  if (e.regimePagador === 'nao-sei') {
    alertas.push({ tom: 'info', texto: `O custo para quem paga considera ${rotuloRegime(e.regimePagador)}. Informe o regime da empresa para refinar.` })
  }

  return { formas, indicada, alertas, rendaAnual, irpfm, lucroNecessario }
}

export function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
