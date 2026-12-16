import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MinhaConta } from '@/components/conta/MinhaConta'

export const metadata: Metadata = {
  title: 'Minha conta',
  description: 'Perfil, login e senha, marca do relatório, assinatura e forma de pagamento.',
  robots: { index: false },
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MinhaConta />
    </Suspense>
  )
}
