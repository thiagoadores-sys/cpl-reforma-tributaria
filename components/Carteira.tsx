'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertasCarteira } from '@/components/AlertasCarteira'
import { Bloqueado } from '@/components/Bloqueado'
import { ImportarDocumentos, PedirDocumentos } from '@/components/ImportarDocumentos'
import { mensagemPedido } from '@/lib/documentos/extracao'
import { xlsxParaCsv } from '@/lib/documentos/leitores'
import { depsNavegador } from '@/lib/documentos/navegador'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { paraInput } from '@/lib/companies'
import { baixarArquivo, gerarCSV, validarPlanilha, type ResultadoImportacao } from '@/lib/planilha'
import { useApp } from '@/lib/store'
import { REGIMES, SETORES, fmtBRL, fmtPct, simularAno, type Regime } from '@/lib/taxEngine'
import { mascaraDocumento } from '@/lib/validators'

export function Carteira() {
  const { assinante, pronto, tier } = useApp()
  const router = useRouter()
  const foraDoPlano = pronto && assinante && tier !== 'pro'
  // A carteira é do plano PRO; assinante dos demais planos vai para o simulador.
  useEffect(() => {
    if (foraDoPlano) router.replace('/simulador')
  }, [foraDoPlano, router])
  if (!pronto || foraDoPlano) return null
  if (!assinante) {
    return <SomenteAssinantes titulo="Carteira de clientes" descricao="Gestão multi-CNPJ e importação em lote ficam na área do assinante do plano PRO." />
  }
  return (
    <div className="container-cpl py-8">
      <h1 className="text-3xl font-bold tracking-tight">Carteira de clientes</h1>
      <p className="mb-6 text-sm text-suave">Gestão multi-CNPJ, importação em lote e acesso rápido ao simulador.</p>
      <Bloqueado minimo="pro" titulo="Carteira multi-CNPJ e importação em lote">
        <div className="space-y-6">
          <AlertasCarteira />
          <ListaEmpresas />
          <Pendentes />
          <section className="card flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-bold">Trazer mais clientes</h2>
              <p className="text-sm text-suave">Documentos em PDF (ou escaneados), Planilha Base ou notas fiscais: tudo na aba Importar arquivos.</p>
            </div>
            <Link href="/importar" className="btn-primario">Importar arquivos</Link>
          </section>
        </div>
      </Bloqueado>
    </div>
  )
}

function ListaEmpresas() {
  const { empresas, params, entrada, selecionarEmpresa, modoDemo } = useApp()
  const router = useRouter()
  const [busca, setBusca] = useState('')
  const [regime, setRegime] = useState<'' | Regime>('')
  const [soAlertas, setSoAlertas] = useState(false)

  const linhas = useMemo(
    () =>
      empresas.map((emp) => {
        const r = simularAno(paraInput(emp, entrada), params, 2033)
        const decreto = emp.regime === 'simples' && emp.simplesHibrido && emp.ressarcimentoRecente
        return { emp, r, decreto }
      }),
    [empresas, params, entrada]
  )

  const filtradas = linhas.filter(({ emp, decreto }) => {
    const q = busca.trim().toLowerCase()
    const digitos = q.replace(/\D/g, '')
    const casa =
      !q ||
      emp.razaoSocial.toLowerCase().includes(q) ||
      emp.codigo.toLowerCase().includes(q) ||
      (digitos.length > 0 && emp.cnpj.replace(/\D/g, '').includes(digitos))
    return casa && (!regime || emp.regime === regime) && (!soAlertas || decreto || emp.simplesHibrido)
  })

  const totalAtual = filtradas.reduce((s, l) => s + l.r.cargaAtual, 0)
  const total2033 = filtradas.reduce((s, l) => s + l.r.cargaTotal, 0)
  const liquido2033 = filtradas.reduce((s, l) => s + l.r.faturamentoLiquido, 0)
  const liquidoHoje = filtradas.reduce((s, l) => s + l.r.faturamentoLiquidoAtual, 0)

  return (
    <section className="card" aria-labelledby="titulo-lista">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-lista" className="font-bold">Empresas ({filtradas.length} de {empresas.length})</h2>
          {modoDemo && <p className="text-xs text-suave">Dataset de demonstração com empresas fictícias.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="busca">Buscar</label>
          <input id="busca" className="campo w-60" placeholder="Buscar por nome, CNPJ ou código" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <label className="sr-only" htmlFor="filtro-regime">Regime</label>
          <select id="filtro-regime" className="campo w-auto" value={regime} onChange={(e) => setRegime(e.target.value as '' | Regime)}>
            <option value="">Todos os regimes</option>
            {Object.entries(REGIMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <label className="flex items-center gap-2 text-xs text-suave">
            <input type="checkbox" className="accent-teal" checked={soAlertas} onChange={(e) => setSoAlertas(e.target.checked)} />
            Só Simples Híbrido / alertas
          </label>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-painel-2 p-3"><p className="text-xs text-suave">Carga atual (filtro)</p><p className="text-lg font-bold">{fmtBRL(totalAtual)}</p></div>
        <div className="rounded-xl bg-painel-2 p-3"><p className="text-xs text-suave">Carga 2033 (filtro)</p><p className="text-lg font-bold">{fmtBRL(total2033)}</p></div>
        <div className="rounded-xl bg-painel-2 p-3">
          <p className="text-xs text-suave">Variação da carteira</p>
          <p className={`text-lg font-bold ${total2033 > totalAtual ? 'text-erro' : 'text-sucesso'}`}>{fmtBRL(total2033 - totalAtual)}</p>
        </div>
        <div className="rounded-xl bg-painel-2 p-3">
          <p className="text-xs text-suave">Faturamento líquido 2033</p>
          <p className="text-lg font-bold">{fmtBRL(liquido2033)}</p>
          <p className="text-xs text-suave">hoje {fmtBRL(liquidoHoje)}</p>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="tabela min-w-[880px]">
          <thead>
            <tr>
              <th>Código</th><th>Empresa</th><th>Regime</th><th>Setor</th><th>Faturamento</th><th>Carga hoje</th><th>Carga 2033</th><th>Variação</th><th><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {filtradas.map(({ emp, r, decreto }) => (
              <tr key={emp.id}>
                <td className="whitespace-nowrap text-suave">{emp.codigo}</td>
                <td>
                  <Link href={`/carteira/cliente?id=${encodeURIComponent(emp.id)}`} className="font-medium hover:text-teal hover:underline">{emp.razaoSocial}</Link>
                  <p className="text-xs text-suave">{mascaraDocumento(emp.cnpj)}</p>
                  {emp.simplesHibrido && <span className="chip mt-1 border-teal/40 text-teal">Simples Híbrido</span>}{' '}
                  {decreto && <span className="chip mt-1 border-erro/50 text-erro">Dec. 13.194/2026</span>}{' '}
                  {(emp.pendencias?.length ?? 0) > 0 && (
                    <span className="chip mt-1 border-alerta/50 text-alerta" title={emp.pendencias!.map((p) => p.documento).join(' · ')}>
                      Dados incompletos
                    </span>
                  )}
                </td>
                <td>{REGIMES[emp.regime]}</td>
                <td>{SETORES[emp.setor].rotulo}</td>
                <td>{fmtBRL(emp.faturamento)}</td>
                <td>{fmtPct((r.cargaAtual / emp.faturamento) * 100, 2)}</td>
                <td>
                  {fmtPct(r.cargaPct, 2)}
                  {r.saldoCredor > 0 && <span className="block text-[11px] text-suave" title="Créditos de entrada superam os débitos de saída">saldo credor {fmtBRL(r.saldoCredor)}</span>}
                </td>
                <td className={`whitespace-nowrap ${r.delta > 0 ? 'text-erro' : 'text-sucesso'}`}>{fmtBRL(r.delta)}</td>
                <td>
                  <div className="flex gap-1.5">
                    <Link href={`/carteira/cliente?id=${encodeURIComponent(emp.id)}`} className="btn-primario px-3 py-1.5 text-xs">
                      Abrir
                    </Link>
                    <button
                      type="button"
                      className="btn-secundario px-3 py-1.5 text-xs"
                      onClick={() => {
                        selecionarEmpresa(emp.id)
                        router.push('/simulador')
                      }}
                    >
                      Simular
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtradas.length === 0 && (
              <tr><td colSpan={9} className="py-6 text-center text-suave">Nenhuma empresa encontrada.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Clientes cuja simulação usa estimativa por falta de documento, com mensagem pronta para pedir. */
function Pendentes() {
  const { empresas, branding } = useApp()
  const lista = empresas.filter((e) => (e.pendencias?.length ?? 0) > 0)
  if (!lista.length) return null
  return (
    <section className="card" aria-labelledby="titulo-pendentes">
      <h2 id="titulo-pendentes" className="font-bold">Documentos pendentes</h2>
      <p className="mb-3 text-sm text-suave">
        {lista.length} cliente(s) com dados estimados. Envie o pedido e importe os documentos quando chegarem.
      </p>
      <PedirDocumentos
        pedidos={lista.map((e) => ({
          nome: e.razaoSocial,
          falta: e.pendencias!,
          texto: mensagemPedido(e.razaoSocial, e.pendencias!, branding.nomeEscritorio),
        }))}
      />
    </section>
  )
}

/** aoConcluir: o que fazer depois de importar (padrão: abrir o simulador com a primeira empresa). */
export function Importacao({ aoConcluir }: { aoConcluir?: (qtd: number) => void } = {}) {
  const { empresas, adicionarEmpresas } = useApp()
  const [aba, setAba] = useState<'documentos' | 'planilha'>('documentos')
  const router = useRouter()
  return (
    <section className="card" aria-labelledby="titulo-import">
      <h2 id="titulo-import" className="font-bold">Importação em lote</h2>
      <p className="text-sm text-suave">Traga várias empresas de uma vez: pelos documentos em PDF ou pela Planilha Base.</p>
      <div role="tablist" aria-label="Forma de importação" className="mt-4 flex w-fit gap-1 rounded-xl border border-borda bg-fundo p-1">
        {([['documentos', 'Documentos em PDF (ZIP)'], ['planilha', 'Planilha (Excel ou CSV)']] as const).map(([id, rot]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${aba === id ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}>
            {rot}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {aba === 'documentos' ? (
          <ImportarDocumentos
            modo="lote"
            cnpjsExistentes={empresas.map((e) => e.cnpj)}
            onConfirmar={async (lista) => {
              await adicionarEmpresas(lista, 'documentos')
              if (aoConcluir) aoConcluir(lista.length)
              else router.push('/simulador')
            }}
          />
        ) : (
          <ImportacaoPlanilha aoConcluir={aoConcluir} />
        )}
      </div>
    </section>
  )
}

function ImportacaoPlanilha({ aoConcluir }: { aoConcluir?: (qtd: number) => void }) {
  const { empresas, adicionarEmpresas } = useApp()
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [res, setRes] = useState<ResultadoImportacao | null>(null)
  const [arquivo, setArquivo] = useState('')
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function ler(f: File) {
    setArquivo(f.name)
    setMsg('')
    try {
      // Excel (.xlsx) é lido direto, sem precisar salvar como CSV
      const texto = /\.xlsx$/i.test(f.name)
        ? await xlsxParaCsv(new Uint8Array(await f.arrayBuffer()), depsNavegador)
        : /\.csv$/i.test(f.name)
          ? await f.text()
          : null
      if (texto === null) {
        setRes({ linhas: [], erroCabecalho: 'Envie a planilha em .xlsx ou .csv.' })
        return
      }
      setRes(validarPlanilha(texto, empresas.map((e) => e.cnpj)))
    } catch (e) {
      setRes({ linhas: [], erroCabecalho: `Não foi possível ler a planilha: ${(e as Error).message}` })
    }
  }

  const validas = res?.linhas.filter((l) => l.empresa) ?? []
  const nErros = res?.linhas.filter((l) => l.status === 'erro').length ?? 0
  const nAvisos = res?.linhas.filter((l) => l.status === 'aviso').length ?? 0

  async function confirmar() {
    setSalvando(true)
    try {
      await adicionarEmpresas(validas.map((l) => l.empresa!))
      setRes(null)
      if (aoConcluir) return aoConcluir(validas.length)
      setMsg(`${validas.length} empresa(s) adicionada(s). A primeira já está selecionada no simulador.`)
    } catch (e) {
      setMsg(`Erro ao salvar: ${(e as Error).message}`)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div>
      <p className="text-sm text-suave">Baixe o modelo, preencha um cliente por linha e envie em .xlsx ou .csv. Cada linha é validada antes de entrar na carteira.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-secundario" onClick={() => baixarArquivo('planilha-base-cpl.csv', gerarCSV())}>Baixar modelo .csv</button>
        <a href="/planilha-base-cpl.xlsx" download className="btn-secundario">Baixar modelo .xlsx</a>
        <button type="button" className="btn-primario" onClick={() => input.current?.click()}>Enviar planilha preenchida</button>
        <button
          type="button"
          className="btn-fantasma"
          onClick={() => {
            setArquivo('exemplo-com-erros.csv')
            setMsg('')
            setRes(validarPlanilha(gerarCSV(true, true), empresas.map((e) => e.cnpj)))
          }}
        >
          Testar com arquivo de exemplo
        </button>
        <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="sr-only" aria-label="Planilha preenchida" onChange={(e) => e.target.files?.[0] && ler(e.target.files[0])} />
      </div>
      <p aria-live="polite" className="mt-2 text-sm text-teal">
        {msg}{' '}
        {msg && !msg.startsWith('Erro') && <button type="button" className="underline" onClick={() => router.push('/simulador')}>Abrir simulador</button>}
      </p>

      {res && (
        <div className="mt-4">
          {res.erroCabecalho ? (
            <p role="alert" className="rounded-xl border border-erro/50 bg-erro/10 p-3 text-sm">{arquivo}: {res.erroCabecalho}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <strong>{arquivo}</strong> · {res.linhas.length} linha(s): <span className="text-sucesso">{validas.length - nAvisos} válidas</span> ·{' '}
                  <span className="text-alerta">{nAvisos} com aviso</span> · <span className="text-erro">{nErros} com erro</span>
                </p>
                <button type="button" className="btn-primario" disabled={!validas.length || salvando} onClick={confirmar}>
                  {salvando ? 'Salvando…' : `Adicionar ${validas.length} à carteira`}
                </button>
              </div>
              <div className="mt-3 max-h-[420px] overflow-auto">
                <table className="tabela min-w-[760px]">
                  <thead>
                    <tr><th>Linha</th><th>Status</th><th>Empresa</th><th>CNPJ</th><th>Regime</th><th>Mensagens</th></tr>
                  </thead>
                  <tbody>
                    {res.linhas.map((l) => (
                      <tr key={l.linha}>
                        <td>{l.linha}</td>
                        <td>
                          <span className={`chip ${l.status === 'erro' ? 'border-erro/50 text-erro' : l.status === 'aviso' ? 'border-alerta/50 text-alerta' : 'border-sucesso/50 text-sucesso'}`}>
                            {l.status === 'erro' ? 'Erro' : l.status === 'aviso' ? 'Aviso' : 'Válida'}
                          </span>
                        </td>
                        <td>{l.bruto.razao_social || '—'}</td>
                        <td className="whitespace-nowrap text-xs">{l.bruto.cnpj || '—'}</td>
                        <td>{l.bruto.regime_atual || '—'}</td>
                        <td className="text-xs">
                          {l.erros.map((m) => <p key={m} className="text-erro">• {m}</p>)}
                          {l.avisos.map((m) => <p key={m} className="text-alerta">• {m}</p>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
