/* Teste da importação por documentos (PDF/ZIP) e da leitura de Excel. Rode com: npm run test:documentos */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import { consolidar, errosRevisao, extrairDocumento, faltantes, mensagemPedido, statusRevisao } from '../lib/documentos/extracao'
import { abrirArquivos, lerDocumento, xlsxParaCsv, type Dependencias, type JSZipLike, type OcrLike, type PdfjsLike } from '../lib/documentos/leitores'
import { validarPlanilha } from '../lib/planilha'

// OCR nos testes: o mesmo motor (Tesseract, português) pela linha de comando, se estiver instalado.
// No navegador o sistema usa o Tesseract.js; aqui o que se testa é a leitura dos valores no texto do OCR.
const temTesseract = (() => {
  try {
    return execFileSync('tesseract', ['--list-langs'], { encoding: 'utf8' }).includes('por')
  } catch {
    return false
  }
})()
const ocrCli: OcrLike = {
  async imagem(bytes) {
    const dir = mkdtempSync(join(tmpdir(), 'ocr-'))
    writeFileSync(join(dir, 'img'), bytes)
    const t = execFileSync('tesseract', [join(dir, 'img'), 'stdout', '-l', 'por', '-c', 'preserve_interword_spaces=1'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    rmSync(dir, { recursive: true })
    return t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  },
  async pdf(bytes, max) {
    const dir = mkdtempSync(join(tmpdir(), 'ocr-'))
    writeFileSync(join(dir, 'd.pdf'), bytes)
    execFileSync('pdftoppm', ['-r', '200', '-l', String(max), '-png', join(dir, 'd.pdf'), join(dir, 'p')])
    const linhas: string[] = []
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) linhas.push(...(await ocrCli.imagem(readFileSync(join(dir, f)), 'image/png')))
    rmSync(dir, { recursive: true })
    return { linhas, paginas: 1 }
  },
}
const deps: Dependencias = {
  pdfjs: async () => (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfjsLike,
  jszip: async () => JSZip as unknown as JSZipLike,
  ...(temTesseract ? { ocr: ocrCli } : {}),
}

const zip = new Uint8Array(readFileSync(new URL('../public/exemplos/documentos-exemplo.zip', import.meta.url)))
const t0 = performance.now()
const { pdfs, ignorados, pastasSemPdf } = await abrirArquivos([{ nome: 'documentos-exemplo.zip', bytes: zip }], deps)
assert.equal(pdfs.length, 7, '6 PDFs + 1 foto (JPG)')
assert.equal(ignorados.length, 1, 'o .txt dentro do ZIP deve ser ignorado')
assert.deepEqual(pastasSemPdf, ['05-Exemplo Cliente Sem Documentos'], 'pasta vazia deve ser informada')

const dados = []
for (const p of pdfs) dados.push(extrairDocumento(await lerDocumento(p, deps)))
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
if (temTesseract) {
  // PDF escaneado e foto lidos por OCR: valores encontrados, com confiança rebaixada e aviso para conferir
  assert.ok(escaneado.documentos.every((d) => d.ocr && !d.semTexto), 'escaneado e foto lidos por OCR')
  assert.equal(escaneado.regime, 'presumido')
  assert.equal(escaneado.faturamento, 1_250_000)
  assert.equal(escaneado.compras, 175_000)
  assert.equal(escaneado.setor, 'servicos', 'setor sugerido pelo CNAE 7020-4/00')
  assert.equal(escaneado.origem.faturamento?.confianca, 'media')
  assert.ok(escaneado.origem.faturamento?.origem.includes('lido de imagem'))
  assert.equal(statusRevisao(escaneado), 'pronta')
} else {
  assert.ok(escaneado.documentos.every((d) => d.semTexto), 'sem OCR: escaneado detectado como imagem')
  assert.ok(faltantes(escaneado).some((p) => p.chave === 'legivel'))
}
const vazia = empresas.find((e) => e.semDocumentos)!
assert.equal(vazia.chave, '05-Exemplo Cliente Sem Documentos')
assert.equal(statusRevisao(vazia), 'pendente')

// Excel direto (.xlsx), sem salvar como CSV
const xlsx = new Uint8Array(readFileSync(new URL('../public/planilha-base-cpl.xlsx', import.meta.url)))
const r = validarPlanilha(await xlsxParaCsv(xlsx, deps))
assert.equal(r.linhas.filter((l) => l.empresa).length, 3)

// Pacote com documentação completa: todos os regimes e setores entram como "pronta"
const pacote = await JSZip.loadAsync(readFileSync(new URL('../public/exemplos/empresas-exemplo-completas.zip', import.meta.url)))
const docsCompletos = await pacote.file('01-documentos-para-importar.zip')!.async('uint8array')
const aberto = await abrirArquivos([{ nome: 'completos.zip', bytes: docsCompletos }], deps)
const completas = consolidar(await Promise.all(aberto.pdfs.map(async (p) => extrairDocumento(await lerDocumento(p, deps)))))
assert.equal(completas.length, 10)
assert.deepEqual(completas.filter((e) => statusRevisao(e) !== 'pronta').map((e) => e.chave), [], 'todas prontas')
assert.deepEqual([...new Set(completas.map((e) => e.regime))].sort(), ['mei', 'presumido', 'real', 'simples'])
assert.equal(new Set(completas.map((e) => e.setor)).size, 8, 'os 8 setores')
assert.equal(completas.find((e) => e.regime === 'mei')!.faturamento, 76_000, 'DASN-SIMEI lida')

console.log(`Documentos OK — ${pdfs.length} arquivos, ${empresas.length} empresas em ${Math.round(ms)} ms${temTesseract ? ' (com OCR)' : ''}; pacote completo: 10 prontas; Excel OK`)

// Pacote inteiro enviado de uma vez (ZIP com ZIPs e notas): abre o ZIP interno e não trata a pasta de notas como cliente
const inteiro = await abrirArquivos([{ nome: 'empresas-exemplo-completas.zip', bytes: new Uint8Array(readFileSync(new URL('../public/exemplos/empresas-exemplo-completas.zip', import.meta.url))) }], deps)
assert.equal(inteiro.pdfs.length, aberto.pdfs.length, 'mesmos PDFs do ZIP de documentos')
assert.deepEqual(inteiro.pastasSemPdf, [], 'pasta de notas fiscais não vira cliente sem documentos')
assert.ok(inteiro.xmls > 800, `notas fiscais contadas para avisar (${inteiro.xmls})`)
const doPacote = consolidar(await Promise.all(inteiro.pdfs.map(async (p) => extrairDocumento(await lerDocumento(p, deps)))), inteiro.pastasSemPdf)
assert.equal(doPacote.length, 10)
console.log(`Pacote inteiro OK — ${inteiro.pdfs.length} PDFs, ${inteiro.xmls} XML avisados, 10 empresas`)
