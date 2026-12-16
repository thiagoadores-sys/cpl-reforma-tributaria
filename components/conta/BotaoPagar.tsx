'use client'
import { useState } from 'react'
import { PLANOS, type Ciclo, type PlanTier } from '@/lib/plans'
import { useApp } from '@/lib/store'

/**
 * Leva ao pagamento da assinatura na página segura do gateway (Asaas).
 * Na demonstração, ativa a assinatura simulada.
 */
export function BotaoPagar({ plano, ciclo, rotulo }: { plano?: PlanTier; ciclo?: Ciclo; rotulo?: string }) {
  const { modoDemo, assinatura, usuario, assinar } = useApp()
  const [estado, setEstado] = useState<'' | 'indo' | 'erro'>('')
  const [msg, setMsg] = useState('')
  const tier = plano ?? assinatura?.tier ?? 'basica'
  const cic = ciclo ?? assinatura?.ciclo ?? 'mensal'

  async function pagar() {
    setEstado('indo')
    setMsg('')
    if (modoDemo) {
      if (usuario) assinar({ tier, ciclo: cic, status: 'ativa', metodo: 'pix', desde: new Date().toISOString() }, usuario)
      setEstado('')
      setMsg(`Assinatura ${PLANOS[tier].nome} ativada (demonstração).`)
      return
    }
    try {
      const r = await fetch('/api/pagamentos/assinar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plano: tier, ciclo: cic }) })
      const corpo = (await r.json()) as { url?: string; erro?: string }
      if (!r.ok || !corpo.url) throw new Error(corpo.erro ?? 'Não foi possível abrir o pagamento.')
      window.location.href = corpo.url // página segura do gateway (PIX, boleto ou cartão)
    } catch (e) {
      setEstado('erro')
      setMsg((e as Error).message)
    }
  }

  return (
    <div>
      <button type="button" className="btn-primario" disabled={estado === 'indo'} onClick={pagar}>
        {estado === 'indo' ? 'Abrindo o pagamento…' : (rotulo ?? `Assinar o ${PLANOS[tier].nome}`)}
      </button>
      {msg && <p role={estado === 'erro' ? 'alert' : 'status'} className={`mt-2 text-sm ${estado === 'erro' ? 'text-erro' : 'text-sucesso'}`}>{msg}</p>}
      {!modoDemo && <p className="mt-1 text-xs text-suave">Você escolhe PIX, boleto ou cartão na página segura do gateway. Não guardamos dados de cartão.</p>}
    </div>
  )
}
