'use client'
/** Acesso ao Supabase (só é usado quando as variáveis de ambiente estão configuradas). */
import type { Empresa } from './companies'
import type { Pendencia } from './documentos/extracao'
import type { CompanyRow, Json, TablesInsert, TablesUpdate } from './database.types'
import type { Ciclo, PlanTier } from './plans'
import { createClient } from './supabase/client'
import type { Reducao, Setor } from './taxEngine'
import { soDigitos } from './validators'

export interface ContaCarregada {
  orgId: string
  orgNome: string
  tier: PlanTier
  ciclo: Ciclo
  status: string
  escritorio: boolean
  empresas: Empresa[]
  branding: { logoUrl: string; corPrimaria: string; corSecundaria: string; rodape: string } | null
}

const deRow = (r: CompanyRow): Empresa => ({
  id: r.id,
  codigo: r.client_code ?? '',
  razaoSocial: r.trade_name,
  cnpj: r.cnpj,
  regime: r.tax_regime,
  setor: r.sector as Setor,
  perfil: r.customer_profile,
  faturamento: Number(r.annual_revenue),
  compras: Number(r.eligible_purchases),
  pctFornecedoresCredito: Number(r.credit_supplier_ratio),
  pctRepasse: Number(r.price_pass_through_base),
  simplesHibrido: r.hybrid_simples_enabled,
  ressarcimentoRecente: r.recent_cash_refund,
  reducao: r.rate_reduction as Reducao,
  isAplicavel: r.selective_tax_applicable,
  margemAtualPct: r.net_margin_pct ?? undefined,
  dasEfetivo: r.simples_effective_rate ?? undefined,
  pendencias: Array.isArray(r.missing_documents) ? (r.missing_documents as unknown as Pendencia[]) : [],
})

export async function carregarConta(): Promise<ContaCarregada | null> {
  const supabase = createClient()
  const { data: org } = await supabase.from('organizations').select('*').limit(1).maybeSingle()
  if (!org) return null
  const [{ data: empresas }, { data: brand }] = await Promise.all([
    supabase.from('companies').select('*').eq('organization_id', org.id).order('trade_name'),
    supabase.from('branding_configs').select('*').eq('organization_id', org.id).maybeSingle(),
  ])
  return {
    orgId: org.id,
    orgNome: org.name,
    tier: org.plan_tier,
    ciclo: org.billing_cycle,
    status: org.subscription_status,
    escritorio: org.is_accounting_firm,
    empresas: (empresas ?? []).map(deRow),
    branding: brand
      ? {
          logoUrl: brand.custom_logo_url ?? '',
          corPrimaria: brand.primary_color,
          corSecundaria: brand.secondary_color,
          rodape: brand.report_footer_text ?? '',
        }
      : null,
  }
}

export async function salvarEmpresas(orgId: string, lista: Empresa[], origem: 'manual' | 'planilha' | 'documentos' = 'planilha') {
  const supabase = createClient()
  // Tipado contra o banco para o checador local pegar divergências antes do deploy.
  const linhas: TablesInsert<'companies'>[] = lista.map((e) => ({
        organization_id: orgId,
        client_code: e.codigo || null,
        cnpj: soDigitos(e.cnpj),
        trade_name: e.razaoSocial,
        tax_regime: e.regime,
        sector: e.setor,
        customer_profile: e.perfil,
        annual_revenue: e.faturamento,
        eligible_purchases: e.compras,
        credit_supplier_ratio: e.pctFornecedoresCredito,
        price_pass_through_base: e.pctRepasse,
        rate_reduction: e.reducao,
        selective_tax_applicable: e.isAplicavel,
        hybrid_simples_enabled: e.simplesHibrido,
        recent_cash_refund: e.ressarcimentoRecente,
        net_margin_pct: e.margemAtualPct ?? null,
        simples_effective_rate: e.dasEfetivo ?? null,
        data_source: origem,
        missing_documents: (e.pendencias ?? []) as unknown as NonNullable<Json>,
      }))
  const { data, error } = await supabase.from('companies').insert(linhas).select('*')
  if (error) throw new Error(error.message)
  return (data ?? []).map(deRow)
}

export async function salvarBranding(
  orgId: string,
  b: { logoUrl: string; corPrimaria: string; corSecundaria: string; rodape: string }
) {
  const supabase = createClient()
  const mudancas: TablesUpdate<'branding_configs'> = {
      custom_logo_url: b.logoUrl || null,
      primary_color: b.corPrimaria,
      secondary_color: b.corSecundaria,
      report_footer_text: b.rodape || null,
      updated_at: new Date().toISOString(),
    }
  const { error } = await supabase.from('branding_configs').update(mudancas).eq('organization_id', orgId)
  if (error) throw new Error(error.message)
}
