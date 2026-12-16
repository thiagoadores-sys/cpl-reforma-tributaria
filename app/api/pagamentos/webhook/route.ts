import { NextResponse } from 'next/server'
import { isPlanTier } from '@/lib/plans'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Webhook do Asaas: confirma pagamento (ativa o plano), atraso (inadimplente) e cancelamento.
 * Configure no Asaas: URL https://<site>/api/pagamentos/webhook e o mesmo token de ASAAS_WEBHOOK_TOKEN.
 */
interface Evento {
  event: string
  payment?: { subscription?: string; externalReference?: string; value?: number; billingType?: string; id?: string }
  subscription?: { id?: string; externalReference?: string }
}

const METODO: Record<string, 'pix' | 'boleto' | 'credito' | 'debito'> = { PIX: 'pix', BOLETO: 'boleto', CREDIT_CARD: 'credito', DEBIT_CARD: 'debito' }

export async function POST(req: Request) {
  const token = process.env.ASAAS_WEBHOOK_TOKEN
  if (!token || req.headers.get('asaas-access-token') !== token) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 })

  const ev = (await req.json().catch(() => null)) as Evento | null
  if (!ev?.event) return NextResponse.json({ ok: true })
  const ref = ev.payment?.externalReference ?? ev.subscription?.externalReference ?? ''
  const [orgId, plano, ciclo] = ref.split('|')
  if (!orgId) return NextResponse.json({ ok: true, ignorado: 'sem referência' })

  const admin = createAdminClient()
  if (ev.event === 'PAYMENT_CONFIRMED' || ev.event === 'PAYMENT_RECEIVED') {
    await admin
      .from('organizations')
      .update({
        subscription_status: 'ativa',
        trial_ends_at: null,
        ...(isPlanTier(plano) ? { plan_tier: plano } : {}),
        ...(ciclo === 'anual' || ciclo === 'mensal' ? { billing_cycle: ciclo } : {}),
      })
      .eq('id', orgId)
    if (ev.payment?.subscription) {
      await admin
        .from('checkout_orders')
        .update({ status: 'pago', payment_method: METODO[ev.payment.billingType ?? ''] ?? 'pix' })
        .eq('gateway_reference', ev.payment.subscription)
        .eq('status', 'aguardando')
    }
  } else if (ev.event === 'PAYMENT_OVERDUE') {
    await admin.from('organizations').update({ subscription_status: 'inadimplente' }).eq('id', orgId)
  } else if (ev.event === 'SUBSCRIPTION_DELETED' || ev.event === 'SUBSCRIPTION_INACTIVATED') {
    await admin.from('organizations').update({ subscription_status: 'cancelada' }).eq('id', orgId).eq('gateway_subscription_id', ev.subscription?.id ?? '')
  }
  return NextResponse.json({ ok: true })
}
