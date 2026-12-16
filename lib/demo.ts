import { EMPRESA_PADRAO, type EmpresaInput } from './taxEngine'

/**
 * Empresas FICTÍCIAS e genéricas da demonstração pública.
 * Quem não tem login com assinatura ativa só vê estes exemplos, com os campos travados.
 */
export type ExemploId = 'comercio' | 'industria' | 'servicos'

export const EXEMPLOS_DEMO: Record<ExemploId, { rotulo: string; nome: string; entrada: EmpresaInput }> = {
  comercio: {
    rotulo: 'Comércio',
    nome: 'Empresa exemplo · Comércio varejista',
    entrada: { ...EMPRESA_PADRAO, regime: 'presumido', setor: 'comercio', perfil: 'b2c', faturamento: 4_800_000, compras: 2_900_000, pctFornecedoresCredito: 75, perdaCreditoPct: 5, pctRepasse: 60, margemAtualPct: 9 },
  },
  industria: {
    rotulo: 'Indústria',
    nome: 'Empresa exemplo · Indústria',
    entrada: { ...EMPRESA_PADRAO, regime: 'real', setor: 'industria', perfil: 'b2b', faturamento: 30_000_000, compras: 17_000_000, pctFornecedoresCredito: 88, perdaCreditoPct: 4, pctRepasse: 70, margemAtualPct: 11 },
  },
  servicos: {
    rotulo: 'Serviços (Simples)',
    nome: 'Empresa exemplo · Serviços B2B no Simples',
    entrada: { ...EMPRESA_PADRAO, regime: 'simples', setor: 'servicos', perfil: 'b2b', faturamento: 1_800_000, compras: 300_000, pctFornecedoresCredito: 50, perdaCreditoPct: 5, pctRepasse: 40, margemAtualPct: 14, simplesHibrido: true, ressarcimentoRecente: true },
  },
}
