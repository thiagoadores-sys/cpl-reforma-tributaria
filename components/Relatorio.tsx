'use client'
import { useMemo, useState } from 'react'
import { Bloqueado } from '@/components/Bloqueado'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { PLANOS, temAcesso } from '@/lib/plans'
import { BRANDING_CPL, useApp, type Branding } from '@/lib/store'
import { CENARIOS, PERFIS, REGIMES, SETORES, aplicarCenario, fmtBRL, fmtPct, simular } from '@/lib/taxEngine'

export function Relatorio() {
  const { assinante, pronto } = useApp()
  if (!pronto) return null
  if (!assinante) {
    return <SomenteAssinantes titulo="Relatório executivo" descricao="O relatório em PDF é gerado com os dados da sua empresa, na área do assinante." />
  }
  return <RelatorioAssinante />
}

function RelatorioAssinante() {
  const { entrada, params, cenario, ano, nomeEmpresa, branding, tier, atualizarBranding, pronto } = useApp()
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
          <p className="text-sm text-suave">Use “Salvar como PDF” na janela de impressão. Ano {ano}, cenário {CENARIOS[cenario].rotulo}.</p>
        </div>
        <button type="button" className="btn-primario" onClick={() => window.print()}>Imprimir / salvar PDF</button>
      </div>

      <div className="no-print mb-6">
        <Bloqueado minimo="pro" titulo="Relatórios com a marca do seu escritório">
          <EditorBranding key={pronto ? 'carregado' : 'inicial'} inicial={branding} salvar={atualizarBranding} />
        </Bloqueado>
      </div>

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

function EditorBranding({ inicial, salvar }: { inicial: Branding; salvar: (b: Branding) => Promise<void> }) {
  const [b, setB] = useState(inicial)
  const [msg, setMsg] = useState('')
  const urlOk = !b.logoUrl || /^https:\/\//i.test(b.logoUrl) || b.logoUrl.startsWith('/')
  const hexOk = (v: string) => /^#[0-9a-f]{6}$/i.test(v)
  const ok = urlOk && hexOk(b.corPrimaria) && hexOk(b.corSecundaria) && b.rodape.length <= 300

  return (
    <section className="card" aria-labelledby="t-branding">
      <h2 id="t-branding" className="font-bold">White-label</h2>
      <p className="mb-4 text-sm text-suave">Logo, cores e rodapé aplicados aos relatórios do seu escritório.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="b-nome" className="rotulo">Nome do escritório</label>
          <input id="b-nome" className="campo" value={b.nomeEscritorio} onChange={(e) => setB({ ...b, nomeEscritorio: e.target.value })} />
        </div>
        <div>
          <label htmlFor="b-logo" className="rotulo">URL do logo (https://)</label>
          <input id="b-logo" className={`campo ${urlOk ? '' : 'campo-erro'}`} placeholder="https://…/logo.png" value={b.logoUrl} onChange={(e) => setB({ ...b, logoUrl: e.target.value.trim() })} />
          {!urlOk && <p className="msg-erro">Use um endereço https://</p>}
        </div>
        {(['corPrimaria', 'corSecundaria'] as const).map((k) => (
          <div key={k}>
            <label htmlFor={`b-${k}`} className="rotulo">{k === 'corPrimaria' ? 'Cor primária (destaques)' : 'Cor secundária (títulos)'}</label>
            <div className="flex gap-2">
              <input type="color" aria-label={`Seletor ${k}`} className="h-10 w-12 rounded-lg border border-borda bg-fundo" value={hexOk(b[k]) ? b[k] : '#000000'} onChange={(e) => setB({ ...b, [k]: e.target.value })} />
              <input id={`b-${k}`} className={`campo ${hexOk(b[k]) ? '' : 'campo-erro'}`} value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} />
            </div>
          </div>
        ))}
        <div className="md:col-span-2">
          <label htmlFor="b-rodape" className="rotulo">Rodapé do relatório ({b.rodape.length}/300)</label>
          <textarea id="b-rodape" rows={2} className="campo" maxLength={300} value={b.rodape} onChange={(e) => setB({ ...b, rodape: e.target.value })} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-primario"
          disabled={!ok}
          onClick={async () => {
            try {
              await salvar(b)
              setMsg('Marca aplicada ao relatório.')
            } catch (err) {
              setMsg(`Erro: ${(err as Error).message}`)
            }
          }}
        >
          Aplicar marca
        </button>
        <button type="button" className="btn-fantasma" onClick={() => setB(BRANDING_CPL)}>Voltar à marca CPL</button>
        <p aria-live="polite" className="text-sm text-teal">{msg}</p>
      </div>
    </section>
  )
}
