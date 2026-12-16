/**
 * Comparação de regimes para um cliente: Simples (no DAS ou Híbrido), Lucro Presumido e Lucro Real.
 * Olha só os tributos sobre consumo. Na escolha entre Presumido e Real pesam também IRPJ/CSLL,
 * que ficam de fora: a recomendação diz isso.
 */
import { SETORES, simularAno, type Ano, type EmpresaInput, type TaxParams } from './taxEngine'

export type OpcaoRegime = 'mei' | 'simples' | 'hibrido' | 'presumido' | 'real'

export const ROTULO_OPCAO: Record<OpcaoRegime, string> = {
  mei: 'MEI',
  simples: 'Simples (IBS/CBS no DAS)',
  hibrido: 'Simples Híbrido (IBS/CBS por fora)',
  presumido: 'Lucro Presumido',
  real: 'Lucro Real',
}

const LIMITES = { mei: 81_000, simples: 4_800_000, presumido: 78_000_000 }

export interface LinhaRegime {
  opcao: OpcaoRegime
  rotulo: string
  elegivel: boolean
  motivo?: string
  atual: boolean
  carga: number
  cargaPct: number
  creditoCliente: number
  /** Carga menos o crédito que o cliente aproveita, ponderado por quanto a empresa vende para empresas */
  custoEfetivo: number
}

export interface Comparacao {
  ano: Ano
  linhas: LinhaRegime[]
  melhor: LinhaRegime
  atual: LinhaRegime
  economia: number // atual − melhor (pelo critério usado)
  criterio: string
  observacoes: string[]
}

const opcaoAtual = (e: EmpresaInput): OpcaoRegime => (e.regime === 'simples' ? (e.simplesHibrido ? 'hibrido' : 'simples') : e.regime)
const pesoB2B = (e: EmpresaInput) => (e.perfil === 'b2b' ? 1 : e.perfil === 'misto' ? 0.5 : 0)

export function compararRegimes(e: EmpresaInput, p: TaxParams, ano: Ano): Comparacao {
  const atual = opcaoAtual(e)
  const opcoes: OpcaoRegime[] = e.regime === 'mei' ? ['mei', 'simples', 'hibrido'] : ['simples', 'hibrido', 'presumido', 'real']
  const peso = pesoB2B(e)
  const linhas = opcoes.map((op): LinhaRegime => {
    const variante: EmpresaInput = {
      ...e,
      regime: op === 'hibrido' ? 'simples' : op,
      simplesHibrido: op === 'hibrido',
      // a alíquota real do DAS só vale para quem já está no Simples
      premissas: e.regime === 'simples' && (op === 'simples' || op === 'hibrido') ? e.premissas : undefined,
    }
    const r = simularAno(variante, p, ano)
    // No Simples, o DAS também carrega IRPJ, CSLL e CPP: para comparar com Presumido/Real, conta só a parte de consumo
    let carga = r.cargaTotal
    if (op === 'simples' || op === 'hibrido') {
      const das = variante.faturamento * ((variante.premissas?.das ?? SETORES[variante.setor].das) / 100)
      carga -= das * (1 - p.partePisCofinsNoDas - p.parteIcmsIssNoDas)
    }
    let elegivel = true
    let motivo: string | undefined
    if (op === 'mei' && e.faturamento > LIMITES.mei) [elegivel, motivo] = [false, 'acima de R$ 81 mil']
    if ((op === 'simples' || op === 'hibrido') && e.faturamento > LIMITES.simples) [elegivel, motivo] = [false, 'acima de R$ 4,8 milhões']
    if (op === 'presumido' && e.faturamento > LIMITES.presumido) [elegivel, motivo] = [false, 'acima de R$ 78 milhões']
    return {
      opcao: op,
      rotulo: ROTULO_OPCAO[op],
      elegivel,
      motivo,
      atual: op === atual,
      carga: Math.max(0, carga),
      cargaPct: e.faturamento > 0 ? (Math.max(0, carga) / e.faturamento) * 100 : 0,
      creditoCliente: r.creditoTransferidoCliente,
      custoEfetivo: Math.max(0, carga) - r.creditoTransferidoCliente * peso,
    }
  })
  const validas = linhas.filter((l) => l.elegivel)
  const chave = (l: LinhaRegime) => (peso > 0 ? l.custoEfetivo : l.carga)
  const melhor = validas.reduce((m, l) => (chave(l) < chave(m) - 1 ? l : m), validas.find((l) => l.atual) ?? validas[0])
  const linhaAtual = linhas.find((l) => l.atual) ?? linhas[0]
  const observacoes: string[] = []
  const temSimples = validas.some((l) => l.opcao === 'simples' || l.opcao === 'hibrido')
  const temGeral = validas.some((l) => l.opcao === 'presumido' || l.opcao === 'real')
  if (temSimples) observacoes.push('No Simples, a carga mostrada é só a parte do DAS que corresponde a tributos sobre consumo (sem IRPJ, CSLL e CPP).')
  if (temSimples && temGeral) {
    observacoes.push('Sair do Simples faz a empresa pagar IRPJ, CSLL e INSS patronal (20% da folha) à parte: essa conta não está aqui e costuma pesar mais.')
  }
  if (validas.some((l) => l.opcao === 'presumido') && validas.some((l) => l.opcao === 'real')) {
    observacoes.push('Entre Presumido e Real, o IRPJ e a CSLL (fora desta conta) costumam decidir: confirme com a apuração do lucro.')
  }
  if (peso > 0) observacoes.push('Como a empresa vende para outras empresas, o crédito que o cliente aproveita entra na comparação.')
  if (ano === 2026) observacoes.push('Em 2026 (ano de teste) a reforma ainda não muda o caixa: compare 2027 em diante.')
  return {
    ano,
    linhas,
    melhor,
    atual: linhaAtual,
    economia: Math.max(0, chave(linhaAtual) - chave(melhor)),
    criterio: peso > 0 ? 'menor custo efetivo (carga − crédito aproveitado pelos clientes empresas)' : 'menor carga sobre consumo',
    observacoes,
  }
}

/** Troca comparável só por tributos sobre consumo (sem IRPJ/CSLL/folha): dentro do Simples (DAS ou Híbrido). */
export const trocaComparavel = (c: Comparacao) =>
  (c.atual.opcao === 'simples' && c.melhor.opcao === 'hibrido') || (c.atual.opcao === 'hibrido' && c.melhor.opcao === 'simples')
