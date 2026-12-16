/**
 * Leitura de ZIP, PDF e Excel (.xlsx) no próprio navegador: os documentos
 * fiscais NÃO são enviados ao servidor (melhor para a LGPD e sem limite de upload).
 * As bibliotecas (pdf.js e JSZip) são injetadas para o mesmo código rodar
 * no Next.js, na página publicada e nos testes de desempenho.
 */
import type { DocumentoLido } from './extracao'

export interface PdfjsLike {
  getDocument(src: { data: Uint8Array; isEvalSupported?: boolean; useSystemFonts?: boolean }): {
    promise: Promise<{
      numPages: number
      getPage(n: number): Promise<{ getTextContent(): Promise<{ items: Array<{ str?: string; transform?: number[]; width?: number }> }> }>
      destroy?(): Promise<void>
    }>
  }
}

export interface ZipEntrada {
  name: string
  dir: boolean
  async(tipo: 'uint8array'): Promise<Uint8Array>
}
export interface JSZipLike {
  loadAsync(dados: ArrayBuffer | Uint8Array): Promise<{ files: Record<string, ZipEntrada> }>
}

/** OCR (leitura de texto em imagem) para documentos escaneados e fotos. Opcional. */
export interface OcrLike {
  /** Lê as páginas de um PDF sem texto (escaneado) */
  pdf(bytes: Uint8Array, maxPaginas: number): Promise<{ linhas: string[]; paginas: number }>
  /** Lê uma foto ou imagem escaneada (JPG, PNG, WEBP) */
  imagem(bytes: Uint8Array, tipo: string): Promise<string[]>
}

export interface Dependencias {
  pdfjs: () => Promise<PdfjsLike>
  jszip: () => Promise<JSZipLike>
  ocr?: OcrLike
}

export interface ArquivoBruto {
  arquivo: string // nome do arquivo
  pasta: string // pasta dentro do ZIP (uma por empresa)
  bytes: Uint8Array
}

/** Documentos aceitos: PDF (gerado pelo sistema ou escaneado) e fotos/imagens escaneadas. */
const ehPdf = (n: string) => /\.(pdf|jpe?g|png|webp)$/i.test(n)
export const ehImagem = (n: string) => /\.(jpe?g|png|webp)$/i.test(n)
const tipoImagem = (n: string) => (/\.png$/i.test(n) ? 'image/png' : /\.webp$/i.test(n) ? 'image/webp' : 'image/jpeg')
const ignorar = (n: string) => /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(n)

/**
 * Aceita ZIPs (com pastas, inclusive ZIP dentro de ZIP), PDFs e imagens soltas.
 * Pastas que só têm notas fiscais (XML) ou outros ZIPs não viram "cliente sem documentos".
 */
export async function abrirArquivos(
  entradas: { nome: string; bytes: Uint8Array }[],
  deps: Dependencias
): Promise<{ pdfs: ArquivoBruto[]; ignorados: string[]; pastasSemPdf: string[]; xmls: number }> {
  const pdfs: ArquivoBruto[] = []
  const ignorados: string[] = []
  const pastas = new Set<string>() // caminhos completos das pastas vistas nos ZIPs
  const pastasSoNotas = new Set<string>() // pastas com XML/ZIP (notas fiscais, pacotes): não são clientes
  let xmls = 0

  async function abrirZip(bytes: Uint8Array, prefixo: string, nivel: number) {
    const JSZip = await deps.jszip()
    const zip = await JSZip.loadAsync(bytes)
    for (const f of Object.values(zip.files)) {
      if (ignorar(f.name)) continue
      const partes = (prefixo + f.name).split('/').filter(Boolean)
      const ate = f.dir ? partes.length : partes.length - 1
      for (let k = 1; k <= ate; k++) pastas.add(partes.slice(0, k).join('/'))
      if (f.dir) continue
      const arquivo = partes[partes.length - 1]
      const pastaCompleta = partes.slice(0, -1).join('/')
      if (/\.zip$/i.test(arquivo) && nivel < 3) {
        pastasSoNotas.add(pastaCompleta)
        // o conteúdo do ZIP interno fica numa "pasta" com o nome dele (ex.: o ZIP de documentos de um pacote)
        await abrirZip(await f.async('uint8array'), `${pastaCompleta ? pastaCompleta + '/' : ''}${arquivo.replace(/\.zip$/i, '')}/`, nivel + 1)
        continue
      }
      if (/\.xml$/i.test(arquivo)) {
        xmls++
        pastasSoNotas.add(pastaCompleta)
        ignorados.push(partes.join('/'))
        continue
      }
      if (!ehPdf(arquivo)) {
        ignorados.push(partes.join('/'))
        continue
      }
      pdfs.push({ arquivo, pasta: partes.length > 1 ? partes[partes.length - 2] : '', bytes: await f.async('uint8array') })
    }
  }

  for (const e of entradas) {
    if (/\.zip$/i.test(e.nome)) await abrirZip(e.bytes, '', 0)
    else if (ehPdf(e.nome)) pdfs.push({ arquivo: e.nome, pasta: '', bytes: e.bytes })
    else {
      if (/\.xml$/i.test(e.nome)) xmls++
      ignorados.push(e.nome)
    }
  }
  // Pasta de cliente = pasta sem subpastas. As que não têm PDF são informadas para não sumirem,
  // exceto as de notas fiscais (XML) e as que só guardam outros ZIPs.
  const comPdf = new Set(pdfs.map((p) => p.pasta))
  const lista = [...pastas]
  const folhas = lista.filter((p) => !lista.some((q) => q.startsWith(p + '/')))
  const pastasSemPdf = folhas
    .filter((p) => !pastasSoNotas.has(p))
    .map((p) => p.split('/').pop()!)
    .filter((n) => !comPdf.has(n))
  return { pdfs, ignorados, pastasSemPdf, xmls }
}

const agora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/** Extrai o texto de um PDF em linhas, na ordem visual (de cima para baixo, da esquerda para a direita). */
/** Lê qualquer documento aceito: PDF com texto, PDF escaneado (OCR) ou imagem (OCR). */
export async function lerDocumento(arq: ArquivoBruto, deps: Dependencias): Promise<DocumentoLido> {
  const t0 = agora()
  if (ehImagem(arq.arquivo)) {
    if (!deps.ocr) return { arquivo: arq.arquivo, pasta: arq.pasta, paginas: 1, linhas: [], ms: 0, erro: 'Leitura de imagens indisponível' }
    try {
      const linhas = await deps.ocr.imagem(arq.bytes, tipoImagem(arq.arquivo))
      return { arquivo: arq.arquivo, pasta: arq.pasta, paginas: 1, linhas, ms: agora() - t0, ocr: true }
    } catch (e) {
      return { arquivo: arq.arquivo, pasta: arq.pasta, paginas: 1, linhas: [], ms: agora() - t0, erro: `OCR: ${(e as Error).message}` }
    }
  }
  const lido = await lerPdf(arq, deps)
  const semTexto = lido.linhas.join('').replace(/\s/g, '').length < 20
  if (!lido.erro && semTexto && deps.ocr) {
    try {
      const r = await deps.ocr.pdf(arq.bytes, 4) // até 4 páginas: DRE, extrato e balancete cabem nisso
      return { ...lido, linhas: r.linhas, ms: agora() - t0, ocr: true }
    } catch (e) {
      return { ...lido, ms: agora() - t0, avisoOcr: `Não foi possível ler o documento escaneado: ${(e as Error).message}` }
    }
  }
  return lido
}

export async function lerPdf(arq: ArquivoBruto, deps: Dependencias): Promise<DocumentoLido> {
  const t0 = agora()
  try {
    const pdfjs = await deps.pdfjs()
    // pdf.js pode consumir o buffer: envia uma cópia
    const doc = await pdfjs.getDocument({ data: arq.bytes.slice(), isEvalSupported: false, useSystemFonts: true }).promise
    const linhas: string[] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const pagina = await doc.getPage(p)
      const { items } = await pagina.getTextContent()
      const porLinha = new Map<number, { x: number; s: string; w: number }[]>()
      for (const it of items) {
        if (!it.str || !it.transform) continue
        const y = Math.round(it.transform[5] / 3) * 3 // agrupa itens na mesma altura
        porLinha.set(y, [...(porLinha.get(y) ?? []), { x: it.transform[4], s: it.str, w: it.width ?? 0 }])
      }
      for (const y of [...porLinha.keys()].sort((a, b) => b - a)) {
        const itens = porLinha.get(y)!.sort((a, b) => a.x - b.x)
        let texto = ''
        let fim = -Infinity
        for (const it of itens) {
          texto += (texto && it.x - fim > 2 ? ' ' : '') + it.s
          fim = it.x + it.w
        }
        if (texto.trim()) linhas.push(texto.replace(/\s+/g, ' ').trim())
      }
    }
    const paginas = doc.numPages
    await doc.destroy?.()
    return { arquivo: arq.arquivo, pasta: arq.pasta, paginas, linhas, ms: agora() - t0 }
  } catch (e) {
    return { arquivo: arq.arquivo, pasta: arq.pasta, paginas: 0, linhas: [], ms: agora() - t0, erro: (e as Error).message }
  }
}

/** Converte a 1ª planilha de um .xlsx em CSV (";"), para usar a mesma validação da Planilha Base. */
export async function xlsxParaCsv(bytes: Uint8Array, deps: Dependencias): Promise<string> {
  const JSZip = await deps.jszip()
  const zip = await JSZip.loadAsync(bytes)
  const ler = async (n: string) => {
    const f = zip.files[n]
    return f ? new TextDecoder().decode(await f.async('uint8array')) : ''
  }
  const desescapar = (s: string) =>
    s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  const compartilhadas = [...(await ler('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    desescapar([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(''))
  )
  const planilha = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0]
  if (!planilha) throw new Error('Planilha não encontrada no arquivo .xlsx')
  const xml = await ler(planilha)
  const colIdx = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1
  const linhas: string[][] = []
  for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const celulas: string[] = []
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1]
      const tipo = /t="([^"]+)"/.exec(attrs)?.[1]
      const corpo = c[2] ?? ''
      let valor = /<v>([\s\S]*?)<\/v>/.exec(corpo)?.[1] ?? ''
      if (tipo === 's') valor = compartilhadas[Number(valor)] ?? ''
      else if (tipo === 'inlineStr') valor = [...corpo.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')
      valor = desescapar(valor)
      if (ref) celulas[colIdx(ref)] = valor
    }
    const l = Array.from(celulas, (v) => v ?? '')
    if (l.some((v) => v.trim())) linhas.push(l)
  }
  const esc = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  return linhas.map((l) => l.map(esc).join(';')).join('\n')
}
