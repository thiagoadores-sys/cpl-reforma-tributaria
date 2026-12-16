/**
 * Abre os arquivos enviados (XML soltos ou ZIP, inclusive ZIP dentro de ZIP) e lê cada nota.
 * Tudo acontece no navegador: os XML não são enviados ao servidor, só o resumo das notas.
 */
import type { Dependencias } from '../documentos/leitores'
import { lerXml, type Lido } from './nfe'

const ignorar = (n: string) => /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(n)
const decod = new TextDecoder('utf-8')

/** XML com declaração ISO-8859-1 (alguns emissores antigos) é decodificado como latin1. */
function textoDoXml(bytes: Uint8Array) {
  const inicio = decod.decode(bytes.subarray(0, 120))
  return /encoding=["']ISO-8859-1["']/i.test(inicio) ? new TextDecoder('iso-8859-1').decode(bytes) : decod.decode(bytes)
}

export async function lerArquivosDeNotas(
  entradas: { nome: string; bytes: Uint8Array }[],
  cnpjCliente: string,
  deps: Pick<Dependencias, 'jszip'>
): Promise<{ arquivo: string; lido: Lido }[]> {
  const saida: { arquivo: string; lido: Lido }[] = []

  async function abrir(nome: string, bytes: Uint8Array, nivel: number) {
    if (/\.xml$/i.test(nome)) {
      saida.push({ arquivo: nome, lido: lerXml(textoDoXml(bytes), cnpjCliente) })
    } else if (/\.zip$/i.test(nome) && nivel < 3) {
      const JSZip = await deps.jszip()
      const zip = await JSZip.loadAsync(bytes)
      for (const f of Object.values(zip.files)) {
        if (f.dir || ignorar(f.name)) continue
        await abrir(f.name, await f.async('uint8array'), nivel + 1)
      }
    } else if (/\.pdf$/i.test(nome)) {
      saida.push({ arquivo: nome, lido: { tipo: 'ignorado', motivo: 'PDF (DANFE) não traz os dados completos: envie o XML da nota.' } })
    } else {
      saida.push({ arquivo: nome, lido: { tipo: 'ignorado', motivo: 'Formato não aceito (use .xml ou .zip).' } })
    }
  }

  for (const e of entradas) await abrir(e.nome, e.bytes, 0)
  return saida
}
