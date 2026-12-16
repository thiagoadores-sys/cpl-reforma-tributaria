/** Planos, ciclos e preços. Fonte única para landing, simulador e checkout. */

export type PlanTier = 'basica' | 'intermediaria' | 'pro'
export type Ciclo = 'mensal' | 'anual'

export interface Plano {
  id: PlanTier
  nome: string
  publico: string
  precoMensal: number // R$ por mês no ciclo mensal (definido pela CPL)
  descontoAnual: number // fração (0.15 = 15%)
  destaque?: boolean
  recursos: string[]
}

export const PLANOS: Record<PlanTier, Plano> = {
  basica: {
    id: 'basica',
    nome: 'Básico',
    publico: 'MEI, autônomos e pequenos negócios',
    precoMensal: 79.9,
    descontoAnual: 0.15,
    recursos: [
      'Faturamento, setor, perfil B2B/B2C e regime atual',
      'Tendência de carga 2026–2033',
      'Slider "E se?" de alíquota',
      'Resumo executivo em PDF',
    ],
  },
  intermediaria: {
    id: 'intermediaria',
    nome: 'Intermediária',
    publico: 'PMEs, controllers e gestores financeiros',
    precoMensal: 210,
    descontoAnual: 0.15,
    destaque: true,
    recursos: [
      'Tudo do Básico',
      'Compras elegíveis e % de fornecedores com crédito',
      'Importação de dados da empresa',
      'Margem × repasse de preço e simulador de markup',
      'Curva ano a ano 2026–2033 e cenários Base/Estresse/Otimista',
    ],
  },
  pro: {
    id: 'pro',
    nome: 'PRO',
    publico: 'Escritórios contábeis, consultorias e grandes empresas',
    precoMensal: 570,
    descontoAnual: 0.15,
    recursos: [
      'Tudo da Intermediária',
      'Carteira multi-CNPJ com busca e filtros',
      'Importação em lote via Planilha Base',
      'Regimes diferenciados, reduções e Imposto Seletivo',
      'Simples Híbrido com alerta do Decreto nº 13.194/2026',
      'Split payment e fluxo de caixa',
      'Relatórios White-Label',
    ],
  },
}

export const ORDEM: PlanTier[] = ['basica', 'intermediaria', 'pro']
export const nivel = (t: PlanTier) => ORDEM.indexOf(t)
export const temAcesso = (atual: PlanTier, minimo: PlanTier) => nivel(atual) >= nivel(minimo)

/** Tela inicial do assinante logado: escritório (PRO) cai na carteira; os demais, no simulador. */
export const inicioDoAssinante = (tier: PlanTier) => (tier === 'pro' ? '/carteira' : '/simulador')

export function preco(tier: PlanTier, ciclo: Ciclo) {
  const p = PLANOS[tier]
  const cheioAno = p.precoMensal * 12
  if (ciclo === 'mensal') {
    return { porMes: p.precoMensal, total: p.precoMensal, cheio: p.precoMensal, desconto: 0, descontoPct: 0 }
  }
  const total = Math.round(cheioAno * (1 - p.descontoAnual) * 100) / 100
  return { porMes: total / 12, total, cheio: cheioAno, desconto: cheioAno - total, descontoPct: p.descontoAnual }
}

export const isPlanTier = (v: unknown): v is PlanTier => v === 'basica' || v === 'intermediaria' || v === 'pro'
export const isCiclo = (v: unknown): v is Ciclo => v === 'mensal' || v === 'anual'
