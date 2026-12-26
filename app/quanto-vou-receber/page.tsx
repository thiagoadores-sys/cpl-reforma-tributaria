import type { Metadata } from 'next'
import { QuantoVouReceber } from '@/components/renda/QuantoVouReceber'

export const metadata: Metadata = {
  title: 'Quanto vou receber?',
  description: 'Compare lucros, pró-labore, CLT, autônomo, PJ e MEI e veja o líquido de cada forma de receber, com as regras de 2026.',
  robots: { index: false },
}

export default function Page() {
  return <QuantoVouReceber />
}
