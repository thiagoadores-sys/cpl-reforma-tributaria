'use client'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PLANOS, temAcesso, type PlanTier } from '@/lib/plans'
import { useApp } from '@/lib/store'

/**
 * Recurso fora do plano do assinante: não aparece no sistema (sem oferta de upgrade dentro do app).
 * A versão com o recurso borrado e o botão de upgrade fica guardada em `mostrarOferta`, desligada.
 * (A proteção real dos dados fica no RLS.)
 */
const mostrarOferta = false

export function Bloqueado({ minimo, titulo, children }: { minimo: PlanTier; titulo: string; children: ReactNode }) {
  const { tier } = useApp()
  if (temAcesso(tier, minimo)) return <>{children}</>
  if (!mostrarOferta) return null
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
