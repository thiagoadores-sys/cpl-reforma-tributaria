'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmarAtualizacao } from '@/components/importar/ConfirmarAtualizacao'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { paraInput, type Empresa } from '@/lib/companies'
import { depsNavegador } from '@/lib/documentos/navegador'
import { lerArquivosDeNotas } from '@/lib/notas/arquivos'
import { fmtNcm } from '@/lib/notas/ncm'
import { propostaDasNotas } from '@/lib/notas/proposta'
import { ROTULO_TIPO, resumir, type NotaFiscal, type Resumo, type ResultadoEnvio, type TipoNota } from '@/lib/notas/nfe'
import { useApp } from '@/lib/store'
import { brl } from '@/lib/rendaPF'
import { listarSimulacoes, type SimulacaoSalva } from '@/lib/simulacoesRenda'
import { REGIMES, SETORES, fmtBRL, fmtPct, simularAno } from '@/lib/taxEngine'
import { mascaraDocumento } from '@/lib/validators'

const fmtData = (d: string) => (d ? d.split('-').reverse().join('/') : '—')
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const fmtMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`

/** Ficha do cliente (PRO): vida financeira pelas notas fiscais, envio de XML e atualização do cadastro. */
export function FichaCliente() {
  const { pronto, assinante, tier, empresas, notas, carregarNotasEmpresa, selecionarEmpresa } = useApp()
  const router = useRouter()
  const id = useSearchParams().get('id') ?? ''
  const emp = empresas.find((e) => e.id === id)
  const [carregando, setCarregando] = useState(false)
  const [erroCarga, setErroCarga] = useState('')

  useEffect(() => {
    if (pronto && assinante && tier !== 'pro') router.replace('/simulador')
  }, [pronto, assinante, tier, router])

  useEffect(() => {
    if (!pronto || !assinante || !emp) return
    setCarregando(true)
    carregarNotasEmpresa(emp.id)
      .catch(() => setErroCarga('Não foi possível carregar as notas deste cliente. Atualize a página.'))
      .finally(() => setCarregando(false))
  }, [pronto, assinante, emp?.id, carregarNotasEmpresa]) // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => (emp ? (notas[emp.id] ?? []) : []), [notas, emp])
  const resumo = useMemo(() => resumir(lista), [lista])

  if (!pronto) return null
  if (!assinante) return <SomenteAssinantes titulo="Ficha do cliente" descricao="A ficha do cliente e o envio de notas fiscais ficam na área do assinante do plano PRO." />
  if (tier !== 'pro') return null
  if (!emp) {
    return (
      <div className="container-cpl py-16 text-center">
        <h1 className="text-2xl font-bold">Cliente não encontrado</h1>
        <p className="mt-2 text-suave">Ele pode ter sido removido da carteira.</p>
        <Link href="/carteira" className="btn-primario mt-6">Voltar à carteira</Link>
      </div>
    )
  }

  return (
    <div className="container-cpl space-y-6 py-8">
      <div>
        <Link href="/carteira" className="text-sm text-suave hover:text-texto">← Carteira de clientes</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{emp.razaoSocial}</h1>
            <p className="text-sm text-suave">
              {mascaraDocumento(emp.cnpj)} · {REGIMES[emp.regime]} · {SETORES[emp.setor].rotulo}
              {emp.codigo && ` · código ${emp.codigo}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="#enviar-notas" className="btn-secundario">Enviar notas fiscais</a>
            <button
              type="button"
              className="btn-primario"
              onClick={() => {
                selecionarEmpresa(emp.id)
                router.push('/simulador')
              }}
            >
              Simular este cliente
            </button>
          </div>
        </div>
      </div>

      {erroCarga && <p role="alert" className="card border-erro/50 text-erro">{erroCarga}</p>}
      {carregando && !lista.length ? (
        <p className="card text-suave" aria-live="polite">Carregando notas…</p>
      ) : resumo ? (
        <>
          <Indicadores r={resumo} />
          <GraficoMensal r={resumo} />
          <AtualizarCadastro emp={emp} r={resumo} />
          <div className="grid gap-6 lg:grid-cols-2">
            <Concentracao titulo="Maiores clientes (vendas 12 meses)" itens={resumo.maioresClientes} />
            <Concentracao titulo="Maiores fornecedores (compras 12 meses)" itens={resumo.maioresFornecedores} />
          </div>
          <TributosDestacados r={resumo} />
          <ProdutosVendidos r={resumo} />
          <ListaNotas notas={lista} />
        </>
      ) : (
        <section className="card text-center">
          <h2 className="text-lg font-bold">Ainda não há notas fiscais deste cliente</h2>
          <p className="mx-auto mt-1 max-w-xl text-sm text-suave">
            Envie os XML das notas de venda e de compra. A ficha passa a mostrar faturamento e compras mês a mês, maiores clientes e
            fornecedores, tributos destacados, e permite atualizar o cadastro usado nas simulações.
          </p>
        </section>
      )}

      <EnviarNotas emp={emp} />
      <SimulacoesDoCliente empresaId={emp.id} />
    </div>
  )
}

function Indicadores({ r }: { r: Resumo }) {
  const anual = r.mesesCobertos < 12
  const resultado = r.vendas - r.compras
  return (
    <section aria-label="Indicadores dos últimos 12 meses" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="card">
        <p className="text-xs text-suave">Faturamento pelas notas</p>
        <p className="text-2xl font-bold">{fmtBRL(r.vendas)}</p>
        <p className="text-xs text-suave">
          {r.mesesCobertos} {r.mesesCobertos === 1 ? 'mês' : 'meses'}
          {anual && ` · ${fmtBRL(r.vendasAnualizadas)} em 12 meses (projeção)`}
        </p>
      </div>
      <div className="card">
        <p className="text-xs text-suave">Compras pelas notas</p>
        <p className="text-2xl font-bold">{fmtBRL(r.compras)}</p>
        <p className="text-xs text-suave">
          {r.pctComprasComCredito !== null ? `${fmtPct(r.pctComprasComCredito)} de fornecedores fora do Simples` : 'Regime dos fornecedores não informado'}
        </p>
      </div>
      <div className="card">
        <p className="text-xs text-suave">Vendas − compras</p>
        <p className={`text-2xl font-bold ${resultado < 0 ? 'text-erro' : ''}`}>{fmtBRL(resultado)}</p>
        <p className="text-xs text-suave">
          {r.vendas > 0 ? `${fmtPct((resultado / r.vendas) * 100)} das vendas` : '—'} · não é lucro (sem despesas e folha)
        </p>
      </div>
      <div className="card">
        <p className="text-xs text-suave">Notas no período</p>
        <p className="text-2xl font-bold">{r.qtdNotas.toLocaleString('pt-BR')}</p>
        <p className="text-xs text-suave">
          última em {fmtData(r.ultimaEmissao)}
          {r.canceladas > 0 && ` · ${r.canceladas} cancelada${r.canceladas > 1 ? 's' : ''} (fora das somas)`}
        </p>
      </div>
    </section>
  )
}

function GraficoMensal({ r }: { r: Resumo }) {
  const max = Math.max(1, ...r.meses.map((m) => Math.max(m.vendas, m.compras)))
  const L = 720
  const A = 220
  const base = 190
  const largura = L / r.meses.length
  const barra = Math.min(22, largura / 2 - 4)
  const altura = (v: number) => (Math.max(0, v) / max) * (base - 20)
  return (
    <section className="card" aria-labelledby="titulo-mensal">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-mensal" className="font-bold">Vendas e compras mês a mês</h2>
        <p className="flex gap-4 text-xs text-suave">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-teal" />Vendas</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-suave" />Compras</span>
        </p>
      </div>
      <svg
        viewBox={`0 0 ${L} ${A}`}
        className="mt-3 h-auto w-full"
        role="img"
        aria-label={`Vendas e compras por mês, de ${fmtMes(r.meses[0].mes)} a ${fmtMes(r.meses[r.meses.length - 1].mes)}. Tabela com os valores logo abaixo.`}
      >
        <line x1="0" x2={L} y1={base} y2={base} stroke="#1f3d61" />
        {r.meses.map((m, i) => {
          const x = i * largura + largura / 2
          return (
            <g key={m.mes}>
              <rect x={x - barra - 1} y={base - altura(m.vendas)} width={barra} height={altura(m.vendas)} rx="3" fill="#2dd4bf">
                <title>{`${fmtMes(m.mes)} · vendas ${fmtBRL(m.vendas)}`}</title>
              </rect>
              <rect x={x + 1} y={base - altura(m.compras)} width={barra} height={altura(m.compras)} rx="3" fill="#9fb3c8">
                <title>{`${fmtMes(m.mes)} · compras ${fmtBRL(m.compras)}`}</title>
              </rect>
              <text x={x} y={base + 18} textAnchor="middle" fontSize="11" fill="#9fb3c8">{fmtMes(m.mes)}</text>
            </g>
          )
        })}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-suave hover:text-texto">Ver valores em tabela</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="tabela min-w-[520px]">
            <thead><tr><th>Mês</th><th>Vendas</th><th>Compras</th><th>Notas</th></tr></thead>
            <tbody>
              {r.meses.map((m) => (
                <tr key={m.mes}><td>{fmtMes(m.mes)}</td><td>{fmtBRL(m.vendas)}</td><td>{fmtBRL(m.compras)}</td><td>{m.notas}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

function AtualizarCadastro({ emp, r }: { emp: Empresa; r: Resumo }) {
  const { atualizarEmpresa, params, entrada } = useApp()
  const [estado, setEstado] = useState<'' | 'salvando' | 'ok' | 'erro'>('')
  const { mudou, ...novo } = propostaDasNotas(emp, r)
  const igual = !mudou
  const antes = simularAno(paraInput(emp, entrada), params, 2033)
  const depois = simularAno(paraInput({ ...emp, ...novo }, entrada), params, 2033)
  const linhas = [
    { rotulo: 'Faturamento anual', hoje: fmtBRL(emp.faturamento), notas: fmtBRL(novo.faturamento) },
    { rotulo: 'Compras com crédito', hoje: fmtBRL(emp.compras), notas: fmtBRL(novo.compras) },
    { rotulo: 'Fornecedores que geram crédito', hoje: fmtPct(emp.pctFornecedoresCredito, 0), notas: fmtPct(novo.pctFornecedoresCredito, 0) },
    ...(novo.reducaoMedia !== undefined
      ? [{ rotulo: 'Redução média pelos produtos', hoje: emp.reducaoMedia !== undefined ? fmtPct(emp.reducaoMedia) : `${emp.reducao}% (setor)`, notas: fmtPct(novo.reducaoMedia) }]
      : []),
    { rotulo: 'Variação da carga em 2033', hoje: fmtBRL(antes.delta), notas: fmtBRL(depois.delta) },
  ]

  async function aplicar() {
    setEstado('salvando')
    try {
      await atualizarEmpresa(emp.id, novo)
      setEstado('ok')
    } catch {
      setEstado('erro')
    }
  }

  return (
    <section className="card border-teal/40" aria-labelledby="titulo-cadastro">
      <h2 id="titulo-cadastro" className="font-bold">Cadastro usado nas simulações × dados das notas</h2>
      <p className="text-sm text-suave">
        {r.mesesCobertos < 12
          ? `As notas cobrem ${r.mesesCobertos} ${r.mesesCobertos === 1 ? 'mês' : 'meses'}; os valores foram projetados para 12 meses.`
          : 'Últimos 12 meses com notas.'}{' '}
        Compras consideradas: todas as notas de entrada (revise se houver ativo imobilizado ou uso e consumo sem crédito).
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="tabela min-w-[560px]">
          <thead><tr><th>Dado</th><th>Cadastro atual</th><th>Pelas notas</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.rotulo}><td>{l.rotulo}</td><td>{l.hoje}</td><td className="font-semibold">{l.notas}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primario" onClick={aplicar} disabled={igual || estado === 'salvando'}>
          {estado === 'salvando' ? 'Atualizando…' : igual ? 'Cadastro já atualizado' : 'Atualizar dados do cliente'}
        </button>
        <p aria-live="polite" className="text-sm">
          {estado === 'ok' && <span className="text-sucesso">Cadastro atualizado. As simulações já usam os dados das notas.</span>}
          {estado === 'erro' && <span className="text-erro">Não foi possível salvar. Tente de novo.</span>}
        </p>
      </div>
    </section>
  )
}

function Concentracao({ titulo, itens }: { titulo: string; itens: { nome: string; doc: string; valor: number; pct: number; simples?: boolean }[] }) {
  return (
    <section className="card">
      <h2 className="font-bold">{titulo}</h2>
      {itens.length === 0 ? (
        <p className="mt-2 text-sm text-suave">Sem notas no período.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {itens.map((i) => (
            <li key={i.doc || i.nome}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate">
                  {i.nome || 'Sem nome'}
                  {i.simples && <span className="chip ml-2 border-alerta/50 text-alerta">Simples</span>}
                </span>
                <span className="whitespace-nowrap font-medium">{fmtBRL(i.valor)} · {fmtPct(i.pct, 0)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-painel-2"><div className="h-1.5 rounded-full bg-teal" style={{ width: `${Math.max(2, i.pct)}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function TributosDestacados({ r }: { r: Resumo }) {
  const t = r.tributosVendas
  const itens = [
    ['ICMS (+ ST)', t.icms],
    ['PIS', t.pis],
    ['Cofins', t.cofins],
    ['IPI', t.ipi],
    ['ISS', t.iss],
    ['CBS', t.cbs],
    ['IBS', t.ibs],
  ].filter(([, v]) => (v as number) > 0) as [string, number][]
  if (!itens.length) return null
  const total = itens.reduce((s, [, v]) => s + v, 0)
  return (
    <section className="card">
      <h2 className="font-bold">Tributos destacados nas vendas (12 meses)</h2>
      <p className="text-sm text-suave">Somados das notas emitidas. Em 2026, CBS e IBS aparecem como teste (0,9% e 0,1%) e são compensáveis.</p>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {itens.map(([n, v]) => (
          <div key={n} className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">{n}</dt><dd className="font-bold">{fmtBRL(v)}</dd></div>
        ))}
        <div className="rounded-xl border border-teal/40 p-3">
          <dt className="text-xs text-suave">Total destacado</dt>
          <dd className="font-bold">{fmtBRL(total)}</dd>
          <dd className="text-xs text-suave">{r.vendas > 0 ? `${fmtPct((total / r.vendas) * 100)} das vendas` : ''}</dd>
        </div>
      </dl>
    </section>
  )
}

function ProdutosVendidos({ r }: { r: Resumo }) {
  const [todos, setTodos] = useState(false)
  const pr = r.produtos
  if (!pr) {
    return (
      <section className="card">
        <h2 className="font-bold">Produtos vendidos (NCM)</h2>
        <p className="mt-1 text-sm text-suave">
          As notas deste cliente não trazem itens com NCM (por exemplo, NFS-e de serviços). O tratamento de CBS/IBS segue o setor.
        </p>
      </section>
    )
  }
  const linhas = todos ? pr.linhas : pr.linhas.slice(0, 8)
  return (
    <section className="card" aria-labelledby="titulo-produtos">
      <h2 id="titulo-produtos" className="font-bold">Produtos vendidos (NCM)</h2>
      <p className="text-sm text-suave">Cada NCM com o tratamento de CBS/IBS previsto na LC 214/2025 (principais itens dos anexos).</p>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-teal/40 bg-teal/5 p-3">
          <dt className="text-xs text-suave">Redução média pelos produtos</dt>
          <dd className="text-2xl font-bold text-teal">{fmtPct(pr.reducaoMedia)}</dd>
          <dd className="text-xs text-suave">ponderada pelo valor vendido</dd>
        </div>
        <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Vendas com alíquota reduzida ou zero</dt><dd className="text-2xl font-bold">{fmtPct(pr.pctComReducao)}</dd></div>
        <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Vendas sujeitas ao Imposto Seletivo</dt><dd className={`text-2xl font-bold ${pr.pctSeletivo > 0 ? 'text-alerta' : ''}`}>{fmtPct(pr.pctSeletivo)}</dd></div>
      </dl>
      <div className="mt-4 overflow-x-auto">
        <table className="tabela min-w-[640px]">
          <thead><tr><th>NCM</th><th>Produto</th><th>Tratamento</th><th className="text-right">Vendas</th><th className="text-right">%</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.ncm}>
                <td className="whitespace-nowrap font-mono text-xs">{fmtNcm(l.ncm)}</td>
                <td>{l.descricao || '—'}</td>
                <td>
                  <span className={`chip ${l.reducao === 100 ? 'border-sucesso/50 text-sucesso' : l.reducao > 0 ? 'border-teal/50 text-teal' : l.seletivo ? 'border-alerta/50 text-alerta' : ''}`}>
                    {l.reducao === 100 ? 'Alíquota zero' : l.reducao > 0 ? `Redução de ${l.reducao}%` : l.seletivo ? 'Padrão + Imposto Seletivo' : 'Alíquota padrão'}
                  </span>
                  <span className="block text-xs text-suave">{l.grupo}</span>
                </td>
                <td className="whitespace-nowrap text-right">{fmtBRL(l.valor)}</td>
                <td className="text-right">{fmtPct(l.pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pr.linhas.length > 8 && (
        <button type="button" className="btn-fantasma mt-2 text-xs" onClick={() => setTodos((t) => !t)}>
          {todos ? 'Mostrar menos' : `Ver os ${pr.linhas.length} NCMs`}
        </button>
      )}
      <p className="mt-2 text-xs text-suave">
        Tabela resumida dos anexos da LC 214/2025; a classificação oficial de cada item é pelo código cClassTrib. Confirme os casos de alíquota reduzida.
      </p>
    </section>
  )
}

const FILTROS: { id: '' | TipoNota | 'canceladas'; rotulo: string }[] = [
  { id: '', rotulo: 'Todas' },
  { id: 'venda', rotulo: 'Vendas' },
  { id: 'compra', rotulo: 'Compras' },
  { id: 'devolucao_venda', rotulo: 'Devoluções' },
  { id: 'canceladas', rotulo: 'Canceladas' },
]

function ListaNotas({ notas }: { notas: NotaFiscal[] }) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('')
  const [busca, setBusca] = useState('')
  const [limite, setLimite] = useState(20)
  const q = busca.trim().toLowerCase()
  const filtradas = notas.filter((n) => {
    const tipo =
      !filtro ||
      (filtro === 'canceladas' ? n.cancelada : filtro === 'devolucao_venda' ? n.tipo.startsWith('devolucao') : n.tipo === filtro)
    const texto = !q || n.contraparteNome.toLowerCase().includes(q) || n.numero.includes(q) || n.chave.includes(q.replace(/\D/g, '') || '§')
    return tipo && texto
  })
  return (
    <section className="card" aria-labelledby="titulo-notas">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titulo-notas" className="font-bold">Notas fiscais ({filtradas.length.toLocaleString('pt-BR')})</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filtrar notas" className="flex flex-wrap gap-1">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs ${filtro === f.id ? 'bg-teal text-navy' : 'bg-painel-2 text-suave hover:text-texto'}`}
              >
                {f.rotulo}
              </button>
            ))}
          </div>
          <label htmlFor="busca-notas" className="sr-only">Buscar nota</label>
          <input id="busca-notas" className="campo w-56" placeholder="Número, nome ou chave" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="tabela min-w-[760px]">
          <thead><tr><th>Emissão</th><th>Tipo</th><th>Nota</th><th>Cliente / fornecedor</th><th className="text-right">Valor</th></tr></thead>
          <tbody>
            {filtradas.slice(0, limite).map((n) => (
              <tr key={n.chave} className={n.cancelada ? 'opacity-60' : ''}>
                <td className="whitespace-nowrap">{fmtData(n.emissao)}</td>
                <td className="whitespace-nowrap">
                  {ROTULO_TIPO[n.tipo]}
                  {n.cancelada && <span className="chip ml-2 border-erro/50 text-erro">Cancelada</span>}
                </td>
                <td className="whitespace-nowrap text-suave">{n.modelo} {n.numero}</td>
                <td>
                  <p>{n.contraparteNome || '—'}</p>
                  {n.contraparteDoc && <p className="text-xs text-suave">{mascaraDocumento(n.contraparteDoc)}</p>}
                </td>
                <td className={`whitespace-nowrap text-right ${n.cancelada ? 'line-through' : ''}`}>{fmtBRL(n.valor)}</td>
              </tr>
            ))}
            {filtradas.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-suave">Nenhuma nota encontrada.</td></tr>}
          </tbody>
        </table>
      </div>
      {filtradas.length > limite && (
        <button type="button" className="btn-fantasma mt-3" onClick={() => setLimite((l) => l + 100)}>
          Mostrar mais ({(filtradas.length - limite).toLocaleString('pt-BR')} restantes)
        </button>
      )}
    </section>
  )
}

export function EnviarNotas({ emp, mostrarConfirmacao = true }: { emp: Empresa; mostrarConfirmacao?: boolean }) {
  const { enviarNotas } = useApp()
  const entrada = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [res, setRes] = useState<ResultadoEnvio | null>(null)
  const [erro, setErro] = useState('')
  const [envios, setEnvios] = useState(0)

  async function processar(arquivos: FileList | File[]) {
    const lista = [...arquivos]
    if (!lista.length) return
    setLendo(true)
    setErro('')
    setRes(null)
    try {
      const brutos = await Promise.all(lista.map(async (f) => ({ nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })))
      const lidos = await lerArquivosDeNotas(brutos, emp.cnpj, depsNavegador)
      setRes(await enviarNotas(emp.id, lidos))
      setEnvios((n) => n + 1)
    } catch {
      setErro('Não foi possível ler ou salvar os arquivos. Confira se são XML de notas fiscais ou um ZIP com eles.')
    } finally {
      setLendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  return (
    <section id="enviar-notas" className="card scroll-mt-20" aria-labelledby="titulo-enviar">
      <h2 id="titulo-enviar" className="font-bold">Enviar notas fiscais</h2>
      <p className="text-sm text-suave">
        XML de NF-e, NFC-e e NFS-e (padrão nacional), soltos ou em ZIP. Pode enviar todo mês: notas repetidas são ignoradas e
        eventos de cancelamento são aplicados.
      </p>
      <div
        className={`mt-3 rounded-2xl border border-dashed p-6 text-center ${arrastando ? 'border-teal bg-teal/5' : 'border-borda'}`}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastando(false)
          processar(e.dataTransfer.files)
        }}
      >
        <p className="text-sm">Arraste os arquivos aqui ou</p>
        <label className="btn-primario mt-3 cursor-pointer">
          {lendo ? 'Lendo notas…' : 'Escolher arquivos'}
          <input
            ref={entrada}
            type="file"
            accept=".xml,.zip,text/xml,application/xml,application/zip"
            multiple
            className="sr-only"
            disabled={lendo}
            onChange={(e) => e.target.files && processar(e.target.files)}
          />
        </label>
        <p className="mt-3 text-xs text-suave">
          Os arquivos são lidos no seu navegador. Guardamos só o resumo de cada nota (chave, data, valor, contraparte e tributos), não o XML.{' '}
          <a href="/exemplos/notas-exemplo.zip" download className="text-teal hover:underline">Baixar notas de exemplo</a> (fictícias, da Exemplo Distribuidora).
        </p>
      </div>
      <div aria-live="polite" className="mt-3 text-sm">
        {erro && <p className="text-erro">{erro}</p>}
        {res && (
          <div className="rounded-xl bg-painel-2 p-4">
            <p className="font-semibold">
              {res.novas.length > 0 ? `${res.novas.length.toLocaleString('pt-BR')} notas novas adicionadas.` : 'Nenhuma nota nova.'}
            </p>
            <ul className="mt-1 space-y-0.5 text-suave">
              {res.repetidas > 0 && <li>{res.repetidas.toLocaleString('pt-BR')} já estavam na ficha (ignoradas).</li>}
              {res.canceladas.length > 0 && <li>{res.canceladas.length} marcada(s) como cancelada(s).</li>}
              {res.cancelamentosSemNota > 0 && <li>{res.cancelamentosSemNota} cancelamento(s) de notas que não foram enviadas.</li>}
            </ul>
            {mostrarConfirmacao && <div className="mt-3"><ConfirmarAtualizacao key={envios} ids={[emp.id]} /></div>}
            {res.ignorados.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-alerta">{res.ignorados.length} arquivo(s) não aproveitado(s)</summary>
                <ul className="mt-1 space-y-0.5 text-xs text-suave">
                  {res.ignorados.slice(0, 50).map((i, k) => (
                    <li key={k}><span className="text-texto">{i.arquivo.split('/').pop()}</span>: {i.motivo}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

/** Simulações de "Quanto vou receber?" vinculadas a este cliente (ex.: proposta de remuneração dos sócios). */
function SimulacoesDoCliente({ empresaId }: { empresaId: string }) {
  const { modoDemo, orgId } = useApp()
  const [lista, setLista] = useState<SimulacaoSalva[] | null>(null)
  useEffect(() => {
    listarSimulacoes({ modoDemo, orgId })
      .then((t) => setLista(t.filter((s) => s.empresaId === empresaId)))
      .catch(() => setLista([]))
  }, [modoDemo, orgId, empresaId])
  return (
    <section className="card" aria-labelledby="titulo-sim-renda">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-sim-renda" className="text-lg font-bold">Simulações de renda dos sócios</h2>
        <Link href="/quanto-vou-receber" className="btn-secundario">Nova simulação</Link>
      </div>
      {lista === null ? (
        <p className="mt-2 text-sm text-suave">Carregando…</p>
      ) : lista.length === 0 ? (
        <p className="mt-2 text-sm text-suave">Nenhuma simulação vinculada. Em &quot;Quanto vou receber?&quot;, salve uma simulação escolhendo este cliente.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borda p-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.titulo}</p>
                <p className="text-xs text-suave">
                  {new Date(s.criadaEm).toLocaleDateString('pt-BR')}
                  {s.resumo.forma ? ` · ${s.resumo.forma}` : ''}
                  {typeof s.resumo.liquidoMes === 'number' ? ` · líquido ${brl(s.resumo.liquidoMes)}` : ''}
                </p>
              </div>
              <Link href={`/quanto-vou-receber?sim=${encodeURIComponent(s.id)}`} className="text-teal hover:underline">Abrir</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
