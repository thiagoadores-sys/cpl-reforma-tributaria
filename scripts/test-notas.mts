/* Teste da leitura de notas fiscais (XML/ZIP) e do resumo financeiro. Rode com: npm run test:notas */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import type { JSZipLike } from '../lib/documentos/leitores'
import { lerArquivosDeNotas } from '../lib/notas/arquivos'
import { mesclarNotas, resumir } from '../lib/notas/nfe'

const zip = new Uint8Array(readFileSync(new URL('../public/exemplos/notas-exemplo.zip', import.meta.url)))
const t0 = performance.now()
const lidos = await lerArquivosDeNotas([{ nome: 'notas-exemplo.zip', bytes: zip }], '62.602.041/0001-05', {
  jszip: async () => JSZip as unknown as JSZipLike,
})
const { todas, resultado } = mesclarNotas([], lidos)
const ms = performance.now() - t0

const conta = (t: string) => todas.filter((n) => n.tipo === t).length
assert.equal(conta('venda'), 96 + 1, '96 NF-e de venda + 1 NFC-e')
assert.equal(conta('compra'), 60 + 1, '60 NF-e de compra + 1 NFS-e')
assert.equal(conta('devolucao_venda'), 1)
assert.equal(conta('devolucao_compra'), 1)
assert.equal(resultado.canceladas.length, 1, 'evento de cancelamento aplicado')
assert.equal(todas.filter((n) => n.cancelada).length, 1)
assert.equal(resultado.ignorados.length, 2, 'outro CNPJ + leia-me.txt')
assert.ok(resultado.ignorados.some((i) => /outro CNPJ/.test(i.motivo)))
assert.ok(todas.find((n) => n.modelo === 'NFS-e')!.tributos.iss > 0)
assert.ok(todas.find((n) => n.modelo === 'NFC-e')!.contraparteNome === 'Consumidor final')

// Reenviar o mesmo pacote não duplica nada
const de_novo = mesclarNotas(todas, lidos)
assert.equal(de_novo.resultado.novas.length, 0)
assert.equal(de_novo.resultado.repetidas, todas.length)
assert.equal(todas.length, 160)
assert.equal(de_novo.resultado.canceladas.length, 0, 'cancelamento já aplicado não conta de novo')
assert.equal(todas.find((n) => n.cancelada)!.cancelada, true)

const r = resumir(todas)!
assert.equal(r.meses.length, 12)
assert.equal(r.mesesCobertos, 12)
assert.equal(r.vendasAnualizadas, r.vendas, '12 meses: sem anualizar')
const somaVendas = todas.filter((n) => !n.cancelada && n.tipo === 'venda').reduce((s, n) => s + n.valor, 0)
const devVenda = todas.find((n) => n.tipo === 'devolucao_venda')!.valor
assert.ok(Math.abs(r.vendas - (somaVendas - devVenda)) < 0.01, 'vendas líquidas = vendas − devoluções, sem a cancelada')
assert.ok(r.pctComprasComCredito! > 50 && r.pctComprasComCredito! < 100, `compras com crédito ${r.pctComprasComCredito}`)
assert.ok(todas.some((n) => n.tipo === 'compra' && n.crtEmitente === 1), 'fornecedores do Simples identificados pelo CRT')
assert.ok(r.tributosVendas.cbs > 0 && r.tributosVendas.ibs > 0, 'CBS/IBS de teste de 2026 lidos do XML')

// Poucos meses: anualiza
const so3 = resumir(todas.filter((n) => n.emissao >= '2026-10-01'))!
assert.equal(so3.mesesCobertos, 3)
assert.ok(Math.abs(so3.vendasAnualizadas - so3.vendas * 4) < 0.01)

console.log(`Notas OK — ${lidos.length} arquivos em ${ms.toFixed(0)} ms · vendas 12m ${r.vendas.toFixed(2)} · compras 12m ${r.compras.toFixed(2)} · compras c/ crédito ${r.pctComprasComCredito!.toFixed(1)}%`)

// ---------- Lote de todos os clientes de uma vez (separação pelo CNPJ) ----------
const { distribuirNotas } = await import('../lib/notas/arquivos')
const pacote = new Uint8Array(readFileSync(new URL('../public/exemplos/empresas-exemplo-completas.zip', import.meta.url)))
const carteira = [
  { id: 'distribuidora', cnpj: '62.602.041/0001-05' }, // notas-exemplo (com cancelamento e nota de outro CNPJ)
  ...['31415926', '27182818', '16180339', '14142135', '17320508', '22360679', '26457513', '28284271', '30000001', '33166247'].map((raiz) => ({ id: raiz, cnpj: '' })),
]
// CNPJs das 10 empresas do pacote: raiz + 0001 + dígitos
const dv = (b: string) => { const p = b.length === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2]; const r = [...b].reduce((s, d, i) => s + Number(d) * p[i], 0) % 11; return r < 2 ? '0' : String(11 - r) }
for (const c of carteira.slice(1)) { const b = `${c.id}0001`; c.cnpj = b + dv(b) + dv(b + dv(b)) }
const jz = { jszip: async () => JSZip as unknown as JSZipLike }
const dist = await distribuirNotas([{ nome: 'pacote.zip', bytes: pacote }, { nome: 'notas-exemplo.zip', bytes: zip }], carteira, jz)
for (const c of carteira.slice(1)) assert.equal(dist.porCliente.get(c.id)!.filter((x) => x.lido.tipo === 'nota').length, 84, `84 notas para ${c.id}`)
const dDistrib = dist.porCliente.get('distribuidora')!
assert.equal(dDistrib.filter((x) => x.lido.tipo === 'nota').length, 160)
assert.equal(dist.semCliente.reduce((s, g) => s + g.arquivos, 0), 1, 'a nota de outro CNPJ fica sem cliente')
const mDistrib = mesclarNotas([], dDistrib)
assert.equal(mDistrib.resultado.canceladas.length, 1, 'cancelamento aplicado no cliente certo')
const mOutro = mesclarNotas([], dist.porCliente.get('31415926')!)
assert.equal(mOutro.resultado.canceladas.length, 0, 'cancelamento de outro cliente não afeta este')
console.log(`Lote de todos os clientes OK — ${dist.porCliente.size} clientes, ${dist.semCliente.length} grupo(s) sem cliente`)

// Produtos (NCM): redução média ponderada e Imposto Seletivo
assert.ok(r.produtos, 'notas com itens geram o resumo de produtos')
const arroz = r.produtos!.linhas.find((l) => l.ncm === '10063021')!
assert.equal(arroz.reducao, 100, 'arroz: cesta básica, alíquota zero')
assert.ok(r.produtos!.linhas.find((l) => l.ncm === '22021000')!.seletivo, 'refrigerante: Imposto Seletivo')
// mix: arroz 24% + feijão 16% + óleo 10% + café 12% = 62% com alíquota zero → redução média ≈ 62%
assert.ok(Math.abs(r.produtos!.reducaoMedia - 62) < 1.5, `redução média ${r.produtos!.reducaoMedia}`)
assert.ok(Math.abs(r.produtos!.pctSeletivo - 20) < 1.5)
console.log(`Produtos OK — redução média ${r.produtos!.reducaoMedia}%, Imposto Seletivo em ${r.produtos!.pctSeletivo.toFixed(1)}% das vendas`)
