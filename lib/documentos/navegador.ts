'use client'
/** Carrega pdf.js e JSZip sob demanda (só quando a pessoa importa documentos). */
import type { Dependencias, JSZipLike, PdfjsLike } from './leitores'

let pdf: Promise<PdfjsLike> | null = null

export const depsNavegador: Dependencias = {
  pdfjs: () =>
    (pdf ??= import('pdfjs-dist').then((m) => {
      const url = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)
      m.GlobalWorkerOptions.workerSrc = url.toString()
      // Um único processo de leitura para todos os PDFs (abrir um por arquivo é o que mais custa)
      if (typeof Worker !== 'undefined') m.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' })
      return m as unknown as PdfjsLike
    })),
  jszip: () => import('jszip').then((m) => ((m as { default?: unknown }).default ?? m) as JSZipLike),
}
