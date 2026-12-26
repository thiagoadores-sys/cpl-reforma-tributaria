/** Planos, ciclos e preços. Fonte única para landing, simulador e checkout. */

export type PlanTier = 'basica' | 'intermediaria' | 'pro'
export type Ciclo = 'mensal' | 'anual'

export interface Plano {
  id: PlanTier
  nome: string
  publico: string
  precoMensal: number // R$ por mês no ciclo mensal (definido pela CPL)
  descontoAnual: number // fração (0.05 = 5%)
  destaque?: boolean
  recursos: string[]
}

export const PLANOS: Record<PlanTier, Plano> = {
  basica: {
    id: 'basica',
    nome: 'Básico',
    publico: 'MEI, autônomos e pequenos negócios',
    precoMensal: 79.9,
    descontoAnual: 0.05,
    recursos: [
      'Faturamento, setor, perfil B2B/B2C e regime atual',
      'Categoria da empresa e tendência de carga 2026–2033',
      'Simulação "E se?" de alíquota',
      'Relatório executivo em PDF',
      'Tira-dúvidas "Quanto vou receber?": lucros, pró-labore, CLT, PJ ou MEI',
    ],
  },
  intermediaria: {
    id: 'intermediaria',
    nome: 'Intermediária',
    publico: 'PMEs, controllers e gestores financeiros',
    precoMensal: 210,
    descontoAnual: 0.05,
    destaque: true,
    recursos: [
      'Tudo do Básico',
      'Importação por documentos (PDF, escaneados) ou planilha',
      'Créditos de compras e % de fornecedores com crédito',
      'Formação de preço com todos os tributos e margem × repasse',
      'Comparação de regimes e conferência com a calculadora da Receita',
      'Curva ano a ano 2026–2033 e cenários Base/Estresse/Otimista',
    ],
  },
  pro: {
    id: 'pro',
    nome: 'PRO',
    publico: 'Escritórios contábeis, consultorias e empresários com mais de um CNPJ',
    precoMensal: 570,
    descontoAnual: 0.05,
    recursos: [
      'Tudo da Intermediária',
      'Carteira multi-CNPJ: todas as empresas ou clientes em um só painel, com alertas',
      'Importação em lote de documentos e notas fiscais (XML)',
      'Tratamento por produto (NCM), reduções e Imposto Seletivo',
      'Simples Híbrido com alerta do Decreto nº 13.194/2026',
      'Split payment e fluxo de caixa',
      'Relatórios com a marca do escritório (logo e cores)',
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
