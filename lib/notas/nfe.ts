import { tratamentoNcm } from './ncm'
/**
 * Leitura de notas fiscais eletrônicas (XML) e consolidação da "vida financeira" do cliente.
 * - NF-e (modelo 55) e NFC-e (modelo 65), com ou sem envelope nfeProc
 * - NFS-e do padrão nacional (infNFSe)
 * - Evento de cancelamento de NF-e (tpEvento 110111)
 * Sem dependências: funciona no navegador e no Node (testes). Os arquivos não são guardados,
 * só o resumo de cada nota.
 */

export type TipoNota = 'venda' | 'compra' | 'devolucao_venda' | 'devolucao_compra'

export interface Tributos {
  icms: number
  pis: number
  cofins: number
  ipi: number
  iss: number
  cbs: number
  ibs: number
}

export interface NotaFiscal {
  chave: string
  modelo: 'NF-e' | 'NFC-e' | 'NFS-e'
  numero: string
  emissao: string // AAAA-MM-DD
  tipo: TipoNota
  cancelada: boolean
  valor: number
  contraparteDoc: string
  contraparteNome: string
  /** Regime do emitente nas compras (CRT): 1 Simples, 2 Simples excesso, 3 normal, 4 MEI */
  crtEmitente: number | null
  tributos: Tributos
  /** Itens da NF-e/NFC-e somados por NCM (para o tratamento por produto) */
  itens?: ItemNcm[]
}

export interface ItemNcm {
  ncm: string
  descricao: string
  valor: number
}

export type Lido =
  | { tipo: 'nota'; nota: NotaFiscal }
  | { tipo: 'cancelamento'; chave: string }
  | { tipo: 'ignorado'; motivo: string }

const TRIBUTOS_ZERO: Tributos = { icms: 0, pis: 0, cofins: 0, ipi: 0, iss: 0, cbs: 0, ibs: 0 }

// ---------- utilitários de XML (por texto, tolerante a prefixos de namespace) ----------
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function bloco(xml: string, nome: string): string {
  const m = new RegExp(`<(?:\\w+:)?${esc(nome)}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${esc(nome)}>`).exec(xml)
  return m ? m[1] : ''
}

const decodificar = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .trim()

const texto = (xml: string, nome: string) => decodificar(bloco(xml, nome))
const numero = (xml: string, nome: string) => {
  const v = Number(texto(xml, nome).replace(',', '.'))
  return Number.isFinite(v) ? v : 0
}
const doc = (xml: string) => (texto(xml, 'CNPJ') || texto(xml, 'CPF')).replace(/\D/g, '')
const atributo = (xml: string, tag: string, attr: string) =>
  new RegExp(`<(?:\\w+:)?${esc(tag)}\\b[^>]*\\b${esc(attr)}="([^"]*)"`).exec(xml)?.[1] ?? ''
const data = (s: string) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '')

// ---------- leitura de um arquivo XML ----------
export function lerXml(xml: string, cnpjCliente: string): Lido {
  const cliente = cnpjCliente.replace(/\D/g, '')
  const conteudo = xml.replace(/^\uFEFF/, '')

  // Evento (cancelamento, carta de correção etc.)
  if (/<(?:\w+:)?infEvento\b/.test(conteudo)) {
    const tpEvento = texto(conteudo, 'tpEvento')
    const chave = texto(conteudo, 'chNFe').replace(/\D/g, '')
    if (tpEvento === '110111' && chave.length === 44) return { tipo: 'cancelamento', chave }
    return { tipo: 'ignorado', motivo: 'Evento que não altera valores (ex.: carta de correção).' }
  }

  if (/<(?:\w+:)?infNFe\b/.test(conteudo)) return lerNFe(conteudo, cliente)
  if (/<(?:\w+:)?infNFSe\b/.test(conteudo)) return lerNFSeNacional(conteudo, cliente)

  if (/<(?:\w+:)?(?:CompNfse|Nfse|ConsultarNfse|tcNfse)\b/i.test(conteudo)) {
    return { tipo: 'ignorado', motivo: 'NFS-e em layout municipal antigo: ainda não lido. Use a NFS-e do padrão nacional.' }
  }
  return { tipo: 'ignorado', motivo: 'Não é um XML de nota fiscal reconhecido.' }
}

function lerNFe(xml: string, cliente: string): Lido {
  const inf = bloco(xml, 'infNFe')
  const chave = atributo(xml, 'infNFe', 'Id').replace(/\D/g, '')
  if (chave.length !== 44) return { tipo: 'ignorado', motivo: 'NF-e sem chave de acesso válida.' }

  // Nota rejeitada/denegada no protocolo não vale
  const cStat = texto(bloco(xml, 'protNFe'), 'cStat')
  if (cStat && !['100', '150'].includes(cStat)) return { tipo: 'ignorado', motivo: `NF-e não autorizada (situação ${cStat}).` }

  const ide = bloco(inf, 'ide')
  const emit = bloco(inf, 'emit')
  const dest = bloco(inf, 'dest')
  const modelo = texto(ide, 'mod') === '65' ? 'NFC-e' : 'NF-e'
  const tpNF = texto(ide, 'tpNF') // 0 entrada, 1 saída
  const devolucao = texto(ide, 'finNFe') === '4'
  const emitDoc = doc(emit)
  const destDoc = dest ? doc(dest) : ''

  let tipo: TipoNota
  let contraparte: string
  if (emitDoc === cliente) {
    if (devolucao) tipo = tpNF === '0' ? 'devolucao_venda' : 'devolucao_compra'
    else tipo = tpNF === '0' ? 'compra' : 'venda'
    contraparte = dest
  } else if (destDoc === cliente) {
    tipo = devolucao ? 'devolucao_venda' : 'compra'
    contraparte = emit
  } else {
    return { tipo: 'ignorado', motivo: 'Nota de outro CNPJ (o cliente não é emitente nem destinatário).' }
  }

  const porNcm = new Map<string, ItemNcm>()
  for (const m of inf.matchAll(/<(?:\w+:)?det\b[^>]*>([\s\S]*?)<\/(?:\w+:)?det>/g)) {
    const prod = bloco(m[1], 'prod')
    const ncm = texto(prod, 'NCM').replace(/\D/g, '')
    if (!ncm) continue
    const it = porNcm.get(ncm) ?? { ncm, descricao: texto(prod, 'xProd').slice(0, 80), valor: 0 }
    it.valor += numero(prod, 'vProd')
    porNcm.set(ncm, it)
  }
  const tot = bloco(inf, 'ICMSTot')
  const ibscbs = bloco(inf, 'IBSCBSTot')
  const crt = Number(texto(emit, 'CRT'))
  const outro = contraparte === dest ? dest : emit

  return {
    tipo: 'nota',
    nota: {
      chave,
      modelo,
      numero: texto(ide, 'nNF'),
      emissao: data(texto(ide, 'dhEmi') || texto(ide, 'dEmi')),
      tipo,
      cancelada: false,
      valor: numero(tot, 'vNF'),
      contraparteDoc: outro ? doc(outro) : '',
      contraparteNome: outro ? texto(outro, 'xNome') : modelo === 'NFC-e' ? 'Consumidor final' : '',
      crtEmitente: tipo === 'compra' && emitDoc !== cliente && crt ? crt : null,
      tributos: {
        ...TRIBUTOS_ZERO,
        icms: numero(tot, 'vICMS') + numero(tot, 'vST'),
        pis: numero(tot, 'vPIS'),
        cofins: numero(tot, 'vCOFINS'),
        ipi: numero(tot, 'vIPI'),
        cbs: numero(bloco(ibscbs, 'gCBS'), 'vCBS'),
        ibs: numero(bloco(ibscbs, 'gIBS'), 'vIBS'),
      },
      ...(porNcm.size ? { itens: [...porNcm.values()].map((i) => ({ ...i, valor: Math.round(i.valor * 100) / 100 })) } : {}),
    },
  }
}

function lerNFSeNacional(xml: string, cliente: string): Lido {
  const inf = bloco(xml, 'infNFSe')
  const chave = atributo(xml, 'infNFSe', 'Id').replace(/\D/g, '')
  if (chave.length < 40) return { tipo: 'ignorado', motivo: 'NFS-e sem chave de acesso válida.' }
  const emit = bloco(inf, 'emit')
  const dps = bloco(xml, 'infDPS')
  const prest = bloco(dps, 'prest')
  const toma = bloco(dps, 'toma')
  const emitDoc = doc(emit) || doc(prest)
  const tomaDoc = doc(toma)

  let tipo: TipoNota
  let outro: string
  if (emitDoc === cliente) {
    tipo = 'venda'
    outro = toma
  } else if (tomaDoc === cliente) {
    tipo = 'compra'
    outro = emit || prest
  } else {
    return { tipo: 'ignorado', motivo: 'NFS-e de outro CNPJ (o cliente não é prestador nem tomador).' }
  }
  const valores = bloco(inf, 'valores')
  const valor = numero(bloco(dps, 'vServPrest'), 'vServ') || numero(valores, 'vLiq')
  return {
    tipo: 'nota',
    nota: {
      chave,
      modelo: 'NFS-e',
      numero: texto(inf, 'nNFSe'),
      emissao: data(texto(dps, 'dhEmi') || texto(inf, 'dhProc')),
      tipo,
      cancelada: false,
      valor,
      contraparteDoc: outro ? doc(outro) : '',
      contraparteNome: outro ? texto(outro, 'xNome') : '',
      crtEmitente: null,
      tributos: { ...TRIBUTOS_ZERO, iss: numero(valores, 'vISSQN') },
    },
  }
}

/**
 * CNPJs/CPFs envolvidos numa nota (emitente e destinatário/tomador), sem decidir venda ou compra.
 * Usado para distribuir um lote de notas entre os clientes da carteira.
 */
export function partesDoXml(xml: string): { tipo: 'nota'; docs: string[] } | { tipo: 'cancelamento'; chave: string } | { tipo: 'outro' } {
  const conteudo = xml.replace(/^\uFEFF/, '')
  if (/<(?:\w+:)?infEvento\b/.test(conteudo)) {
    const chave = texto(conteudo, 'chNFe').replace(/\D/g, '')
    return texto(conteudo, 'tpEvento') === '110111' && chave.length === 44 ? { tipo: 'cancelamento', chave } : { tipo: 'outro' }
  }
  if (/<(?:\w+:)?infNFe\b/.test(conteudo)) {
    const inf = bloco(conteudo, 'infNFe')
    return { tipo: 'nota', docs: [doc(bloco(inf, 'emit')), doc(bloco(inf, 'dest'))].filter(Boolean) }
  }
  if (/<(?:\w+:)?infNFSe\b/.test(conteudo)) {
    const inf = bloco(conteudo, 'infNFSe')
    const dps = bloco(conteudo, 'infDPS')
    return { tipo: 'nota', docs: [doc(bloco(inf, 'emit')), doc(bloco(dps, 'prest')), doc(bloco(dps, 'toma'))].filter(Boolean) }
  }
  return { tipo: 'outro' }
}

// ---------- junção com o que já existe ----------
export interface ResultadoEnvio {
  novas: NotaFiscal[]
  repetidas: number
  canceladas: string[] // chaves marcadas como canceladas
  cancelamentosSemNota: number
  ignorados: { arquivo: string; motivo: string }[]
}

export function mesclarNotas(existentes: NotaFiscal[], lidos: { arquivo: string; lido: Lido }[]) {
  const porChave = new Map(existentes.map((n) => [n.chave, n]))
  const r: ResultadoEnvio = { novas: [], repetidas: 0, canceladas: [], cancelamentosSemNota: 0, ignorados: [] }
  const cancelar: string[] = []
  for (const { arquivo, lido } of lidos) {
    if (lido.tipo === 'ignorado') r.ignorados.push({ arquivo, motivo: lido.motivo })
    else if (lido.tipo === 'nota' && !lido.nota.emissao) r.ignorados.push({ arquivo, motivo: 'Nota sem data de emissão.' })
    else if (lido.tipo === 'cancelamento') cancelar.push(lido.chave)
    else if (porChave.has(lido.nota.chave)) r.repetidas++
    else {
      porChave.set(lido.nota.chave, lido.nota)
      r.novas.push(lido.nota)
    }
  }
  for (const chave of new Set(cancelar)) {
    const n = porChave.get(chave)
    if (!n) r.cancelamentosSemNota++
    else if (!n.cancelada) r.canceladas.push(chave)
  }
  // Não altera os objetos existentes (estado do React): cria cópias das canceladas
  const marcar = new Set(r.canceladas)
  r.novas = r.novas.map((n) => (marcar.has(n.chave) ? { ...n, cancelada: true } : n))
  const todas = [...porChave.values()].map((n) => (marcar.has(n.chave) ? { ...n, cancelada: true } : n))
  todas.sort((a, b) => b.emissao.localeCompare(a.emissao) || b.numero.localeCompare(a.numero))
  return { todas, resultado: r }
}

// ---------- consolidação ----------
export interface Mes {
  mes: string // AAAA-MM
  vendas: number
  compras: number
  notas: number
}

export interface Resumo {
  meses: Mes[] // janela de até 12 meses, terminando no último mês com notas
  mesesCobertos: number // meses do primeiro ao último da janela
  vendas: number
  compras: number
  vendasAnualizadas: number
  comprasAnualizadas: number
  qtdNotas: number
  canceladas: number
  ultimaEmissao: string
  pctComprasComCredito: number | null // compras de fornecedores fora do Simples (CRT 2/3)
  tributosVendas: Tributos
  maioresClientes: { nome: string; doc: string; valor: number; pct: number }[]
  maioresFornecedores: { nome: string; doc: string; valor: number; pct: number; simples: boolean }[]
  produtos: ResumoProdutos | null
}

export interface ResumoProdutos {
  /** Redução média de CBS/IBS ponderada pelo valor vendido de cada NCM (%) */
  reducaoMedia: number
  pctComReducao: number
  pctSeletivo: number
  totalItens: number
  linhas: { ncm: string; descricao: string; valor: number; pct: number; reducao: number; grupo: string; seletivo: boolean }[]
}

const mesDe = (d: string) => d.slice(0, 7)
function somarMes(m: string, n: number) {
  const [a, mm] = m.split('-').map(Number)
  const t = a * 12 + (mm - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

export function resumir(notas: NotaFiscal[]): Resumo | null {
  const validas = notas.filter((n) => !n.cancelada && n.emissao)
  if (!validas.length) return null
  const ultimo = validas.reduce((m, n) => (n.emissao > m ? n.emissao : m), '')
  const fim = mesDe(ultimo)
  const inicio = somarMes(fim, -11)
  const janela = validas.filter((n) => mesDe(n.emissao) >= inicio)

  const meses: Mes[] = []
  for (let m = inicio; m <= fim; m = somarMes(m, 1)) meses.push({ mes: m, vendas: 0, compras: 0, notas: 0 })
  const idx = new Map(meses.map((m, i) => [m.mes, i]))
  const clientes = new Map<string, { nome: string; doc: string; valor: number }>()
  const fornecedores = new Map<string, { nome: string; doc: string; valor: number; simples: boolean }>()
  const trib: Tributos = { ...TRIBUTOS_ZERO }
  let comprasComCrt = 0
  let comprasCredito = 0

  for (const n of janela) {
    const m = meses[idx.get(mesDe(n.emissao))!]
    m.notas++
    if (n.tipo === 'venda') {
      m.vendas += n.valor
      const k = n.contraparteDoc || n.contraparteNome || 'Consumidor final'
      const c = clientes.get(k) ?? { nome: n.contraparteNome || 'Consumidor final', doc: n.contraparteDoc, valor: 0 }
      c.valor += n.valor
      clientes.set(k, c)
      for (const t of Object.keys(trib) as (keyof Tributos)[]) trib[t] += n.tributos[t]
    } else if (n.tipo === 'devolucao_venda') m.vendas -= n.valor
    else if (n.tipo === 'compra') {
      m.compras += n.valor
      const k = n.contraparteDoc || n.contraparteNome
      const simples = n.crtEmitente === 1 || n.crtEmitente === 4
      const f = fornecedores.get(k) ?? { nome: n.contraparteNome, doc: n.contraparteDoc, valor: 0, simples }
      f.valor += n.valor
      fornecedores.set(k, f)
      if (n.crtEmitente) {
        comprasComCrt += n.valor
        if (!simples) comprasCredito += n.valor
      }
    } else if (n.tipo === 'devolucao_compra') m.compras -= n.valor
  }

  const primeiroComNota = meses.findIndex((m) => m.notas > 0)
  const mesesCobertos = meses.length - primeiroComNota
  const vendas = meses.reduce((s, m) => s + m.vendas, 0)
  const compras = meses.reduce((s, m) => s + m.compras, 0)
  const fator = mesesCobertos > 0 ? 12 / mesesCobertos : 1
  const top = <T extends { valor: number }>(mapa: Map<string, T>, total: number) =>
    [...mapa.values()]
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
      .map((x) => ({ ...x, pct: total > 0 ? (x.valor / total) * 100 : 0 }))

  // Produtos vendidos (NCM), ponderados pelo valor, nos 12 meses
  const porNcm = new Map<string, { ncm: string; descricao: string; valor: number }>()
  for (const n of janela) {
    if (n.tipo !== 'venda' || !n.itens) continue
    for (const it of n.itens) {
      const x = porNcm.get(it.ncm) ?? { ncm: it.ncm, descricao: it.descricao, valor: 0 }
      x.valor += it.valor
      porNcm.set(it.ncm, x)
    }
  }
  let produtos: ResumoProdutos | null = null
  const totalItens = [...porNcm.values()].reduce((s, x) => s + x.valor, 0)
  if (totalItens > 0) {
    const linhas = [...porNcm.values()]
      .map((x) => {
        const t = tratamentoNcm(x.ncm)
        return { ...x, pct: (x.valor / totalItens) * 100, reducao: t.reducao, grupo: t.grupo, seletivo: Boolean(t.seletivo) }
      })
      .sort((a, b) => b.valor - a.valor)
    produtos = {
      reducaoMedia: Math.round((linhas.reduce((s, l) => s + l.valor * l.reducao, 0) / totalItens) * 10) / 10,
      pctComReducao: (linhas.filter((l) => l.reducao > 0).reduce((s, l) => s + l.valor, 0) / totalItens) * 100,
      pctSeletivo: (linhas.filter((l) => l.seletivo).reduce((s, l) => s + l.valor, 0) / totalItens) * 100,
      totalItens,
      linhas,
    }
  }

  return {
    produtos,
    meses: meses.slice(primeiroComNota),
    mesesCobertos,
    vendas,
    compras,
    vendasAnualizadas: vendas * fator,
    comprasAnualizadas: compras * fator,
    qtdNotas: janela.length,
    canceladas: notas.filter((n) => n.cancelada).length,
    ultimaEmissao: ultimo,
    pctComprasComCredito: comprasComCrt > 0 ? (comprasCredito / comprasComCrt) * 100 : null,
    tributosVendas: trib,
    maioresClientes: top(clientes, [...clientes.values()].reduce((s, c) => s + c.valor, 0)),
    maioresFornecedores: top(fornecedores, [...fornecedores.values()].reduce((s, c) => s + c.valor, 0)),
  }
}

export const ROTULO_TIPO: Record<TipoNota, string> = {
  venda: 'Venda',
  compra: 'Compra',
  devolucao_venda: 'Devolução de venda',
  devolucao_compra: 'Devolução de compra',
}
