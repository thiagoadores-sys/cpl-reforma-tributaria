/** Validações de formulário (cadastro, checkout e importação). */

export const soDigitos = (v: string) => v.replace(/\D/g, '')

export function validarCPF(v: string): boolean {
  const c = soDigitos(v)
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false
  const dv = (base: string, pesoInicial: number) => {
    let s = 0
    for (let i = 0; i < base.length; i++) s += Number(base[i]) * (pesoInicial - i)
    const r = (s * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(c.slice(0, 9), 10) === Number(c[9]) && dv(c.slice(0, 10), 11) === Number(c[10])
}

export function validarCNPJ(v: string): boolean {
  const c = soDigitos(v)
  if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    const s = pesos.reduce((acc, p, i) => acc + Number(base[i]) * p, 0)
    const r = s % 11
    return r < 2 ? 0 : 11 - r
  }
  return dv(c.slice(0, 12)) === Number(c[12]) && dv(c.slice(0, 13)) === Number(c[13])
}

export const validarDocumento = (v: string) => {
  const d = soDigitos(v)
  return d.length === 11 ? validarCPF(d) : d.length === 14 ? validarCNPJ(d) : false
}

export function mascaraDocumento(v: string) {
  const d = soDigitos(v).slice(0, 14)
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
}

export const validarEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v.trim())

// Regra de senha: 8+ caracteres, com número, maiúscula, minúscula e caractere especial.
export const REGRA_SENHA = 'Mínimo de 8 caracteres, com número, letra maiúscula, letra minúscula e caractere especial (ex.: @ # $ !).'

export function requisitosSenha(v: string) {
  return [
    { ok: v.length >= 8, texto: '8 caracteres ou mais' },
    { ok: /\d/.test(v), texto: 'um número' },
    { ok: /[A-Z]/.test(v), texto: 'uma letra maiúscula' },
    { ok: /[a-z]/.test(v), texto: 'uma letra minúscula' },
    { ok: /[^A-Za-z0-9\s]/.test(v), texto: 'um caractere especial' },
  ]
}

export function forcaSenha(v: string): { ok: boolean; dica: string } {
  const faltam = requisitosSenha(v).filter((r) => !r.ok).map((r) => r.texto)
  if (faltam.length) return { ok: false, dica: `A senha precisa ter: ${faltam.join(', ')}.` }
  return { ok: true, dica: 'Senha adequada.' }
}

/** Algoritmo de Luhn para número de cartão. */
export function validarLuhn(v: string): boolean {
  const d = soDigitos(v)
  if (d.length < 13 || d.length > 19) return false
  let s = 0
  let dobrar = false
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i])
    if (dobrar) {
      n *= 2
      if (n > 9) n -= 9
    }
    s += n
    dobrar = !dobrar
  }
  return s % 10 === 0
}

export function bandeira(v: string): string {
  const d = soDigitos(v)
  if (/^4/.test(d)) return 'Visa'
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'
  if (/^3[47]/.test(d)) return 'Amex'
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return 'Elo'
  if (/^(606282|3841)/.test(d)) return 'Hipercard'
  return ''
}

export const mascaraCartao = (v: string) => soDigitos(v).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ')

/** Validade MM/AA, não vencida. `hoje` é injetável para testes. */
export function validarValidade(v: string, hoje = new Date()): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(v.trim())
  if (!m) return false
  const mes = Number(m[1])
  const ano = 2000 + Number(m[2])
  if (mes < 1 || mes > 12) return false
  const fimDoMes = new Date(ano, mes, 0, 23, 59, 59)
  return fimDoMes >= hoje && ano <= hoje.getFullYear() + 20
}

export function mascaraValidade(v: string) {
  const d = soDigitos(v).slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

export const validarCVV = (v: string, amex = false) => (amex ? /^\d{4}$/ : /^\d{3,4}$/).test(v)

export const validarCEP = (v: string) => /^\d{8}$/.test(soDigitos(v)) && !/^0{8}$/.test(soDigitos(v))
export const mascaraCEP = (v: string) => soDigitos(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2')

export const nomeValido = (v: string) => v.trim().length >= 3 && /\s/.test(v.trim())
