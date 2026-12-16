'use client'
import Link from 'next/link'
import { useMemo } from 'react'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { PLANOS, temAcesso } from '@/lib/plans'
import { BRANDING_CPL, useApp, type Branding } from '@/lib/store'
import { ANOS, CENARIOS, PERFIS, REGIMES, SETORES, aplicarCenario, fmtBRL, fmtPct, simular, type Ano, type CenarioId } from '@/lib/taxEngine'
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
  const { entrada, params, cenario, ano, nomeEmpresa, branding, tier } = useApp()
  const pro = temAcesso(tier, 'pro')
  const marca: Branding = pro ? branding : BRANDING_CPL
  const { e, p } = useMemo(() => aplicarCenario(entrada, params, CENARIOS[cenario].ajuste), [entrada, params, cenario])
  const sim = useMemo(() => simular(e, p), [e, p])
  const r = sim.anos.find((x) => x.ano === ano)!
  const maxPct = Math.max(...sim.anos.map((a) => a.cargaPct), sim.cargaAtual.pct, 1)
  const hoje = new Date().toLocaleDateString('pt-BR')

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

      <article
        className="print-page mx-auto max-w-[210mm] rounded-xl bg-white p-8 text-[#14202e] shadow-2xl sm:p-10"
        style={{ ['--rel-primaria' as string]: marca.corPrimaria, ['--rel-secundaria' as string]: marca.corSecundaria }}
      >
        <header className="flex items-center justify-between gap-4 border-b-4 pb-4" style={{ borderColor: marca.corPrimaria }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo pode vir de URL externa do cliente */}
          <img
            src={marca.logoUrl || '/brand/cpl-logo.png'}
            alt={marca.nomeEscritorio}
            className="h-14 w-auto max-w-[240px] rounded object-contain"
          />
          <div className="text-right text-xs text-[#4b5b6e]">
            <p className="font-semibold" style={{ color: marca.corSecundaria }}>{marca.nomeEscritorio}</p>
            <p>Emitido em {hoje}</p>
          </div>
        </header>

        <h2 className="mt-6 text-2xl font-bold" style={{ color: marca.corSecundaria }}>Resumo executivo — Reforma Tributária</h2>
        <p className="mt-1 text-sm text-[#4b5b6e]">
          {nomeEmpresa} · {REGIMES[e.regime]} · {SETORES[e.setor].rotulo} · {PERFIS[e.perfil]} · faturamento {fmtBRL(e.faturamento)}/ano
        </p>

        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['Carga atual', fmtBRL(sim.cargaAtual.total), fmtPct(sim.cargaAtual.pct, 2)],
            [`Carga ${ano}`, fmtBRL(r.cargaTotal), fmtPct(r.cargaPct, 2)],
            ['Variação', fmtBRL(r.delta), sim.cargaAtual.total ? fmtPct((r.delta / sim.cargaAtual.total) * 100) : '—'],
            ['Faturamento líquido', fmtBRL(r.faturamentoLiquido), `hoje ${fmtBRL(sim.cargaAtual.faturamentoLiquido)}`],
            ['Margem estimada', fmtPct(r.novaMargemPct), `hoje ${fmtPct(e.margemAtualPct)}`],
          ].map(([t, val, d]) => (
            <div key={t} className="rounded-lg border border-[#dfe5ec] p-3">
              <p className="text-[11px] uppercase tracking-wide text-[#5f6f82]">{t}</p>
              <p className="text-lg font-bold">{val}</p>
              <p className="text-xs text-[#5f6f82]">{d}</p>
            </div>
          ))}
        </section>

        <section className="mt-6">
          <h3 className="font-semibold" style={{ color: marca.corSecundaria }}>Carga sobre consumo (% do faturamento)</h3>
          <div className="mt-3 space-y-1.5">
            <Barra rotulo="Hoje" pct={sim.cargaAtual.pct} max={maxPct} cor="#9FB3C8" />
            {sim.anos.map((a) => (
              <Barra key={a.ano} rotulo={String(a.ano)} pct={a.cargaPct} max={maxPct} cor={marca.corPrimaria} destaque={a.ano === ano} />
            ))}
          </div>
        </section>

        <section className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#5f6f82]">
                {['Ano', 'CBS', 'IBS', 'Débito', 'Crédito', 'Tributos remanescentes', 'Carga total', 'Variação', 'Fat. líquido'].map((h) => (
                  <th key={h} className="border-b border-[#dfe5ec] py-1.5 pr-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {sim.anos.map((a) => {
                const c = a.componentes
                return (
                  <tr key={a.ano} className={a.ano === ano ? 'font-semibold' : ''}>
                    <td className="border-b border-[#eef1f5] py-1.5 pr-2">{a.ano}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtPct(a.aliquotas.cbs, 2)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtPct(a.aliquotas.ibs, 2)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(a.debito)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(a.credito)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(c.pisCofins + c.ipi + c.icms + c.iss + c.das)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(a.cargaTotal)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(a.delta)}</td>
                    <td className="border-b border-[#eef1f5] pr-2">{fmtBRL(a.faturamentoLiquido)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>

        {sim.alertas.length > 0 && (
          <section className="mt-6">
            <h3 className="font-semibold" style={{ color: marca.corSecundaria }}>Pontos de atenção</h3>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
              {sim.alertas.map((a) => <li key={a.titulo}><strong>{a.titulo}:</strong> {a.texto}</li>)}
            </ul>
          </section>
        )}

        <section className="mt-6 text-xs text-[#5f6f82]">
          <h3 className="mb-1 font-semibold text-[#14202e]">Premissas</h3>
          <p>
            CBS de referência {fmtPct(p.cbsRef)}, IBS de referência {fmtPct(p.ibsRef)} (referência combinada {fmtPct(p.tetoCombinado)}).
            Compras elegíveis {fmtBRL(e.compras)}; fornecedores com crédito {fmtPct(e.pctFornecedoresCredito, 0)}; perdas {fmtPct(e.perdaCreditoPct, 0)};
            repasse {fmtPct(e.pctRepasse, 0)}. Cenário: {CENARIOS[cenario].rotulo}. Base legal: EC 132/2023, LC 214/2025 e Decreto nº 13.194/2026.
            Valores estimados para apoio à decisão; não incluem IRPJ/CSLL nem encargos sobre folha.
          </p>
        </section>

        <footer className="mt-8 border-t pt-3 text-[11px] text-[#5f6f82]" style={{ borderColor: marca.corPrimaria }}>
          {marca.rodape}
          {!pro && <span className="block">Plano {PLANOS[tier].nome} · relatório com marca CPL.</span>}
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
              {ordenadas.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.razaoSocial} · {mascaraDocumento(emp.cnpj)}
                </option>
              ))}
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
