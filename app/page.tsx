import Image from 'next/image'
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
    titulo: 'Para escritórios contábeis e consultorias',
    itens: ['Carteira multi-CNPJ com busca e filtros', 'Importação em lote pela Planilha Base', 'Simples Híbrido com alerta do Decreto nº 13.194/2026', 'Relatórios com a sua marca (white-label)'],
  },
]

// Depoimentos reais (com autorização por escrito). Enquanto a lista estiver vazia, a seção não aparece.
// Exemplo: { texto: '...', autor: 'Nome', cargo: 'Cargo, Empresa' }
const DEPOIMENTOS: { texto: string; autor: string; cargo: string }[] = []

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
              <Link href="/simulador" className="btn-primario px-6 py-3 text-base">Ver a demonstração</Link>
              <Link href="#planos" className="btn-secundario px-6 py-3 text-base">Ver planos</Link>
            </div>
            <p className="mt-4 text-xs text-suave">Todas as alíquotas são editáveis. Os resultados são estimativas para apoiar a decisão.</p>
          </div>
          <div className="card hidden lg:block">
            <Image src="/brand/cpl-logo.png" alt="CPL Soluções Empresariais" width={1400} height={440} className="h-auto w-full rounded-xl" priority />
            <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Horizonte</dt><dd className="font-bold">2026–2033</dd></div>
              <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Cenários</dt><dd className="font-bold">3 + livres</dd></div>
              <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Regimes</dt><dd className="font-bold">MEI a Real</dd></div>
            </dl>
          </div>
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
        <p className="mx-auto mb-8 mt-2 max-w-xl text-center text-suave">Mensal ou anual, com 15% de desconto no plano anual.</p>
        <PricingTable />
      </section>

      <section className="container-cpl pb-4">
        <div className="card flex flex-col items-start justify-between gap-4 border-teal/40 md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold">Veja o simulador funcionando</h2>
            <p className="text-sm text-suave">Demonstração com empresas fictícias. Para usar os dados da sua empresa, assine um plano.</p>
          </div>
          <Link href="/simulador" className="btn-primario px-6 py-3">Ver a demonstração</Link>
        </div>
      </section>
    </AreaPublica>
  )
}
