'use client'
import { useMemo, useState } from 'react'
import { useApp } from '@/lib/store'
import {
  ANOS, PARAMS_PADRAO, SETORES, calcularMarkup, fmtBRL, fmtBRL2, fmtPct, simularAno, aliquotasDoAno,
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
export function Markup({ cargaAtualPct, cargaNovaPct, ano }: { cargaAtualPct: number; cargaNovaPct: number; ano: number }) {
  const [custo, setCusto] = useState(100)
  const [despesas, setDespesas] = useState(15)
  const [margem, setMargem] = useState(10)
  const hoje = calcularMarkup({ custoUnitario: custo, despesasPct: despesas, margemDesejadaPct: margem, cargaPct: cargaAtualPct })
  const futuro = calcularMarkup({ custoUnitario: custo, despesasPct: despesas, margemDesejadaPct: margem, cargaPct: cargaNovaPct })
  return (
    <Secao titulo="Simulador de markup" descricao="Preço necessário para manter a mesma margem com a nova carga.">
      <div className="grid gap-3 sm:grid-cols-3">
        <CampoMoeda rotulo="Custo unitário" valor={custo} onChange={setCusto} />
        <CampoNumero rotulo="Despesas variáveis" valor={despesas} onChange={setDespesas} passo={0.5} />
        <CampoNumero rotulo="Margem desejada" valor={margem} onChange={setMargem} passo={0.5} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Kpi rotulo={`Hoje (carga ${fmtPct(cargaAtualPct)})`} valor={hoje.valido ? fmtBRL2(hoje.preco) : 'Inviável'} detalhe={hoje.valido ? `Markup ${hoje.markup.toFixed(3)}` : 'Despesas + margem + carga ≥ 100%'} />
        <Kpi
          rotulo={`${ano} (carga ${fmtPct(cargaNovaPct)})`}
          valor={futuro.valido ? fmtBRL2(futuro.preco) : 'Inviável'}
          detalhe={futuro.valido && hoje.valido ? `Markup ${futuro.markup.toFixed(3)} · ${fmtPct(((futuro.preco - hoje.preco) / hoje.preco) * 100)} no preço` : undefined}
          tom={futuro.valido && hoje.valido && futuro.preco > hoje.preco ? 'ruim' : 'bom'}
        />
      </div>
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
