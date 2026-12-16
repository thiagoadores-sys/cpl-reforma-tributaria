/** Planilha Base padronizada: geração, leitura (CSV) e validação linha a linha. */
import { novoId, type Empresa } from './companies'
import { SETORES, type Perfil, type Regime, type Setor } from './taxEngine'
import { soDigitos, validarCNPJ } from './validators'

export const COLUNAS = [
  'codigo_cliente',
  'razao_social',
  'cnpj',
  'regime_atual',
  'simples_hibrido',
  'ressarcimento_dinheiro_recente',
  'setor_atividade',
  'perfil_cliente',
  'faturamento_anual_brl',
  'compras_elegiveis_brl',
  'pct_fornecedores_credito',
  'pct_repasse_preco_base',
] as const

/** Linhas de exemplo (fictícias). */
export const EXEMPLOS: string[][] = [
  ['CLI-101', 'Exemplo Mercado Bom Preço Ltda', '94.781.203/0001-06', 'presumido', 'nao', 'nao', 'comercio', 'b2c', '5400000', '3600000', '80', '60'],
  ['CLI-102', 'Exemplo Serviços Contábeis ME', '10.769.619/0001-19', 'simples', 'sim', 'nao', 'servicos', 'b2b', '980000', '120000', '50', '30'],
  ['CLI-103', 'Exemplo Indústria Têxtil S.A.', '38.517.246/0001-08', 'real', 'nao', 'nao', 'industria', 'misto', '31000000', '18500000', '90', '65'],
]

/** Linhas com erros e avisos de propósito, para demonstrar a validação. */
export const EXEMPLOS_COM_ERROS: string[][] = [
  ['CLI-104', 'Exemplo Loja Sem CNPJ Válido', '11.111.111/1111-11', 'presumido', 'nao', 'nao', 'comercio', 'b2c', '800000', '400000', '70', '50'],
  ['CLI-105', 'Exemplo Simples com Ressarcimento', '47.290.318/0001-18', 'simples', 'sim', 'sim', 'comercio', 'b2b', '2500000', '1500000', '60', '40'],
  ['CLI-106', 'Exemplo Regime Errado', '62.602.041/0001-05', 'lucro', 'nao', 'nao', 'padaria', 'b2b', 'abc', '100', '150', '50'],
]

const csvCelula = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** CSV com separador ";" e BOM UTF-8 — abre corretamente no Excel em português. */
export function gerarCSV(incluirExemplos = true, comErros = false): string {
  const dados = incluirExemplos ? (comErros ? [...EXEMPLOS, ...EXEMPLOS_COM_ERROS] : EXEMPLOS) : []
  const linhas = [COLUNAS.join(';'), ...dados.map((l) => l.map(csvCelula).join(';'))]
  return '﻿' + linhas.join('\r\n') + '\r\n'
}

export function baixarArquivo(nome: string, conteudo: string, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Parser CSV (aspas, separador ";" ou ","). */
export function lerCSV(texto: string): string[][] {
  const t = texto.replace(/^﻿/, '')
  const primeira = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let linha: string[] = []
  let cel = ''
  let aspas = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') {
        cel += '"'
        i++
      } else if (ch === '"') aspas = false
      else cel += ch
    } else if (ch === '"') aspas = true
    else if (ch === sep) {
      linha.push(cel)
      cel = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++
      linha.push(cel)
      if (linha.some((c) => c.trim() !== '')) linhas.push(linha)
      linha = []
      cel = ''
    } else cel += ch
  }
  linha.push(cel)
  if (linha.some((c) => c.trim() !== '')) linhas.push(linha)
  return linhas
}

const normalizar = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

/** Aceita "1.234.567,89", "1234567.89" ou "1234567". */
export function lerNumero(v: string): number | null {
  let s = v.trim().replace(/[R$\s%]/g, '')
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const SETOR_ALIAS: Record<string, Setor> = {
  comercio: 'comercio', varejo: 'comercio', atacado: 'comercio',
  industria: 'industria', servicos: 'servicos', servico: 'servicos',
  tecnologia: 'tecnologia', software: 'tecnologia', ti: 'tecnologia',
  saude: 'saude', educacao: 'educacao', construcao: 'construcao', 'construcao civil': 'construcao',
  agro: 'agro', agronegocio: 'agro',
}

export interface LinhaValidada {
  linha: number // número da linha na planilha (cabeçalho = 1)
  status: 'valida' | 'aviso' | 'erro'
  erros: string[]
  avisos: string[]
  empresa?: Empresa
  bruto: Record<string, string>
}

export interface ResultadoImportacao {
  linhas: LinhaValidada[]
  erroCabecalho?: string
}

export function validarPlanilha(texto: string, cnpjsExistentes: string[] = []): ResultadoImportacao {
  const dados = lerCSV(texto)
  if (dados.length === 0) return { linhas: [], erroCabecalho: 'Arquivo vazio.' }
  const cab = dados[0].map((c) => normalizar(c))
  const faltando = COLUNAS.filter((c) => !cab.includes(c))
  if (faltando.length) {
    return { linhas: [], erroCabecalho: `Colunas ausentes: ${faltando.join(', ')}. Use a Planilha Base.` }
  }
  const idx = Object.fromEntries(COLUNAS.map((c) => [c, cab.indexOf(c)])) as Record<(typeof COLUNAS)[number], number>
  const vistos = new Set(cnpjsExistentes.map(soDigitos))
  const linhas: LinhaValidada[] = []

  dados.slice(1).forEach((row, i) => {
    const bruto = Object.fromEntries(COLUNAS.map((c) => [c, (row[idx[c]] ?? '').trim()])) as Record<string, string>
    const erros: string[] = []
    const avisos: string[] = []

    const regime = normalizar(bruto.regime_atual) as Regime
    if (!['mei', 'simples', 'presumido', 'real'].includes(regime)) erros.push('regime_atual deve ser mei, simples, presumido ou real')

    const simNao = (campo: string) => {
      const v = normalizar(bruto[campo])
      if (v === 'sim' || v === 's') return true
      if (v === 'nao' || v === 'n' || v === '') return false
      erros.push(`${campo} deve ser sim ou nao`)
      return false
    }
    const hibrido = simNao('simples_hibrido')
    const ressarc = simNao('ressarcimento_dinheiro_recente')

    const setor = SETOR_ALIAS[normalizar(bruto.setor_atividade)]
    if (!setor) erros.push(`setor_atividade não reconhecido (use: ${Object.keys(SETORES).join(', ')})`)

    const perfil = normalizar(bruto.perfil_cliente) as Perfil
    if (!['b2b', 'b2c', 'misto'].includes(perfil)) erros.push('perfil_cliente deve ser b2b, b2c ou misto')

    if (bruto.razao_social.length < 3) erros.push('razao_social obrigatória')
    const cnpjDig = soDigitos(bruto.cnpj)
    if (!validarCNPJ(cnpjDig)) erros.push('CNPJ inválido (formato ou dígitos verificadores)')
    else if (vistos.has(cnpjDig)) erros.push('CNPJ duplicado (já na carteira ou repetido no arquivo)')
    else vistos.add(cnpjDig)

    const fat = lerNumero(bruto.faturamento_anual_brl)
    const comp = lerNumero(bruto.compras_elegiveis_brl)
    const forn = lerNumero(bruto.pct_fornecedores_credito)
    const rep = lerNumero(bruto.pct_repasse_preco_base)
    if (fat === null || fat <= 0) erros.push('faturamento_anual_brl deve ser um número positivo')
    if (comp === null || comp < 0) erros.push('compras_elegiveis_brl deve ser um número ≥ 0')
    if (forn === null || forn < 0 || forn > 100) erros.push('pct_fornecedores_credito deve estar entre 0 e 100')
    if (rep === null || rep < 0 || rep > 100) erros.push('pct_repasse_preco_base deve estar entre 0 e 100')

    // Avisos de negócio
    if (hibrido && regime !== 'simples') avisos.push('Simples Híbrido marcado para empresa fora do Simples — será ignorado')
    if (ressarc && hibrido && regime === 'simples') {
      avisos.push('Decreto nº 13.194/2026: ressarcimento recente impede o retorno de CBS/IBS ao DAS até o fim do ano seguinte')
    }
    if (ressarc && !hibrido && regime === 'simples') avisos.push('Ressarcimento informado sem Simples Híbrido — confira o cadastro')
    if (regime === 'mei' && fat !== null && fat > 81_000) avisos.push('Faturamento acima do limite do MEI')
    if (regime === 'simples' && fat !== null && fat > 4_800_000) avisos.push('Faturamento acima do teto do Simples Nacional')
    if (fat !== null && comp !== null && comp > fat) avisos.push('Compras maiores que o faturamento')
    if (!bruto.codigo_cliente) avisos.push('codigo_cliente vazio — será gerado automaticamente')

    const status: LinhaValidada['status'] = erros.length ? 'erro' : avisos.length ? 'aviso' : 'valida'
    const empresa: Empresa | undefined = erros.length
      ? undefined
      : {
          id: novoId(),
          codigo: bruto.codigo_cliente || `IMP-${String(i + 1).padStart(3, '0')}`,
          razaoSocial: bruto.razao_social,
          cnpj: bruto.cnpj,
          regime,
          setor: setor!,
          perfil,
          faturamento: fat!,
          compras: comp!,
          pctFornecedoresCredito: forn!,
          pctRepasse: rep!,
          simplesHibrido: hibrido && regime === 'simples',
          ressarcimentoRecente: ressarc,
          reducao: SETORES[setor!].reducaoSugerida,
          isAplicavel: false,
        }
    linhas.push({ linha: i + 2, status, erros, avisos, empresa, bruto })
  })
  return { linhas }
}
