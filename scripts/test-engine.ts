/* Testes de sanidade do motor de cálculo. Rode com: npm run test:engine */
import assert from 'node:assert/strict'
import {
  ANOS, PARAMS_PADRAO, EMPRESA_PADRAO, aliquotasDoAno, simular, calcularMarkup,
  comAliquotaCombinada, aplicarCenario, CENARIOS, alertas,
} from '../lib/taxEngine'

const p = PARAMS_PADRAO

// Cronograma
assert.equal(aliquotasDoAno(p, 2026).cbs, 0.9)
assert.equal(aliquotasDoAno(p, 2026).ibs, 0.1)
assert.equal(aliquotasDoAno(p, 2027).cbs, 10.4)
assert.equal(aliquotasDoAno(p, 2028).ibs, 0.1)
assert.equal(aliquotasDoAno(p, 2029).ibs, 1.6)
assert.equal(aliquotasDoAno(p, 2032).ibs, 6.4)
assert.equal(aliquotasDoAno(p, 2033).cbs + aliquotasDoAno(p, 2033).ibs, 26.5)
assert.equal(aliquotasDoAno(p, 2031).fatorIcmsIss, 0.7)
assert.equal(aliquotasDoAno({ ...p, porAno: { 2030: { cbs: 9 } } }, 2030).cbs, 9)

// 2026 = carga atual (teste compensável)
const r = simular(EMPRESA_PADRAO, p)
assert.equal(r.anos.length, ANOS.length)
assert.ok(Math.abs(r.anos[0].delta) < 0.01, '2026 deve ter efeito líquido zero')
// 2033 sem ICMS/ISS/PIS/Cofins
const a33 = r.anos.at(-1)!
assert.equal(a33.componentes.icms, 0)
assert.equal(a33.componentes.pisCofins, 0)
// débito - crédito = líquido
assert.ok(Math.abs(a33.debito - a33.credito - a33.cbsIbsLiquido) < 0.01)

// Simples tradicional: DAS estável
const simples = simular({ ...EMPRESA_PADRAO, regime: 'simples', faturamento: 1_200_000, compras: 500_000 }, p)
assert.ok(simples.anos.every((x) => Math.abs(x.cargaTotal - simples.cargaAtual.total) < 0.01))
// Simples híbrido transfere mais crédito ao cliente em 2033
const hib = simular({ ...EMPRESA_PADRAO, regime: 'simples', simplesHibrido: true, faturamento: 1_200_000, compras: 500_000 }, p)
assert.ok(hib.anos.at(-1)!.creditoTransferidoCliente > simples.anos.at(-1)!.creditoTransferidoCliente)
// Decreto 13.194/2026
const al = alertas({ ...EMPRESA_PADRAO, regime: 'simples', simplesHibrido: true, ressarcimentoRecente: true }, p)
assert.ok(al.some((x) => x.titulo.includes('13.194')))

// Cenários e sliders
const est = aplicarCenario(EMPRESA_PADRAO, p, CENARIOS.estresse.ajuste)
assert.ok(simular(est.e, est.p).anos.at(-1)!.cargaTotal > a33.cargaTotal)
const p25 = comAliquotaCombinada(p, 25)
assert.ok(Math.abs(p25.cbsRef + p25.ibsRef - 25) < 0.01)

// Markup
assert.equal(calcularMarkup({ custoUnitario: 100, despesasPct: 20, margemDesejadaPct: 10, cargaPct: 20 }).preco, 200)
assert.equal(calcularMarkup({ custoUnitario: 100, despesasPct: 50, margemDesejadaPct: 30, cargaPct: 20 }).valido, false)

console.log('Motor OK —', ANOS.length, 'anos simulados')
for (const x of r.anos) {
  console.log(x.ano, 'carga', x.cargaTotal.toFixed(0), `(${x.cargaPct.toFixed(2)}%)`, 'delta', x.delta.toFixed(0))
}

// Faturamento líquido = faturamento + repasse − carga
for (const x of r.anos) {
  assert.ok(Math.abs(x.faturamentoLiquido - (EMPRESA_PADRAO.faturamento + x.receitaRepasse - x.cargaTotal)) < 0.01)
}
assert.ok(Math.abs(r.cargaAtual.faturamentoLiquido - (EMPRESA_PADRAO.faturamento - r.cargaAtual.total)) < 0.01)
console.log('Faturamento líquido OK — 2033:', a33.faturamentoLiquido.toFixed(0), '| hoje:', r.cargaAtual.faturamentoLiquido.toFixed(0))
