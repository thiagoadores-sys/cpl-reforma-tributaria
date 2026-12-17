'use client'
import { ajustePreco } from '@/lib/alertasCarteira'
import { formarPreco, type LinhaPreco } from '@/lib/markup'
import { useMemo, useState } from 'react'
import { useApp } from '@/lib/store'
import {
  ANOS, PARAMS_PADRAO, SETORES, fmtBRL, fmtBRL2, fmtPct, simularAno, aliquotasDoAno,
  type Ano, type EmpresaInput, type ResultadoAno, type TaxParams,
} from '@/lib/taxEngine'
import { CampoMoeda, CampoNumero, Deslizante, Kpi, Secao } from './Campos'

/** Margem × repasse de preço (Intermediária). */
export function MargemRepasse({ r, e }: { r: ResultadoAno; e: EmpresaInput }) {
  const { setEntrada } = useApp()
  const aumento = r.delta > 0
  return (
    <Secao titulo={`Margem × repasse de preço — ${r.ano}`} descricao="Quanto do aumento de carga vai para o preço e quanto sai da margem.">
      <Deslizante rotulo="Repasse ao preço" valor={e.pctRepasse} onChange={(v) => setEntrada({ pctRepasse: v })} />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Kpi rotulo="Variação de carga" valor={fmtBRL(r.delta)} tom={aumento ? 'ruim' : 'bom'} />
        <Kpi rotulo={aumento ? 'Absorvido pela margem' : 'Ganho de margem'} valor={fmtBRL(r.impactoMargem)} tom={r.impactoMargem < 0 ? 'ruim' : 'bom'} />
        <Kpi
          rotulo="Margem líquida estimada"
          valor={fmtPct(r.novaMargemPct)}
          detalhe={`Hoje: ${fmtPct(e.margemAtualPct)}`}
          tom={r.novaMargemPct < e.margemAtualPct ? 'ruim' : 'bom'}
        />
      </div>
      {aumento && (
        <p className="mt-3 text-xs text-suave">
          Receita adicional estimada com repasse: {fmtBRL(r.receitaRepasse)} — sujeita à aceitação do mercado.
        </p>
      )}
    </Secao>
  )
}

/** Simulador de markup (Intermediária). */
export function Markup({ e, p, ano }: { e: EmpresaInput; p: TaxParams; ano: Ano }) {
  const [custo, setCusto] = useState(100)
  const [despesas, setDespesas] = useState(15)
  const [margem, setMargem] = useState(10)
  const { hoje, futuro } = useMemo(() => formarPreco(e, p, ano, custo, despesas, margem), [e, p, ano, custo, despesas, margem])
  // Ajuste médio pela carga efetiva da empresa (o mesmo número dos alertas da carteira)
  const ajusteEmpresa = useMemo(() => {
    const r = simularAno(e, p, ano)
    const f = e.faturamento || 1
    return ajustePreco((r.cargaAtual / f) * 100, r.cargaPct)
  }, [e, p, ano])
  const b2b = e.perfil !== 'b2c'
  const linhas: [string, (l: LinhaPreco) => string, string?][] = [
    ['Custo (sem tributos recuperáveis)', (l) => fmtBRL2(l.custo)],
    ['Despesas variáveis', (l) => fmtBRL2(l.despesas)],
    ['Margem', (l) => fmtBRL2(l.margem)],
    ['Tributos por dentro (ICMS, ISS, PIS/Cofins, DAS)', (l) => `${fmtBRL2(l.porDentro)} · ${fmtPct(l.porDentroPct)}`],
    ['Preço sem CBS/IBS', (l) => fmtBRL2(l.precoBase), 'forte'],
    ['CBS (por fora)', (l) => fmtBRL2(l.cbs)],
    ['IBS (por fora)', (l) => fmtBRL2(l.ibs)],
    ...(futuro.is > 0 ? [['Imposto Seletivo (por fora)', (l: LinhaPreco) => fmtBRL2(l.is)] as [string, (l: LinhaPreco) => string]] : []),
    ['Preço final ao cliente', (l) => fmtBRL2(l.precoFinal), 'destaque'],
    ['Tributos no preço final', (l) => `${fmtBRL2(l.tributosTotais)} · ${fmtPct(l.tributosPctDoFinal)}`],
    ...(b2b
      ? ([
          ['Crédito que o cliente empresa recupera', (l: LinhaPreco) => fmtBRL2(l.creditoCliente)],
          ['Custo efetivo para o cliente empresa', (l: LinhaPreco) => fmtBRL2(l.custoClienteB2B), 'forte'],
        ] as [string, (l: LinhaPreco) => string, string][])
      : []),
  ]
  const variacao = hoje.valido && futuro.valido ? ((futuro.precoFinal - hoje.precoFinal) / hoje.precoFinal) * 100 : 0
  return (
    <Secao titulo="Formação de preço (markup)" descricao="Preço final com todos os tributos, para manter a mesma margem. CBS e IBS entram por fora do preço a partir de 2027.">
      <div className={`mb-4 rounded-xl border p-3 text-sm ${ajusteEmpresa > 0.05 ? 'border-alerta/50 bg-alerta/5' : 'border-sucesso/40 bg-sucesso/5'}`}>
        <p>
          <strong>Ajuste médio de preço da empresa em {ano}: {ajusteEmpresa >= 0 ? '+' : ''}{fmtPct(ajusteEmpresa)}</strong>
          {' '}— para continuar ficando com o mesmo valor de cada venda depois dos tributos, considerando a carga efetiva (com os créditos das compras).
        </p>
        <p className="mt-1 text-xs text-suave">
          Abaixo, a composição do preço de um item: parte do custo sem tributos recuperáveis e usa as alíquotas cheias, por isso o percentual pode ser diferente do ajuste médio.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <CampoMoeda rotulo="Custo unitário" valor={custo} onChange={setCusto} />
        <CampoNumero rotulo="Despesas variáveis" valor={despesas} onChange={setDespesas} passo={0.5} />
        <CampoNumero rotulo="Margem desejada" valor={margem} onChange={setMargem} passo={0.5} />
      </div>
      {!hoje.valido || !futuro.valido ? (
        <p role="alert" className="mt-4 text-sm text-erro">Despesas + margem + tributos por dentro passam de 100%: reduza a margem ou as despesas.</p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Kpi rotulo="Preço final hoje" valor={fmtBRL2(hoje.precoFinal)} detalhe={`Markup ${(hoje.precoFinal / custo).toFixed(3)} sobre o custo`} />
            <Kpi
              rotulo={`Preço final em ${ano}`}
              valor={fmtBRL2(futuro.precoFinal)}
              detalhe={`Markup ${(futuro.precoFinal / custo).toFixed(3)} · ${variacao >= 0 ? '+' : ''}${fmtPct(variacao)} no preço`}
              tom={futuro.precoFinal > hoje.precoFinal ? 'ruim' : 'bom'}
            />
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="tabela min-w-[520px]">
              <thead><tr><th>Composição do preço</th><th className="text-right">Hoje</th><th className="text-right">{ano}</th></tr></thead>
              <tbody>
                {linhas.map(([rot, f, tom]) => (
                  <tr key={rot} className={tom === 'destaque' ? 'bg-teal/5 font-semibold text-teal' : tom === 'forte' ? 'font-semibold' : ''}>
                    <td className={tom ? '' : 'text-suave'}>{rot}</td>
                    <td className="text-right">{f(hoje)}</td>
                    <td className="text-right">{f(futuro)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-suave">
            Alíquotas cheias do regime e do setor{e.reducaoMedia !== undefined ? ', com a redução média pelos produtos' : ''}; o custo já vem sem os tributos que a empresa recupera. Margem e despesas em % do preço sem CBS/IBS.
          </p>
        </>
      )}
    </Secao>
  )
}

/** Simples Nacional tradicional × Simples Híbrido (PRO). */
export function SimplesHibrido({ e, p, ano }: { e: EmpresaInput; p: TaxParams; ano: Ano }) {
  const trad = useMemo(() => simularAno({ ...e, simplesHibrido: false }, p, ano), [e, p, ano])
  const hib = useMemo(() => simularAno({ ...e, simplesHibrido: true }, p, ano), [e, p, ano])
  const linhas: [string, (r: ResultadoAno) => string][] = [
    ['Carga total', (r) => fmtBRL(r.cargaTotal)],
    ['% do faturamento', (r) => fmtPct(r.cargaPct, 2)],
    ['DAS', (r) => fmtBRL(r.componentes.das)],
    ['CBS/IBS por fora', (r) => fmtBRL(r.componentes.cbs + r.componentes.ibs)],
    ['Crédito transferido ao cliente B2B', (r) => fmtBRL(r.creditoTransferidoCliente)],
  ]
  return (
    <Secao titulo={`Simples tradicional × Simples Híbrido — ${ano}`} descricao="No híbrido, CBS e IBS saem do DAS e passam a gerar crédito integral para o cliente.">
      {ano === 2026 && <p className="mb-3 text-xs text-alerta">Em 2026 a opção híbrida ainda não produz efeitos; selecione 2027 ou depois.</p>}
      <div className="overflow-x-auto">
        <table className="tabela">
          <thead>
            <tr><th>Indicador</th><th>Tradicional (DAS)</th><th>Híbrido</th></tr>
          </thead>
          <tbody>
            {linhas.map(([rot, f]) => (
              <tr key={rot}><td className="text-suave">{rot}</td><td>{f(trad)}</td><td>{f(hib)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {e.ressarcimentoRecente && (
        <p role="alert" className="mt-3 rounded-xl border border-erro/50 bg-erro/10 p-3 text-sm">
          <strong>Decreto nº 13.194/2026:</strong> com ressarcimento em dinheiro de créditos de CBS ou IBS no ano-calendário corrente ou anterior,
          a empresa não pode voltar a recolher CBS/IBS pelo DAS até o fim do ano seguinte.
        </p>
      )}
    </Secao>
  )
}

/** Split payment e fluxo de caixa (PRO). */
export function SplitPayment({ r, e }: { r: ResultadoAno; e: EmpresaInput }) {
  return (
    <Secao titulo={`Split payment e fluxo de caixa — ${r.ano}`} descricao="Com a retenção na liquidação, o imposto deixa de ficar no caixa até o vencimento.">
      {!e.splitPayment ? (
        <p className="text-sm text-suave">Ative “Considerar split payment” nas regras especiais.</p>
      ) : r.splitCapitalGiro === 0 ? (
        <p className="text-sm text-suave">Sem efeito neste ano/regime (a partir de 2027, para CBS/IBS apurados no regime regular).</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Kpi rotulo="Débito mensal médio retido" valor={fmtBRL(r.debito / 12)} />
          <Kpi rotulo="Capital de giro adicional" valor={fmtBRL(r.splitCapitalGiro)} detalhe={`${e.prazoMedioDias} dias de prazo perdidos`} tom="ruim" />
          <Kpi rotulo="Custo financeiro anual" valor={fmtBRL(r.splitCustoAnual)} detalhe={`a ${fmtPct(e.custoCapitalPct)} a.a.`} tom="ruim" />
        </div>
      )}
    </Secao>
  )
}

/** Parâmetros de referência editáveis (todos os planos). */
export function Parametros() {
  const { params: p, setParams, entrada, setEntrada } = useApp()
  const [aberto, setAberto] = useState(false)
  const setAno = (ano: Ano, campo: 'cbs' | 'ibs', v: number) =>
    setParams({ porAno: { ...p.porAno, [ano]: { ...p.porAno[ano], [campo]: v } } })
  return (
    <Secao
      titulo="Parâmetros de referência"
      descricao="Valores simuláveis conforme legislação e resoluções. Edite livremente."
      acao={
        <button type="button" className="btn-fantasma px-2 py-1 text-xs" onClick={() => setParams({ ...PARAMS_PADRAO })}>
          Restaurar padrão
        </button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <CampoNumero rotulo="CBS de referência" valor={p.cbsRef} onChange={(v) => setParams({ cbsRef: v })} />
        <CampoNumero rotulo="IBS de referência" valor={p.ibsRef} onChange={(v) => setParams({ ibsRef: v })} />
        <CampoNumero rotulo="Imposto Seletivo" valor={p.isRef} onChange={(v) => setParams({ isRef: v })} />
        <CampoNumero rotulo="Teto combinado (alerta)" valor={p.tetoCombinado} onChange={(v) => setParams({ tetoCombinado: v })} />
      </div>
      <button type="button" className="btn-fantasma mt-3 px-2 py-1 text-xs" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        {aberto ? '▾' : '▸'} Ajustar alíquotas ano a ano e premissas do regime atual
      </button>
      {aberto && (
        <div className="mt-3 space-y-4">
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr><th>Ano</th><th>CBS (%)</th><th>IBS (%)</th><th>Regra</th></tr>
              </thead>
              <tbody>
                {ANOS.map((ano) => {
                  const a = aliquotasDoAno(p, ano)
                  return (
                    <tr key={ano}>
                      <td>{ano}</td>
                      <td><input aria-label={`CBS ${ano}`} type="number" step="0.1" className="campo w-24 py-1" value={a.cbs} onChange={(ev) => setAno(ano, 'cbs', Number(ev.target.value))} /></td>
                      <td><input aria-label={`IBS ${ano}`} type="number" step="0.1" className="campo w-24 py-1" value={a.ibs} onChange={(ev) => setAno(ano, 'ibs', Number(ev.target.value))} /></td>
                      <td className="text-xs text-suave">{a.descricao}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <CampoNumero rotulo="PIS/Cofins presumido" valor={p.pisCofinsPresumido} onChange={(v) => setParams({ pisCofinsPresumido: v })} passo={0.01} />
            <CampoNumero rotulo="PIS/Cofins real" valor={p.pisCofinsReal} onChange={(v) => setParams({ pisCofinsReal: v })} passo={0.01} />
            <CampoNumero rotulo="Fatia PIS/Cofins no DAS" valor={p.partePisCofinsNoDas * 100} onChange={(v) => setParams({ partePisCofinsNoDas: v / 100 })} />
            <CampoNumero rotulo="Fatia ICMS/ISS no DAS" valor={p.parteIcmsIssNoDas * 100} onChange={(v) => setParams({ parteIcmsIssNoDas: v / 100 })} />
            <CampoMoeda rotulo="DAS-MEI anual (estimado)" valor={p.meiDasAnual} onChange={(v) => setParams({ meiDasAnual: v })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {(['icms', 'iss', 'ipi', 'das'] as const).map((k) => (
              <CampoNumero
                key={k}
                rotulo={`${k.toUpperCase()} efetivo hoje`}
                valor={entrada.premissas?.[k] ?? SETORES[entrada.setor][k]}
                onChange={(v) => setEntrada({ premissas: { ...entrada.premissas, [k]: v } })}
              />
            ))}
          </div>
          <p className="text-xs text-suave">
            ICMS, ISS, IPI e DAS partem de médias do setor “{SETORES[entrada.setor].rotulo}” — ajuste conforme a realidade da empresa.
          </p>
        </div>
      )}
    </Secao>
  )
}
