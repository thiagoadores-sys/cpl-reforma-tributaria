/**
 * Formação de preço com todos os tributos sobre consumo.
 * - "Por dentro" (fazem parte do preço): ICMS, ISS, PIS/Cofins, IPI* e DAS — alíquotas cheias do setor/regime.
 * - "Por fora" (somados ao preço, a partir de 2027): CBS, IBS e Imposto Seletivo.
 * O custo informado é sem tributos recuperáveis (o crédito das compras já sai do custo).
 * *IPI tratado como por dentro por simplificação.
 */
import { SETORES, aliquotasDoAno, simularAno, type Ano, type EmpresaInput, type TaxParams } from './taxEngine'

export interface LinhaPreco {
  custo: number
  despesas: number
  margem: number
  porDentro: number
  porDentroPct: number
  precoBase: number // preço sem CBS/IBS/IS
  cbs: number
  ibs: number
  is: number
  precoFinal: number
  creditoCliente: number // o que um cliente empresa recupera
  custoClienteB2B: number
  tributosTotais: number
  tributosPctDoFinal: number
  valido: boolean
}

function linha(custo: number, despesasPct: number, margemPct: number, porDentroPct: number, foraCbs: number, foraIbs: number, foraIs: number, creditoSobreBasePct: number, creditoCbsIbs: boolean, excluiDaBasePct = 0): LinhaPreco {
  const soma = despesasPct + margemPct + porDentroPct
  const valido = soma < 100
  const precoBase = valido ? custo / (1 - soma / 100) : 0
  // CBS/IBS incidem sobre o preço sem o ICMS/ISS/PIS-Cofins destacados
  const baseFora = precoBase * (1 - excluiDaBasePct / 100)
  const cbs = baseFora * (foraCbs / 100)
  const ibs = baseFora * (foraIbs / 100)
  const is = precoBase * (foraIs / 100)
  const porDentro = precoBase * (porDentroPct / 100)
  const precoFinal = precoBase + cbs + ibs + is
  const creditoCliente = (creditoCbsIbs ? cbs + ibs : 0) + precoBase * (creditoSobreBasePct / 100)
  const tributosTotais = porDentro + cbs + ibs + is
  return {
    custo,
    despesas: precoBase * (despesasPct / 100),
    margem: precoBase * (margemPct / 100),
    porDentro,
    porDentroPct,
    precoBase,
    cbs,
    ibs,
    is,
    precoFinal,
    creditoCliente,
    custoClienteB2B: precoFinal - creditoCliente,
    tributosTotais,
    tributosPctDoFinal: precoFinal > 0 ? (tributosTotais / precoFinal) * 100 : 0,
    valido,
  }
}

export function formarPreco(e: EmpresaInput, p: TaxParams, ano: Ano, custo: number, despesasPct: number, margemPct: number) {
  const s = { ...SETORES[e.setor], ...e.premissas }
  const f = e.faturamento || 1
  // Alíquotas cheias (o custo já vem sem os tributos que a empresa recupera)
  const pisCofins = e.regime === 'real' ? p.pisCofinsReal : e.regime === 'presumido' ? p.pisCofinsPresumido : 0
  const geral = e.regime === 'presumido' || e.regime === 'real'

  // Hoje: tudo por dentro
  const dentroHoje = e.regime === 'mei' ? 0 : e.regime === 'simples' ? s.das : pisCofins + s.icms + s.iss + s.ipi
  // O que um cliente empresa do regime regular credita hoje (ICMS e IPI; PIS/Cofins quando o fornecedor é do Real)
  const creditoHoje = geral ? s.icms + s.ipi + (e.regime === 'real' ? pisCofins : 0) : 0
  const hoje = linha(custo, despesasPct, margemPct, dentroHoje, 0, 0, 0, creditoHoje, false)

  // Ano escolhido: o que resta dos tributos atuais por dentro; CBS/IBS/IS por fora
  const r = simularAno(e, p, ano)
  const a = aliquotasDoAno(p, ano)
  const reducao = 1 - Math.min(100, Math.max(0, e.reducaoMedia ?? e.reducao)) / 100
  const regular = geral || (e.regime === 'simples' && e.simplesHibrido && ano >= 2027)
  let dentroAno = 0
  if (geral) dentroAno = (a.pisCofinsAtivo ? pisCofins : 0) + (a.ipiAtivo ? s.ipi : 0) + (s.icms + s.iss) * a.fatorIcmsIss
  else if (e.regime === 'simples') dentroAno = (r.componentes.das / f) * 100 // DAS (menor no Híbrido, sem a parte de CBS/IBS)
  const creditoAno = geral ? (s.icms + (a.ipiAtivo ? s.ipi : 0)) * a.fatorIcmsIss + (a.pisCofinsAtivo && e.regime === 'real' ? pisCofins : 0) : 0
  const foraCbs = regular && !a.anoTeste ? a.cbs * reducao : 0
  const foraIbs = regular && !a.anoTeste ? a.ibs * reducao : 0
  const foraIs = e.isAplicavel && ano >= 2027 ? p.isRef : 0
  // Simples no DAS: o cliente credita só a parte de CBS/IBS embutida no DAS
  const creditoDas = e.regime === 'simples' && !regular ? (r.creditoTransferidoCliente / f) * 100 : 0
  const futuro = linha(custo, despesasPct, margemPct, dentroAno, foraCbs, foraIbs, foraIs, creditoAno + creditoDas, regular, geral ? dentroAno - (a.ipiAtivo ? s.ipi : 0) : 0)
  return { hoje, futuro, ano }
}
