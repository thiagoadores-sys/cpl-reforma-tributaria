/** Dados do cadastro que as notas fiscais permitem atualizar (faturamento, compras, % de fornecedores com crédito). */
import type { Empresa } from '../companies'
import type { Resumo } from './nfe'

export interface Proposta {
  faturamento: number
  compras: number
  pctFornecedoresCredito: number
  /** Redução média pelos produtos (NCM); só quando as notas trazem itens */
  reducaoMedia?: number
  mudou: boolean
}

export function propostaDasNotas(emp: Empresa, r: Resumo): Proposta {
  const novo = {
    faturamento: Math.round(r.vendasAnualizadas),
    compras: Math.round(r.comprasAnualizadas),
    pctFornecedoresCredito: r.pctComprasComCredito !== null ? Math.round(r.pctComprasComCredito) : emp.pctFornecedoresCredito,
  }
  const reducaoMedia = r.produtos ? r.produtos.reducaoMedia : undefined
  const mudou =
    novo.faturamento !== Math.round(emp.faturamento) ||
    novo.compras !== Math.round(emp.compras) ||
    novo.pctFornecedoresCredito !== Math.round(emp.pctFornecedoresCredito) ||
    (reducaoMedia !== undefined && reducaoMedia !== emp.reducaoMedia)
  return { ...novo, ...(reducaoMedia !== undefined ? { reducaoMedia } : {}), mudou }
}
