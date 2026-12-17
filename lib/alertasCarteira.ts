/** Alertas da carteira: o que o escritório precisa olhar primeiro. */
import { paraInput, type Empresa } from './companies'
import type { NotaFiscal } from './notas/nfe'
import { compararRegimes, trocaComparavel } from './regimes'
import { ANOS, EMPRESA_PADRAO, fmtBRL, fmtPct, simularAno, type Ano, type TaxParams } from './taxEngine'

export type Gravidade = 'alta' | 'media' | 'info'
export interface AlertaCarteira {
  id: string
  empresaId?: string
  gravidade: Gravidade
  titulo: string
  texto: string
  acao: 'ficha' | 'simulador' | 'importar' | 'preco'
  /** Ano a abrir no simulador (alertas de preço) */
  ano?: Ano
}

/**
 * Quanto o preço precisa subir para a empresa ficar com o mesmo valor por venda depois dos tributos:
 * p'·(1 − carga nova) = p·(1 − carga atual). Com repasse parcial, a diferença sai da margem.
 */
export function ajustePreco(cargaAtualPct: number, cargaNovaPct: number) {
  const t0 = cargaAtualPct / 100
  const t1 = Math.min(0.95, cargaNovaPct / 100)
  return ((1 - t0) / (1 - t1) - 1) * 100
}

export function alertasDaCarteira(empresas: Empresa[], params: TaxParams, notas: Record<string, NotaFiscal[]>, hoje = new Date()): AlertaCarteira[] {
  const out: AlertaCarteira[] = []
  const mes = hoje.getMonth() // 0 = janeiro
  const simples = empresas.filter((e) => e.regime === 'simples')
  if (simples.length && mes >= 6 && mes <= 8) {
    out.push({
      id: 'setembro',
      gravidade: 'alta',
      titulo: `Prazo de setembro: ${simples.length} cliente(s) do Simples`,
      texto: 'Decidir para o próximo ano entre IBS/CBS no DAS e o Simples Híbrido. Veja a comparação de regimes de cada um.',
      acao: 'simulador',
    })
  }
  for (const emp of empresas) {
    const e = paraInput(emp, EMPRESA_PADRAO)
    // Pior ano da transição (maior aumento de carga)
    const anos = ANOS.filter((a) => a >= 2027).map((a) => simularAno(e, params, a))
    const pior = anos.reduce((m, r) => (r.delta > m.delta ? r : m), anos[0])
    const base = pior.cargaAtual || 1
    const piora = pior.delta / base
    if (piora > 0.1) {
      const f = e.faturamento || 1
      const ajuste = ajustePreco((pior.cargaAtual / f) * 100, pior.cargaPct)
      const repasse = Math.min(100, Math.max(0, e.pctRepasse))
      const b2bHibrido = emp.regime === 'simples' && emp.simplesHibrido && emp.perfil !== 'b2c'
      const perdaMargem = pior.delta * (1 - repasse / 100)
      out.push({
        id: `piora-${emp.id}`,
        empresaId: emp.id,
        gravidade: piora > 0.25 ? 'alta' : 'media',
        titulo: `${emp.razaoSocial}: preço precisa subir ${fmtPct(ajuste, 1)} em ${pior.ano}`,
        texto:
          `A carga sobe ${fmtPct(piora * 100, 0)} (+${fmtBRL(pior.delta)}/ano). Para manter o que fica de cada venda, o preço sobe ${fmtPct(ajuste, 1)}` +
          (repasse < 100 ? `; repassando ${fmtPct(repasse, 0)} (premissa atual), a empresa absorve ${fmtBRL(perdaMargem)}/ano.` : '.') +
          (b2bHibrido ? ' Os clientes empresas recuperam a CBS/IBS como crédito.' : emp.perfil === 'b2b' ? ' Cliente empresa: parte volta como crédito para ele.' : ''),
        acao: 'preco',
        ano: pior.ano,
      })
    }
    const comp = compararRegimes(e, params, 2027)
    if (trocaComparavel(comp) && comp.economia > Math.max(5_000, comp.atual.carga * 0.05)) {
      out.push({
        id: `regime-${emp.id}`,
        empresaId: emp.id,
        gravidade: 'media',
        titulo: `${emp.razaoSocial}: ${comp.melhor.rotulo} pode ser melhor`,
        texto: `Economia estimada de ${fmtBRL(comp.economia)} em 2027 (${comp.criterio}).`,
        acao: 'simulador',
      })
    }
    if ((emp.pendencias?.length ?? 0) > 0) {
      out.push({
        id: `pend-${emp.id}`,
        empresaId: emp.id,
        gravidade: 'info',
        titulo: `${emp.razaoSocial}: dados incompletos`,
        texto: `Falta: ${[...new Set(emp.pendencias!.map((p) => p.documento))].join(', ')}.`,
        acao: 'importar',
      })
    }
    if (emp.regime === 'simples' && emp.faturamento >= 4_800_000 * 0.9) {
      out.push({ id: `lim-${emp.id}`, empresaId: emp.id, gravidade: 'media', titulo: `${emp.razaoSocial}: perto do limite do Simples`, texto: `Faturamento de ${fmtBRL(emp.faturamento)} (limite R$ 4,8 milhões).`, acao: 'ficha' })
    }
    if (emp.regime === 'mei' && emp.faturamento > 81_000) {
      out.push({ id: `mei-${emp.id}`, empresaId: emp.id, gravidade: 'alta', titulo: `${emp.razaoSocial}: acima do limite do MEI`, texto: 'Faturamento acima de R$ 81 mil: verifique o desenquadramento.', acao: 'ficha' })
    }
    const lista = notas[emp.id]
    if (lista?.length) {
      const ultima = lista.reduce((m, n) => (!n.cancelada && n.emissao > m ? n.emissao : m), '')
      const dias = ultima ? (hoje.getTime() - new Date(`${ultima}T12:00:00`).getTime()) / 86_400_000 : 0
      if (dias > 60) {
        out.push({ id: `notas-${emp.id}`, empresaId: emp.id, gravidade: 'info', titulo: `${emp.razaoSocial}: notas desatualizadas`, texto: `Última nota em ${ultima.split('-').reverse().join('/')}. Envie as notas recentes.`, acao: 'ficha' })
      }
    }
  }
  const ordem: Record<Gravidade, number> = { alta: 0, media: 1, info: 2 }
  return out.sort((a, b) => ordem[a.gravidade] - ordem[b.gravidade])
}
