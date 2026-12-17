'use client'
import Link from 'next/link'
import { useMemo } from 'react'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { PLANOS, temAcesso } from '@/lib/plans'
import { BRANDING_CPL, useApp, type Branding } from '@/lib/store'
import { ANOS, CENARIOS, aplicarCenario, fmtBRL, fmtBRL2, fmtPct, simular, type Ano, type CenarioId } from '@/lib/taxEngine'
import { OpcoesClientes } from '@/components/OpcoesClientes'
import { categoriaCliente } from '@/lib/categoria'
import { formarPreco } from '@/lib/markup'
import { compararRegimes, trocaComparavel } from '@/lib/regimes'
import { mascaraDocumento } from '@/lib/validators'

export function Relatorio() {
  const { assinante, pronto } = useApp()
  if (!pronto) return null
  if (!assinante) {
    return <SomenteAssinantes titulo="Relatório executivo" descricao="O relatório em PDF é gerado com os dados da sua empresa, na área do assinante." />
  }
  return <RelatorioAssinante />
}

function RelatorioAssinante() {
  const { entrada, params, cenario, ano, nomeEmpresa, branding, tier, empresas, empresaId, perfil } = useApp()
  const pro = temAcesso(tier, 'pro')
  const marca: Branding = pro ? branding : BRANDING_CPL
  const emp = empresas.find((x) => x.id === empresaId)
  const { e, p } = useMemo(() => aplicarCenario(entrada, params, CENARIOS[cenario].ajuste), [entrada, params, cenario])
  const sim = useMemo(() => simular(e, p), [e, p])
  const r = sim.anos.find((x) => x.ano === ano)!
  const cat = useMemo(() => categoriaCliente(e), [e])
  const comp = useMemo(() => compararRegimes(e, p, ano === 2026 ? 2027 : ano), [e, p, ano])
  const preco = useMemo(() => formarPreco(e, p, ano, 100, 15, 10), [e, p, ano])
  const maxPct = Math.max(...sim.anos.map((a) => a.cargaPct), sim.cargaAtual.pct, 1)
  const hoje = new Date().toLocaleDateString('pt-BR')
  const pior = sim.anos.reduce((m, a) => (a.delta > m.delta ? a : m), sim.anos[0])
  const variacaoPct = sim.cargaAtual.total ? (r.delta / sim.cargaAtual.total) * 100 : 0
  const cor1 = marca.corPrimaria
  const cor2 = marca.corSecundaria

  // Sumário executivo gerado a partir dos números
  const conclusoes: string[] = [
    r.delta > 0
      ? `A carga sobre consumo sobe ${fmtBRL(r.delta)} por ano em ${ano} (${fmtPct(variacaoPct)}), passando de ${fmtPct(sim.cargaAtual.pct, 2)} para ${fmtPct(r.cargaPct, 2)} do faturamento.`
      : `A carga sobre consumo cai ${fmtBRL(-r.delta)} por ano em ${ano} (${fmtPct(-variacaoPct)}), de ${fmtPct(sim.cargaAtual.pct, 2)} para ${fmtPct(r.cargaPct, 2)} do faturamento.`,
    pior.delta > 0 && pior.ano !== ano ? `O ano mais pesado da transição é ${pior.ano}, com ${fmtBRL(pior.delta)} a mais que hoje.` : '',
    `O faturamento líquido de tributos sobre consumo vai de ${fmtBRL(sim.cargaAtual.faturamentoLiquido)} hoje para ${fmtBRL(r.faturamentoLiquido)} em ${ano}${e.pctRepasse > 0 ? `, considerando ${fmtPct(e.pctRepasse, 0)} do aumento repassado ao preço` : ''}.`,
    comp.melhor.opcao !== comp.atual.opcao && trocaComparavel(comp)
      ? `Na comparação de regimes, ${comp.melhor.rotulo} reduz o custo em ${fmtBRL(comp.economia)} em ${comp.ano}.`
      : comp.melhor.opcao !== comp.atual.opcao
        ? `${comp.melhor.rotulo} merece avaliação: sai ${fmtBRL(comp.economia)} mais barato nos tributos sobre consumo em ${comp.ano}, mas muda IRPJ, CSLL e encargos da folha.`
        : `O regime atual (${comp.atual.rotulo}) segue como a melhor opção em ${comp.ano} pelos tributos sobre consumo.`,
    r.splitCapitalGiro > 0 ? `Com o split payment, a empresa precisa de cerca de ${fmtBRL(r.splitCapitalGiro)} a mais de capital de giro (custo de ${fmtBRL(r.splitCustoAnual)} por ano).` : '',
  ].filter(Boolean)

  const recomendacoes: string[] = [
    r.delta > 0 ? `Rever a formação de preço: para manter a margem, o preço final de um item de custo R$ 100 vai de ${fmtBRL2(preco.hoje.precoFinal)} para ${fmtBRL2(preco.futuro.precoFinal)}.` : 'Aproveitar a redução de carga para ganhar competitividade ou recompor margem.',
    e.regime === 'simples' ? 'Decidir até setembro, para o ano seguinte, entre IBS/CBS dentro do DAS e o Simples Híbrido, olhando para quem são os clientes (B2B ou B2C).' : '',
    e.perfil !== 'b2c' && e.regime !== 'mei' ? 'Usar o crédito de CBS/IBS que o cliente empresa aproveita como argumento comercial e revisar contratos de longo prazo.' : '',
    (e.compras > 0 && e.pctFornecedoresCredito < 80) ? `Rever fornecedores: só ${fmtPct(e.pctFornecedoresCredito, 0)} das compras geram crédito integral; fornecedores fora do Simples ou no Simples Híbrido aumentam o crédito.` : '',
    r.splitCapitalGiro > 0 ? 'Planejar o capital de giro para a retenção do split payment (prazos de recebimento e linhas de crédito).' : '',
    (emp?.pendencias?.length ?? 0) > 0 ? `Enviar os documentos que faltam (${[...new Set(emp!.pendencias!.map((x) => x.documento))].join(', ')}) para trocar estimativas por números reais.` : '',
    'Acompanhar as alíquotas de referência definidas pelo Senado e atualizar esta simulação a cada mudança.',
  ].filter(Boolean)

  const h2 = (n: number, t: string) => (
    <h3 className="mb-3 flex items-baseline gap-3 border-b pb-1.5 text-base font-bold" style={{ color: cor2, borderColor: `${cor1}55` }}>
      <span className="text-sm tabular-nums" style={{ color: cor1 }}>{String(n).padStart(2, '0')}</span>
      {t}
    </h3>
  )
  const celula = 'border-b border-[#eef1f5] py-1.5 pr-2'

  return (
    <div className="container-cpl py-8">
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Relatório executivo</h1>
          <p className="text-sm text-suave">Escolha o cliente, o ano e o cenário. Depois, use “Salvar como PDF” na janela de impressão.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pro && <Link href="/conta?aba=marca" className="btn-secundario">Marca do relatório</Link>}
          <button type="button" className="btn-primario" onClick={() => window.print()}>Imprimir / salvar PDF</button>
        </div>
      </div>

      <SeletorRelatorio />

      <article className="relatorio print-page mx-auto max-w-[210mm] overflow-hidden rounded-xl bg-white text-[13px] leading-relaxed text-[#14202e] shadow-2xl">
        {/* Capa */}
        <header className="px-10 pb-8 pt-10 text-white" style={{ background: `linear-gradient(135deg, ${cor2}, ${cor2}e6 60%, ${cor1}cc)` }}>
          <div className="flex items-start justify-between gap-4">
            <div className="rounded-lg bg-white px-3 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo enviada pelo escritório */}
              <img src={marca.logoUrl || '/brand/cpl-logo.png'} alt={marca.nomeEscritorio} className="h-10 w-auto max-w-[200px] object-contain" />
            </div>
            <div className="text-right text-[11px] opacity-90">
              <p className="font-semibold">{marca.nomeEscritorio || perfil.organizacao}</p>
              <p>Emitido em {hoje}</p>
            </div>
          </div>
          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.25em] opacity-80">Diagnóstico da Reforma Tributária</p>
          <h2 className="mt-1 text-3xl font-bold leading-tight">{nomeEmpresa}</h2>
          <p className="mt-1 text-sm opacity-90">
            {emp ? `CNPJ ${mascaraDocumento(emp.cnpj)} · ` : ''}{cat.regime} · {cat.porte} · {cat.setor}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-3 text-[11px]">
            {[
              ['Ano em destaque', String(ano)],
              ['Cenário', CENARIOS[cenario].rotulo],
              ['Base legal', 'EC 132/2023 · LC 214/2025'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-white/10 px-3 py-2"><p className="opacity-75">{k}</p><p className="text-sm font-semibold">{v}</p></div>
            ))}
          </div>
        </header>

        <div className="space-y-8 px-10 py-8">
          {/* Indicadores */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ['Carga atual', fmtBRL(sim.cargaAtual.total), fmtPct(sim.cargaAtual.pct, 2)],
              [`Carga ${ano}`, fmtBRL(r.cargaTotal), fmtPct(r.cargaPct, 2)],
              ['Variação', `${r.delta >= 0 ? '+' : ''}${fmtBRL(r.delta)}`, `${variacaoPct >= 0 ? '+' : ''}${fmtPct(variacaoPct)}`],
              ['Faturamento líquido', fmtBRL(r.faturamentoLiquido), `hoje ${fmtBRL(sim.cargaAtual.faturamentoLiquido)}`],
              ['Margem estimada', fmtPct(r.novaMargemPct), `hoje ${fmtPct(e.margemAtualPct)}`],
            ].map(([t, val, d], k) => (
              <div key={t} className="rounded-lg border p-3" style={{ borderColor: k === 2 ? (r.delta > 0 ? '#f8717166' : '#4ade8066') : '#dfe5ec', borderTop: `3px solid ${k === 2 ? (r.delta > 0 ? '#dc2626' : '#16a34a') : cor1}` }}>
                <p className="text-[10px] uppercase tracking-wide text-[#5f6f82]">{t}</p>
                <p className="break-words text-[15px] font-bold leading-tight tabular-nums">{val}</p>
                <p className="text-[11px] text-[#5f6f82]">{d}</p>
              </div>
            ))}
          </section>

          <section className="break-inside-avoid">
            {h2(1, 'Sumário executivo')}
            <ul className="space-y-2">
              {conclusoes.map((c) => (
                <li key={c} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: cor1 }} />{c}</li>
              ))}
            </ul>
          </section>

          <section className="break-inside-avoid">
            {h2(2, 'Perfil do cliente')}
            <table className="w-full text-left">
              <tbody>
                {[
                  ['Regime tributário', cat.regime],
                  ['Porte', cat.porte],
                  ['Setor', cat.setor],
                  ['Perfil de venda', cat.perfil],
                  ['Faturamento anual', fmtBRL(e.faturamento)],
                  ['Compras com direito a crédito', `${fmtBRL(e.compras)} · ${fmtPct(e.pctFornecedoresCredito, 0)} de fornecedores que geram crédito`],
                  ['Tratamento na reforma', `${cat.tratamento.titulo} — ${cat.tratamento.texto}`],
                  ['Características', cat.marcadores.map((m) => m.texto).join(' · ')],
                ].map(([k, v]) => (
                  <tr key={k}><td className={`${celula} w-48 text-[#5f6f82]`}>{k}</td><td className={celula}>{v}</td></tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="break-inside-avoid">
            {h2(3, 'Evolução da carga na transição')}
            <div className="space-y-1.5">
              <Barra rotulo="Hoje" pct={sim.cargaAtual.pct} max={maxPct} cor="#9FB3C8" />
              {sim.anos.map((a) => (
                <Barra key={a.ano} rotulo={String(a.ano)} pct={a.cargaPct} max={maxPct} cor={cor1} destaque={a.ano === ano} />
              ))}
            </div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-[11px]">
              <thead>
                <tr className="text-[#5f6f82]">
                  {['Ano', 'CBS', 'IBS', 'Débito', 'Crédito', 'Tributos atuais', 'Carga total', 'Variação', 'Fat. líquido'].map((h) => (
                    <th key={h} className="border-b-2 py-1.5 pr-2 font-semibold" style={{ borderColor: cor1 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {sim.anos.map((a, k) => {
                  const c = a.componentes
                  return (
                    <tr key={a.ano} className={a.ano === ano ? 'font-semibold' : ''} style={{ background: a.ano === ano ? `${cor1}14` : k % 2 ? '#f8fafc' : undefined }}>
                      <td className={celula}>{a.ano}</td>
                      <td className={celula}>{fmtPct(a.aliquotas.cbs, 2)}</td>
                      <td className={celula}>{fmtPct(a.aliquotas.ibs, 2)}</td>
                      <td className={celula}>{fmtBRL(a.debito)}</td>
                      <td className={celula}>{fmtBRL(a.credito)}</td>
                      <td className={celula}>{fmtBRL(c.pisCofins + c.ipi + c.icms + c.iss + c.das)}</td>
                      <td className={celula}>{fmtBRL(a.cargaTotal)}</td>
                      <td className={celula} style={{ color: a.delta > 0 ? '#dc2626' : '#16a34a' }}>{fmtBRL(a.delta)}</td>
                      <td className={celula}>{fmtBRL(a.faturamentoLiquido)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </section>

          <section className="break-inside-avoid">
            {h2(4, `Comparação de regimes — ${comp.ano}`)}
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-[12px]">
              <thead>
                <tr className="text-[#5f6f82]">
                  {['Regime', 'Carga sobre consumo', '% do faturamento', 'Crédito aos clientes', ''].map((h) => (
                    <th key={h} className="border-b-2 py-1.5 pr-2 font-semibold" style={{ borderColor: cor1 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {comp.linhas.map((l) => (
                  <tr key={l.opcao} className={!l.elegivel ? 'text-[#9aa6b2]' : ''}>
                    <td className={celula}>{l.rotulo}{!l.elegivel && ` (não se enquadra: ${l.motivo})`}</td>
                    <td className={celula}>{fmtBRL(l.carga)}</td>
                    <td className={celula}>{fmtPct(l.cargaPct, 2)}</td>
                    <td className={celula}>{l.creditoCliente > 0 ? fmtBRL(l.creditoCliente) : '—'}</td>
                    <td className={`${celula} text-[10px] font-semibold uppercase`} style={{ color: cor1 }}>
                      {[l.atual ? 'Atual' : '', l.opcao === comp.melhor.opcao && l.elegivel ? 'Melhor' : ''].filter(Boolean).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <p className="mt-2 text-[11px] text-[#5f6f82]">Critério: {comp.criterio}. {comp.observacoes.join(' ')}</p>
          </section>

          <section className="break-inside-avoid">
            {h2(5, 'Preço e margem')}
            <div className="grid gap-4 sm:grid-cols-2">
              <table className="w-full text-left text-[12px]">
                <thead><tr className="text-[#5f6f82]"><th className="border-b-2 py-1.5" style={{ borderColor: cor1 }}>Item de custo R$ 100</th><th className="border-b-2 text-right" style={{ borderColor: cor1 }}>Hoje</th><th className="border-b-2 text-right" style={{ borderColor: cor1 }}>{ano}</th></tr></thead>
                <tbody className="tabular-nums">
                  {[
                    ['Tributos por dentro', preco.hoje.porDentro, preco.futuro.porDentro],
                    ['CBS + IBS por fora', preco.hoje.cbs + preco.hoje.ibs, preco.futuro.cbs + preco.futuro.ibs],
                    ['Preço final ao cliente', preco.hoje.precoFinal, preco.futuro.precoFinal],
                    ...(e.perfil !== 'b2c' ? [['Custo efetivo para o cliente empresa', preco.hoje.custoClienteB2B, preco.futuro.custoClienteB2B] as [string, number, number]] : []),
                  ].map(([k, a, b]) => (
                    <tr key={k as string}><td className={celula}>{k}</td><td className={`${celula} text-right`}>{fmtBRL2(a as number)}</td><td className={`${celula} text-right font-semibold`}>{fmtBRL2(b as number)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-2 text-[12px]">
                <p><strong>Margem:</strong> de {fmtPct(e.margemAtualPct)} hoje para {fmtPct(r.novaMargemPct)} em {ano}, com {fmtPct(e.pctRepasse, 0)} do aumento de carga repassado ao preço.</p>
                <p><strong>Repasse:</strong> {r.receitaRepasse > 0 ? `${fmtBRL(r.receitaRepasse)} por ano voltam pelo preço` : 'sem repasse necessário'}; {r.impactoMargem < 0 ? `${fmtBRL(-r.impactoMargem)} ficam com a empresa.` : `${fmtBRL(r.impactoMargem)} viram margem.`}</p>
                <p className="text-[11px] text-[#5f6f82]">Exemplo com despesas variáveis de 15% e margem de 10% sobre o preço sem CBS/IBS.</p>
              </div>
            </div>
          </section>

          <section className="break-inside-avoid">
            {h2(6, 'Fluxo de caixa (split payment)')}
            {r.splitCapitalGiro > 0 ? (
              <p>
                A partir de 2027 a CBS e o IBS são separados no momento do pagamento. Com prazo médio de {e.prazoMedioDias} dias, a empresa deixa de ter cerca de{' '}
                <strong>{fmtBRL(r.splitCapitalGiro)}</strong> em caixa, o que custa aproximadamente <strong>{fmtBRL(r.splitCustoAnual)}</strong> por ano a{' '}
                {fmtPct(e.custoCapitalPct, 0)} ao ano.
              </p>
            ) : (
              <p className="text-[#5f6f82]">Sem efeito relevante neste ano ou regime (o split payment afeta CBS/IBS apurados no regime regular, a partir de 2027).</p>
            )}
          </section>

          <section className="break-inside-avoid">
            {h2(7, 'Pontos de atenção e próximos passos')}
            {sim.alertas.length > 0 && (
              <ul className="mb-3 space-y-1.5">
                {sim.alertas.map((a) => (
                  <li key={a.titulo} className="rounded-md border-l-4 bg-[#fff8eb] px-3 py-1.5" style={{ borderColor: a.tipo === 'critico' ? '#dc2626' : '#f59e0b' }}>
                    <strong>{a.titulo}:</strong> {a.texto}
                  </li>
                ))}
              </ul>
            )}
            <ol className="list-decimal space-y-1.5 pl-5">
              {recomendacoes.map((x) => <li key={x}>{x}</li>)}
            </ol>
          </section>

          <section className="break-inside-avoid text-[11px] text-[#5f6f82]">
            {h2(8, 'Premissas e metodologia')}
            <p>
              CBS de referência {fmtPct(p.cbsRef)} e IBS de referência {fmtPct(p.ibsRef)} (referência combinada {fmtPct(p.tetoCombinado)}), com o cronograma
              da EC 132/2023 e da LC 214/2025: 2026 como ano de teste; 2027–2028 com CBS e IBS de 0,1%; redução de ICMS e ISS de 2029 a 2032; modelo pleno em 2033.
              Base de CBS/IBS sem o ICMS e o ISS remanescentes. Compras elegíveis {fmtBRL(e.compras)}; perdas de crédito {fmtPct(e.perdaCreditoPct, 0)}; repasse{' '}
              {fmtPct(e.pctRepasse, 0)}{e.reducaoMedia !== undefined ? `; redução média de ${fmtPct(e.reducaoMedia)} pelos produtos das notas fiscais` : ''}. Cenário:{' '}
              {CENARIOS[cenario].rotulo}. Inclui o Decreto nº 13.194/2026 (Simples Híbrido). Não inclui IRPJ, CSLL nem encargos sobre a folha. Valores estimados para
              apoio à decisão; não substituem parecer técnico.
            </p>
          </section>

          <section className="grid grid-cols-2 gap-10 pt-6 text-[11px] text-[#5f6f82] break-inside-avoid">
            <div><div className="border-t border-[#14202e] pt-1">Responsável técnico · CRC</div></div>
            <div><div className="border-t border-[#14202e] pt-1">Ciente do cliente · data</div></div>
          </section>
        </div>

        <footer className="flex items-center justify-between gap-4 border-t px-10 py-3 text-[10px] text-[#5f6f82]" style={{ borderColor: cor1 }}>
          <span>{marca.rodape}</span>
          <span className="shrink-0">{pro ? marca.nomeEscritorio : `Plano ${PLANOS[tier].nome} · relatório com marca CPL`}</span>
        </footer>
      </article>
    </div>
  )
}

function Barra({ rotulo, pct, max, cor, destaque }: { rotulo: string; pct: number; max: number; cor: string; destaque?: boolean }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={`w-10 ${destaque ? 'font-bold' : ''}`}>{rotulo}</span>
      <span className="h-3.5 flex-1 rounded bg-[#eef1f5]">
        <span className="block h-full rounded" style={{ width: `${(pct / max) * 100}%`, background: cor, opacity: destaque ? 1 : 0.8 }} />
      </span>
      <span className={`w-14 text-right tabular-nums ${destaque ? 'font-bold' : ''}`}>{fmtPct(pct, 2)}</span>
    </div>
  )
}

/** Barra de escolha do relatório: cliente da carteira (PRO), ano e cenário. */
function SeletorRelatorio() {
  const { empresas, empresaId, nomeEmpresa, selecionarEmpresa, ano, cenario, atualizar, tier } = useApp()
  const pro = tier === 'pro'
  const ordenadas = useMemo(() => [...empresas].sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR')), [empresas])
  return (
    <section className="card no-print mb-6" aria-label="Opções do relatório">
      <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <label htmlFor="rel-cliente" className="rotulo">{pro ? 'Cliente' : 'Empresa'}</label>
          {pro && ordenadas.length > 0 ? (
            <select id="rel-cliente" className="campo" value={empresaId ?? ''} onChange={(e) => selecionarEmpresa(e.target.value || null)}>
              <option value="">{empresaId ? 'Simulação livre (sem cliente)' : `Simulação atual — ${nomeEmpresa}`}</option>
              <OpcoesClientes empresas={ordenadas} comCnpj />
            </select>
          ) : (
            <p id="rel-cliente" className="campo text-suave">{nomeEmpresa}</p>
          )}
          {pro && ordenadas.length === 0 && (
            <p className="mt-1 text-xs text-suave">
              Nenhum cliente na carteira. <Link href="/carteira" className="text-teal hover:underline">Importe ou cadastre clientes</Link>.
            </p>
          )}
        </div>
        <div>
          <label htmlFor="rel-ano" className="rotulo">Ano em destaque</label>
          <select id="rel-ano" className="campo" value={ano} onChange={(e) => atualizar({ ano: Number(e.target.value) as Ano })}>
            {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="rel-cenario" className="rotulo">Cenário</label>
          <select id="rel-cenario" className="campo" value={cenario} onChange={(e) => atualizar({ cenario: e.target.value as CenarioId })}>
            {(Object.keys(CENARIOS) as CenarioId[]).map((c) => <option key={c} value={c}>{CENARIOS[c].rotulo}</option>)}
          </select>
        </div>
      </div>
    </section>
  )
}
