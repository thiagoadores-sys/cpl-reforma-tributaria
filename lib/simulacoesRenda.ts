'use client'
/**
 * Guarda as simulações do "Quanto vou receber?".
 * Com Supabase: tabela income_simulations (RLS por organização). Modo demonstração: localStorage deste navegador.
 */
import { carregarSimulacoesNoBanco, excluirSimulacaoNoBanco, salvarSimulacaoNoBanco, type SimulacaoSalva } from './data'

export type { SimulacaoSalva }

const CHAVE = 'cpl-simulacoes-renda-v1'

function lerLocal(): SimulacaoSalva[] {
  try {
    const t = localStorage.getItem(CHAVE)
    return t ? (JSON.parse(t) as SimulacaoSalva[]) : []
  } catch {
    return []
  }
}

function gravarLocal(lista: SimulacaoSalva[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista.slice(0, 200)))
  } catch {
    /* armazenamento indisponível: a simulação fica só na tela */
  }
}

export interface Destino { modoDemo: boolean; orgId: string | null }

export async function listarSimulacoes(d: Destino): Promise<SimulacaoSalva[]> {
  if (d.modoDemo || !d.orgId) return lerLocal()
  return carregarSimulacoesNoBanco(d.orgId)
}

export async function salvarSimulacao(d: Destino, s: Omit<SimulacaoSalva, 'id' | 'criadaEm'>): Promise<SimulacaoSalva> {
  if (d.modoDemo || !d.orgId) {
    const nova: SimulacaoSalva = { ...s, id: `local-${Date.now()}`, criadaEm: new Date().toISOString() }
    gravarLocal([nova, ...lerLocal()])
    return nova
  }
  return salvarSimulacaoNoBanco(d.orgId, s)
}

export async function excluirSimulacao(d: Destino, id: string) {
  if (d.modoDemo || !d.orgId || id.startsWith('local-')) {
    gravarLocal(lerLocal().filter((s) => s.id !== id))
    return
  }
  await excluirSimulacaoNoBanco(id)
}
