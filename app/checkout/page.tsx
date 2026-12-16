import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Checkout } from '@/components/checkout/Checkout'

export const metadata: Metadata = {
  title: 'Cadastro e assinatura',
  description: 'Assine o simulador da Reforma Tributária da CPL com PIX, cartão de crédito, débito ou boleto.',
  robots: { index: false },
}

export default function Page() {
  return (
    <Suspense fallback={<div className="container-cpl py-16 text-suave">Carregando…</div>}>
      <Checkout />
    </Suspense>
  )
}
