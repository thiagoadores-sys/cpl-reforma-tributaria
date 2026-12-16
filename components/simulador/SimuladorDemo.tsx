'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CurvaCarga } from '@/components/Grafico'
import { LoginModal } from '@/components/LoginModal'
import { EXEMPLOS_DEMO, type ExemploId } from '@/lib/demo'
import { useApp } from '@/lib/store'
import {
  ANOS, CENARIOS, PARAMS_PADRAO, PERFIS, REGIMES, SETORES, aplicarCenario, fmtBRL, fmtPct, simular,
  type Ano, type CenarioId,
} from '@/lib/taxEngine'
import { Kpi, Secao } from './Campos'

/**
 * Demonstração pública: empresas FICTÍCIAS, campos travados, sem importação.
 * Mostra o que o sistema entrega para despertar o interesse na assinatura.
 */
export function SimuladorDemo() {
  const { usuario } = useApp()
  const [exemplo, setExemplo] = useState<ExemploId>('comercio')
  const [ano, setAno] = useState<Ano>(2027)
  const [cenario, setCenario] = useState<CenarioId>('base')
  const [login, setLogin] = useState(false)

  const ex = EXEMPLOS_DEMO[exemplo]
  const calc = useMemo(
    () =>
      (Object.keys(CENARIOS) as CenarioId[]).reduce(
        (acc, id) => {
          const { e, p } = aplicarCenario(ex.entrada, PARAMS_PADRAO, CENARIOS[id].ajuste)
          acc[id] = simular(e, p)
          return acc
        },
        {} as Record<CenarioId, ReturnType<typeof simular>>
      ),
    [ex]
  )
  const sim = calc[cenario]
  const r = sim.anos.find((x) => x.ano === ano)!
  const dLiq = r.faturamentoLiquido - sim.cargaAtual.faturamentoLiquido
  const e = ex.entrada

  return (
    <div className="container-cpl py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="chip border-alerta/50 text-alerta">Demonstração · dados fictícios</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Simulador da Reforma Tributária</h1>
          <p className="text-sm text-suave">{ex.nome} · cenário {CENARIOS[cenario].rotulo} · {ano}</p>
        </div>
        <div role="radiogroup" aria-label="Empresa de exemplo" className="flex flex-wrap gap-1.5 rounded-xl border border-borda bg-painel p-1">
          {(Object.keys(EXEMPLOS_DEMO) as ExemploId[]).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={exemplo === id}
              onClick={() => setExemplo(id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${exemplo === id ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}
            >
              {EXEMPLOS_DEMO[id].rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className="card mb-6 flex flex-col items-start justify-between gap-3 border-teal/40 bg-teal/5 sm:flex-row sm:items-center">
        <p className="text-sm">
          <strong>Você está vendo uma demonstração com uma empresa fictícia.</strong>{' '}
          <span className="text-suave">
            {usuario
              ? `Sua conta (${usuario.email}) ainda não tem assinatura ativa.`
              : 'Com a assinatura, a simulação usa os dados da sua empresa: faturamento, compras, regime, créditos e cenários.'}
          </span>
        </p>
        <div className="flex shrink-0 gap-2">
          <Link href="/#planos" className="btn-primario">Assinar e simular com meus dados</Link>
          {!usuario && (
            <button type="button" className="btn-secundario" onClick={() => setLogin(true)}>Já sou assinante</button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside aria-label="Dados da empresa de exemplo" className="space-y-5">
          <div className="card space-y-3">
            <p className="flex items-center gap-2 text-sm font-bold text-alerta">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Dados travados na demonstração
            </p>
            <dl className="divide-y divide-borda text-sm">
              {[
                ['Faturamento anual', fmtBRL(e.faturamento)],
                ['Compras elegíveis', fmtBRL(e.compras)],
                ['Regime atual', REGIMES[e.regime]],
                ['Setor', SETORES[e.setor].rotulo],
                ['Perfil de venda', PERFIS[e.perfil]],
                ['Fornecedores com crédito', `${e.pctFornecedoresCredito}%`],
                ['Repasse ao preço', `${e.pctRepasse}%`],
                ['Simples Híbrido', e.simplesHibrido ? 'Sim' : 'Não'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-2">
                  <dt className="text-suave">{k}</dt>
                  <dd className="text-right font-medium tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="card space-y-3 border-dashed">
            <h2 className="font-bold">Na assinatura você também tem</h2>
            <ul className="space-y-2 text-sm text-suave">
              {[
                'Simulação com os números da sua empresa',
                'Importação dos dados pela Planilha Base',
                'Alíquotas e premissas editáveis',
                'Carteira multi-CNPJ e importação em lote (PRO)',
                'Relatório em PDF com a sua marca (PRO)',
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <span aria-hidden="true" className="text-teal">✓</span>
                  {t}
                </li>
              ))}
            </ul>
            <button type="button" disabled className="btn-secundario w-full" title="Disponível para assinantes">
              Importar meus dados · assinantes
            </button>
          </div>
        </aside>

        <div className="space-y-6">
          <div role="tablist" aria-label="Ano da simulação" className="flex flex-wrap gap-1.5">
            {ANOS.map((a) => (
              <button
                key={a}
                type="button"
                role="tab"
                aria-selected={a === ano}
                onClick={() => setAno(a)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold tabular-nums ${a === ano ? 'bg-teal text-navy' : 'border border-borda text-suave hover:text-texto'}`}
              >
                {a}
              </button>
            ))}
          </div>
          <p className="-mt-3 text-xs text-suave">{r.aliquotas.descricao}</p>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi rotulo="Carga atual" valor={fmtBRL(sim.cargaAtual.total)} detalhe={`${fmtPct(sim.cargaAtual.pct, 2)} da receita`} />
            <Kpi rotulo={`Carga ${ano}`} valor={fmtBRL(r.cargaTotal)} detalhe={`${fmtPct(r.cargaPct, 2)} · ${r.delta > 0 ? '+' : ''}${fmtBRL(r.delta)}`} tom={r.delta > 0 ? 'ruim' : 'bom'} />
            <Kpi rotulo="Créditos CBS/IBS" valor={fmtBRL(r.credito)} detalhe={`débito ${fmtBRL(r.debito)}`} tom="bom" />
            <Kpi rotulo="Faturamento líquido" valor={fmtBRL(r.faturamentoLiquido)} detalhe={`${dLiq >= 0 ? '+' : ''}${fmtBRL(dLiq)} vs. hoje`} tom={dLiq < 0 ? 'ruim' : 'bom'} />
          </div>

          {sim.alertas.length > 0 && (
            <ul className="space-y-2" aria-label="Alertas">
              {sim.alertas.map((a) => (
                <li key={a.titulo} className={`rounded-xl border p-3 text-sm ${a.tipo === 'critico' ? 'border-erro/60 bg-erro/10' : a.tipo === 'aviso' ? 'border-alerta/50 bg-alerta/10' : 'border-borda bg-painel'}`}>
                  <strong>{a.titulo}.</strong> <span className="text-suave">{a.texto}</span>
                </li>
              ))}
            </ul>
          )}

          <Secao titulo='Cenários "E se?"' descricao="Compare os três cenários no ano selecionado.">
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(CENARIOS) as CenarioId[]).map((id) => {
                const rc = calc[id].anos.find((x) => x.ano === ano)!
                const d = rc.faturamentoLiquido - rc.faturamentoLiquidoAtual
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={cenario === id}
                    onClick={() => setCenario(id)}
                    className={`rounded-xl border p-4 text-left ${cenario === id ? 'border-teal bg-teal/10' : 'border-borda hover:border-suave'}`}
                  >
                    <p className="font-semibold">{CENARIOS[id].rotulo}</p>
                    <p className="mt-1 text-xl font-bold tabular-nums">{fmtBRL(rc.cargaTotal)}</p>
                    <p className="text-xs text-suave">{fmtPct(rc.cargaPct, 2)} · margem {fmtPct(rc.novaMargemPct)}</p>
                    <div className="mt-3 border-t border-borda pt-2">
                      <p className="text-[11px] text-suave">Faturamento líquido</p>
                      <p className="text-lg font-bold tabular-nums text-teal">{fmtBRL(rc.faturamentoLiquido)}</p>
                      <p className={`text-xs ${d < 0 ? 'text-erro' : 'text-sucesso'}`}>{d >= 0 ? '+' : ''}{fmtBRL(d)} vs. hoje</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </Secao>

          <Secao titulo="Curva 2026–2033" descricao="Clique em um ano para detalhar.">
            <CurvaCarga anos={sim.anos} anoSelecionado={ano} onSelecionar={(a) => setAno(a as Ano)} />
          </Secao>

          <p className="text-xs text-suave">
            Demonstração com empresas fictícias e parâmetros padrão (EC 132/2023, LC 214/2025, Decreto nº 13.194/2026).
            Tributos sobre consumo; não inclui IRPJ/CSLL nem encargos sobre folha.
          </p>
        </div>
      </div>
      <LoginModal aberto={login} fechar={() => setLogin(false)} />
    </div>
  )
}
