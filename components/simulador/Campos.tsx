'use client'
import { useEffect, useId, useState, type ReactNode } from 'react'

/** Campo de valor em reais com máscara pt-BR. */
export function CampoMoeda({ rotulo, valor, onChange, ajuda }: { rotulo: string; valor: number; onChange: (v: number) => void; ajuda?: string }) {
  const id = useId()
  const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
  const [texto, setTexto] = useState(fmt(valor))
  useEffect(() => setTexto(fmt(valor)), [valor])
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-suave">R$</span>
        <input
          id={id}
          inputMode="numeric"
          className="campo pl-9 tabular-nums"
          value={texto}
          aria-describedby={ajuda ? `${id}-ajuda` : undefined}
          onChange={(e) => {
            const n = Number(e.target.value.replace(/\D/g, '') || 0)
            setTexto(fmt(n))
            onChange(n)
          }}
        />
      </div>
      {ajuda && <p id={`${id}-ajuda`} className="mt-1 text-xs text-suave">{ajuda}</p>}
    </div>
  )
}

export function CampoNumero({ rotulo, valor, onChange, passo = 0.1, min = 0, max = 100, sufixo = '%' }: { rotulo: string; valor: number; onChange: (v: number) => void; passo?: number; min?: number; max?: number; sufixo?: string }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      <div className="relative">
        <input
          id={id}
          type="number"
          step={passo}
          min={min}
          max={max}
          className="campo pr-8 tabular-nums"
          value={Number.isFinite(valor) ? valor : 0}
          onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value))))}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-suave">{sufixo}</span>
      </div>
    </div>
  )
}

export function Deslizante({ rotulo, valor, onChange, min = 0, max = 100, passo = 1, formatar = (v: number) => `${v}%`, ajuda }: { rotulo: string; valor: number; onChange: (v: number) => void; min?: number; max?: number; passo?: number; formatar?: (v: number) => string; ajuda?: string }) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="rotulo">{rotulo}</label>
        <output htmlFor={id} className="text-sm font-semibold tabular-nums text-teal">{formatar(valor)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={passo} value={valor} onChange={(e) => onChange(Number(e.target.value))} />
      {ajuda && <p className="text-xs text-suave">{ajuda}</p>}
    </div>
  )
}

export function Selecao<T extends string | number>({ rotulo, valor, opcoes, onChange }: { rotulo: string; valor: T; opcoes: { valor: T; rotulo: string }[]; onChange: (v: T) => void }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      <select
        id={id}
        className="campo"
        value={String(valor)}
        onChange={(e) => {
          const o = opcoes.find((x) => String(x.valor) === e.target.value)
          if (o) onChange(o.valor)
        }}
      >
        {opcoes.map((o) => (
          <option key={String(o.valor)} value={String(o.valor)}>{o.rotulo}</option>
        ))}
      </select>
    </div>
  )
}

export function Alternar({ rotulo, marcado, onChange, ajuda }: { rotulo: string; marcado: boolean; onChange: (v: boolean) => void; ajuda?: ReactNode }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 accent-teal" checked={marcado} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id} className="text-sm">
        {rotulo}
        {ajuda && <span className="block text-xs text-suave">{ajuda}</span>}
      </label>
    </div>
  )
}

export function Kpi({ rotulo, valor, detalhe, tom = 'neutro' }: { rotulo: string; valor: string; detalhe?: string; tom?: 'neutro' | 'bom' | 'ruim' }) {
  const cor = tom === 'bom' ? 'text-sucesso' : tom === 'ruim' ? 'text-erro' : 'text-texto'
  return (
    <div className="card min-w-0">
      <p className="text-xs font-medium text-suave">{rotulo}</p>
      <p className={`kpi-valor ${cor}`} title={valor}>{valor}</p>
      {detalhe && <p className="mt-1 text-xs text-suave">{detalhe}</p>}
    </div>
  )
}

export function Secao({ titulo, descricao, children, acao }: { titulo: string; descricao?: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="card">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold">{titulo}</h2>
          {descricao && <p className="text-sm text-suave">{descricao}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  )
}
