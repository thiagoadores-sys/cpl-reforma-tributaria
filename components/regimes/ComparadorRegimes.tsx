'use client'
import { useMemo, useState } from 'react'
import { compararRegimes, trocaComparavel } from '@/lib/regimes'
import { ANOS, fmtBRL, fmtPct, type Ano, type EmpresaInput, type TaxParams } from '@/lib/taxEngine'

/** Comparação de regimes com recomendação, para o ano escolhido. */
export function ComparadorRegimes({ e, p, anoInicial }: { e: EmpresaInput; p: TaxParams; anoInicial: Ano }) {
  const [ano, setAno] = useState<Ano>(anoInicial === 2026 ? 2027 : anoInicial)
  const c = useMemo(() => compararRegimes(e, p, ano), [e, p, ano])
  const mudar = c.melhor.opcao !== c.atual.opcao && c.economia > 1
  const maxCarga = Math.max(...c.linhas.filter((l) => l.elegivel).map((l) => l.carga), 1)
  return (
    <section className="card" aria-labelledby="titulo-regimes">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-regimes" className="text-lg font-bold">Qual regime vale mais?</h2>
          <p className="text-sm text-suave">Mesma empresa, simulada em cada regime possível. Critério: {c.criterio}.</p>
        </div>
        <div>
          <label htmlFor="regimes-ano" className="rotulo">Ano</label>
          <select id="regimes-ano" className="campo w-28" value={ano} onChange={(ev) => setAno(Number(ev.target.value) as Ano)}>
            {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className={`mt-4 rounded-xl border p-4 ${mudar ? 'border-teal/50 bg-teal/5' : 'border-borda bg-painel-2'}`} role="status">
        {mudar && trocaComparavel(c) ? (
          <p>
            <strong className="text-teal">Recomendação: {c.melhor.rotulo}.</strong>{' '}
            Economia estimada de <strong>{fmtBRL(c.economia)}</strong> em {ano} em relação ao regime atual ({c.atual.rotulo}).
          </p>
        ) : mudar ? (
          <p>
            <strong className="text-alerta">Vale avaliar: {c.melhor.rotulo}.</strong>{' '}
            Nos tributos sobre consumo ele sai {fmtBRL(c.economia)} mais barato em {ano}, mas a troca também muda IRPJ, CSLL e encargos da folha.
            Confirme com a apuração completa antes de decidir.
          </p>
        ) : (
          <p><strong className="text-teal">O regime atual ({c.atual.rotulo}) já é a melhor opção</strong> em {ano} pelo critério usado.</p>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="tabela min-w-[640px]">
          <thead>
            <tr><th>Regime</th><th>Carga sobre consumo</th><th>% do faturamento</th><th>Crédito aos clientes</th><th className="w-1/4"><span className="sr-only">Comparação</span></th></tr>
          </thead>
          <tbody>
            {c.linhas.map((l) => (
              <tr key={l.opcao} className={!l.elegivel ? 'opacity-50' : ''}>
                <td>
                  <span className="font-medium">{l.rotulo}</span>
                  {l.atual && <span className="chip ml-2 border-borda">Atual</span>}
                  {l.opcao === c.melhor.opcao && l.elegivel && <span className="chip ml-2 border-teal/50 text-teal">Melhor</span>}
                  {!l.elegivel && <span className="block text-xs text-suave">Não se enquadra: {l.motivo}</span>}
                </td>
                <td>{fmtBRL(l.carga)}</td>
                <td>{fmtPct(l.cargaPct, 2)}</td>
                <td className="text-suave">{l.creditoCliente > 0 ? fmtBRL(l.creditoCliente) : '—'}</td>
                <td>
                  {l.elegivel && (
                    <div className="h-2 rounded-full bg-painel-2">
                      <div className={`h-2 rounded-full ${l.opcao === c.melhor.opcao ? 'bg-teal' : 'bg-suave/60'}`} style={{ width: `${(l.carga / maxCarga) * 100}%` }} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 space-y-1 text-xs text-suave">
        {c.observacoes.map((o) => <li key={o}>• {o}</li>)}
        <li>• Estimativa para apoiar a decisão; a escolha do regime deve ser validada pelo contador responsável.</li>
      </ul>
    </section>
  )
}
