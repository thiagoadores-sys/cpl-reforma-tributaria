import type { Metadata } from 'next'
import { Simulador } from '@/components/simulador/Simulador'

export const metadata: Metadata = {
  title: 'Simulador',
  description: 'Simule a carga de CBS, IBS e Imposto Seletivo de 2026 a 2033, com créditos, margem, cenários e Simples Híbrido.',
}

export default function Page() {
  return <Simulador />
}
