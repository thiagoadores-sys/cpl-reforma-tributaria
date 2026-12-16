import type { Metadata } from 'next'
import { CentralImportacao } from '@/components/importar/CentralImportacao'

export const metadata: Metadata = {
  title: 'Importar arquivos',
  description: 'Documentos necessários por regime e importação de documentos, planilhas e notas fiscais.',
  robots: { index: false },
}

export default function Page() {
  return <CentralImportacao />
}
