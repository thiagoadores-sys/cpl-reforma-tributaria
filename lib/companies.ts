import type { Pendencia } from './documentos/extracao'
import { EMPRESA_PADRAO, type EmpresaInput, type Perfil, type Reducao, type Regime, type Setor } from './taxEngine'

/** Empresa da carteira (espelha a tabela `companies`). */
export interface Empresa {
  id: string
  codigo: string
  razaoSocial: string
  cnpj: string
  regime: Regime
  setor: Setor
  perfil: Perfil
  faturamento: number
  compras: number
  pctFornecedoresCredito: number
  pctRepasse: number
  simplesHibrido: boolean
  ressarcimentoRecente: boolean
  reducao: Reducao
  isAplicavel: boolean
  /** Lidos de documentos (DRE / Extrato do Simples), quando houver */
  margemAtualPct?: number
  dasEfetivo?: number
  /** Redução média de CBS/IBS (%) pelos produtos (NCM) das notas */
  reducaoMedia?: number
  /** Dados que não vieram dos documentos: a simulação usa estimativa nesses pontos */
  pendencias?: Pendencia[]
}

/** Converte a empresa da carteira na entrada do motor, preservando premissas do usuário. */
export function paraInput(emp: Empresa, base: EmpresaInput = EMPRESA_PADRAO): EmpresaInput {
  return {
    ...base,
    regime: emp.regime,
    setor: emp.setor,
    perfil: emp.perfil,
    faturamento: emp.faturamento,
    compras: emp.compras,
    pctFornecedoresCredito: emp.pctFornecedoresCredito,
    pctRepasse: emp.pctRepasse,
    simplesHibrido: emp.simplesHibrido,
    ressarcimentoRecente: emp.ressarcimentoRecente,
    reducao: emp.reducao,
    reducaoMedia: emp.reducaoMedia,
    isAplicavel: emp.isAplicavel,
    margemAtualPct: emp.margemAtualPct ?? base.margemAtualPct,
    // Alíquota efetiva real do DAS (Extrato do Simples) substitui a média do setor
    premissas: emp.dasEfetivo ? { das: emp.dasEfetivo } : undefined,
  }
}

export const novoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`

/**
 * Carteira de DEMONSTRAÇÃO — empresas e CNPJs FICTÍCIOS (dígitos válidos apenas para teste).
 * Usada em apresentações comerciais do plano PRO.
 */
export const CARTEIRA_DEMO: Empresa[] = [
  { id: 'demo-01', codigo: 'CLI-001', razaoSocial: 'Exemplo Distribuidora de Alimentos Ltda', cnpj: '62.602.041/0001-05', regime: 'real', setor: 'comercio', perfil: 'b2b', faturamento: 38_000_000, compras: 26_500_000, pctFornecedoresCredito: 85, pctRepasse: 60, simplesHibrido: false, ressarcimentoRecente: false, reducao: 60, isAplicavel: false },
  { id: 'demo-02', codigo: 'CLI-002', razaoSocial: 'Exemplo Metalúrgica Industrial S.A.', cnpj: '80.374.372/0001-17', regime: 'real', setor: 'industria', perfil: 'b2b', faturamento: 72_000_000, compras: 41_000_000, pctFornecedoresCredito: 90, pctRepasse: 70, simplesHibrido: false, ressarcimentoRecente: false, reducao: 0, isAplicavel: false },
  { id: 'demo-03', codigo: 'CLI-003', razaoSocial: 'Exemplo Clínica Odontológica Ltda', cnpj: '96.379.898/0001-20', regime: 'presumido', setor: 'saude', perfil: 'b2c', faturamento: 3_600_000, compras: 700_000, pctFornecedoresCredito: 60, pctRepasse: 30, simplesHibrido: false, ressarcimentoRecente: false, reducao: 60, isAplicavel: false },
  { id: 'demo-04', codigo: 'CLI-004', razaoSocial: 'Exemplo Software e Serviços Ltda', cnpj: '56.953.180/0001-80', regime: 'presumido', setor: 'tecnologia', perfil: 'b2b', faturamento: 9_500_000, compras: 1_200_000, pctFornecedoresCredito: 75, pctRepasse: 50, simplesHibrido: false, ressarcimentoRecente: false, reducao: 0, isAplicavel: false },
  { id: 'demo-05', codigo: 'CLI-005', razaoSocial: 'Exemplo Comércio de Peças ME', cnpj: '95.819.251/0001-09', regime: 'simples', setor: 'comercio', perfil: 'b2b', faturamento: 2_100_000, compras: 1_300_000, pctFornecedoresCredito: 55, pctRepasse: 40, simplesHibrido: true, ressarcimentoRecente: true, reducao: 0, isAplicavel: false },
  { id: 'demo-06', codigo: 'CLI-006', razaoSocial: 'Exemplo Escola de Idiomas Ltda', cnpj: '44.520.731/0001-33', regime: 'simples', setor: 'educacao', perfil: 'b2c', faturamento: 1_400_000, compras: 250_000, pctFornecedoresCredito: 40, pctRepasse: 30, simplesHibrido: false, ressarcimentoRecente: false, reducao: 60, isAplicavel: false },
  { id: 'demo-07', codigo: 'CLI-007', razaoSocial: 'Exemplo Bebidas e Conveniência Ltda', cnpj: '72.399.055/0001-27', regime: 'presumido', setor: 'comercio', perfil: 'b2c', faturamento: 6_800_000, compras: 4_100_000, pctFornecedoresCredito: 80, pctRepasse: 80, simplesHibrido: false, ressarcimentoRecente: false, reducao: 0, isAplicavel: true },
  { id: 'demo-08', codigo: 'CLI-008', razaoSocial: 'Exemplo Construtora e Incorporadora Ltda', cnpj: '61.159.147/0001-13', regime: 'real', setor: 'construcao', perfil: 'misto', faturamento: 25_000_000, compras: 14_000_000, pctFornecedoresCredito: 70, pctRepasse: 50, simplesHibrido: false, ressarcimentoRecente: false, reducao: 0, isAplicavel: false },
  { id: 'demo-09', codigo: 'CLI-009', razaoSocial: 'Exemplo Agropecuária Vale Verde Ltda', cnpj: '26.232.291/0001-37', regime: 'presumido', setor: 'agro', perfil: 'b2b', faturamento: 12_000_000, compras: 7_000_000, pctFornecedoresCredito: 65, pctRepasse: 40, simplesHibrido: false, ressarcimentoRecente: false, reducao: 60, isAplicavel: false },
  { id: 'demo-10', codigo: 'CLI-010', razaoSocial: 'Exemplo Consultoria Empresarial (MEI)', cnpj: '69.307.862/0001-68', regime: 'mei', setor: 'servicos', perfil: 'b2b', faturamento: 76_000, compras: 8_000, pctFornecedoresCredito: 20, pctRepasse: 0, simplesHibrido: false, ressarcimentoRecente: false, reducao: 0, isAplicavel: false },
]
