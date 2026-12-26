'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { CampoMoeda, CampoNumero, Selecao, Alternar } from '@/components/simulador/Campos'
import { useApp } from '@/lib/store'
import {
  ENTRADA_PADRAO, ITENS_COMO_CALCULAMOS, REGRAS_2026, brl, linhasAnuais, normalizarEntrada, simularRenda,
  type Enquadramento, type EntradaRenda, type FormaResultado, type Relacao, type RegimePagador, type ResultadoRenda, type Trabalho,
} from '@/lib/rendaPF'
import { excluirSimulacao, listarSimulacoes, salvarSimulacao, type SimulacaoSalva } from '@/lib/simulacoesRenda'
import { RelatorioRendaImpresso } from './RelatorioRendaImpresso'

const SELO: Record<Enquadramento, { texto: string; classe: string }> = {
  indicada: { texto: 'Se enquadra', classe: 'border-teal/60 text-teal' },
  possivel: { texto: 'Possível', classe: 'border-alerta/60 text-alerta' },
  'exige-mudanca': { texto: 'Exige mudança', classe: 'border-borda text-suave' },
  'nao-cabe': { texto: 'Não cabe', classe: 'border-erro/60 text-erro' },
}

const TOM_ALERTA = {
  risco: 'border-erro/50 bg-erro/5',
  atencao: 'border-alerta/50 bg-alerta/5',
  info: 'border-borda bg-painel-2',
}

type Visao = 'mes' | 'ano'

/** Tira-dúvidas para pessoa física: de qual forma receber um valor e quanto sobra líquido, no mês e no ano. */
export function QuantoVouReceber() {
  const { assinante, pronto, modoDemo, orgId, empresas, tier } = useApp()
  const [e, setE] = useState<EntradaRenda>(ENTRADA_PADRAO)
  const [visao, setVisao] = useState<Visao>('mes')
  const r = useMemo(() => simularRenda(e), [e])
  const set = <K extends keyof EntradaRenda>(k: K, v: EntradaRenda[K]) => setE((x) => ({ ...x, [k]: v }))

  // Simulações salvas
  const destino = useMemo(() => ({ modoDemo, orgId }), [modoDemo, orgId])
  const [salvas, setSalvas] = useState<SimulacaoSalva[]>([])
  const [titulo, setTitulo] = useState('')
  const [empresaId, setEmpresaId] = useState<string>('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [abertaId, setAbertaId] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    try {
      setSalvas(await listarSimulacoes(destino))
    } catch {
      setSalvas([]) // lista indisponível: a tela continua funcionando; o erro aparece só ao salvar
    }
  }, [destino])

  useEffect(() => {
    if (pronto && assinante) recarregar()
  }, [pronto, assinante, recarregar])

  function abrir(s: SimulacaoSalva) {
    setE(normalizarEntrada(s.entrada as Partial<EntradaRenda>))
    setTitulo(s.titulo)
    setEmpresaId(s.empresaId ?? '')
    setAbertaId(s.id)
    setMsg({ ok: true, texto: `Simulação "${s.titulo}" aberta.` })
  }

  // Abre uma simulação pelo link (?sim=<id>), vindo da ficha do cliente
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('sim')
    const s = id ? salvas.find((x) => x.id === id) : null
    if (s && abertaId !== s.id) abrir(s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salvas])

  async function salvar() {
    const t = titulo.trim() || `Proposta de ${brl(e.valor)}${e.recorrente ? '/mês' : ''}`
    try {
      const nova = await salvarSimulacao(destino, {
        titulo: t,
        empresaId: empresaId || null,
        entrada: e as unknown as Record<string, unknown>,
        resumo: { forma: r.indicada?.nome, liquidoMes: r.indicada?.liquido, liquidoAno: r.indicada?.anual.liquido },
      })
      setSalvas((l) => [nova, ...l])
      setAbertaId(nova.id)
      setTitulo(t)
      setMsg({ ok: true, texto: `Simulação "${t}" salva.` })
    } catch (err) {
      setMsg({ ok: false, texto: `Não foi possível salvar: ${(err as Error).message}` })
    }
  }

  async function excluir(s: SimulacaoSalva) {
    if (!window.confirm(`Excluir a simulação "${s.titulo}"? Essa ação não pode ser desfeita.`)) return
    try {
      await excluirSimulacao(destino, s.id)
      setSalvas((l) => l.filter((x) => x.id !== s.id))
      if (abertaId === s.id) setAbertaId(null)
      setMsg({ ok: true, texto: 'Simulação excluída.' })
    } catch (err) {
      setMsg({ ok: false, texto: `Não foi possível excluir: ${(err as Error).message}` })
    }
  }

  if (!pronto) return null
  if (!assinante) {
    return <SomenteAssinantes titulo="Quanto vou receber?" descricao="Compare as formas de receber um valor como pessoa física e veja o líquido de cada uma." />
  }

  const socio = e.relacao === 'socio'
  const valorDe = (f: FormaResultado) => (visao === 'mes' ? f.liquido : f.anual.liquido)
  const maxLiquido = Math.max(...r.formas.map(valorDe), 1)
  const ind = r.indicada
  const pro = tier === 'pro'
  const nomeEmpresa = empresas.find((x) => x.id === empresaId)?.razaoSocial

  return (
    <>
      <div className="container-cpl py-8 print:hidden">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Quanto vou receber?</h1>
            <p className="mt-1 max-w-3xl text-sm text-suave">
              Recebeu uma proposta? Informe o valor e a sua relação com quem paga: o sistema mostra em qual categoria você se enquadra,
              o líquido de cada forma de receber, no mês e no ano, e os pontos de atenção. Regras de 2026.
            </p>
          </div>
          <button type="button" className="btn-secundario" onClick={() => window.print()}>Imprimir ou salvar PDF</button>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          {/* Entradas */}
          <aside className="space-y-4 self-start" aria-label="Dados da proposta">
            <div className="card space-y-4">
              <CampoMoeda rotulo="Valor bruto proposto" valor={e.valor} onChange={(v) => set('valor', v)} />
              <Selecao<'sim' | 'nao'>
                rotulo="Com que frequência?"
                valor={e.recorrente ? 'sim' : 'nao'}
                opcoes={[{ valor: 'sim', rotulo: 'Todo mês' }, { valor: 'nao', rotulo: 'Uma vez só' }]}
                onChange={(v) => set('recorrente', v === 'sim')}
              />
              <Selecao<Relacao>
                rotulo="Qual a sua relação com quem paga?"
                valor={e.relacao}
                opcoes={[
                  { valor: 'socio', rotulo: 'Sou ou serei sócio da empresa' },
                  { valor: 'empregado', rotulo: 'Vou ser contratado (emprego)' },
                  { valor: 'autonomo', rotulo: 'Vou prestar um serviço como autônomo' },
                  { valor: 'empresa', rotulo: 'Tenho ou vou abrir empresa (PJ/MEI)' },
                ]}
                onChange={(v) => set('relacao', v)}
              />
              {socio && (
                <>
                  <CampoNumero rotulo="Sua participação no capital" valor={e.participacao} onChange={(v) => set('participacao', v)} passo={0.5} min={0} max={100} />
                  <Selecao<Trabalho>
                    rotulo="Vai trabalhar na empresa no dia a dia?"
                    valor={e.trabalha}
                    opcoes={[{ valor: 'sim', rotulo: 'Sim' }, { valor: 'nao', rotulo: 'Não, só investidor' }, { valor: 'nao-sei', rotulo: 'Ainda não sei' }]}
                    onChange={(v) => set('trabalha', v)}
                  />
                  <CampoMoeda
                    rotulo="Lucro mensal da empresa (se souber)"
                    valor={e.lucroEmpresaMes}
                    onChange={(v) => set('lucroEmpresaMes', v)}
                    ajuda="Deixe 0 se não souber. Serve para conferir se o lucro cobre o valor proposto."
                  />
                  <CampoMoeda rotulo="Pró-labore no cenário misto" valor={e.proLaboreMisto} onChange={(v) => set('proLaboreMisto', v)} ajuda={`Padrão: 1 salário mínimo (${brl(REGRAS_2026.salarioMinimo)}).`} />
                  <Alternar
                    rotulo="Os lucros são de resultados até 2025"
                    marcado={e.lucrosAte2025}
                    onChange={(v) => set('lucrosAte2025', v)}
                    ajuda="Só com a distribuição aprovada em ata até 31/12/2025 e paga de 2026 a 2028 (regra de transição)."
                  />
                </>
              )}
              <Alternar rotulo="Vou emitir nota fiscal" marcado={e.emiteNota} onChange={(v) => set('emiteNota', v)} />
              <Selecao<RegimePagador>
                rotulo="Regime da empresa que paga"
                valor={e.regimePagador}
                opcoes={[
                  { valor: 'nao-sei', rotulo: 'Não sei' },
                  { valor: 'simples', rotulo: 'Simples Nacional' },
                  { valor: 'presumido', rotulo: 'Lucro Presumido' },
                  { valor: 'real', rotulo: 'Lucro Real' },
                ]}
                onChange={(v) => set('regimePagador', v)}
              />
              <details className="rounded-xl border border-borda p-3">
                <summary className="cursor-pointer text-sm font-semibold">Deduções do IR e mais detalhes</summary>
                <div className="mt-3 space-y-4">
                  <CampoNumero rotulo="Dependentes no IR" valor={e.dependentes} onChange={(v) => set('dependentes', Math.round(v))} passo={1} min={0} max={20} sufixo="" />
                  <CampoMoeda rotulo="Pensão alimentícia paga por mês" valor={e.pensaoMes} onChange={(v) => set('pensaoMes', v)} ajuda="Judicial ou por escritura; reduz o IR mensal e o anual." />
                  <CampoMoeda rotulo="Previdência privada PGBL por mês" valor={e.pgblMes} onChange={(v) => set('pgblMes', v)} ajuda="Deduz até 12% da renda tributável na declaração completa." />
                  <CampoMoeda rotulo="Despesas médicas no ano" valor={e.medicasAno} onChange={(v) => set('medicasAno', v)} ajuda="Sem limite, com recibos. Inclui plano de saúde." />
                  <CampoMoeda rotulo="Despesas com educação no ano" valor={e.educacaoAno} onChange={(v) => set('educacaoAno', v)} ajuda={`Até ${brl(REGRAS_2026.educacaoPorPessoa)} por pessoa (você e cada dependente).`} />
                  <CampoNumero rotulo="ISS do autônomo no município" valor={e.issRpa} onChange={(v) => set('issRpa', v)} passo={0.5} min={0} max={5} />
                  <CampoMoeda rotulo="Custos mensais de manter um CNPJ" valor={e.custoCnpjMes} onChange={(v) => set('custoCnpjMes', v)} ajuda="Contador, taxas etc. Usado no cenário de empresa própria." />
                  <CampoMoeda rotulo="Outras rendas no ano" valor={e.outrasRendasAno} onChange={(v) => set('outrasRendasAno', v)} ajuda="Salários, aluguéis, outros lucros. Usado para o imposto mínimo anual." />
                </div>
              </details>
            </div>

            {/* Salvar e abrir */}
            <section className="card space-y-3" aria-labelledby="titulo-salvar">
              <h2 id="titulo-salvar" className="font-bold">Salvar simulação</h2>
              <div>
                <label htmlFor="sim-titulo" className="rotulo">Nome da simulação</label>
                <input id="sim-titulo" className="campo" maxLength={120} placeholder="Ex.: Proposta sociedade 1%" value={titulo} onChange={(ev) => setTitulo(ev.target.value)} />
              </div>
              {pro && empresas.length > 0 && (
                <div>
                  <label htmlFor="sim-empresa" className="rotulo">Vincular a um cliente (opcional)</label>
                  <select id="sim-empresa" className="campo" value={empresaId} onChange={(ev) => setEmpresaId(ev.target.value)}>
                    <option value="">Sem vínculo</option>
                    {empresas.map((x) => <option key={x.id} value={x.id}>{x.razaoSocial}</option>)}
                  </select>
                </div>
              )}
              <button type="button" className="btn-primario w-full" onClick={salvar}>Salvar</button>
              {msg && <p role="status" aria-live="polite" className={`text-xs ${msg.ok ? 'text-sucesso' : 'text-erro'}`}>{msg.texto}</p>}
              {salvas.length > 0 && (
                <div>
                  <h3 className="mb-2 mt-2 text-sm font-semibold">Simulações salvas</h3>
                  <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {salvas.map((s) => (
                      <li key={s.id} className={`rounded-xl border p-2.5 text-sm ${abertaId === s.id ? 'border-teal/60' : 'border-borda'}`}>
                        <p className="truncate font-medium" title={s.titulo}>{s.titulo}</p>
                        <p className="text-xs text-suave">
                          {new Date(s.criadaEm).toLocaleDateString('pt-BR')}
                          {s.resumo.forma ? ` · ${s.resumo.forma}` : ''}
                          {typeof s.resumo.liquidoMes === 'number' ? ` · ${brl(s.resumo.liquidoMes)}` : ''}
                          {s.empresaId ? ` · ${empresas.find((x) => x.id === s.empresaId)?.razaoSocial ?? 'cliente'}` : ''}
                        </p>
                        <div className="mt-1.5 flex gap-3 text-xs">
                          <button type="button" className="text-teal hover:underline" onClick={() => abrir(s)}>Abrir</button>
                          <button type="button" className="text-erro hover:underline" onClick={() => excluir(s)}>Excluir</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {modoDemo && <p className="text-xs text-suave">Modo demonstração: as simulações ficam salvas só neste navegador.</p>}
            </section>
          </aside>

          {/* Resultado */}
          <div className="min-w-0 space-y-6">
            {ind && <CartaoIndicada ind={ind} r={r} recorrente={e.recorrente} />}

            <section aria-labelledby="titulo-formas">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 id="titulo-formas" className="text-lg font-bold">Comparação das formas de receber</h2>
                <div role="radiogroup" aria-label="Período" className="inline-flex rounded-xl border border-borda p-1 text-sm">
                  {(['mes', 'ano'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={visao === p}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${visao === p ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}
                      onClick={() => setVisao(p)}
                    >
                      {p === 'mes' ? (e.recorrente ? 'Por mês' : 'No pagamento') : 'No ano'}
                    </button>
                  ))}
                </div>
              </div>
              {visao === 'ano' && (
                <p className="mb-3 text-sm text-suave">
                  {e.recorrente ? '12 meses' : 'Pagamento único'}, com 13º e férias na CLT, ajuste da declaração (a pagar ou a restituir) e imposto mínimo anual quando houver.
                </p>
              )}
              <ul className="space-y-3">
                {r.formas.map((f) => <CartaoForma key={f.id} f={f} max={maxLiquido} visao={visao} recorrente={e.recorrente} />)}
              </ul>
            </section>

            <section aria-labelledby="titulo-atencao">
              <h2 id="titulo-atencao" className="mb-3 text-lg font-bold">Pontos de atenção</h2>
              <ul className="space-y-2">
                {r.alertas.map((a) => (
                  <li key={a.texto} className={`rounded-xl border p-3 text-sm ${TOM_ALERTA[a.tom]}`}>{a.texto}</li>
                ))}
              </ul>
            </section>

            <details className="card text-sm">
              <summary className="cursor-pointer font-semibold">Como calculamos</summary>
              <ComoCalculamos />
            </details>

            <p className="text-xs text-suave">
              Simulação para orientação, com as regras vigentes em 2026. Não substitui a análise do contador ou do advogado,
              que deve confirmar a forma de pagamento e os documentos (contrato social, atas de distribuição de lucros) antes de você aceitar a proposta.
            </p>
          </div>
        </div>
      </div>

      <RelatorioRendaImpresso e={e} r={r} titulo={titulo} cliente={nomeEmpresa} />
    </>
  )
}

function ComoCalculamos() {
  return (
    <ul className="mt-3 space-y-1.5 text-suave">
      {ITENS_COMO_CALCULAMOS.map((t) => <li key={t}>• {t}</li>)}
    </ul>
  )
}

function CartaoIndicada({ ind, r, recorrente }: { ind: FormaResultado; r: ResultadoRenda; recorrente: boolean }) {
  const outras = r.formas.filter((f) => f.enquadramento === 'indicada' && f.id !== ind.id)
  return (
    <section className="card border-teal/40" aria-labelledby="titulo-indicada" role="status">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal">Categoria indicada</p>
      <h2 id="titulo-indicada" className="mt-1 text-xl font-bold">{ind.nome}</h2>
      <p className="mt-1 text-sm text-suave">{ind.motivo}</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Numero rotulo="Valor bruto" valor={brl(ind.bruto)} />
        <Numero rotulo={recorrente ? 'Líquido por mês' : 'Líquido'} valor={brl(ind.liquido)} destaque />
        <Numero rotulo="Líquido no ano" valor={brl(ind.anual.liquido)} />
      </div>
      {outras.length > 0 && (
        <p className="mt-3 text-sm text-suave">Também se enquadra: {outras.map((f) => `${f.nome} (${brl(f.liquido)})`).join('; ')}.</p>
      )}
    </section>
  )
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-borda bg-painel-2 p-3">
      <p className="text-xs text-suave">{rotulo}</p>
      <p className={`kpi-valor ${destaque ? 'text-teal' : ''}`} title={valor}>{valor}</p>
    </div>
  )
}

function CartaoForma({ f, max, visao, recorrente }: { f: FormaResultado; max: number; visao: Visao; recorrente: boolean }) {
  const selo = SELO[f.enquadramento]
  const apagado = f.enquadramento === 'nao-cabe'
  const valor = visao === 'mes' ? f.liquido : f.anual.liquido
  const a = f.anual
  return (
    <li className={`card ${apagado ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">{f.nome}</h3>
            <span className={`chip ${selo.classe}`}>{selo.texto}</span>
          </div>
          <p className="mt-0.5 text-sm text-suave">{f.resumo}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs text-suave">{visao === 'ano' ? 'Líquido no ano' : recorrente ? 'Líquido por mês' : 'Líquido'}</p>
          <p className={`whitespace-nowrap text-xl font-bold tabular-nums ${apagado ? 'text-suave line-through' : 'text-texto'}`}>{brl(valor)}</p>
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full bg-painel-2" aria-hidden="true">
        <div className={`h-2 rounded-full ${f.enquadramento === 'indicada' ? 'bg-teal' : 'bg-suave/60'}`} style={{ width: `${Math.max(0, (valor / max) * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm"><span className="text-suave">Enquadramento:</span> {f.motivo}</p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-teal">{visao === 'ano' ? 'Ver a conta do ano' : 'Ver descontos e custo para quem paga'}</summary>
        {visao === 'mes' ? (
          <dl className="mt-2 space-y-1">
            <Linha rotulo="Valor bruto" valor={brl(f.bruto)} />
            {f.descontos.length === 0 && <Linha rotulo="Descontos" valor="Nenhum" />}
            {f.descontos.map((d) => <Linha key={d.rotulo} rotulo={`− ${d.rotulo}`} valor={brl(d.valor)} />)}
            <Linha rotulo="Líquido" valor={brl(f.liquido)} forte />
            <Linha rotulo={`Custo para quem paga${f.custoEstimado ? ' (estimativa)' : ''}`} valor={brl(f.custoPagador)} />
            <Linha rotulo="Requisito" valor={f.precisa} />
          </dl>
        ) : (
          <ContaAnual f={f} />
        )}
        {f.custoObs && visao === 'mes' && <p className="mt-2 text-xs text-suave">{f.custoObs}</p>}
        {f.extra && <p className="mt-2 text-xs text-suave">{f.extra}</p>}
      </details>
    </li>
  )
}

function ContaAnual({ f }: { f: FormaResultado }) {
  return (
    <dl className="mt-2 space-y-1">
      {linhasAnuais(f).map((x) => <Linha key={x.rotulo} rotulo={x.rotulo} valor={brl(x.valor)} forte={x.forte} />)}
    </dl>
  )
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-borda/50 pb-1">
      <dt className="text-suave">{rotulo}</dt>
      <dd className={`text-right tabular-nums ${forte ? 'font-bold text-teal' : ''}`}>{valor}</dd>
    </div>
  )
}
