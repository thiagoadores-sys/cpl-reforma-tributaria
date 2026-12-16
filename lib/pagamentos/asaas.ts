/**
 * Integração com o Asaas (gateway brasileiro: PIX, boleto e cartão).
 * O cliente paga na página segura do Asaas (invoiceUrl): o site nunca recebe dados de cartão.
 * Variáveis (só no servidor): ASAAS_API_KEY, ASAAS_AMBIENTE ('sandbox' | 'producao'), ASAAS_WEBHOOK_TOKEN.
 */
const BASE = () => (process.env.ASAAS_AMBIENTE === 'producao' ? 'https://api.asaas.com/v3' : 'https://sandbox.asaas.com/api/v3')

export const asaasConfigurado = () => Boolean(process.env.ASAAS_API_KEY)

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${BASE()}${caminho}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', access_token: process.env.ASAAS_API_KEY ?? '', 'User-Agent': 'CPL-Reforma-Tributaria', ...init.headers },
    cache: 'no-store',
  })
  const corpo = (await r.json().catch(() => ({}))) as T & { errors?: { description: string }[] }
  if (!r.ok) throw new Error(corpo.errors?.[0]?.description ?? `Asaas respondeu ${r.status}`)
  return corpo
}

export async function criarCliente(dados: { nome: string; documento: string; email: string; referencia: string }) {
  const c = await chamar<{ id: string }>('/customers', {
    method: 'POST',
    body: JSON.stringify({ name: dados.nome, cpfCnpj: dados.documento, email: dados.email, externalReference: dados.referencia, notificationDisabled: false }),
  })
  return c.id
}

/** Cria a assinatura; o cliente escolhe PIX, boleto ou cartão na página do Asaas (billingType UNDEFINED). */
export async function criarAssinatura(dados: { cliente: string; valor: number; ciclo: 'mensal' | 'anual'; descricao: string; referencia: string }) {
  const hoje = new Date().toISOString().slice(0, 10)
  const a = await chamar<{ id: string }>('/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      customer: dados.cliente,
      billingType: 'UNDEFINED',
      value: dados.valor,
      nextDueDate: hoje,
      cycle: dados.ciclo === 'anual' ? 'YEARLY' : 'MONTHLY',
      description: dados.descricao,
      externalReference: dados.referencia,
    }),
  })
  return a.id
}

/** Link da primeira cobrança da assinatura (página de pagamento do Asaas). */
export async function linkDaPrimeiraCobranca(assinatura: string) {
  const r = await chamar<{ data: { invoiceUrl: string; status: string }[] }>(`/subscriptions/${assinatura}/payments`)
  const pendente = r.data.find((p) => p.status === 'PENDING' || p.status === 'OVERDUE') ?? r.data[0]
  if (!pendente) throw new Error('Cobrança ainda não gerada pelo Asaas. Tente de novo em instantes.')
  return pendente.invoiceUrl
}

export async function cancelarAssinatura(assinatura: string) {
  await chamar(`/subscriptions/${assinatura}`, { method: 'DELETE' })
}
