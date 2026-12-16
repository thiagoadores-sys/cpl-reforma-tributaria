import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FichaCliente } from '@/components/cliente/FichaCliente'

export const metadata: Metadata = {
  title: 'Ficha do cliente',
  description: 'Vida financeira do cliente pelas notas fiscais e atualização dos dados usados nas simulações.',
  robots: { index: false },
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <FichaCliente />
    </Suspense>
  )
}
