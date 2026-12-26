'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ORDEM, PLANOS, preco, type Ciclo } from '@/lib/plans'
import { fmtBRL2 } from '@/lib/taxEngine'

export function PricingTable() {
  const [ciclo, setCiclo] = useState<Ciclo>('anual')
  const router = useRouter()

  return (
    <div>
      <div role="radiogroup" aria-label="Ciclo de cobrança" className="mx-auto mb-8 flex w-fit rounded-xl border border-borda bg-painel p-1">
        {(['mensal', 'anual'] as Ciclo[]).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={ciclo === c}
            onClick={() => setCiclo(c)}
            className={`rounded-lg px-5 py-2 text-sm font-semibold ${ciclo === c ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}
          >
            {c === 'mensal' ? 'Mensal' : 'Anual — 15% off'}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {ORDEM.map((id) => {
          const p = PLANOS[id]
          const v = preco(id, ciclo)
          return (
            <article
              key={id}
              className={`card relative flex flex-col ${p.destaque ? 'border-teal shadow-[0_0_0_1px_var(--color-teal)]' : ''}`}
            >
              {p.destaque && (
                <span className="absolute -top-3 left-5 rounded-full bg-teal px-3 py-0.5 text-xs font-bold text-navy">Mais escolhido</span>
              )}
              <h3 className="text-xl font-bold">{p.nome}</h3>
              <p className="mt-1 text-sm text-suave">{p.publico}</p>
              <p className="mt-5">
                <span className="text-3xl font-extrabold tabular-nums">{fmtBRL2(v.porMes)}</span>
                <span className="text-sm text-suave">/mês</span>
              </p>
              <p className="min-h-5 text-xs text-suave">
                {ciclo === 'anual'
                  ? `${fmtBRL2(v.total)} por ano · economia de ${Math.round(v.descontoPct * 100)}%`
                  : 'Cobrança mensal, cancele quando quiser'}
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {p.recursos.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span aria-hidden="true" className="text-teal">✓</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`mt-6 w-full ${p.destaque ? 'btn-primario' : 'btn-secundario'}`}
                onClick={() => router.push(`/checkout?plano=${id}&ciclo=${ciclo}`)}
              >
                Testar 7 dias grátis
              </button>
              <p className="mt-2 text-center text-xs text-suave">Sem cartão. Assine o {p.nome} quando quiser.</p>
            </article>
          )
        })}
      </div>
      <p className="mt-4 text-center text-xs text-suave">Preços em reais. No plano anual, 15% de desconto em qualquer plano. Todos começam com 7 dias grátis.</p>
    </div>
  )
}
