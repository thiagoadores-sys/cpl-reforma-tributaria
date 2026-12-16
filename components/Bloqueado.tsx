'use client'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PLANOS, temAcesso, type PlanTier } from '@/lib/plans'
import { useApp } from '@/lib/store'

/**
 * Gatilho de upgrade: mostra o recurso borrado e inacessível quando o plano não cobre.
 * (A proteção real dos dados fica no RLS; aqui é a experiência comercial.)
 */
export function Bloqueado({ minimo, titulo, children }: { minimo: PlanTier; titulo: string; children: ReactNode }) {
  const { tier } = useApp()
  if (temAcesso(tier, minimo)) return <>{children}</>
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div aria-hidden="true" inert className="pointer-events-none select-none blur-[5px] saturate-50">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-fundo/55 p-4">
        <div className="max-w-sm rounded-2xl border border-teal/50 bg-painel p-5 text-center shadow-2xl">
          <p className="chip mx-auto border-teal/40 text-teal">Plano {PLANOS[minimo].nome}</p>
          <h3 className="mt-2 font-bold">{titulo}</h3>
          <p className="mt-1 text-sm text-suave">Disponível a partir do plano {PLANOS[minimo].nome}.</p>
          <Link href={`/checkout?plano=${minimo}&ciclo=anual`} className="btn-primario mt-4">
            Fazer upgrade
          </Link>
        </div>
      </div>
    </div>
  )
}
