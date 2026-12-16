import type { Metadata } from 'next'
import { Relatorio } from '@/components/Relatorio'

export const metadata: Metadata = {
  title: 'Relatório executivo',
  description: 'Resumo executivo da simulação em PDF, com opção de marca própria (white-label) no plano PRO.',
  robots: { index: false },
}

export default function Page() {
  return <Relatorio />
}
