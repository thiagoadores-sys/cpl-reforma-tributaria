/**
 * Abre os arquivos enviados (XML soltos ou ZIP, inclusive ZIP dentro de ZIP) e lê cada nota.
 * Tudo acontece no navegador: os XML não são enviados ao servidor, só o resumo das notas.
 */
import type { Dependencias } from '../documentos/leitores'
import { lerXml, partesDoXml, type Lido } from './nfe'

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

export interface Distribuicao {
  /** Notas (e cancelamentos) de cada cliente da carteira, já lidas do ponto de vista dele */
  porCliente: Map<string, { arquivo: string; lido: Lido }[]>
  /** Notas que não são de nenhum cliente da carteira, agrupadas por CNPJ do emitente/destinatário */
  semCliente: { docs: string[]; arquivos: number }[]
  cancelamentos: number
  ignorados: { arquivo: string; motivo: string }[]
}

/**
 * Lote de notas de vários clientes de uma vez: cada nota vai para o cliente cujo CNPJ é emitente
 * ou destinatário (se os dois forem clientes, entra nos dois: venda para um, compra para o outro).
 * Cancelamentos são entregues a todos; a junção só aplica onde a nota existir.
 */
export async function distribuirNotas(
  entradas: { nome: string; bytes: Uint8Array }[],
  clientes: { id: string; cnpj: string }[],
  deps: Pick<Dependencias, 'jszip'>
): Promise<Distribuicao> {
  const porCnpj = new Map(clientes.map((c) => [c.cnpj.replace(/\D/g, ''), c.id]))
  const r: Distribuicao = { porCliente: new Map(), semCliente: [], cancelamentos: 0, ignorados: [] }
  const sem = new Map<string, { docs: string[]; arquivos: number }>()
  const eventos: { arquivo: string; lido: Lido }[] = []
  const add = (id: string, item: { arquivo: string; lido: Lido }) => r.porCliente.set(id, [...(r.porCliente.get(id) ?? []), item])

  async function abrir(nome: string, bytes: Uint8Array, nivel: number) {
    if (/\.xml$/i.test(nome)) {
      const xml = textoDoXml(bytes)
      const partes = partesDoXml(xml)
      if (partes.tipo === 'cancelamento') {
        r.cancelamentos++
        eventos.push({ arquivo: nome, lido: { tipo: 'cancelamento', chave: partes.chave } })
      } else if (partes.tipo === 'outro') {
        const lido = lerXml(xml, '')
        r.ignorados.push({ arquivo: nome, motivo: lido.tipo === 'ignorado' ? lido.motivo : 'Não é uma nota fiscal reconhecida.' })
      } else {
        const ids = [...new Set(partes.docs.map((d) => porCnpj.get(d)).filter((x): x is string => Boolean(x)))]
        if (!ids.length) {
          const k = partes.docs.join('|')
          const g = sem.get(k) ?? { docs: partes.docs, arquivos: 0 }
          g.arquivos++
          sem.set(k, g)
        }
        for (const id of ids) {
          const cnpj = clientes.find((c) => c.id === id)!.cnpj
          add(id, { arquivo: nome, lido: lerXml(xml, cnpj) })
        }
      }
    } else if (/\.zip$/i.test(nome) && nivel < 3) {
      const JSZip = await deps.jszip()
      const zip = await JSZip.loadAsync(bytes)
      for (const f of Object.values(zip.files)) {
        if (f.dir || ignorar(f.name)) continue
        await abrir(f.name, await f.async('uint8array'), nivel + 1)
      }
    } else {
      r.ignorados.push({
        arquivo: nome,
        motivo: /\.pdf$/i.test(nome)
          ? 'PDF não entra como nota: documentos contábeis vão na aba Clientes, e notas fiscais precisam do XML.'
          : 'Formato não aceito (use .xml ou .zip).',
      })
    }
  }
  for (const e of entradas) await abrir(e.nome, e.bytes, 0)
  // Cancelamentos: vão para todos os clientes que receberam notas (a junção ignora quando a nota não é dele)
  // Também vai para o emitente da nota cancelada (CNPJ nas posições 7–20 da chave), mesmo sem notas novas dele neste lote
  for (const ev of eventos) {
    if (ev.lido.tipo !== 'cancelamento') continue
    const emitente = porCnpj.get(ev.lido.chave.slice(6, 20))
    if (emitente && !r.porCliente.has(emitente)) r.porCliente.set(emitente, [])
  }
  for (const id of r.porCliente.keys()) for (const ev of eventos) add(id, ev)
  r.semCliente = [...sem.values()].sort((a, b) => b.arquivos - a.arquivos)
  return r
}
