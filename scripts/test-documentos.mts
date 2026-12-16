/* Teste da importação por documentos (PDF/ZIP) e da leitura de Excel. Rode com: npm run test:documentos */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { consolidar, errosRevisao, extrairDocumento, faltantes, mensagemPedido, statusRevisao } from '../lib/documentos/extracao'
import { abrirArquivos, lerPdf, xlsxParaCsv, type Dependencias, type JSZipLike, type PdfjsLike } from '../lib/documentos/leitores'
import { validarPlanilha } from '../lib/planilha'

const deps: Dependencias = {
  pdfjs: async () => (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfjsLike,
  jszip: async () => JSZip as unknown as JSZipLike,
}

const zip = new Uint8Array(readFileSync(new URL('../public/exemplos/documentos-exemplo.zip', import.meta.url)))
const t0 = performance.now()
const { pdfs, ignorados, pastasSemPdf } = await abrirArquivos([{ nome: 'documentos-exemplo.zip', bytes: zip }], deps)
assert.equal(pdfs.length, 6)
assert.equal(ignorados.length, 1, 'o .txt dentro do ZIP deve ser ignorado')
assert.deepEqual(pastasSemPdf, ['05-Exemplo Cliente Sem Documentos'], 'pasta vazia deve ser informada')

const dados = []
for (const p of pdfs) dados.push(extrairDocumento(await lerPdf(p, deps)))
const empresas = consolidar(dados, pastasSemPdf)
const ms = performance.now() - t0
assert.equal(empresas.length, 5)

const simples = empresas.find((e) => e.chave.includes('Comercio'))!
assert.equal(simples.regime, 'simples')
assert.equal(simples.faturamento, 2_050_000, 'usa o RBT12 do extrato mais recente')
assert.equal(simples.dasEfetivo, 7.4)
const okSimples = { ...simples, setor: 'comercio' as const, perfil: 'b2b' as const }
assert.equal(statusRevisao(okSimples), 'incompleta', 'só o extrato: faltam compras e margem')
assert.deepEqual(faltantes(okSimples).map((p) => p.chave), ['compras', 'margem'])
assert.ok(mensagemPedido('Exemplo Comercio', faltantes(okSimples)).includes('relatório de compras ou DRE'))

const clinica = empresas.find((e) => e.chave.includes('Clinica'))!
assert.equal(clinica.regime, 'presumido')
assert.equal(clinica.faturamento, 3_400_000)
assert.equal(clinica.compras, 610_000, 'compras estimadas pelo CMV')

const industria = empresas.find((e) => e.chave.includes('Industria'))!
assert.equal(industria.regime, 'real')
assert.equal(industria.faturamento, 58_000_000, 'DRE tem prioridade sobre o balancete')
assert.equal(industria.compras, 31_500_000)
assert.deepEqual(errosRevisao({ ...industria, setor: 'industria', perfil: 'b2b' }), [])
assert.equal(statusRevisao({ ...industria, setor: 'industria', perfil: 'b2b' }), 'pronta')

const escaneado = empresas.find((e) => e.chave.includes('Escaneado'))!
assert.ok(escaneado.documentos[0].semTexto, 'PDF escaneado deve ser detectado')
assert.ok(errosRevisao(escaneado).length > 0)
assert.ok(faltantes(escaneado).some((p) => p.chave === 'legivel'))
const vazia = empresas.find((e) => e.semDocumentos)!
assert.equal(vazia.chave, '05-Exemplo Cliente Sem Documentos')
assert.equal(statusRevisao(vazia), 'pendente')

// Excel direto (.xlsx), sem salvar como CSV
const xlsx = new Uint8Array(readFileSync(new URL('../public/planilha-base-cpl.xlsx', import.meta.url)))
const r = validarPlanilha(await xlsxParaCsv(xlsx, deps))
assert.equal(r.linhas.filter((l) => l.empresa).length, 3)

console.log(`Documentos OK — ${pdfs.length} PDFs, ${empresas.length} empresas em ${Math.round(ms)} ms; Excel OK`)
