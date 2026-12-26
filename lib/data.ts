'use client'
/** Acesso ao Supabase (só é usado quando as variáveis de ambiente estão configuradas). */
import type { Empresa } from './companies'
import type { Pendencia } from './documentos/extracao'
import type { CompanyRow, IncomeSimulationRow, InvoiceRow, Json, TablesInsert, TablesUpdate } from './database.types'
import type { NotaFiscal, TipoNota, Tributos } from './notas/nfe'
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
  fimTeste: string | null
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
  reducaoMedia: r.weighted_reduction ?? undefined,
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
    fimTeste: org.trial_ends_at,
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

// ---------- Empresa: atualização de dados (ex.: a partir das notas fiscais) ----------
export async function atualizarEmpresaNoBanco(id: string, e: Partial<Empresa>) {
  const mudancas: TablesUpdate<'companies'> = {}
  if (e.faturamento !== undefined) mudancas.annual_revenue = e.faturamento
  if (e.compras !== undefined) mudancas.eligible_purchases = e.compras
  if (e.pctFornecedoresCredito !== undefined) mudancas.credit_supplier_ratio = e.pctFornecedoresCredito
  if ('reducaoMedia' in e) mudancas.weighted_reduction = e.reducaoMedia ?? null
  const { error } = await createClient().from('companies').update(mudancas).eq('id', id)
  if (error) throw new Error(error.message)
}

// ---------- Notas fiscais (só o resumo; o XML não é guardado) ----------
const deNota = (r: InvoiceRow): NotaFiscal => ({
  chave: r.access_key,
  modelo: r.model as NotaFiscal['modelo'],
  numero: r.number ?? '',
  emissao: r.issue_date,
  tipo: r.kind as TipoNota,
  cancelada: r.cancelled,
  valor: Number(r.total),
  contraparteDoc: r.counterpart_doc ?? '',
  contraparteNome: r.counterpart_name ?? '',
  crtEmitente: r.issuer_crt,
  tributos: { icms: 0, pis: 0, cofins: 0, ipi: 0, iss: 0, cbs: 0, ibs: 0, ...(r.taxes as Partial<Tributos>) },
  ...(Array.isArray(r.items) && r.items.length ? { itens: r.items as unknown as NotaFiscal['itens'] } : {}),
})

export async function carregarNotas(companyId: string): Promise<NotaFiscal[]> {
  const supabase = createClient()
  const todas: NotaFiscal[] = []
  // pagina de 1000 em 1000 (limite padrão da API)
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from('invoices')
      .select('*')
      .eq('company_id', companyId)
      .order('issue_date', { ascending: false })
      .range(de, de + 999)
    if (error) throw new Error(error.message)
    todas.push(...(data ?? []).map(deNota))
    if (!data || data.length < 1000) break
  }
  return todas
}

export async function salvarNotas(orgId: string, companyId: string, novas: NotaFiscal[], canceladas: string[]) {
  const supabase = createClient()
  const linhas: TablesInsert<'invoices'>[] = novas.map((n) => ({
    organization_id: orgId,
    company_id: companyId,
    access_key: n.chave,
    model: n.modelo,
    number: n.numero.slice(0, 20) || null,
    issue_date: n.emissao,
    kind: n.tipo,
    cancelled: n.cancelada,
    total: n.valor,
    counterpart_doc: /^(\d{11}|\d{14})$/.test(n.contraparteDoc) ? n.contraparteDoc : null,
    counterpart_name: n.contraparteNome.slice(0, 160) || null,
    issuer_crt: n.crtEmitente,
    taxes: n.tributos as unknown as NonNullable<Json>,
    items: (n.itens ?? []) as unknown as NonNullable<Json>,
  }))
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await supabase.from('invoices').upsert(linhas.slice(i, i + 500), { onConflict: 'company_id,access_key', ignoreDuplicates: true })
    if (error) throw new Error(error.message)
  }
  if (canceladas.length) {
    const { error } = await supabase.from('invoices').update({ cancelled: true }).eq('company_id', companyId).in('access_key', canceladas)
    if (error) throw new Error(error.message)
  }
}

// ---------- Minha conta ----------
export type MetodoPagamento = 'pix' | 'credito' | 'debito' | 'boleto'
export interface FormaPagamento {
  metodo: MetodoPagamento
  bandeira?: string
  final?: string // 4 últimos dígitos
  validade?: string // MM/AA
  titular?: string
  atualizadoEm: string
}
export interface PedidoAssinatura {
  id: string
  tipo: 'troca' | 'cancelamento'
  tier: PlanTier | null
  ciclo: Ciclo | null
  motivo: string
  status: 'aberto' | 'atendido' | 'recusado'
  criadoEm: string
}
export interface DadosConta {
  documento: string
  pagamento: FormaPagamento | null
  pedidos: PedidoAssinatura[]
}

export async function carregarDadosConta(orgId: string): Promise<DadosConta> {
  const supabase = createClient()
  const { data: u } = await supabase.auth.getUser()
  const [{ data: perfil }, { data: pag }, { data: pedidos }] = await Promise.all([
    supabase.from('profiles').select('document').eq('id', u.user?.id ?? '').maybeSingle(),
    supabase.from('payment_methods').select('*').eq('organization_id', orgId).maybeSingle(),
    supabase.from('subscription_requests').select('*').eq('organization_id', orgId).order('created_at', { ascending: false }).limit(20),
  ])
  return {
    documento: perfil?.document ?? '',
    pagamento: pag
      ? {
          metodo: pag.method,
          bandeira: pag.card_brand ?? undefined,
          final: pag.card_last4 ?? undefined,
          validade: pag.card_exp ?? undefined,
          titular: pag.holder_name ?? undefined,
          atualizadoEm: pag.updated_at,
        }
      : null,
    pedidos: (pedidos ?? []).map((p) => ({
      id: p.id,
      tipo: p.kind as PedidoAssinatura['tipo'],
      tier: p.plan_tier,
      ciclo: p.billing_cycle,
      motivo: p.reason ?? '',
      status: p.status as PedidoAssinatura['status'],
      criadoEm: p.created_at,
    })),
  }
}

export async function salvarPerfilNoBanco(orgId: string, p: { nome: string; documento: string; organizacao: string }) {
  const supabase = createClient()
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) throw new Error('Sessão expirada. Entre novamente.')
  const perfil: TablesUpdate<'profiles'> = { full_name: p.nome, document: soDigitos(p.documento) || null }
  const { error } = await supabase.from('profiles').update(perfil).eq('id', u.user.id)
  if (error) throw new Error(error.message)
  const org: TablesUpdate<'organizations'> = { name: p.organizacao }
  const { error: e2 } = await supabase.from('organizations').update(org).eq('id', orgId)
  if (e2) throw new Error('Somente o administrador da conta pode alterar o nome da empresa.')
  await supabase.auth.updateUser({ data: { nome: p.nome } })
}

export async function salvarPagamentoNoBanco(orgId: string, f: FormaPagamento) {
  const linha: TablesInsert<'payment_methods'> = {
    organization_id: orgId,
    method: f.metodo,
    card_brand: f.bandeira ?? null,
    card_last4: f.final ?? null,
    card_exp: f.validade ?? null,
    holder_name: f.titular ?? null,
    updated_at: new Date().toISOString(),
  }
  const { error } = await createClient().from('payment_methods').upsert(linha, { onConflict: 'organization_id' })
  if (error) throw new Error('Não foi possível salvar. Somente o administrador da conta pode trocar a forma de pagamento.')
}

export async function abrirPedidoNoBanco(orgId: string, p: { tipo: 'troca' | 'cancelamento'; tier?: PlanTier; ciclo?: Ciclo; motivo?: string }) {
  const linha: TablesInsert<'subscription_requests'> = {
    organization_id: orgId,
    kind: p.tipo,
    plan_tier: p.tier ?? null,
    billing_cycle: p.ciclo ?? null,
    reason: p.motivo?.slice(0, 500) || null,
  }
  const { data, error } = await createClient().from('subscription_requests').insert(linha).select('*').single()
  if (error) throw new Error('Não foi possível registrar o pedido. Somente o administrador da conta pode alterar a assinatura.')
  return data.id
}

/** Envia a logo do relatório ao Storage (pasta da organização) e devolve o endereço público. */
export async function enviarLogoNoBanco(orgId: string, arquivo: File): Promise<string> {
  const ext = arquivo.type === 'image/png' ? 'png' : arquivo.type === 'image/webp' ? 'webp' : 'jpg'
  const caminho = `${orgId}/logo-${Date.now()}.${ext}`
  const storage = createClient().storage.from('logos')
  const { error } = await storage.upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: '31536000', upsert: false })
  if (error) throw new Error('Não foi possível enviar a imagem. Somente o administrador de uma conta PRO pode alterar a logo.')
  return storage.getPublicUrl(caminho).data.publicUrl
}

/* ---------------- Simulações de renda (Quanto vou receber?) ---------------- */

export interface SimulacaoSalva {
  id: string
  titulo: string
  empresaId: string | null
  entrada: Record<string, unknown>
  resumo: { forma?: string; liquidoMes?: number; liquidoAno?: number }
  criadaEm: string
}

const deSimulacao = (r: IncomeSimulationRow): SimulacaoSalva => ({
  id: r.id,
  titulo: r.title,
  empresaId: r.company_id,
  entrada: (r.inputs ?? {}) as Record<string, unknown>,
  resumo: (r.summary ?? {}) as SimulacaoSalva['resumo'],
  criadaEm: r.created_at,
})

export async function carregarSimulacoesNoBanco(orgId: string): Promise<SimulacaoSalva[]> {
  const { data, error } = await createClient()
    .from('income_simulations')
    .select('*')
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return (data ?? []).map(deSimulacao)
}

export async function salvarSimulacaoNoBanco(orgId: string, s: Omit<SimulacaoSalva, 'id' | 'criadaEm'>): Promise<SimulacaoSalva> {
  const linha: TablesInsert<'income_simulations'> = {
    organization_id: orgId,
    company_id: s.empresaId,
    title: s.titulo.slice(0, 120),
    inputs: s.entrada as Json,
    summary: s.resumo as Json,
  }
  const { data, error } = await createClient().from('income_simulations').insert(linha).select('*').single()
  if (error) throw new Error(error.message)
  return deSimulacao(data)
}

export async function excluirSimulacaoNoBanco(id: string) {
  const { error } = await createClient().from('income_simulations').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
