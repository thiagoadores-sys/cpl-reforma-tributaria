'use client'
/** Carrega pdf.js, JSZip e o OCR sob demanda (só quando a pessoa importa documentos). */
import type { Dependencias, JSZipLike, OcrLike, PdfjsLike } from './leitores'

let pdf: Promise<PdfjsLike> | null = null

const carregarPdfjs = () =>
  (pdf ??= import('pdfjs-dist').then((m) => {
    const url = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)
    m.GlobalWorkerOptions.workerSrc = url.toString()
    // Um único processo de leitura para todos os PDFs (abrir um por arquivo é o que mais custa)
    if (typeof Worker !== 'undefined') m.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' })
    return m as unknown as PdfjsLike
  }))

// ---------- OCR (Tesseract.js, carregado do CDN só quando há documento escaneado) ----------
// Roda no navegador: a imagem do documento não é enviada a nenhum servidor.
// O navegador baixa uma vez o motor (~2 MB) e o idioma português (~2 MB), que ficam em cache.
const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'

interface TesseractWorker {
  recognize(img: Blob | HTMLCanvasElement): Promise<{ data: { text: string } }>
  setParameters(p: Record<string, string>): Promise<unknown>
}
interface TesseractGlobal {
  createWorker(lang: string, oem?: number, opcoes?: Record<string, unknown>): Promise<TesseractWorker>
}

let tesseract: Promise<TesseractWorker> | null = null

function carregarScript(src: string) {
  return new Promise<void>((ok, falha) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok()
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.crossOrigin = 'anonymous'
    s.onload = () => ok()
    s.onerror = () => falha(new Error('não foi possível carregar o leitor de documentos escaneados (verifique a internet)'))
    document.head.appendChild(s)
  })
}

const workerOcr = () =>
  (tesseract ??= carregarScript(TESSERACT_URL)
    .then(() => (window as unknown as { Tesseract: TesseractGlobal }).Tesseract.createWorker('por', 1))
    .then(async (w) => {
      // Mantém espaços entre colunas (rótulo ... valor) para achar os números na mesma linha
      await w.setParameters({ preserve_interword_spaces: '1' })
      return w
    })
    .catch((e) => {
      tesseract = null // permite tentar de novo
      throw e
    }))

const linhasDoTexto = (t: string) =>
  t
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

const ocr: OcrLike = {
  async imagem(bytes, tipo) {
    const w = await workerOcr()
    const { data } = await w.recognize(new Blob([bytes.slice()], { type: tipo }))
    return linhasDoTexto(data.text)
  },
  async pdf(bytes, maxPaginas) {
    const [w, pdfjs] = await Promise.all([workerOcr(), carregarPdfjs()])
    type PaginaRender = {
      getViewport(o: { scale: number }): { width: number; height: number }
      render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> }
    }
    const doc = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise
    const linhas: string[] = []
    const total = Math.min(doc.numPages, maxPaginas)
    for (let p = 1; p <= total; p++) {
      const pagina = (await doc.getPage(p)) as unknown as PaginaRender
      // ~200 dpi: bom equilíbrio entre nitidez para o OCR e memória no celular
      const viewport = pagina.getViewport({ scale: 2.8 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas indisponível')
      await pagina.render({ canvasContext: ctx, viewport }).promise
      const { data } = await w.recognize(canvas)
      linhas.push(...linhasDoTexto(data.text))
      canvas.width = canvas.height = 0 // libera memória
    }
    await doc.destroy?.()
    return { linhas, paginas: doc.numPages }
  },
}

export const depsNavegador: Dependencias = {
  pdfjs: carregarPdfjs,
  jszip: () => import('jszip').then((m) => ((m as { default?: unknown }).default ?? m) as JSZipLike),
  ocr,
}
