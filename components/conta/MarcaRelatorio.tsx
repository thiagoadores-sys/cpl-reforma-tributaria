'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { BRANDING_CPL, useApp, type Branding } from '@/lib/store'

const hexOk = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

/** Marca do relatório (PRO): logo enviada por upload, cores e rodapé, com prévia ao vivo. */
export function MarcaRelatorio() {
  const { branding, atualizarBranding, enviarLogo, perfil, modoDemo } = useApp()
  const [b, setB] = useState<Branding>(branding)
  const [enviando, setEnviando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [arrastando, setArrastando] = useState(false)
  const [msg, setMsg] = useState({ ok: true, texto: '' })
  const entrada = useRef<HTMLInputElement>(null)
  const nome = perfil.organizacao || b.nomeEscritorio
  const valido = hexOk(b.corPrimaria) && hexOk(b.corSecundaria) && b.rodape.length <= 300

  async function receber(arquivo: File | undefined) {
    if (!arquivo) return
    setEnviando(true)
    setMsg({ ok: true, texto: '' })
    try {
      const url = await enviarLogo(arquivo)
      setB((x) => ({ ...x, logoUrl: url }))
      setMsg({ ok: true, texto: 'Imagem carregada. Clique em “Salvar marca” para usar nos relatórios.' })
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    } finally {
      setEnviando(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function salvar() {
    setSalvando(true)
    try {
      await atualizarBranding({ ...b, nomeEscritorio: nome })
      setMsg({ ok: true, texto: 'Marca salva. Os próximos relatórios já saem com ela.' })
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="card">
      <h2 className="text-lg font-bold">Marca do relatório</h2>
      <p className="text-sm text-suave">Logo, cores e rodapé do seu escritório nos relatórios que você entrega aos clientes.</p>

      <div className="mt-5 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div>
            <p className="rotulo">Logo</p>
            <div
              className={`flex flex-wrap items-center gap-4 rounded-2xl border border-dashed p-4 ${arrastando ? 'border-teal bg-teal/5' : 'border-borda'}`}
              onDragOver={(e) => {
                e.preventDefault()
                setArrastando(true)
              }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => {
                e.preventDefault()
                setArrastando(false)
                receber(e.dataTransfer.files[0])
              }}
            >
              <div className="flex h-20 w-40 items-center justify-center rounded-xl bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagem enviada pelo assinante */}
                <img src={b.logoUrl || '/brand/cpl-logo.png'} alt="Prévia da logo" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="text-sm">
                <label className="btn-primario cursor-pointer">
                  {enviando ? 'Enviando…' : 'Enviar imagem'}
                  <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={enviando} onChange={(e) => receber(e.target.files?.[0])} />
                </label>
                <p className="mt-2 text-xs text-suave">PNG, JPG ou WEBP, até 1 MB. Arraste a imagem aqui. Fundo transparente fica melhor.</p>
                {b.logoUrl && (
                  <button type="button" className="mt-1 text-xs text-suave hover:text-erro" onClick={() => setB({ ...b, logoUrl: '' })}>
                    Remover logo (usar a da CPL)
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(['corPrimaria', 'corSecundaria'] as const).map((k) => (
              <div key={k}>
                <label htmlFor={`cor-${k}`} className="rotulo">{k === 'corPrimaria' ? 'Cor principal (destaques e gráficos)' : 'Cor dos títulos'}</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label={k === 'corPrimaria' ? 'Escolher cor principal' : 'Escolher cor dos títulos'}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-borda bg-fundo"
                    value={hexOk(b[k]) ? b[k] : '#000000'}
                    onChange={(e) => setB({ ...b, [k]: e.target.value })}
                  />
                  <input id={`cor-${k}`} className={`campo font-mono ${hexOk(b[k]) ? '' : 'campo-erro'}`} value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value.trim() })} />
                </div>
                {!hexOk(b[k]) && <p className="msg-erro">Use o formato #RRGGBB.</p>}
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="rodape" className="rotulo">Rodapé do relatório ({b.rodape.length}/300)</label>
            <textarea id="rodape" rows={3} maxLength={300} className="campo" value={b.rodape} onChange={(e) => setB({ ...b, rodape: e.target.value })} />
          </div>
          <p className="text-xs text-suave">
            O nome que aparece no relatório é o da empresa no <Link href="/conta?aba=perfil" className="text-teal hover:underline">Perfil</Link>: {nome || '—'}.
            {modoDemo && ' Demonstração: a imagem fica só neste navegador.'}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primario" disabled={!valido || salvando || enviando} onClick={salvar}>
              {salvando ? 'Salvando…' : 'Salvar marca'}
            </button>
            <button type="button" className="btn-fantasma" onClick={() => setB({ ...BRANDING_CPL, nomeEscritorio: nome })}>
              Voltar à marca CPL
            </button>
            <Link href="/relatorio" className="btn-fantasma">Ver relatório</Link>
          </div>
          <p aria-live="polite" className={`text-sm ${msg.ok ? 'text-sucesso' : 'text-erro'}`}>{msg.texto}</p>
        </div>

        {/* Prévia do cabeçalho do relatório */}
        <div aria-label="Prévia do relatório" className="self-start rounded-xl bg-white p-5 text-[#14202e] shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b-4 pb-3" style={{ borderColor: hexOk(b.corPrimaria) ? b.corPrimaria : '#ccc' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.logoUrl || '/brand/cpl-logo.png'} alt="" className="h-10 w-auto max-w-[150px] object-contain" />
            <p className="text-right text-[10px] font-semibold" style={{ color: hexOk(b.corSecundaria) ? b.corSecundaria : '#333' }}>{nome}</p>
          </div>
          <p className="mt-3 text-sm font-bold" style={{ color: hexOk(b.corSecundaria) ? b.corSecundaria : '#333' }}>Resumo executivo — Reforma Tributária</p>
          <div className="mt-3 space-y-1.5">
            {[62, 78, 85, 100].map((w, i) => (
              <div key={i} className="h-2.5 rounded" style={{ width: `${w}%`, background: hexOk(b.corPrimaria) ? b.corPrimaria : '#ccc', opacity: 0.55 + i * 0.15 }} />
            ))}
          </div>
          <p className="mt-4 border-t pt-2 text-[9px] text-[#5f6f82]" style={{ borderColor: hexOk(b.corPrimaria) ? b.corPrimaria : '#ccc' }}>{b.rodape}</p>
        </div>
      </div>
    </section>
  )
}
