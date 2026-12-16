import type { Metadata } from 'next'
import { Carteira } from '@/components/Carteira'

export const metadata: Metadata = {
  title: 'Carteira de clientes',
  description: 'Gestão multi-CNPJ e importação em lote de clientes pela Planilha Base (plano PRO).',
}

export default function Page() {
  return <Carteira />
}
