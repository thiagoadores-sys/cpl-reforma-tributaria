'use client'
import { useApp } from '@/lib/store'
import { ITENS_COMO_CALCULAMOS, brl, linhasAnuais, type EntradaRenda, type ResultadoRenda } from '@/lib/rendaPF'

const RELACAO: Record<EntradaRenda['relacao'], string> = {
  socio: 'Sócio da empresa',
  empregado: 'Contratação (emprego)',
  autonomo: 'Autônomo (serviço eventual)',
  empresa: 'Empresa própria (PJ/MEI)',
}
const REGIME: Record<EntradaRenda['regimePagador'], string> = {
  'nao-sei': 'Não informado',
  simples: 'Simples Nacional',
  presumido: 'Lucro Presumido',
  real: 'Lucro Real',
}
const ENQ = { indicada: 'Se enquadra', possivel: 'Possível', 'exige-mudanca': 'Exige mudança', 'nao-cabe': 'Não cabe' }

/** Versão para impressão/PDF: fundo branco, só aparece ao imprimir. Usa a marca do escritório no PRO. */
export function RelatorioRendaImpresso({ e, r, titulo, cliente }: { e: EntradaRenda; r: ResultadoRenda; titulo: string; cliente?: string }) {
  const { branding, tier } = useApp()
  const marca = tier === 'pro' ? branding : null
  const cor = marca?.corPrimaria || '#0B2545'
  const hoje = new Date().toLocaleDateString('pt-BR')
  const premissas: [string, string][] = [
    ['Valor bruto', `${brl(e.valor)} ${e.recorrente ? 'por mês' : '(pagamento único)'}`],
    ['Relação com quem paga', RELACAO[e.relacao]],
    ...(e.relacao === 'socio'
      ? ([
          ['Participação no capital', `${e.participacao.toLocaleString('pt-BR')}%`],
          ['Trabalha na empresa', e.trabalha === 'sim' ? 'Sim' : e.trabalha === 'nao' ? 'Não' : 'Ainda não sabe'],
          ['Lucros de até 2025 (transição)', e.lucrosAte2025 ? 'Sim' : 'Não'],
        ] as [string, string][])
      : []),
    ['Emite nota fiscal', e.emiteNota ? 'Sim' : 'Não'],
    ['Regime da empresa que paga', REGIME[e.regimePagador]],
    ['Dependentes', String(e.dependentes)],
    ...(e.pensaoMes ? ([['Pensão alimentícia', `${brl(e.pensaoMes)}/mês`]] as [string, string][]) : []),
    ...(e.pgblMes ? ([['PGBL', `${brl(e.pgblMes)}/mês`]] as [string, string][]) : []),
    ...(e.medicasAno ? ([['Despesas médicas', `${brl(e.medicasAno)}/ano`]] as [string, string][]) : []),
    ...(e.educacaoAno ? ([['Despesas com educação', `${brl(e.educacaoAno)}/ano`]] as [string, string][]) : []),
    ...(e.issRpa ? ([['ISS do autônomo', `${e.issRpa.toLocaleString('pt-BR')}%`]] as [string, string][]) : []),
  ]
  const ind = r.indicada

  return (
    <article className="renda-impressa hidden print:block" aria-hidden="true">
      <header className="flex items-start justify-between gap-6 border-b-2 pb-3" style={{ borderColor: cor }}>
        <div>
          <p className="text-xs uppercase tracking-widest" style={{ color: cor }}>Quanto vou receber? · Simulação de renda</p>
          <h1 className="mt-1 text-2xl font-bold">{titulo || `Proposta de ${brl(e.valor)}`}</h1>
          <p className="text-sm">{cliente ? `Cliente: ${cliente} · ` : ''}Emitido em {hoje} · Regras de 2026</p>
        </div>
        <div className="text-right text-sm">
          {marca?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={marca.logoUrl} alt="" className="ml-auto max-h-12 max-w-40 object-contain" />
          ) : null}
          <p className="font-semibold">{marca?.nomeEscritorio || 'CPL Soluções Empresariais'}</p>
        </div>
      </header>

      <section className="mt-4">
        <h2 className="text-base font-bold" style={{ color: cor }}>Premissas informadas</h2>
        <table className="mt-1 w-full text-sm">
          <tbody>
            {premissas.map(([k, v]) => (
              <tr key={k} className="border-b"><td className="py-1 pr-4 text-gray-600">{k}</td><td className="py-1 text-right">{v}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      {ind && (
        <section className="mt-4 rounded border-2 p-3" style={{ borderColor: cor }}>
          <p className="text-xs uppercase tracking-wide" style={{ color: cor }}>Categoria indicada</p>
          <p className="text-lg font-bold">{ind.nome}</p>
          <p className="text-sm">{ind.motivo}</p>
          <p className="mt-1 text-sm">
            Líquido {e.recorrente ? 'por mês' : ''}: <strong>{brl(ind.liquido)}</strong> · Líquido no ano: <strong>{brl(ind.anual.liquido)}</strong>
          </p>
        </section>
      )}

      <section className="mt-4">
        <h2 className="text-base font-bold" style={{ color: cor }}>Comparação das formas de receber</h2>
        <table className="mt-1 w-full text-sm">
          <thead>
            <tr className="border-b-2 text-left">
              <th className="py-1">Forma</th>
              <th className="py-1">Enquadramento</th>
              <th className="py-1 text-right">{e.recorrente ? 'Líquido/mês' : 'Líquido'}</th>
              <th className="py-1 text-right">Líquido no ano</th>
              <th className="py-1 text-right">Custo p/ quem paga</th>
            </tr>
          </thead>
          <tbody>
            {r.formas.map((f) => (
              <tr key={f.id} className="border-b">
                <td className="py-1">{f.nome}</td>
                <td className="py-1">{ENQ[f.enquadramento]}</td>
                <td className="py-1 text-right tabular-nums">{brl(f.liquido)}</td>
                <td className="py-1 text-right tabular-nums">{brl(f.anual.liquido)}</td>
                <td className="py-1 text-right tabular-nums">{brl(f.custoPagador)}{f.custoEstimado ? '*' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-gray-600">* estimativa.</p>
      </section>

      {ind && (
        <section className="mt-4 break-inside-avoid">
          <h2 className="text-base font-bold" style={{ color: cor }}>Conta do ano · {ind.nome}</h2>
          <table className="mt-1 w-full text-sm">
            <tbody>
              {[...ind.descontos.map((d) => ({ rotulo: `${d.rotulo} (por mês)`, valor: d.valor })), ...linhasAnuais(ind)].map((x) => (
                <tr key={x.rotulo} className="border-b"><td className="py-1">{x.rotulo}</td><td className={`py-1 text-right tabular-nums ${'forte' in x && x.forte ? 'font-bold' : ''}`}>{brl(x.valor)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="mt-4 break-inside-avoid">
        <h2 className="text-base font-bold" style={{ color: cor }}>Pontos de atenção</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {r.alertas.map((a) => <li key={a.texto}>{a.texto}</li>)}
        </ul>
      </section>

      <section className="mt-4 break-inside-avoid">
        <h2 className="text-base font-bold" style={{ color: cor }}>Como calculamos</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
          {ITENS_COMO_CALCULAMOS.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>

      <footer className="mt-6 border-t pt-2 text-xs text-gray-600">
        Simulação para orientação, com as regras vigentes em 2026. Não substitui a análise do contador ou do advogado, que deve confirmar a forma de
        pagamento e os documentos antes da aceitação da proposta.{marca?.rodape ? ` ${marca.rodape}` : ''}
      </footer>
    </article>
  )
}
