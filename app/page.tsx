import Link from 'next/link'
import { AreaPublica } from '@/components/AreaPublica'
import { Informativos } from '@/components/home/Informativos'
import { PricingTable } from '@/components/PricingTable'

const CRONOGRAMA = [
  { ano: '2026', titulo: 'Ano de teste', texto: 'CBS 0,9% e IBS 0,1% destacados e compensáveis. Tributos atuais mantidos.' },
  { ano: '2027–2028', titulo: 'CBS entra em vigor', texto: 'PIS e Cofins extintos, IPI zerado (exceto ZFM), IBS 0,1%, ICMS e ISS integrais.' },
  { ano: '2029–2032', titulo: 'Transição', texto: 'ICMS e ISS caem para 90%, 80%, 70% e 60%; o IBS avança na mesma medida.' },
  { ano: '2033', titulo: 'Modelo pleno', texto: 'ICMS e ISS extintos. CBS e IBS cobrados integralmente.' },
]

const PUBLICOS = [
  {
    titulo: 'Para empresas, MEIs e PMEs',
    itens: ['Diagnóstico da carga 2026–2033', 'Créditos de entrada e perdas na cadeia', 'Margem, repasse de preço e markup', 'Impacto do split payment no caixa'],
  },
  {
    titulo: 'Para escritórios, consultorias e quem tem mais de um CNPJ',
    itens: ['Todas as empresas do grupo ou da carteira em um só painel, com alertas', 'Importação de documentos (PDF, escaneados) e notas fiscais', 'Simples Híbrido com alerta do Decreto nº 13.194/2026', 'Relatórios com a sua marca (white-label)'],
  },
]

// Depoimentos reais (com autorização por escrito). Enquanto a lista estiver vazia, a seção não aparece.
// Exemplo: { texto: '...', autor: 'Nome', cargo: 'Cargo, Empresa' }
const DEPOIMENTOS: { texto: string; autor: string; cargo: string }[] = []

const RECURSOS = [
  { titulo: 'Lê os documentos por você', texto: 'DRE, Extrato do Simples, declaração do MEI e balancete em PDF — inclusive escaneados ou fotos — e as notas fiscais em XML.', icone: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6' },
  { titulo: 'Carteira com alertas', texto: 'Mostra quais clientes vão pagar mais, quanto o preço precisa subir e quem precisa decidir o Simples até setembro.', icone: 'M12 3l9 16H3zM12 10v4M12 17h.01' },
  { titulo: 'Qual regime vale mais', texto: 'Compara Simples no DAS, Simples Híbrido, Lucro Presumido e Lucro Real com a mesma empresa, ano a ano.', icone: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6' },
  { titulo: 'Preço final com todos os tributos', texto: 'Formação de preço com CBS e IBS por fora, ICMS/ISS por dentro, e o custo real para o cliente empresa depois do crédito.', icone: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { titulo: 'Tratamento por produto', texto: 'Pelos NCM das notas, identifica cesta básica, alíquotas reduzidas e Imposto Seletivo, e calcula a redução média do cliente.', icone: 'M20 7l-8-4-8 4 8 4zM4 7v10l8 4 8-4V7M12 11v10' },
  { titulo: 'Relatório com a sua marca', texto: 'Diagnóstico pronto para entregar ao cliente, com sumário executivo, comparação de regimes e próximos passos.', icone: 'M6 2h9l5 5v15H6zM9 13h6M9 17h4' },
]

const PASSOS = [
  { titulo: 'Envie os documentos', texto: 'Arraste um ZIP com os documentos de cada cliente e as notas fiscais. O sistema lê, organiza e mostra o que falta.' },
  { titulo: 'Veja o impacto ano a ano', texto: 'Carga, créditos, margem, preço e caixa de 2026 a 2033, por cliente e na carteira inteira.' },
  { titulo: 'Oriente a decisão', texto: 'Compare regimes, revise preços e entregue o relatório com a sua marca. Tudo atualizado a cada nota enviada.' },
]

/** Prévia do resultado no topo da página (valores ilustrativos de uma empresa fictícia). */
function PreviaResultado() {
  const barras = [
    ['Hoje', 7.0], ['2026', 7.0], ['2027', 13.1], ['2029', 13.9], ['2031', 15.7], ['2033', 21.8],
  ] as const
  return (
    <div className="card relative hidden lg:block" aria-hidden="true">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Exemplo de resultado</p>
        <span className="chip border-borda">Empresa fictícia · Simples Híbrido</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-painel-2 p-3"><p className="text-xs text-suave">Carga hoje</p><p className="text-lg font-bold">7,0%</p></div>
        <div className="rounded-xl bg-painel-2 p-3"><p className="text-xs text-suave">Carga 2033</p><p className="text-lg font-bold">21,8%</p></div>
        <div className="rounded-xl border border-alerta/50 p-3"><p className="text-xs text-suave">Preço precisa subir</p><p className="text-lg font-bold text-alerta">+18,9%</p></div>
      </div>
      <div className="mt-4 space-y-1.5">
        {barras.map(([a, v]) => (
          <div key={a} className="flex items-center gap-2 text-xs">
            <span className="w-10 text-suave">{a}</span>
            <span className="h-2.5 flex-1 rounded-full bg-painel-2"><span className="block h-full rounded-full bg-teal" style={{ width: `${(v / 22) * 100}%`, opacity: a === 'Hoje' ? 0.5 : 1 }} /></span>
            <span className="w-12 text-right tabular-nums">{v.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%</span>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-xl border border-teal/40 bg-teal/5 p-3 text-xs">
        <strong className="text-teal">Recomendação:</strong> clientes empresas aproveitam o crédito integral no Híbrido. Revisar preço e decidir até setembro.
      </p>
    </div>
  )
}

export default function Home() {
  return (
    <AreaPublica>
      <section className="relative overflow-hidden border-b border-borda">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full border-[56px] border-teal/10" />
        <div className="container-cpl grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="chip border-teal/40 text-teal">EC 132/2023 · LC 214/2025 · Decreto nº 13.194/2026</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Saiba quanto a Reforma Tributária vai pesar na sua empresa — <span className="text-teal">ano a ano</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-suave">
              Simule CBS, IBS e Imposto Seletivo de 2026 a 2033, calcule créditos, margem e caixa, e compare cenários antes de decidir preço e regime.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/checkout?plano=pro&ciclo=mensal" className="btn-primario px-6 py-3 text-base">Testar 7 dias grátis</Link>
              <Link href="/simulador" className="btn-secundario px-6 py-3 text-base">Ver a demonstração</Link>
            </div>
            <p className="mt-4 text-xs text-suave">Sem cartão. Com os dados reais da sua empresa ou dos seus clientes. Cancele quando quiser.</p>
          </div>
          <PreviaResultado />
        </div>
      </section>

      <section className="container-cpl py-16" aria-labelledby="titulo-publicos">
        <h2 id="titulo-publicos" className="titulo-secao">Uma plataforma, dois públicos</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {PUBLICOS.map((p) => (
            <article key={p.titulo} className="card">
              <h3 className="text-lg font-bold">{p.titulo}</h3>
              <ul className="mt-4 space-y-2 text-sm">
                {p.itens.map((i) => (
                  <li key={i} className="flex gap-2"><span aria-hidden="true" className="text-teal">●</span>{i}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-borda bg-painel/40 py-16" aria-labelledby="titulo-recursos">
        <div className="container-cpl">
          <h2 id="titulo-recursos" className="titulo-secao">O que o sistema faz por você</h2>
          <p className="mt-2 max-w-2xl text-suave">Tudo o que um contador precisa para orientar o cliente na transição, com os números reais de cada empresa.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RECURSOS.map((r) => (
              <article key={r.titulo} className="card">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/15 text-teal">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={r.icone} /></svg>
                </span>
                <h3 className="mt-3 font-bold">{r.titulo}</h3>
                <p className="mt-1 text-sm text-suave">{r.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container-cpl py-16" aria-labelledby="titulo-como">
        <h2 id="titulo-como" className="titulo-secao">Como funciona</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="card">
              <span className="text-3xl font-extrabold text-teal">{i + 1}</span>
              <h3 className="mt-2 font-bold">{p.titulo}</h3>
              <p className="mt-1 text-sm text-suave">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-borda bg-painel/40 py-16" aria-labelledby="titulo-cronograma">
        <div className="container-cpl">
          <h2 id="titulo-cronograma" className="titulo-secao">O cronograma que o simulador segue</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {CRONOGRAMA.map((c) => (
              <li key={c.ano} className="card">
                <p className="text-sm font-bold text-teal">{c.ano}</p>
                <h3 className="mt-1 font-semibold">{c.titulo}</h3>
                <p className="mt-2 text-sm text-suave">{c.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Informativos />

      {DEPOIMENTOS.length > 0 && (
        <section className="container-cpl py-16" aria-labelledby="titulo-prova">
          <h2 id="titulo-prova" className="titulo-secao">Quem já usa</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {DEPOIMENTOS.map((d) => (
              <figure key={d.autor} className="card">
                <blockquote className="text-suave">“{d.texto}”</blockquote>
                <figcaption className="mt-3 text-sm"><strong>{d.autor}</strong> · {d.cargo}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section id="planos" className="container-cpl scroll-mt-20 py-16" aria-labelledby="titulo-planos">
        <h2 id="titulo-planos" className="titulo-secao text-center">Planos</h2>
        <p className="mx-auto mb-8 mt-2 max-w-xl text-center text-suave">Mensal ou anual, com 5% de desconto no plano anual.</p>
        <PricingTable />
      </section>

      <section className="container-cpl pb-4">
        <div className="card flex flex-col items-start justify-between gap-4 border-teal/40 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold">Comece hoje com os seus dados</h2>
            <p className="text-sm text-suave">7 dias grátis, sem cartão. Ou veja antes a demonstração com empresas fictícias.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/checkout?plano=pro&ciclo=mensal" className="btn-primario px-6 py-3">Testar 7 dias grátis</Link>
            <Link href="/simulador" className="btn-secundario px-6 py-3">Ver a demonstração</Link>
          </div>
        </div>
      </section>
    </AreaPublica>
  )
}
