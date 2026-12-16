'use client'
import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { inicioDoAssinante } from '@/lib/plans'
import { useApp } from '@/lib/store'

/**
 * Página de vendas: só para quem ainda não é assinante.
 * Assinante logado vai direto para o sistema (Carteira no PRO, Simulador nos demais).
 */
export function AreaPublica({ children }: { children: ReactNode }) {
  const { pronto, assinante, tier } = useApp()
  const router = useRouter()

  useEffect(() => {
    if (pronto && assinante) router.replace(inicioDoAssinante(tier))
  }, [pronto, assinante, tier, router])

  if (pronto && assinante) {
    return <p className="container-cpl py-24 text-center text-suave" aria-live="polite">Abrindo o sistema…</p>
  }
  return <>{children}</>
}
