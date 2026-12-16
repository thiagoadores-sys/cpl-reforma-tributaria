import { NextResponse } from 'next/server'

/**
 * Conferência com a Calculadora de Tributos da Receita Federal (motor oficial da reforma).
 * Envia uma operação de exemplo e devolve a base de cálculo de CBS/IBS calculada pela Receita.
 * Padrão: API pública do piloto. Para usar a calculadora instalada no seu servidor (versão offline,
 * código aberto da Receita), defina RFB_CALCULADORA_URL, por exemplo http://seu-servidor:8080/api.
 * Nenhum dado de cliente é enviado: só valores da operação de exemplo.
 */
const PADRAO = 'https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api'

/** Procura no JSON de resposta o primeiro número cujo nome lembre "base de cálculo". */
function acharBase(o: unknown): number | null {
  if (!o || typeof o !== 'object') return null
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (/base/i.test(k) && typeof v === 'number') return v
    if (/base/i.test(k) && typeof v === 'string' && !Number.isNaN(Number(v))) return Number(v)
  }
  for (const v of Object.values(o as Record<string, unknown>)) {
    const r = acharBase(v)
    if (r !== null) return r
  }
  return null
}

export async function POST(req: Request) {
  const corpo = (await req.json().catch(() => null)) as { ano?: number; valor?: number; icms?: number; pis?: number; cofins?: number } | null
  if (!corpo?.ano || !corpo.valor) return NextResponse.json({ erro: 'Informe ano e valor.' }, { status: 400 })
  const base = (process.env.RFB_CALCULADORA_URL || PADRAO).replace(/\/$/, '')
  const operacao = {
    anoFatoGerador: corpo.ano,
    valorBem: corpo.valor.toFixed(2),
    icms: (corpo.icms ?? 0).toFixed(2),
    pis: (corpo.pis ?? 0).toFixed(2),
    cofins: (corpo.cofins ?? 0).toFixed(2),
    frete: '0.00',
    descontoIncondicional: '0.00',
  }
  try {
    const r = await fetch(`${base}/calculadora/base-calculo/cbs-ibs-mercadorias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(operacao),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    })
    const texto = await r.text()
    let json: unknown = null
    try {
      json = JSON.parse(texto)
    } catch {
      /* resposta não JSON */
    }
    if (!r.ok) return NextResponse.json({ erro: `A calculadora oficial respondeu ${r.status}.`, detalhe: texto.slice(0, 300) }, { status: 502 })
    return NextResponse.json({ baseOficial: acharBase(json), resposta: json, fonte: base })
  } catch (e) {
    return NextResponse.json({ erro: `Não foi possível falar com a calculadora oficial: ${(e as Error).message}` }, { status: 502 })
  }
}
