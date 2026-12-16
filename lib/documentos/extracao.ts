/**
 * Extração de dados de documentos fiscais/contábeis em PDF (texto já extraído).
 * Lógica pura, sem dependências: recebe as linhas de texto de cada PDF e devolve
 * os campos encontrados, de onde vieram e com que confiança.
 *
 * Documentos reconhecidos:
 *  - Extrato do Simples Nacional (PGDAS-D): CNPJ, nome, RBT12, receita do PA e DAS do período
 *  - Declaração anual do MEI (DASN-SIMEI): CNPJ, nome e receita bruta do ano
 *  - Em qualquer documento: CNAE principal → setor e perfil de venda sugeridos
 *  - DRE: receita bruta, compras ou custo (CMV/CPV/CSP), receita líquida, lucro líquido
 *  - Balancete: receitas e compras
 *
 * IMPORTANTE: os padrões de texto precisam ser calibrados com PDFs reais dos clientes
 * (cada sistema contábil formata de um jeito). Por isso toda importação passa por revisão.
 */
import { SETORES, type Perfil, type Regime, type Setor } from '../taxEngine'
import { soDigitos, validarCNPJ } from '../validators'

export type TipoDocumento = 'pgdas' | 'dasn' | 'dre' | 'balancete' | 'desconhecido'
export type Confianca = 'alta' | 'media' | 'baixa'

export const ROTULO_TIPO: Record<TipoDocumento, string> = {
  pgdas: 'Extrato do Simples (PGDAS-D)',
  dasn: 'Declaração do MEI (DASN-SIMEI)',
  dre: 'DRE',
  balancete: 'Balancete',
  desconhecido: 'Não reconhecido',
}

export interface DocumentoLido {
  arquivo: string
  pasta: string
  paginas: number
  linhas: string[]
  ms: number // tempo de leitura do PDF
  erro?: string
  /** Texto obtido por OCR (documento escaneado ou foto): valores precisam de conferência */
  ocr?: boolean
  avisoOcr?: string
}

export interface Achado<T> {
  valor: T
  origem: string // "arquivo · rótulo encontrado"
  confianca: Confianca
}

export interface DadosDocumento {
  arquivo: string
  pasta: string
  tipo: TipoDocumento
  semTexto: boolean
  ocr?: boolean
  paginas: number
  ms: number
  cnpj?: Achado<string>
  razaoSocial?: Achado<string>
  regime?: Achado<Regime>
  faturamento?: Achado<number>
  compras?: Achado<number>
  margemPct?: Achado<number>
  dasEfetivo?: Achado<number> // alíquota efetiva real do DAS (%)
  cnae?: Achado<string> // CNAE principal, só dígitos (7)
  periodo?: string
  avisos: string[]
}

// ---------- utilidades de texto ----------

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

/** "1.234.567,89" → 1234567.89; "(1.000,00)" ou "-1.000,00" → -1000 */
export function lerValorBR(txt: string): number | null {
  const m = /(\(?)\s*(-)?\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})\s*(\)?)/.exec(txt)
  if (!m) return null
  const n = Number(m[3].replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(n)) return null
  return (m[1] === '(' && m[4] === ')') || m[2] === '-' ? -n : n
}

/** Procura o rótulo e devolve o primeiro valor monetário depois dele (mesma linha ou a seguinte). */
function valorApos(linhas: string[], rotulo: RegExp): { valor: number; rotulo: string } | null {
  for (let i = 0; i < linhas.length; i++) {
    const l = semAcento(linhas[i])
    const m = rotulo.exec(l)
    if (!m) continue
    const resto = linhas[i].slice(m.index + m[0].length)
    const v = lerValorBR(resto) ?? (i + 1 < linhas.length ? lerValorBR(linhas[i + 1]) : null)
    if (v !== null) return { valor: v, rotulo: m[0].trim() }
  }
  return null
}

function primeiroCnpj(texto: string): string | null {
  const re = /\b(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})\b/g
  let m: RegExpExecArray | null
  while ((m = re.exec(texto))) if (validarCNPJ(m[1])) return soDigitos(m[1])
  return null
}

function razaoSocial(linhas: string[]): string | null {
  for (const l of linhas) {
    const m = /(?:raz[aã]o social|nome empresarial|empresa|contribuinte)\s*:\s*(.+)/i.exec(l)
    if (m) {
      const nome = m[1].replace(/\s*(CNPJ|CPF|C\.N\.P\.J)\b.*$/i, '').replace(/\s{2,}.*/, '').trim()
      if (nome.length >= 3) return nome
    }
  }
  return null
}

export function classificar(texto: string): TipoDocumento {
  const t = semAcento(texto).toLowerCase()
  if (/dasn-?simei|declaracao anual (simplificada )?(para o |do )?microempreendedor/.test(t)) return 'dasn'
  if (/pgdas|extrato do simples nacional|documento de arrecadacao do simples/.test(t)) return 'pgdas'
  if (/demonstracao do resultado|\bd\.?r\.?e\.?\b/.test(t)) return 'dre'
  if (/balancete/.test(t)) return 'balancete'
  return 'desconhecido'
}

function regimeNoTexto(texto: string): Regime | null {
  const t = semAcento(texto).toLowerCase()
  if (/microempreendedor individual|\bsimei\b|\bmei\b/.test(t)) return 'mei'
  if (/lucro real/.test(t)) return 'real'
  if (/lucro presumido/.test(t)) return 'presumido'
  if (/simples nacional/.test(t)) return 'simples'
  return null
}

// ---------- extração por documento ----------

export function extrairDocumento(doc: DocumentoLido): DadosDocumento {
  const texto = doc.linhas.join('\n')
  const base: DadosDocumento = {
    arquivo: doc.arquivo,
    pasta: doc.pasta,
    tipo: 'desconhecido',
    semTexto: texto.replace(/\s/g, '').length < 20,
    ocr: doc.ocr,
    paginas: doc.paginas,
    ms: doc.ms,
    avisos: doc.avisoOcr ? [doc.avisoOcr] : [],
  }
  if (doc.erro) return { ...base, avisos: [`Não foi possível abrir o PDF: ${doc.erro}`] }
  if (base.semTexto) {
    return {
      ...base,
      avisos: [
        ...base.avisos,
        doc.ocr
          ? 'Não foi possível ler o texto da imagem (foto escura, torta ou com baixa resolução). Envie uma digitalização mais nítida ou o PDF original.'
          : 'PDF sem texto (escaneado ou imagem): os valores precisam ser digitados ou o PDF original gerado pelo sistema.',
      ],
    }
  }
  const tipo = classificar(texto)
  const d: DadosDocumento = { ...base, tipo }
  // Texto lido por OCR pode ter erros de leitura: rebaixa a confiança e sinaliza a origem
  const ach = <T,>(valor: T, rotulo: string, confianca: Confianca): Achado<T> => ({
    valor,
    origem: `${doc.arquivo} · ${rotulo}${doc.ocr ? ' (lido de imagem: confira)' : ''}`,
    confianca: doc.ocr && confianca === 'alta' ? 'media' : doc.ocr ? 'baixa' : confianca,
  })
  if (doc.ocr) d.avisos.push('Documento escaneado lido por OCR: confira os valores antes de importar.')

  const cnpj = primeiroCnpj(texto)
  if (cnpj) d.cnpj = ach(cnpj, 'CNPJ', 'alta')
  const nome = razaoSocial(doc.linhas)
  if (nome) d.razaoSocial = ach(nome, 'nome empresarial', 'alta')
  const reg = tipo === 'pgdas' ? 'simples' : tipo === 'dasn' ? 'mei' : regimeNoTexto(texto)
  const regOficial = tipo === 'pgdas' || tipo === 'dasn'
  if (reg) d.regime = ach(reg as Regime, tipo === 'pgdas' ? 'documento do Simples' : tipo === 'dasn' ? 'declaração do MEI' : 'regime citado no documento', regOficial ? 'alta' : 'media')
  const cnae = /cnae[^\d]{0,40}(\d[\d.\-/ ]{6,12}\d)/i.exec(semAcento(texto))
  const cnaeDig = cnae ? soDigitos(cnae[1]).slice(0, 7) : ''
  if (cnaeDig.length === 7) d.cnae = ach(cnaeDig, `CNAE ${formatarCnae(cnaeDig)}`, 'alta')

  if (tipo === 'dasn') {
    const ano = /ano[- ]calendario[^\d]{0,10}(20\d{2})/i.exec(semAcento(texto))
    if (ano) d.periodo = ano[1]
    const receita = valorApos(doc.linhas, /receita bruta total|valor da receita bruta/i)
    if (receita && receita.valor > 0) d.faturamento = ach(receita.valor, 'receita bruta do ano (DASN-SIMEI)', 'alta')
    else d.avisos.push('Receita bruta não encontrada na declaração do MEI.')
  }

  if (tipo === 'pgdas') {
    const pa = /per[ií]odo de apura[cç][aã]o[^\d]*(\d{2}\/\d{4})/i.exec(semAcento(texto))
    if (pa) d.periodo = pa[1]
    const rbt12 = valorApos(doc.linhas, /rbt12|receita bruta acumulada nos doze meses anteriores/i)
    if (rbt12) d.faturamento = ach(rbt12.valor, 'RBT12 (receita dos últimos 12 meses)', 'alta')
    const rpa = valorApos(doc.linhas, /receita bruta do (pa|periodo de apuracao)|\(rpa\)/i)
    const das = valorApos(doc.linhas, /valor total do debito (declarado|exigivel)|total do debito (declarado|exigivel)/i)
    if (rpa && das && rpa.valor > 0) {
      d.dasEfetivo = ach(Math.round((das.valor / rpa.valor) * 10000) / 100, 'DAS ÷ receita do período', 'media')
    }
    if (!rbt12) d.avisos.push('RBT12 não encontrado no extrato.')
  }

  if (tipo === 'dre' || tipo === 'balancete') {
    const conf: Confianca = tipo === 'dre' ? 'alta' : 'media'
    const bruta = valorApos(doc.linhas, /receita (operacional )?bruta( de (vendas|servicos))?|faturamento bruto|vendas de mercadorias|receita de servicos/i)
    if (bruta && bruta.valor > 0) d.faturamento = ach(bruta.valor, bruta.rotulo, conf)
    const compras = valorApos(doc.linhas, /compras (de mercadorias|de materias?-primas?|de insumos|liquidas)|^\s*compras\b/i)
    if (compras && compras.valor !== 0) {
      d.compras = ach(Math.abs(compras.valor), compras.rotulo, conf)
    } else {
      const custo = valorApos(doc.linhas, /custo das mercadorias vendidas|custo dos produtos vendidos|custo dos servicos prestados|\(?\b(cmv|cpv|csp)\b\)?/i)
      if (custo && custo.valor !== 0) {
        d.compras = ach(Math.abs(custo.valor), `${custo.rotulo} (estimativa pelo custo)`, 'baixa')
        d.avisos.push('Compras estimadas pelo custo das vendas: confira se o valor representa compras com crédito.')
      }
    }
    const liquida = valorApos(doc.linhas, /receita (operacional )?liquida/i)
    const lucro = valorApos(doc.linhas, /(lucro|prejuizo|resultado) liquido( do (exercicio|periodo))?/i)
    const baseMargem = liquida?.valor ?? bruta?.valor
    if (lucro && baseMargem && baseMargem > 0) {
      d.margemPct = ach(Math.round((lucro.valor / baseMargem) * 1000) / 10, 'lucro líquido ÷ receita líquida', 'media')
    }
    const ano = /(?:exerc[ií]cio|per[ií]odo|ano)[^\d]{0,30}(20\d{2})/i.exec(texto)
    if (ano) d.periodo = ano[1]
    if (/\bmensal\b|\bm[eê]s de\b/i.test(texto)) d.avisos.push('O documento parece mensal: confirme se o faturamento é anual.')
  }

  if (tipo === 'desconhecido') d.avisos.push('Tipo de documento não reconhecido; apenas CNPJ e nome foram lidos.')
  return d
}

// ---------- consolidação por empresa ----------

export interface EmpresaRevisao {
  chave: string // pasta ou CNPJ
  documentos: DadosDocumento[]
  semDocumentos?: boolean // pasta do ZIP sem nenhum PDF
  cnpj: string
  razaoSocial: string
  regime: Regime | ''
  setor: Setor | ''
  perfil: Perfil | ''
  faturamento: number
  compras: number
  pctFornecedoresCredito: number
  pctRepasse: number
  margemPct?: number
  dasEfetivo?: number
  origem: Partial<Record<'cnpj' | 'razaoSocial' | 'regime' | 'faturamento' | 'compras' | 'margemPct' | 'dasEfetivo' | 'cnae', Achado<unknown>>>
  avisos: string[]
}

const PESO: Record<TipoDocumento, number> = { pgdas: 3, dasn: 3, dre: 2, balancete: 1, desconhecido: 0 }

const formatarCnae = (c: string) => `${c.slice(0, 4)}-${c.slice(4, 5)}/${c.slice(5, 7)}`

/** Setor e perfil de venda sugeridos pela divisão do CNAE (2 primeiros dígitos). A pessoa confirma na revisão. */
export function sugestaoPorCnae(cnae: string): { setor: Setor; perfil: Perfil } {
  const div = Number(cnae.slice(0, 2))
  if (div <= 3) return { setor: 'agro', perfil: 'b2b' }
  if (div <= 33) return { setor: 'industria', perfil: 'b2b' }
  if (div >= 41 && div <= 43) return { setor: 'construcao', perfil: 'misto' }
  if (div === 45) return { setor: 'comercio', perfil: 'misto' }
  if (div === 46) return { setor: 'comercio', perfil: 'b2b' }
  if (div === 47) return { setor: 'comercio', perfil: 'b2c' }
  if (div === 62 || div === 63) return { setor: 'tecnologia', perfil: 'b2b' }
  if (div === 85) return { setor: 'educacao', perfil: 'b2c' }
  if (div >= 86 && div <= 88) return { setor: 'saude', perfil: 'b2c' }
  if ([69, 70, 71, 73, 74, 77, 78, 80, 81, 82].includes(div)) return { setor: 'servicos', perfil: 'b2b' }
  return { setor: 'servicos', perfil: div >= 94 ? 'b2c' : 'misto' }
}
const PESO_CONF: Record<Confianca, number> = { alta: 3, media: 2, baixa: 1 }

function melhor<T>(lista: (Achado<T> & { tipo: TipoDocumento; periodo?: string })[]): (Achado<T> & { tipo: TipoDocumento }) | undefined {
  return [...lista].sort(
    (a, b) =>
      PESO_CONF[b.confianca] - PESO_CONF[a.confianca] ||
      PESO[b.tipo] - PESO[a.tipo] ||
      ordemPeriodo(b.periodo) - ordemPeriodo(a.periodo) // mais recente primeiro
  )[0]
}
function ordemPeriodo(p?: string) {
  if (!p) return 0
  const m = /(\d{2})\/(\d{4})/.exec(p)
  return m ? Number(m[2]) * 12 + Number(m[1]) : Number(p) * 12 + 12
}

/** Agrupa os documentos por pasta do ZIP (uma pasta = uma empresa); sem pasta, agrupa pelo CNPJ. */
export function consolidar(docs: DadosDocumento[], pastasSemPdf: string[] = []): EmpresaRevisao[] {
  const grupos = new Map<string, DadosDocumento[]>()
  for (const d of docs) {
    const chave = d.pasta || (d.cnpj ? `cnpj:${d.cnpj.valor}` : `arquivo:${d.arquivo}`)
    grupos.set(chave, [...(grupos.get(chave) ?? []), d])
  }
  const out: EmpresaRevisao[] = []
  for (const [chave, lista] of grupos) {
    const juntar = <K extends 'cnpj' | 'razaoSocial' | 'regime' | 'faturamento' | 'compras' | 'margemPct' | 'dasEfetivo' | 'cnae'>(k: K) =>
      melhor(lista.flatMap((d) => (d[k] ? [{ ...(d[k] as Achado<NonNullable<DadosDocumento[K]>['valor']>), tipo: d.tipo, periodo: d.periodo }] : [])))
    const cnpj = juntar('cnpj')
    const nome = juntar('razaoSocial')
    const regime = juntar('regime')
    const fat = juntar('faturamento')
    const compras = juntar('compras')
    const margem = juntar('margemPct')
    const das = juntar('dasEfetivo')
    const cnae = juntar('cnae')
    const sugestao = cnae ? sugestaoPorCnae(cnae.valor) : null
    const avisos = lista.flatMap((d) => d.avisos.map((a) => `${d.arquivo}: ${a}`))
    const cnpjs = new Set(lista.flatMap((d) => (d.cnpj ? [d.cnpj.valor] : [])))
    if (cnpjs.size > 1) avisos.push('A pasta tem documentos de CNPJs diferentes: confira se são da mesma empresa.')
    const fats = lista.flatMap((d) => (d.faturamento && d.tipo !== 'pgdas' ? [d.faturamento.valor] : []))
    if (fats.length > 1 && Math.max(...fats) > Math.min(...fats) * 1.2) avisos.push('Os documentos trazem faturamentos diferentes; foi usado o de maior confiança.')
    out.push({
      chave,
      documentos: lista,
      cnpj: cnpj?.valor ?? '',
      razaoSocial: nome?.valor ?? (chave.startsWith('arquivo:') || chave.startsWith('cnpj:') ? '' : chave),
      regime: regime?.valor ?? '',
      setor: sugestao?.setor ?? '',
      perfil: sugestao?.perfil ?? '',
      faturamento: fat?.valor ?? 0,
      compras: compras?.valor ?? 0,
      pctFornecedoresCredito: 70, // não vem nos PDFs: premissa ajustável
      pctRepasse: 50,
      margemPct: margem?.valor,
      dasEfetivo: das?.valor,
      origem: { cnpj, razaoSocial: nome, regime, faturamento: fat, compras, margemPct: margem, dasEfetivo: das, cnae },
      avisos,
    })
  }
  // Pastas sem nenhum PDF: aparecem como "cliente sem documentos" (não somem da lista)
  for (const pasta of pastasSemPdf) {
    if (grupos.has(pasta)) continue
    out.push({
      chave: pasta,
      documentos: [],
      semDocumentos: true,
      cnpj: '',
      razaoSocial: pasta,
      regime: '',
      setor: '',
      perfil: '',
      faturamento: 0,
      compras: 0,
      pctFornecedoresCredito: 70,
      pctRepasse: 50,
      origem: {},
      avisos: ['Nenhum PDF nesta pasta.'],
    })
  }
  return out
}

// ---------- dados incompletos e pedido de documentos ----------

export type ChavePendencia = 'faturamento' | 'compras' | 'margem' | 'das' | 'legivel'

/** Dado que não veio dos documentos e qual documento resolveria. */
export interface Pendencia {
  chave: ChavePendencia
  dado: string
  documento: string
}

export type StatusRevisao = 'pronta' | 'incompleta' | 'pendente'

/** O que faltou nos documentos (a simulação usa estimativa nesses pontos). */
export function faltantes(e: EmpresaRevisao): Pendencia[] {
  const out: Pendencia[] = []
  const simples = e.regime === 'simples' || e.regime === 'mei'
  if (e.documentos.some((d) => d.semTexto)) {
    out.push({ chave: 'legivel', dado: 'documento legível', documento: 'PDF original gerado pelo sistema (o enviado é uma imagem escaneada)' })
  }
  if (!(e.faturamento > 0)) {
    out.push({
      chave: 'faturamento',
      dado: 'faturamento',
      documento: e.regime === 'mei' ? 'Declaração anual do MEI (DASN-SIMEI)' : simples ? 'Extrato do Simples (PGDAS-D)' : 'DRE do último exercício',
    })
  }
  if (!e.origem.compras && !(e.compras > 0) && e.regime !== 'mei') {
    out.push({ chave: 'compras', dado: 'compras com crédito', documento: simples ? 'relatório de compras ou DRE' : 'DRE ou balancete' })
  }
  if (e.margemPct === undefined) out.push({ chave: 'margem', dado: 'margem líquida', documento: 'DRE do último exercício' })
  if (e.regime === 'simples' && e.dasEfetivo === undefined) {
    out.push({ chave: 'das', dado: 'alíquota real do DAS', documento: 'Extrato do Simples (PGDAS-D) mais recente' })
  }
  return out
}

export function statusRevisao(e: EmpresaRevisao, cnpjsExistentes: string[] = []): StatusRevisao {
  if (errosRevisao(e, cnpjsExistentes).length) return 'pendente'
  return faltantes(e).length ? 'incompleta' : 'pronta'
}

export const textoPendencia = (p: Pendencia) => `${p.dado} (falta: ${p.documento})`

/** Mensagem pronta para pedir ao cliente os documentos que faltam. */
export function mensagemPedido(cliente: string, lista: Pendencia[], escritorio = 'CPL Soluções Empresariais'): string {
  const porDoc = new Map<string, string[]>()
  for (const p of lista) porDoc.set(p.documento, [...(porDoc.get(p.documento) ?? []), p.dado])
  const itens = [...porDoc].map(([doc, dados]) => `• ${doc} — para ${dados.join(', ')}`).join('\n')
  return (
    `Olá! Estamos preparando a simulação da Reforma Tributária de ${cliente || 'sua empresa'}.\n` +
    `Para que o resultado use os números reais, precisamos dos documentos abaixo, em PDF:\n${itens}\n\n` +
    `Pode enviar por e-mail ou colocar na pasta compartilhada. Obrigado!\n${escritorio}`
  )
}

/** Erros que impedem a importação (o restante vira aviso). */
export function errosRevisao(e: EmpresaRevisao, cnpjsExistentes: string[] = []): string[] {
  const erros: string[] = []
  if (!validarCNPJ(e.cnpj)) erros.push('CNPJ ausente ou inválido')
  else if (cnpjsExistentes.map(soDigitos).includes(soDigitos(e.cnpj))) erros.push('CNPJ já está na carteira')
  if (e.razaoSocial.trim().length < 3) erros.push('Informe a razão social')
  if (!e.regime) erros.push('Escolha o regime')
  if (!e.setor) erros.push('Escolha o setor')
  if (!e.perfil) erros.push('Escolha o perfil de venda')
  if (!(e.faturamento > 0)) erros.push('Faturamento não encontrado: digite o valor')
  return erros
}

export const SETORES_OPCOES = Object.entries(SETORES).map(([k, s]) => ({ valor: k as Setor, rotulo: s.rotulo }))
