'use client'
import type { Empresa } from '@/lib/companies'
import { porteDa } from '@/lib/categoria'
import { REGIMES, SETORES, type Regime } from '@/lib/taxEngine'

const ORDEM_REGIMES: Regime[] = ['mei', 'simples', 'presumido', 'real']
const PORTE_CURTO: Record<string, string> = {
  MEI: 'MEI',
  'Microempresa (ME)': 'ME',
  'Empresa de Pequeno Porte (EPP)': 'EPP',
  'Média empresa': 'Média',
  'Grande empresa': 'Grande',
}

/** Texto da categoria para listas: "EPP · Comércio · B2C" */
export const categoriaCurta = (e: Empresa) =>
  [PORTE_CURTO[porteDa(e.faturamento, e.regime)], SETORES[e.setor].rotulo, e.perfil.toUpperCase()].join(' · ')

/**
 * Opções de cliente agrupadas por regime, com porte, setor e perfil em cada uma.
 * Usar dentro de um <select> (depois da opção vazia).
 */
export function OpcoesClientes({ empresas, comCnpj = false }: { empresas: Empresa[]; comCnpj?: boolean }) {
  return (
    <>
      {ORDEM_REGIMES.map((reg) => {
        const lista = empresas.filter((e) => e.regime === reg).sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR'))
        if (!lista.length) return null
        return (
          <optgroup key={reg} label={`${REGIMES[reg]} (${lista.length})`}>
            {lista.map((e) => (
              <option key={e.id} value={e.id}>
                {e.razaoSocial} — {categoriaCurta(e)}
                {comCnpj ? ` — ${e.cnpj.replace(/\D/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')}` : ''}
              </option>
            ))}
          </optgroup>
        )
      })}
    </>
  )
}
