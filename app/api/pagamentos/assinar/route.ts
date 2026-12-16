import { NextResponse } from 'next/server'
import { asaasConfigurado, cancelarAssinatura, criarAssinatura, criarCliente, linkDaPrimeiraCobranca } from '@/lib/pagamentos/asaas'
import { PLANOS, isPlanTier, preco } from '@/lib/plans'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

/**
 * Cria (ou troca) a assinatura da organização do usuário logado e devolve o link de pagamento.
 * Corpo opcional: { plano, ciclo } para assinar um plano diferente do atual.
 */
export async function POST(req: Request) {
  if (!asaasConfigurado()) {
    return NextResponse.json({ erro: 'O pagamento online ainda não está configurado. Fale com a CPL para ativar sua assinatura.' }, { status: 503 })
  }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return NextResponse.json({ erro: 'Entre na sua conta para assinar.' }, { status: 401 })

  const { data: org } = await supabase.from('organizations').select('*').limit(1).maybeSingle()
  if (!org) return NextResponse.json({ erro: 'Organização não encontrada.' }, { status: 404 })
  const { data: membro } = await supabase.from('organization_members').select('role').eq('organization_id', org.id).eq('user_id', user.id).maybeSingle()
  if (!membro || membro.role === 'member') return NextResponse.json({ erro: 'Somente o administrador da conta pode assinar.' }, { status: 403 })

  const corpo = (await req.json().catch(() => ({}))) as { plano?: string; ciclo?: string }
  const plano = isPlanTier(corpo.plano) ? corpo.plano : org.plan_tier
  const ciclo = corpo.ciclo === 'anual' || corpo.ciclo === 'mensal' ? corpo.ciclo : org.billing_cycle
  const valor = preco(plano, ciclo).total

  const { data: perfil } = await supabase.from('profiles').select('full_name, document').eq('id', user.id).maybeSingle()
  const documento = perfil?.document ?? ''
  if (!documento) return NextResponse.json({ erro: 'Informe o CPF ou CNPJ em Minha conta → Perfil antes de assinar.' }, { status: 400 })

  try {
    const admin = createAdminClient()
    let cliente = org.gateway_customer_id
    if (!cliente) cliente = await criarCliente({ nome: perfil?.full_name || org.name, documento, email: user.email, referencia: org.id })
    // Troca de plano/ciclo: encerra a assinatura anterior e cria a nova
    if (org.gateway_subscription_id) await cancelarAssinatura(org.gateway_subscription_id).catch(() => undefined)
    const assinatura = await criarAssinatura({
      cliente,
      valor,
      ciclo,
      descricao: `CPL Reforma Tributária · Plano ${PLANOS[plano].nome} (${ciclo})`,
      referencia: `${org.id}|${plano}|${ciclo}`,
    })
    await admin.from('organizations').update({ gateway_customer_id: cliente, gateway_subscription_id: assinatura }).eq('id', org.id)
    await admin.from('checkout_orders').insert({ organization_id: org.id, plan_tier: plano, billing_cycle: ciclo, payment_method: 'pix', amount: valor, status: 'aguardando', gateway_reference: assinatura })
    return NextResponse.json({ url: await linkDaPrimeiraCobranca(assinatura) })
  } catch (e) {
    return NextResponse.json({ erro: `Não foi possível criar a cobrança: ${(e as Error).message}` }, { status: 502 })
  }
}
