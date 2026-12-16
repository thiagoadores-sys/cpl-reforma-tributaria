/**
 * Geração SIMULADA de cobranças (PIX e boleto) para o protótipo.
 * Em produção, PIX, boleto e cartões devem vir do gateway de pagamento
 * (ex.: Mercado Pago, Pagar.me, Asaas, Stripe) e a ativação da assinatura
 * deve ocorrer só pelo webhook do gateway, no servidor. Nenhum dado de cartão
 * é enviado ou armazenado por este código.
 */

/** CRC16-CCITT (0x1021), usado no BR Code do PIX. */
export function crc16(payload: string): string {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, '0')}${valor}`

/** Código "copia e cola" no formato BR Code (EMV) com chave e txid FICTÍCIOS. */
export function gerarPixCopiaECola(valor: number, txid: string): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', 'pix-simulado@cpl.exemplo') // [SIMULADO]
  const base =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', valor.toFixed(2)) +
    campo('58', 'BR') +
    campo('59', 'CPL SOLUCOES EMPRESARIAIS') +
    campo('60', 'SAO PAULO') +
    campo('62', campo('05', txid.slice(0, 25))) +
    '6304'
  return base + crc16(base)
}

/** Matriz pseudo-QR determinística (apenas ilustração; não é um QR Code legível). */
export function matrizIlustrativa(semente: string, n = 25): boolean[][] {
  let h = 2166136261
  for (const ch of semente) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296
  const m = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.5))
  const finder = (r: number, c: number) => {
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++) {
        const borda = i === 0 || i === 6 || j === 0 || j === 6
        const miolo = i >= 2 && i <= 4 && j >= 2 && j <= 4
        m[r + i][c + j] = borda || miolo
      }
  }
  finder(0, 0)
  finder(0, n - 7)
  finder(n - 7, 0)
  return m
}

const mod10 = (num: string) => {
  let soma = 0
  let peso = 2
  for (let i = num.length - 1; i >= 0; i--) {
    let p = Number(num[i]) * peso
    if (p > 9) p = Math.floor(p / 10) + (p % 10)
    soma += p
    peso = peso === 2 ? 1 : 2
  }
  return String((10 - (soma % 10)) % 10)
}

const mod11 = (num: string) => {
  let soma = 0
  let peso = 2
  for (let i = num.length - 1; i >= 0; i--) {
    soma += Number(num[i]) * peso
    peso = peso === 9 ? 2 : peso + 1
  }
  const r = 11 - (soma % 11)
  return String(r === 0 || r === 10 || r === 11 ? 1 : r)
}

/** Fator de vencimento FEBRABAN (base 07/10/1997, reiniciado em 1000 a cada 9000 dias). */
function fatorVencimento(venc: Date) {
  const base = Date.UTC(1997, 9, 7)
  const dias = Math.round((Date.UTC(venc.getFullYear(), venc.getMonth(), venc.getDate()) - base) / 86_400_000)
  return String(((dias - 1000) % 9000) + 1000).padStart(4, '0')
}

/** Linha digitável SIMULADA (banco fictício 999) com dígitos verificadores válidos. */
export function gerarBoleto(valor: number, nossoNumero: string, vencimento: Date) {
  const banco = '999' // [SIMULADO] — banco inexistente
  const moeda = '9'
  const fator = fatorVencimento(vencimento)
  const valorCampo = String(Math.round(valor * 100)).padStart(10, '0')
  const livre = nossoNumero.replace(/\D/g, '').padStart(25, '0').slice(-25)
  const semDv = banco + moeda + fator + valorCampo + livre
  const dv = mod11(semDv)
  const barras = banco + moeda + dv + fator + valorCampo + livre

  const c1 = banco + moeda + livre.slice(0, 5)
  const c2 = livre.slice(5, 15)
  const c3 = livre.slice(15, 25)
  const linha =
    `${c1.slice(0, 5)}.${c1.slice(5)}${mod10(c1)} ` +
    `${c2.slice(0, 5)}.${c2.slice(5)}${mod10(c2)} ` +
    `${c3.slice(0, 5)}.${c3.slice(5)}${mod10(c3)} ` +
    `${dv} ${fator}${valorCampo}`
  return { linha, barras }
}

export function somarDiasUteis(d: Date, dias: number) {
  const r = new Date(d)
  let n = 0
  while (n < dias) {
    r.setDate(r.getDate() + 1)
    if (r.getDay() !== 0 && r.getDay() !== 6) n++
  }
  return r
}
