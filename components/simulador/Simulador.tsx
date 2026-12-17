'use client'
import Link from 'next/link'
import { useEffect, useMemo } from 'react'
import { Bloqueado } from '@/components/Bloqueado'
import { CurvaCarga } from '@/components/Grafico'
import { PLANOS, temAcesso } from '@/lib/plans'
import { useApp } from '@/lib/store'
import {
  ANOS, CENARIOS, aplicarCenario, comAliquotaCombinada, fmtBRL, fmtPct, simular,
  type Ano, type CenarioId, type EmpresaInput,
} from '@/lib/taxEngine'
import { categoriaCliente } from '@/lib/categoria'
import { OpcoesClientes } from '@/components/OpcoesClientes'
import { ComparadorRegimes } from '@/components/regimes/ComparadorRegimes'
import { ConferenciaOficial } from '@/components/conferencia/ConferenciaOficial'
import { MargemRepasse, Markup, Parametros, SimplesHibrido, SplitPayment } from './Avancados'
import { Deslizante, Kpi, Secao } from './Campos'
import { textoPendencia } from '@/lib/documentos/extracao'
import { PainelEntradas } from './PainelEntradas'
import { SimuladorDemo } from './SimuladorDemo'

export function Simulador() {
  const app = useApp()
  // Sem login com assinatura ativa: só a demonstração com empresas fictícias
  if (!app.pronto) return <div className="container-cpl py-16 text-suave">Carregando…</div>
  if (!app.assinante) return <SimuladorDemo />
  return <SimuladorAssinante />
}

function SimuladorAssinante() {
  const app = useApp()
  const { entrada, params, cenario, ano, tier, atualizar, setParams, empresas, empresaId, selecionarEmpresa } = app

  // Cenário aplicado sobre as premissas do usuário
  const { e, p } = useMemo(() => aplicarCenario(entrada, params, CENARIOS[cenario].ajuste), [entrada, params, cenario])
  const sim = useMemo(() => simular(e, p), [e, p])
  const r = sim.anos.find((x) => x.ano === ano) ?? sim.anos[sim.anos.length - 1]
  const comparacao = useMemo(
    () =>
      (Object.keys(CENARIOS) as CenarioId[]).map((id) => {
        const c = aplicarCenario(entrada, params, CENARIOS[id].ajuste)
        return { id, r: simular(c.e, c.p).anos.find((x) => x.ano === ano)! }
      }),
    [entrada, params, ano]
  )
  const tendencia = [2026, 2027, 2029, 2033].map((a) => sim.anos.find((x) => x.ano === a)!)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return
    const alvo = window.location.hash.slice(1)
    const t = setTimeout(() => document.getElementById(alvo)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="container-cpl py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="chip border-teal/40 text-teal">Seu plano: {PLANOS[tier].nome} · assinatura ativa</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Simulador da Reforma Tributária</h1>
          <p className="text-sm text-suave">{app.nomeEmpresa} · cenário {CENARIOS[cenario].rotulo} · ano {ano}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/relatorio" className="btn-primario">Gerar relatório PDF</Link>
        </div>
      </div>

      {temAcesso(tier, 'pro') && (
        <div className="card mb-6 flex flex-wrap items-center gap-3">
          <label htmlFor="sel-empresa" className="text-sm font-medium">Empresa da carteira</label>
          <select id="sel-empresa" className="campo max-w-2xl flex-1" value={empresaId ?? ''} onChange={(ev) => selecionarEmpresa(ev.target.value || null)}>
            <option value="">— Simulação livre —</option>
            <OpcoesClientes empresas={empresas} />
          </select>
          <Link href="/carteira" className="btn-fantasma text-xs">Gerenciar carteira →</Link>
        </div>
      )}

      <CategoriaCliente e={e} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        <aside aria-label="Dados da simulação" className="min-w-0">
          <PainelEntradas />
        </aside>

        <div className="min-w-0 space-y-6">
          <div role="tablist" aria-label="Ano da simulação" className="flex flex-wrap gap-1.5">
            {ANOS.map((a) => (
              <button
                key={a}
                type="button"
                role="tab"
                aria-selected={a === ano}
                onClick={() => atualizar({ ano: a })}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold tabular-nums ${a === ano ? 'bg-teal text-navy' : 'border border-borda text-suave hover:text-texto'}`}
              >
                {a}
              </button>
            ))}
          </div>
          <p className="-mt-3 text-xs text-suave">{r.aliquotas.descricao} CBS {fmtPct(r.aliquotas.cbs, 2)} · IBS {fmtPct(r.aliquotas.ibs, 2)}</p>
          {e.regime === 'mei' && (
            <div role="note" className="rounded-xl border border-teal/40 bg-teal/5 p-3 text-sm">
              <p className="font-semibold text-teal">Por que os valores não mudam de um ano para o outro?</p>
              <p className="mt-1 text-suave">
                O MEI continua pagando um valor fixo por mês no DAS-MEI (SIMEI), que já inclui CBS e IBS (LC 214/2025). Por isso a carga
                fica igual de 2026 a 2033. Para o MEI, o que a reforma muda é outra coisa: clientes empresas só aproveitam crédito limitado ao
                que o MEI recolhe, e passar do limite de R$ 81 mil por ano leva ao Simples Nacional, onde a carga muda ano a ano.
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <Kpi rotulo="Carga atual (antes da reforma)" valor={fmtBRL(sim.cargaAtual.total)} detalhe={`${fmtPct(sim.cargaAtual.pct, 2)} do faturamento`} />
            <Kpi rotulo={`Carga simulada ${ano}`} valor={fmtBRL(r.cargaTotal)} detalhe={`${fmtPct(r.cargaPct, 2)} do faturamento`} />
            <Kpi
              rotulo="Variação"
              valor={`${r.delta > 0 ? '+' : ''}${fmtBRL(r.delta)}`}
              detalhe={sim.cargaAtual.total > 0 ? `${r.delta > 0 ? '+' : ''}${fmtPct((r.delta / sim.cargaAtual.total) * 100)} vs. hoje` : undefined}
              tom={r.delta > 0 ? 'ruim' : 'bom'}
            />
            <Kpi
              rotulo="Débito − crédito CBS/IBS"
              valor={fmtBRL(r.cbsIbsLiquido)}
              detalhe={`Débito ${fmtBRL(r.debito)} · crédito ${fmtBRL(r.credito)}`}
              tom={r.saldoCredor > 0 ? 'bom' : 'neutro'}
            />
          </div>

          <section aria-labelledby="t-liquido" className="card border-teal/40">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="t-liquido" className="font-bold">Faturamento líquido de tributos sobre consumo</h2>
                <p className="text-xs text-suave">Faturamento{r.receitaRepasse > 0 ? ' + repasse ao preço' : ''} − carga do ano. Antes de custos, despesas e IRPJ/CSLL.</p>
              </div>
              <p className="text-xs text-suave">Faturamento bruto {fmtBRL(e.faturamento)}</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-painel-2 p-3">
                <p className="text-xs text-suave">Hoje</p>
                <p className="text-xl font-bold tabular-nums">{fmtBRL(sim.cargaAtual.faturamentoLiquido)}</p>
                <p className="text-xs text-suave">{fmtPct(100 - sim.cargaAtual.pct, 2)} do bruto</p>
              </div>
              <div className="rounded-xl bg-painel-2 p-3">
                <p className="text-xs text-suave">{ano}</p>
                <p className="text-xl font-bold tabular-nums text-teal">{fmtBRL(r.faturamentoLiquido)}</p>
                <p className="text-xs text-suave">
                  {fmtPct(e.faturamento > 0 ? (r.faturamentoLiquido / e.faturamento) * 100 : 0, 2)} do bruto
                  {r.receitaRepasse > 0 && ` · inclui ${fmtBRL(r.receitaRepasse)} de repasse`}
                </p>
              </div>
              <div className="rounded-xl bg-painel-2 p-3">
                <p className="text-xs text-suave">Diferença</p>
                {(() => {
                  const d = r.faturamentoLiquido - sim.cargaAtual.faturamentoLiquido
                  return (
                    <>
                      <p className={`text-xl font-bold tabular-nums ${d < 0 ? 'text-erro' : 'text-sucesso'}`}>{d > 0 ? '+' : ''}{fmtBRL(d)}</p>
                      <p className="text-xs text-suave">
                        {sim.cargaAtual.faturamentoLiquido > 0 ? `${d > 0 ? '+' : ''}${fmtPct((d / sim.cargaAtual.faturamentoLiquido) * 100)} vs. hoje` : '—'}
                      </p>
                    </>
                  )
                })()}
              </div>
            </div>
          </section>

          {app.pendenciasDados.length > 0 && (
            <div role="status" className="rounded-xl border border-alerta/50 bg-alerta/10 p-3 text-sm">
              <strong>Valores estimados — faltam documentos.</strong>{' '}
              <span className="text-suave">
                O resultado usa premissas padrão para: {app.pendenciasDados.map(textoPendencia).join('; ')}. Ao informar o dado (ou importar o documento), o aviso some.
              </span>
            </div>
          )}

          {sim.alertas.length > 0 && (
            <ul className="space-y-2" aria-label="Alertas">
              {sim.alertas.map((a) => (
                <li
                  key={a.titulo}
                  role={a.tipo === 'critico' ? 'alert' : undefined}
                  className={`rounded-xl border p-3 text-sm ${a.tipo === 'critico' ? 'border-erro/60 bg-erro/10' : a.tipo === 'aviso' ? 'border-alerta/50 bg-alerta/10' : 'border-borda bg-painel'}`}
                >
                  <strong>{a.titulo}.</strong> <span className="text-suave">{a.texto}</span>
                </li>
              ))}
            </ul>
          )}

          <Secao titulo="Tendência de carga" descricao="Carga sobre consumo como % do faturamento nos marcos da transição.">
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {tendencia.map((t, i) => (
                <li key={t.ano} className="rounded-xl bg-painel-2 p-3">
                  <p className="text-xs text-suave">{t.ano}</p>
                  <p className="text-xl font-bold tabular-nums">{fmtPct(t.cargaPct, 2)}</p>
                  {i > 0 && (
                    <p className={`text-xs ${t.cargaPct > tendencia[i - 1].cargaPct ? 'text-erro' : 'text-sucesso'}`}>
                      {t.cargaPct > tendencia[i - 1].cargaPct ? '▲' : '▼'} {fmtPct(Math.abs(t.cargaPct - tendencia[i - 1].cargaPct), 2)} p.p.
                    </p>
                  )}
                </li>
              ))}
            </ol>
            <div className="mt-5">
              <Deslizante
                rotulo='"E se?" — alíquota combinada CBS + IBS'
                valor={Math.round((params.cbsRef + params.ibsRef) * 10) / 10}
                min={20}
                max={32}
                passo={0.1}
                formatar={(v) => fmtPct(v)}
                onChange={(v) => setParams(comAliquotaCombinada(params, v))}
                ajuda={`Referência de alerta: ${fmtPct(params.tetoCombinado)}. A proporção entre CBS e IBS é mantida.`}
              />
            </div>
          </Secao>

          <Bloqueado minimo="intermediaria" titulo="Curva ano a ano e cenários">
            <div className="space-y-6">
              <Secao titulo="Curva 2026–2033" descricao="Clique em um ano para detalhar.">
                <CurvaCarga anos={sim.anos} anoSelecionado={ano} onSelecionar={(a) => atualizar({ ano: a as Ano })} />
              </Secao>
              <Secao titulo='Cenários "E se?"' descricao="Compare premissas Base, Estresse e Otimista no ano selecionado.">
                <div className="grid gap-3 sm:grid-cols-3">
                  {comparacao.map(({ id, r: rc }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={cenario === id}
                      onClick={() => atualizar({ cenario: id })}
                      className={`rounded-xl border p-4 text-left ${cenario === id ? 'border-teal bg-teal/10' : 'border-borda hover:border-suave'}`}
                    >
                      <p className="font-semibold">{CENARIOS[id].rotulo}</p>
                      <p className="mt-1 text-xl font-bold tabular-nums">{fmtBRL(rc.cargaTotal)}</p>
                      <p className="text-xs text-suave">{fmtPct(rc.cargaPct, 2)} · margem {fmtPct(rc.novaMargemPct)}</p>
                      <div className="mt-3 border-t border-borda pt-2">
                        <p className="text-[11px] text-suave">Faturamento líquido</p>
                        <p className="text-lg font-bold tabular-nums text-teal">{fmtBRL(rc.faturamentoLiquido)}</p>
                        <p className={`text-xs ${rc.faturamentoLiquido < rc.faturamentoLiquidoAtual ? 'text-erro' : 'text-sucesso'}`}>
                          {rc.faturamentoLiquido >= rc.faturamentoLiquidoAtual ? '+' : ''}
                          {fmtBRL(rc.faturamentoLiquido - rc.faturamentoLiquidoAtual)} vs. hoje
                        </p>
                      </div>
                      <p className="mt-2 text-[11px] leading-snug text-suave">{CENARIOS[id].descricao}</p>
                    </button>
                  ))}
                </div>
              </Secao>
              <MargemRepasse r={r} e={e} />
              <div id="formacao-preco" className="scroll-mt-24">
                <Markup e={e} p={p} ano={ano} />
              </div>
            </div>
          </Bloqueado>

          <Bloqueado minimo="intermediaria" titulo="Comparação de regimes">
            <ComparadorRegimes e={e} p={p} anoInicial={ano} />
          </Bloqueado>

          <Bloqueado minimo="intermediaria" titulo="Conferência oficial">
            <ConferenciaOficial e={e} p={p} anoInicial={ano} />
          </Bloqueado>

          <Bloqueado minimo="pro" titulo="Simples Híbrido e split payment">
            <div className="space-y-6">
              {e.regime === 'simples' ? (
                <SimplesHibrido e={e} p={p} ano={ano} />
              ) : (
                <Secao titulo="Simples Híbrido" descricao="Selecione o regime Simples Nacional para comparar DAS tradicional e híbrido.">
                  <p className="text-sm text-suave">Disponível para empresas optantes do Simples Nacional.</p>
                </Secao>
              )}
              <SplitPayment r={r} e={e} />
            </div>
          </Bloqueado>

          <Parametros />
          <p className="text-xs text-suave">
            Simulação de tributos sobre consumo com parâmetros editáveis (EC 132/2023, LC 214/2025, Decreto nº 13.194/2026).
            Não inclui IRPJ/CSLL nem encargos sobre folha. Resultados estimados; não substituem análise técnica.
          </p>
        </div>
      </div>
    </div>
  )
}

/** Categoria do cliente: enquadramento e tratamento na reforma, sempre à vista na simulação. */
function CategoriaCliente({ e }: { e: EmpresaInput }) {
  const c = categoriaCliente(e)
  const blocos = [
    ['Regime', c.regime],
    ['Porte', c.porte],
    ['Setor', c.setor],
    ['Perfil de venda', c.perfil],
  ]
  const tom = { neutro: 'border-borda text-suave', destaque: 'border-teal/50 text-teal', alerta: 'border-alerta/50 text-alerta' }
  return (
    <section className="card mb-6" aria-labelledby="titulo-categoria">
      <h2 id="titulo-categoria" className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Categoria do cliente</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        {blocos.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl bg-painel-2 px-3 py-2">
            <p className="text-xs text-suave">{rotulo}</p>
            <p className="text-sm font-semibold">{valor}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 rounded-xl border border-teal/40 bg-teal/5 px-3 py-2 text-sm">
        <span className="text-suave">Na reforma: </span>
        <strong className="text-teal">{c.tratamento.titulo}</strong>
        <span className="text-suave"> — {c.tratamento.texto}</span>
      </p>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Características do cliente">
        {c.marcadores.map((m) => (
          <li key={m.texto} className={`chip ${tom[m.tom]}`}>{m.texto}</li>
        ))}
      </ul>
    </section>
  )
}
