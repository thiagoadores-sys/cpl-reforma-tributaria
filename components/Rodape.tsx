import Link from 'next/link'
import { Marca } from './Marca'

export function Rodape() {
  return (
    <footer className="no-print mt-20 border-t border-borda">
      <div className="container-cpl grid gap-8 py-10 text-sm md:grid-cols-3">
        <div className="space-y-3">
          <Marca />
          <p className="text-suave">Simulador da Reforma Tributária para empresas, grupos com mais de um CNPJ e escritórios contábeis.</p>
        </div>
        <div className="space-y-2 text-suave">
          <p className="font-semibold text-texto">Institucional</p>
          <p>CNPJ: [INSERIR CNPJ DA CPL]</p>
          <p>Responsável técnico: [INSERIR NOME E CRC]</p>
          <p>Contato: [INSERIR E-MAIL / WHATSAPP]</p>
        </div>
        <div className="space-y-2">
          <p className="font-semibold">Legal</p>
          <Link href="/politica-de-privacidade" className="block text-suave hover:text-texto">Política de Privacidade</Link>
          <Link href="/termos-de-uso" className="block text-suave hover:text-texto">Termos de Uso</Link>
        </div>
      </div>
      <p className="container-cpl pb-8 text-xs text-suave">
        As simulações usam parâmetros editáveis com base na EC 132/2023, na LC 214/2025 e em regulamentos posteriores.
        Os resultados são estimativas e não substituem análise técnica individual.
      </p>
    </footer>
  )
}
