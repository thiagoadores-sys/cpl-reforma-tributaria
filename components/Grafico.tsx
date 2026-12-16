'use client'
import { useState } from 'react'
import { fmtBRL, fmtPct, type ResultadoAno } from '@/lib/taxEngine'

const SERIES = [
  { chave: 'legado', rotulo: 'Tributos atuais (PIS/Cofins, IPI, ICMS, ISS, DAS)', cor: '#9FB3C8' },
  { chave: 'cbs', rotulo: 'CBS', cor: '#2DD4BF' },
  { chave: 'ibs', rotulo: 'IBS', cor: '#60A5FA' },
  { chave: 'is', rotulo: 'Imposto Seletivo', cor: '#FBBF24' },
] as const

type Chave = (typeof SERIES)[number]['chave']

function valores(r: ResultadoAno): Record<Chave, number> {
  const c = r.componentes
  return { legado: c.pisCofins + c.ipi + c.icms + c.iss + c.das, cbs: c.cbs, ibs: c.ibs, is: c.is }
}

/** Curva ano a ano 2026–2033: barras empilhadas da carga + linha tracejada da carga atual. */
export function CurvaCarga({ anos, anoSelecionado, onSelecionar }: { anos: ResultadoAno[]; anoSelecionado?: number; onSelecionar?: (ano: number) => void }) {
  const [tabela, setTabela] = useState(false)
  const L = 720
  const A = 280
  const m = { t: 16, r: 12, b: 34, l: 64 }
  const w = L - m.l - m.r
  const h = A - m.t - m.b
  const max = Math.max(...anos.map((a) => Math.max(a.cargaTotal, a.cargaAtual)), 1) * 1.12
  const y = (v: number) => m.t + h - (v / max) * h
  const passo = w / anos.length
  const larg = Math.min(56, passo * 0.62)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const linhaAtual = anos.map((a, i) => `${i ? 'L' : 'M'}${m.l + passo * i + passo / 2},${y(a.cargaAtual)}`).join(' ')

  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">Carga sobre consumo por ano (R$)</span>
        <button type="button" className="btn-fantasma px-2 py-1 text-xs" onClick={() => setTabela((t) => !t)} aria-pressed={tabela}>
          {tabela ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </figcaption>

      {tabela ? (
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Ano</th>
                <th>Carga atual</th>
                <th>Carga simulada</th>
                <th>% faturamento</th>
                <th>Variação</th>
              </tr>
            </thead>
            <tbody>
              {anos.map((a) => (
                <tr key={a.ano}>
                  <td>{a.ano}</td>
                  <td>{fmtBRL(a.cargaAtual)}</td>
                  <td>{fmtBRL(a.cargaTotal)}</td>
                  <td>{fmtPct(a.cargaPct, 2)}</td>
                  <td className={a.delta > 0 ? 'text-erro' : 'text-sucesso'}>{fmtBRL(a.delta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full" role="img" aria-label="Gráfico de barras empilhadas da carga tributária de 2026 a 2033, comparado à carga atual">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={L - m.r} y1={y(t)} y2={y(t)} stroke="#1F3D61" strokeWidth="1" />
              <text x={m.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#9FB3C8">
                {t >= 1e6 ? `${(t / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `${Math.round(t / 1e3)} mil`}
              </text>
            </g>
          ))}
          {anos.map((a, i) => {
            const v = valores(a)
            let topo = m.t + h
            const x = m.l + passo * i + (passo - larg) / 2
            const ativo = anoSelecionado === a.ano
            return (
              <g
                key={a.ano}
                onClick={() => onSelecionar?.(a.ano)}
                className={onSelecionar ? 'cursor-pointer' : ''}
                opacity={anoSelecionado && !ativo ? 0.55 : 1}
              >
                <title>{`${a.ano}: ${fmtBRL(a.cargaTotal)} (${fmtPct(a.cargaPct, 2)} do faturamento)`}</title>
                {SERIES.map((s) => {
                  const alt = (v[s.chave] / max) * h
                  if (alt <= 0) return null
                  topo -= alt
                  return <rect key={s.chave} x={x} y={topo} width={larg} height={Math.max(alt - 1, 0.5)} rx="3" fill={s.cor} />
                })}
                <text x={x + larg / 2} y={A - 12} textAnchor="middle" fontSize="12" fill={ativo ? '#2DD4BF' : '#9FB3C8'} fontWeight={ativo ? 700 : 400}>
                  {a.ano}
                </text>
              </g>
            )
          })}
          <path d={linhaAtual} fill="none" stroke="#F4F7FA" strokeWidth="2" strokeDasharray="6 5" />
        </svg>
      )}

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
        {SERIES.map((s) => (
          <li key={s.chave} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.cor }} aria-hidden="true" />
            {s.rotulo}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed border-texto" aria-hidden="true" /> Carga atual (antes da reforma)
        </li>
      </ul>
    </figure>
  )
}
