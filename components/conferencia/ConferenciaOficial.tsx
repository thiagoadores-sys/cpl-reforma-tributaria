'use client'
import { useState } from 'react'
import { ANOS, SETORES, aliquotasDoAno, baseCbsIbs, fmtBRL2, type Ano, type EmpresaInput, type TaxParams } from '@/lib/taxEngine'

/**
 * Confere a base de cálculo de CBS/IBS do simulador com a Calculadora de Tributos da Receita
 * para uma venda de exemplo (valor e tributos atuais destacados). Não envia dados do cliente.
 */
export function ConferenciaOficial({ e, p, anoInicial }: { e: EmpresaInput; p: TaxParams; anoInicial: Ano }) {
  const [ano, setAno] = useState<Ano>(anoInicial)
  const [valor, setValor] = useState(1000)
  const [estado, setEstado] = useState<'' | 'consultando' | 'ok' | 'erro'>('')
  const [res, setRes] = useState<{ base: number | null; erro?: string; fonte?: string } | null>(null)

  const s = { ...SETORES[e.setor], ...e.premissas }
  const a = aliquotasDoAno(p, ano)
  const geral = e.regime === 'presumido' || e.regime === 'real'
  const icms = geral ? valor * (s.icms / 100) * a.fatorIcmsIss : 0
  const iss = geral ? valor * (s.iss / 100) * a.fatorIcmsIss : 0
  const pisCofinsPct = e.regime === 'real' ? p.pisCofinsReal : e.regime === 'presumido' ? p.pisCofinsPresumido : 0
  const pis = a.pisCofinsAtivo ? valor * (pisCofinsPct / 100) * (1.65 / 9.25) : 0
  const cofins = a.pisCofinsAtivo ? valor * (pisCofinsPct / 100) * (7.6 / 9.25) : 0
  const nossaBase = baseCbsIbs(valor, icms, iss, pis + cofins)

  async function conferir() {
    setEstado('consultando')
    setRes(null)
    try {
      const r = await fetch('/api/conferencia-oficial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ano, valor, icms: icms + iss, pis, cofins }),
      })
      const j = (await r.json()) as { baseOficial?: number | null; erro?: string; fonte?: string }
      if (!r.ok) throw new Error(j.erro ?? 'Falha na consulta')
      setRes({ base: j.baseOficial ?? null, fonte: j.fonte })
      setEstado('ok')
    } catch (er) {
      setRes({ base: null, erro: (er as Error).message })
      setEstado('erro')
    }
  }

  const confere = res?.base !== null && res?.base !== undefined && Math.abs(res.base - nossaBase) < 0.05
  return (
    <section className="card" aria-labelledby="titulo-oficial">
      <h2 id="titulo-oficial" className="text-lg font-bold">Conferência com a calculadora oficial da Receita</h2>
      <p className="text-sm text-suave">
        Envia à Calculadora de Tributos da Receita uma venda de exemplo com os tributos atuais destacados e compara a base de cálculo de CBS/IBS.
        Nenhum dado do cliente é enviado.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="of-ano" className="rotulo">Ano</label>
          <select id="of-ano" className="campo w-28" value={ano} onChange={(ev) => setAno(Number(ev.target.value) as Ano)}>
            {ANOS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="of-valor" className="rotulo">Valor da venda</label>
          <input id="of-valor" className="campo w-36 tabular-nums" inputMode="numeric" value={valor.toLocaleString('pt-BR')} onChange={(ev) => setValor(Number(ev.target.value.replace(/\D/g, '')) || 0)} />
        </div>
        <button type="button" className="btn-secundario" disabled={estado === 'consultando' || !valor} onClick={conferir}>
          {estado === 'consultando' ? 'Consultando a Receita…' : 'Conferir com a calculadora oficial'}
        </button>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Tributos atuais destacados</dt><dd className="font-semibold">{fmtBRL2(icms + iss + pis + cofins)}</dd><dd className="text-xs text-suave">ICMS/ISS {fmtBRL2(icms + iss)} · PIS/Cofins {fmtBRL2(pis + cofins)}</dd></div>
        <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Base de CBS/IBS no simulador</dt><dd className="font-semibold">{fmtBRL2(nossaBase)}</dd></div>
        <div className={`rounded-xl p-3 ${estado === 'ok' ? (confere ? 'border border-sucesso/50' : 'border border-alerta/50') : 'bg-painel-2'}`}>
          <dt className="text-xs text-suave">Base pela calculadora oficial</dt>
          <dd className="font-semibold">{res?.base !== null && res?.base !== undefined ? fmtBRL2(res.base) : '—'}</dd>
          {estado === 'ok' && (
            <dd className={`text-xs ${confere ? 'text-sucesso' : 'text-alerta'}`}>
              {res?.base === null ? 'A resposta não trouxe a base: veja a documentação da versão da calculadora.' : confere ? 'Confere com o simulador.' : 'Diferença: revise as premissas do setor.'}
            </dd>
          )}
        </div>
      </dl>
      <p aria-live="polite" className="mt-2 text-xs">
        {estado === 'erro' && <span className="text-erro">{res?.erro} A calculadora do piloto pode estar fora do ar; tente mais tarde.</span>}
        {estado === 'ok' && res?.fonte && <span className="text-suave">Fonte: {res.fonte}</span>}
      </p>
    </section>
  )
}
