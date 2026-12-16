/**
 * Categoria do cliente: enquadramento (regime, porte, setor, perfil) e como a reforma o trata.
 * Porte pela receita bruta anual (LC 123/2006 para MEI/ME/EPP; acima disso, faixas usuais de mercado).
 */
import { PERFIS, REGIMES, SETORES, type EmpresaInput } from './taxEngine'

export interface Categoria {
  regime: string
  porte: string
  setor: string
  perfil: string
  tratamento: { titulo: string; texto: string }
  marcadores: { texto: string; tom: 'neutro' | 'destaque' | 'alerta' }[]
}

export function porteDa(faturamento: number, regime: EmpresaInput['regime']): string {
  if (regime === 'mei') return 'MEI'
  if (faturamento <= 360_000) return 'Microempresa (ME)'
  if (faturamento <= 4_800_000) return 'Empresa de Pequeno Porte (EPP)'
  if (faturamento <= 300_000_000) return 'Média empresa'
  return 'Grande empresa'
}

export function categoriaCliente(e: EmpresaInput): Categoria {
  const marcadores: Categoria['marcadores'] = []
  let tratamento: Categoria['tratamento']
  if (e.regime === 'mei') {
    tratamento = { titulo: 'Valor fixo no DAS-MEI', texto: 'CBS e IBS já estão no valor mensal do SIMEI; a carga não muda na transição.' }
  } else if (e.regime === 'simples') {
    tratamento = e.simplesHibrido
      ? { titulo: 'Simples Híbrido', texto: 'CBS e IBS pagos fora do DAS: os clientes empresas aproveitam crédito integral.' }
      : { titulo: 'Simples Nacional regular', texto: 'CBS e IBS dentro do DAS: o crédito dos clientes fica limitado ao que é recolhido.' }
  } else {
    tratamento = { titulo: 'Regime regular de CBS/IBS', texto: 'Não cumulativo: débito nas vendas menos crédito amplo nas compras.' }
  }

  if (e.reducaoMedia !== undefined) {
    marcadores.push({ texto: `Redução média de ${e.reducaoMedia.toLocaleString('pt-BR')}% pelos produtos das notas`, tom: 'destaque' })
  } else marcadores.push(
    e.reducao > 0
      ? { texto: e.reducao === 100 ? 'Alíquota zero (redução de 100%)' : `Alíquota reduzida em ${e.reducao}%`, tom: 'destaque' }
      : { texto: 'Alíquota padrão de CBS/IBS', tom: 'neutro' }
  )
  if (e.reducaoMedia === undefined && e.reducao === 0 && SETORES[e.setor].reducaoSugerida > 0) {
    marcadores.push({ texto: `Setor pode ter redução de ${SETORES[e.setor].reducaoSugerida}%: confira o enquadramento`, tom: 'alerta' })
  }
  if (e.isAplicavel) marcadores.push({ texto: 'Sujeito ao Imposto Seletivo', tom: 'alerta' })
  marcadores.push(
    e.perfil === 'b2b'
      ? { texto: 'Vende para empresas: o crédito do cliente pesa na negociação', tom: 'neutro' }
      : e.perfil === 'b2c'
        ? { texto: 'Vende ao consumidor final: a carga tende a ir para o preço', tom: 'neutro' }
        : { texto: 'Vende para empresas e consumidores', tom: 'neutro' }
  )
  if (e.regime === 'mei' && e.faturamento > 81_000) marcadores.push({ texto: 'Acima do limite do MEI (R$ 81 mil)', tom: 'alerta' })
  if (e.regime === 'simples' && e.faturamento > 4_800_000) marcadores.push({ texto: 'Acima do limite do Simples (R$ 4,8 milhões)', tom: 'alerta' })
  if (e.regime === 'presumido' && e.faturamento > 78_000_000) marcadores.push({ texto: 'Acima do limite do Lucro Presumido (R$ 78 milhões)', tom: 'alerta' })

  return {
    regime: REGIMES[e.regime],
    porte: porteDa(e.faturamento, e.regime),
    setor: SETORES[e.setor].rotulo,
    perfil: PERFIS[e.perfil] === 'Misto' ? 'Misto (B2B e B2C)' : PERFIS[e.perfil] === 'B2B' ? 'B2B (empresas)' : 'B2C (consumidor final)',
    tratamento,
    marcadores,
  }
}
