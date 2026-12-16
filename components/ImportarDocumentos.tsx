'use client'
import { useRef, useState, type ReactNode } from 'react'
import { novoId, type Empresa } from '@/lib/companies'
import {
  ROTULO_TIPO, SETORES_OPCOES, consolidar, errosRevisao, extrairDocumento, faltantes, mensagemPedido, statusRevisao, textoPendencia,
  type DadosDocumento, type EmpresaRevisao, type StatusRevisao,
} from '@/lib/documentos/extracao'
import { abrirArquivos, lerDocumento } from '@/lib/documentos/leitores'
import { depsNavegador } from '@/lib/documentos/navegador'
import { PERFIS, REGIMES, SETORES, fmtBRL, type Perfil, type Regime, type Setor } from '@/lib/taxEngine'
import { mascaraDocumento, soDigitos } from '@/lib/validators'

type Fase = 'inicio' | 'lendo' | 'revisao'
type Item = EmpresaRevisao & { incluir: boolean }

interface Props {
  /** 'empresa': a pessoa escolhe UMA empresa para simular; 'lote': várias vão para a carteira (PRO) */
  modo: 'empresa' | 'lote'
  cnpjsExistentes?: string[]
  onConfirmar: (empresas: Empresa[]) => Promise<void> | void
}

const fmtSeg = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`)

const SELO: Record<StatusRevisao | 'sem', { rotulo: string; classe: string }> = {
  pronta: { rotulo: 'Pronta', classe: 'border-sucesso/50 text-sucesso' },
  incompleta: { rotulo: 'Dados incompletos', classe: 'border-alerta/50 text-alerta' },
  pendente: { rotulo: 'Pendente', classe: 'border-erro/50 text-erro' },
  sem: { rotulo: 'Sem documentos', classe: 'border-erro/50 text-erro' },
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}

/** Importação por documentos em PDF (soltos ou em ZIP com uma pasta por empresa), lidos no navegador. */
export function ImportarDocumentos({ modo, cnpjsExistentes = [], onConfirmar }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [fase, setFase] = useState<Fase>('inicio')
  const [prog, setProg] = useState({ atual: 0, total: 0, arquivo: '' })
  const [resumo, setResumo] = useState({ pdfs: 0, paginas: 0, ms: 0, ignorados: [] as string[] })
  const [lista, setLista] = useState<Item[]>([])
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)

  const status = (e: Item): StatusRevisao | 'sem' => (e.semDocumentos && !(e.faturamento > 0) ? 'sem' : statusRevisao(e, cnpjsExistentes))

  async function processar(entradas: { nome: string; bytes: Uint8Array }[]) {
    setFase('lendo')
    setMsg('')
    const t0 = performance.now()
    try {
      const { pdfs, ignorados, pastasSemPdf, xmls } = await abrirArquivos(entradas, depsNavegador)
      const avisoNotas = xmls
        ? `${xmls.toLocaleString('pt-BR')} nota(s) fiscal(is) em XML não entram aqui: envie-as em Importar arquivos → Notas fiscais (XML), escolhendo o cliente.`
        : ''
      if (!pdfs.length && !pastasSemPdf.length) {
        setFase('inicio')
        setMsg(avisoNotas || 'Nenhum documento encontrado. Envie PDFs, fotos (JPG/PNG) ou um ZIP com eles.')
        return
      }
      setMsg(avisoNotas)
      setProg({ atual: 0, total: pdfs.length, arquivo: '' })
      // Lê até 4 PDFs ao mesmo tempo, mantendo a ordem original
      const dados: DadosDocumento[] = new Array(pdfs.length)
      let proximo = 0
      let feitos = 0
      const trabalhador = async () => {
        while (proximo < pdfs.length) {
          const i = proximo++
          dados[i] = extrairDocumento(await lerDocumento(pdfs[i], depsNavegador))
          feitos++
          setProg({ atual: feitos - 1, total: pdfs.length, arquivo: `${pdfs[i].pasta ? pdfs[i].pasta + '/' : ''}${pdfs[i].arquivo}` })
        }
      }
      await Promise.all(Array.from({ length: Math.min(4, pdfs.length) }, trabalhador))
      let jaEscolhida = false
      const empresas = consolidar(dados, pastasSemPdf).map((e) => {
        // Já marca as que têm os dados essenciais (setor e perfil a pessoa escolhe); no modo 'empresa', só uma
        const ok = errosRevisao({ ...e, setor: 'comercio', perfil: 'b2b' }, cnpjsExistentes).length === 0 && !(modo === 'empresa' && jaEscolhida)
        if (ok) jaEscolhida = true
        return { ...e, incluir: ok }
      })
      setResumo({ pdfs: pdfs.length, paginas: dados.reduce((s, d) => s + d.paginas, 0), ms: performance.now() - t0, ignorados })
      setLista(empresas)
      setFase('revisao')
    } catch (e) {
      setFase('inicio')
      setMsg(`Não foi possível ler os arquivos: ${(e as Error).message}`)
    }
  }

  async function escolher(files: FileList | null) {
    if (!files?.length) return
    processar(await Promise.all([...files].map(async (f) => ({ nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))))
  }

  async function exemplo() {
    const r = await fetch('/exemplos/documentos-exemplo.zip')
    processar([{ nome: 'documentos-exemplo.zip', bytes: new Uint8Array(await r.arrayBuffer()) }])
  }

  const alterar = (i: number, p: Partial<Item>) =>
    setLista((l) => l.map((e, j) => (j === i ? { ...e, ...p } : modo === 'empresa' && p.incluir ? { ...e, incluir: false } : e)))

  const paraEmpresa = (e: EmpresaRevisao, i: number): Empresa => ({
    id: novoId(),
    codigo: `DOC-${String(i + 1).padStart(3, '0')}`,
    razaoSocial: e.razaoSocial.trim(),
    cnpj: mascaraDocumento(e.cnpj),
    regime: e.regime as Regime,
    setor: e.setor as Setor,
    perfil: e.perfil as Perfil,
    faturamento: e.faturamento,
    compras: e.compras,
    pctFornecedoresCredito: e.pctFornecedoresCredito,
    pctRepasse: e.pctRepasse,
    simplesHibrido: false,
    ressarcimentoRecente: false,
    reducao: SETORES[e.setor as Setor].reducaoSugerida,
    isAplicavel: false,
    margemAtualPct: e.margemPct,
    dasEfetivo: e.regime === 'simples' ? e.dasEfetivo : undefined,
    pendencias: faltantes(e).filter((p) => p.chave !== 'faturamento' && p.chave !== 'legivel'),
  })

  const importaveis = lista.filter((e) => e.incluir && errosRevisao(e, cnpjsExistentes).length === 0)
  const contagem = lista.reduce(
    (acc, e) => ({ ...acc, [status(e)]: acc[status(e)] + 1 }),
    { pronta: 0, incompleta: 0, pendente: 0, sem: 0 } as Record<StatusRevisao | 'sem', number>
  )
  const pedidos = lista
    .map((e) => ({ e, falta: faltantes(e) }))
    .filter((x) => x.falta.length > 0)
    .map((x) => ({ nome: x.e.razaoSocial || x.e.chave, texto: mensagemPedido(x.e.razaoSocial || x.e.chave, x.falta), falta: x.falta }))

  async function confirmar() {
    setSalvando(true)
    try {
      const incompletas = importaveis.filter((e) => faltantes(e).length > 0).length
      await onConfirmar(importaveis.map(paraEmpresa))
      setMsg(
        `${importaveis.length} empresa(s) importada(s).` +
          (incompletas ? ` ${incompletas} com dados incompletos: a simulação usa estimativas até os documentos chegarem.` : '')
      )
      setLista([])
      setFase('inicio')
    } catch (e) {
      setMsg(`Erro ao salvar: ${(e as Error).message}`)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-4">
      {fase === 'inicio' && (
        <div
          className="rounded-2xl border border-dashed border-borda p-5 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            escolher(e.dataTransfer.files)
          }}
        >
          <p className="font-semibold">Arraste um ZIP, PDFs ou fotos dos documentos aqui</p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-suave">
            {modo === 'lote' ? 'Use um ZIP com uma pasta por empresa. ' : ''}PDF gerado pelo sistema contábil (melhor), PDF
            escaneado ou foto (JPG/PNG) — escaneados são lidos por OCR e precisam de conferência. Os arquivos são lidos no seu navegador e não são
            enviados nem guardados.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primario" onClick={() => input.current?.click()}>Escolher arquivos</button>
            <button type="button" className="btn-fantasma" onClick={exemplo}>Testar com ZIP de exemplo</button>
          </div>
          <input
            ref={input}
            type="file"
            multiple
            accept=".zip,.pdf,.jpg,.jpeg,.png,.webp,application/zip,application/pdf,image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Arquivos ZIP, PDF ou imagens"
            onChange={(e) => escolher(e.target.files)}
          />
        </div>
      )}

      {fase === 'lendo' && (
        <div className="rounded-2xl border border-borda p-5" aria-live="polite">
          <p className="text-sm font-semibold">Lendo documentos… {prog.total ? `${prog.atual + 1} de ${prog.total}` : 'abrindo os arquivos'}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-painel-2">
            <div className="h-full bg-teal transition-all" style={{ width: `${prog.total ? ((prog.atual + 1) / prog.total) * 100 : 5}%` }} />
          </div>
          <p className="mt-1 truncate text-xs text-suave">{prog.arquivo}</p>
          <p className="mt-1 text-xs text-suave">Documentos escaneados e fotos levam alguns segundos a mais (leitura de imagem).</p>
        </div>
      )}

      {fase === 'revisao' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-painel-2 p-3 text-sm">
            <p>
              <strong>{resumo.pdfs} PDF(s)</strong> · {resumo.paginas} página(s) lidas em <strong>{fmtSeg(resumo.ms)}</strong> · {lista.length} cliente(s):{' '}
              <span className="text-sucesso">{contagem.pronta} pronta(s)</span> · <span className="text-alerta">{contagem.incompleta} com dados incompletos</span> ·{' '}
              <span className="text-erro">{contagem.pendente} pendente(s)</span>
              {contagem.sem > 0 && <span className="text-erro"> · {contagem.sem} sem documentos</span>}
              {resumo.ignorados.length > 0 && <span className="text-suave"> · {resumo.ignorados.length} arquivo(s) ignorado(s)</span>}
            </p>
            <button type="button" className="btn-fantasma px-2 py-1 text-xs" onClick={() => setFase('inicio')}>Enviar outros arquivos</button>
          </div>

          {msg && <p role="status" className="rounded-xl border border-alerta/40 p-3 text-sm text-alerta">{msg}</p>}
          {pedidos.length > 0 && <PedirDocumentos pedidos={pedidos} />}

          <p className="text-xs text-suave">
            Confira cada cliente: os valores lidos indicam o documento de origem. Setor e perfil de venda são sugeridos pelo CNAE principal do documento — confirme ou ajuste.
            Clientes com dados incompletos podem ser importados; a simulação usa estimativas até os documentos chegarem.
          </p>

          {lista.map((e, i) => {
            const erros = errosRevisao(e, cnpjsExistentes)
            const falta = faltantes(e)
            const st = status(e)
            const id = `doc-${i}`
            const origem = (k: keyof EmpresaRevisao['origem']) => e.origem[k]?.origem
            return (
              <fieldset key={e.chave} className={`rounded-2xl border p-4 ${e.incluir ? 'border-teal/50' : 'border-borda'}`}>
                <legend className="px-1 text-sm font-semibold">{e.razaoSocial || e.chave}</legend>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type={modo === 'empresa' ? 'radio' : 'checkbox'}
                      name="doc-escolha"
                      className="accent-teal"
                      checked={e.incluir}
                      disabled={erros.length > 0}
                      onChange={(ev) => alterar(i, { incluir: ev.target.checked })}
                    />
                    {modo === 'empresa' ? 'Usar esta empresa' : 'Importar'}
                  </label>
                  <span className={`chip ${SELO[st].classe}`}>{SELO[st].rotulo}</span>
                  {e.documentos.map((d) => (
                    <span key={d.arquivo} className={`chip ${d.semTexto ? 'border-erro/50 text-erro' : d.ocr ? 'border-alerta/50 text-alerta' : ''}`} title={`${d.paginas} pág. · ${fmtSeg(d.ms)}`}>
                      {d.arquivo} · {d.semTexto ? 'ilegível' : ROTULO_TIPO[d.tipo]}
                      {d.ocr && !d.semTexto && ' · lido de imagem'}
                    </span>
                  ))}
                </div>

                {e.semDocumentos && (
                  <p className="mb-3 rounded-xl border border-erro/40 bg-erro/10 p-3 text-sm">
                    A pasta deste cliente está sem PDF. Peça os documentos (mensagem pronta acima) ou preencha os dados abaixo para importar mesmo assim.
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Campo id={`${id}-razao`} rotulo="Razão social" origem={origem('razaoSocial')}>
                    <input id={`${id}-razao`} className="campo" value={e.razaoSocial} onChange={(ev) => alterar(i, { razaoSocial: ev.target.value })} />
                  </Campo>
                  <Campo id={`${id}-cnpj`} rotulo="CNPJ" origem={origem('cnpj')}>
                    <input id={`${id}-cnpj`} className="campo" inputMode="numeric" value={mascaraDocumento(e.cnpj)} onChange={(ev) => alterar(i, { cnpj: soDigitos(ev.target.value) })} />
                  </Campo>
                  <Campo id={`${id}-regime`} rotulo="Regime" origem={origem('regime')}>
                    <select id={`${id}-regime`} className="campo" value={e.regime} onChange={(ev) => alterar(i, { regime: ev.target.value as Regime })}>
                      <option value="">Escolha…</option>
                      {Object.entries(REGIMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </Campo>
                  <Campo id={`${id}-fat`} rotulo="Faturamento anual" origem={origem('faturamento')}>
                    <input id={`${id}-fat`} className="campo tabular-nums" inputMode="numeric" value={e.faturamento ? e.faturamento.toLocaleString('pt-BR') : ''} placeholder="Digite o valor" onChange={(ev) => alterar(i, { faturamento: Number(ev.target.value.replace(/\D/g, '')) })} />
                  </Campo>
                  <Campo id={`${id}-setor`} rotulo="Setor" origem={e.origem.cnae ? `sugerido pelo ${e.origem.cnae.origem.split(' · ').pop()}` : 'CNAE não encontrado: escolha'}>
                    <select id={`${id}-setor`} className="campo" value={e.setor} onChange={(ev) => alterar(i, { setor: ev.target.value as Setor })}>
                      <option value="">Escolha…</option>
                      {SETORES_OPCOES.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
                    </select>
                  </Campo>
                  <Campo id={`${id}-perfil`} rotulo="Perfil de venda" origem={e.origem.cnae ? 'sugestão pelo CNAE: confirme' : undefined}>
                    <select id={`${id}-perfil`} className="campo" value={e.perfil} onChange={(ev) => alterar(i, { perfil: ev.target.value as Perfil })}>
                      <option value="">Escolha…</option>
                      {Object.entries(PERFIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </Campo>
                  <Campo id={`${id}-compras`} rotulo="Compras elegíveis" origem={origem('compras') ?? 'não encontrado: informe se tiver'}>
                    <input id={`${id}-compras`} className="campo tabular-nums" inputMode="numeric" value={e.compras ? e.compras.toLocaleString('pt-BR') : ''} placeholder="0" onChange={(ev) => alterar(i, { compras: Number(ev.target.value.replace(/\D/g, '')) })} />
                  </Campo>
                  <Campo id={`${id}-forn`} rotulo="% fornecedores c/ crédito" origem="premissa ajustável">
                    <input id={`${id}-forn`} type="number" min={0} max={100} className="campo" value={e.pctFornecedoresCredito} onChange={(ev) => alterar(i, { pctFornecedoresCredito: Math.min(100, Math.max(0, Number(ev.target.value))) })} />
                  </Campo>
                </div>

                {(e.margemPct !== undefined || e.dasEfetivo !== undefined) && (
                  <p className="mt-3 text-xs text-suave">
                    {e.dasEfetivo !== undefined && <>Alíquota efetiva do DAS: <strong className="text-texto">{e.dasEfetivo.toLocaleString('pt-BR')}%</strong> ({origem('dasEfetivo')}). </>}
                    {e.margemPct !== undefined && <>Margem líquida: <strong className="text-texto">{e.margemPct.toLocaleString('pt-BR')}%</strong> ({origem('margemPct')}).</>}
                  </p>
                )}
                {erros.length > 0 && <ul className="mt-2 text-xs text-erro">{erros.map((m) => <li key={m}>• {m}</li>)}</ul>}
                {erros.length === 0 && falta.length > 0 && (
                  <ul className="mt-2 text-xs text-alerta" aria-label="Dados incompletos">
                    {falta.map((p) => <li key={p.chave}>• Estimado: {textoPendencia(p)}</li>)}
                  </ul>
                )}
                {e.avisos.length > 0 && <ul className="mt-1 text-xs text-suave">{e.avisos.map((m) => <li key={m}>• {m}</li>)}</ul>}
                {e.faturamento > 0 && <p className="mt-2 text-xs text-suave">Resumo: {fmtBRL(e.faturamento)} de faturamento · {fmtBRL(e.compras)} de compras</p>}
              </fieldset>
            )
          })}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" className="btn-primario" disabled={!importaveis.length || salvando} onClick={confirmar}>
              {salvando ? 'Salvando…' : modo === 'empresa' ? 'Usar na simulação' : `Importar ${importaveis.length} empresa(s) para a carteira`}
            </button>
          </div>
        </div>
      )}
      {fase !== 'revisao' && <p aria-live="polite" className="text-sm text-teal">{msg}</p>}
    </div>
  )
}

/** Mensagens prontas para pedir aos clientes os documentos que faltam. */
export function PedirDocumentos({ pedidos }: { pedidos: { nome: string; texto: string; falta: { chave: string; documento: string }[] }[] }) {
  const [copiado, setCopiado] = useState('')
  const marcar = async (chave: string, texto: string) => {
    setCopiado((await copiar(texto)) ? chave : 'erro')
    setTimeout(() => setCopiado(''), 2500)
  }
  return (
    <details className="rounded-2xl border border-alerta/40 bg-alerta/5 p-4" open>
      <summary className="cursor-pointer text-sm font-semibold">
        Pedir documentos aos clientes ({pedidos.length})
      </summary>
      <ul className="mt-3 space-y-2">
        {pedidos.map((p) => (
          <li key={p.nome} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-painel-2 p-3 text-sm">
            <span>
              <strong>{p.nome}</strong>
              <span className="block text-xs text-suave">Falta: {[...new Set(p.falta.map((f) => f.documento))].join(' · ')}</span>
            </span>
            <button type="button" className="btn-secundario px-3 py-1.5 text-xs" onClick={() => marcar(p.nome, p.texto)}>
              {copiado === p.nome ? 'Copiado ✓' : 'Copiar mensagem'}
            </button>
          </li>
        ))}
      </ul>
      {pedidos.length > 1 && (
        <button type="button" className="btn-fantasma mt-2 px-3 py-1.5 text-xs" onClick={() => marcar('todos', pedidos.map((p) => `— ${p.nome} —\n${p.texto}`).join('\n\n'))}>
          {copiado === 'todos' ? 'Todas copiadas ✓' : 'Copiar todas as mensagens'}
        </button>
      )}
      {copiado === 'erro' && <p className="mt-1 text-xs text-erro">Não foi possível copiar. Selecione o texto manualmente.</p>}
    </details>
  )
}

function Campo({ id, rotulo, origem, children }: { id: string; rotulo: string; origem?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      {children}
      {origem && <p className="mt-0.5 truncate text-[11px] text-suave" title={origem}>{origem}</p>}
    </div>
  )
}
