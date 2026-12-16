'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ANOS, EMPRESA_PADRAO, PARAMS_PADRAO, REGIMES, SETORES, aliquotasDoAno, fmtBRL2, fmtPct, simularAno, type Ano, type Regime, type Setor } from '@/lib/taxEngine'

/** Próximo 1º de setembro: janela anual de opção do Simples pelo regime regular de IBS/CBS (Simples Híbrido). */
function proximoSetembro(hoje: Date) {
  const s = new Date(hoje.getFullYear(), 8, 1)
  return hoje <= new Date(hoje.getFullYear(), 8, 30, 23, 59) ? (hoje < s ? s : null) : new Date(hoje.getFullYear() + 1, 8, 1)
}

const MARCOS = [
  { quando: '2026', titulo: 'Ano de teste', texto: 'CBS 0,9% e IBS 0,1% destacados nas notas, compensáveis com PIS/Cofins. Nada muda no caixa.' },
  { quando: 'Setembro (todo ano)', titulo: 'Decisão do Simples', texto: 'Empresas do Simples escolhem para o ano seguinte: IBS/CBS dentro do DAS ou por fora (Simples Híbrido).' },
  { quando: 'Janeiro de 2027', titulo: 'CBS para valer', texto: 'PIS e Cofins acabam, IPI zera (exceto ZFM) e começa o Imposto Seletivo.' },
  { quando: '2029 a 2033', titulo: 'ICMS e ISS saem', texto: 'Caem 10% ao ano a partir de 2029 até sumirem em 2033, quando IBS e CBS ficam plenos.' },
]

const PERGUNTAS = [
  ['O que muda para o MEI?', 'Quase nada no valor: o MEI segue pagando o DAS-MEI fixo, que já inclui CBS e IBS. O que muda é a relação com clientes empresas, que só aproveitam crédito limitado.'],
  ['Vale a pena o Simples Híbrido?', 'Depende de para quem a empresa vende. Quem vende para outras empresas (B2B) tende a ganhar, porque o cliente passa a aproveitar o crédito integral. Quem vende ao consumidor final costuma ficar no DAS.'],
  ['O que é split payment?', 'O imposto é separado no momento do pagamento (cartão, PIX, boleto) e vai direto ao governo. A empresa deixa de "segurar" o tributo até o vencimento, o que mexe no capital de giro.'],
  ['Minha carga vai aumentar?', 'Depende do setor, do regime, de quanto a empresa compra com crédito e de para quem vende. Serviços com poucos insumos tendem a sentir mais; quem compra muito tende a compensar com créditos.'],
  ['Preciso mudar meus preços?', 'Em muitos casos, sim, para manter a margem. O imposto passa a ser "por fora" do preço, e o crédito dos clientes vira argumento de venda no B2B.'],
  ['De onde vêm os números do simulador?', 'Da EC 132/2023, da LC 214/2025 e do Decreto nº 13.194/2026, com alíquotas de referência editáveis. Os resultados são estimativas para apoiar a decisão.'],
]

export function Informativos() {
  const [hoje, setHoje] = useState<Date | null>(null)
  useEffect(() => setHoje(new Date()), [])
  const ano = (hoje ? Math.min(2033, Math.max(2026, hoje.getFullYear())) : 2026) as Ano
  const proximoAno = Math.min(2033, ano + 1) as Ano
  const atual = aliquotasDoAno(PARAMS_PADRAO, ano)
  const seguinte = aliquotasDoAno(PARAMS_PADRAO, proximoAno)
  const setembro = hoje ? proximoSetembro(hoje) : null
  const dias = hoje && setembro ? Math.ceil((setembro.getTime() - hoje.getTime()) / 86_400_000) : null
  const janelaAberta = hoje ? hoje.getMonth() === 8 : false

  return (
    <section className="container-cpl py-16" aria-labelledby="titulo-informativos">
      <h2 id="titulo-informativos" className="titulo-secao">O que você precisa saber agora</h2>
      <p className="mt-2 max-w-2xl text-suave">Prazos, alíquotas e respostas rápidas. Para o impacto na sua empresa, use a calculadora abaixo ou a demonstração completa.</p>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <article className="card border-teal/40 lg:row-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Próximo prazo</p>
          <h3 className="mt-2 text-xl font-bold">Opção do Simples para {(setembro ?? hoje ?? new Date(2026, 0)).getFullYear() + 1}</h3>
          <p className="mt-1 text-sm text-suave">Ficar com IBS/CBS dentro do DAS ou passar ao Simples Híbrido. A escolha vale o ano inteiro.</p>
          <p className="mt-4 text-4xl font-extrabold tabular-nums text-teal">
            {janelaAberta ? 'Janela aberta' : dias !== null ? `${dias} dias` : '—'}
          </p>
          <p className="text-xs text-suave">{janelaAberta ? 'A opção é feita em setembro.' : 'até a abertura da janela, em setembro'} · confirme a data oficial do ano</p>
          <Link href="/simulador" className="btn-primario mt-5">Simular as duas opções</Link>
        </article>

        <article className="card">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Alíquotas de {ano}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">CBS (federal)</dt><dd className="text-2xl font-bold tabular-nums">{fmtPct(atual.cbs, 1)}</dd></div>
            <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">IBS (estados e municípios)</dt><dd className="text-2xl font-bold tabular-nums">{fmtPct(atual.ibs, 1)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-suave">{atual.descricao}</p>
          {proximoAno !== ano && (
            <p className="mt-2 text-xs text-suave">
              Em {proximoAno}: CBS {fmtPct(seguinte.cbs, 1)} e IBS {fmtPct(seguinte.ibs, 1)} (referência estimada; a definitiva sai por resolução do Senado).
            </p>
          )}
        </article>

        <article className="card">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Marcos da transição</p>
          <ol className="mt-3 space-y-3">
            {MARCOS.map((m) => (
              <li key={m.quando} className="text-sm">
                <p className="font-semibold">{m.quando} · {m.titulo}</p>
                <p className="text-suave">{m.texto}</p>
              </li>
            ))}
          </ol>
        </article>

        <Calculadora />

        <article className="card lg:col-span-2" aria-labelledby="titulo-faq">
          <h3 id="titulo-faq" className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Perguntas frequentes</h3>
          <div className="mt-3 divide-y divide-borda">
            {PERGUNTAS.map(([p, r]) => (
              <details key={p} className="group py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                  {p}
                  <span aria-hidden="true" className="text-teal transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm text-suave">{r}</p>
              </details>
            ))}
          </div>
        </article>
      </div>
    </section>
  )
}

/** Calculadora grátis: preço de um produto ou serviço com CBS/IBS. Genérica (premissas médias do setor). */
function Calculadora() {
  const [preco, setPreco] = useState(1000)
  const [regime, setRegime] = useState<Regime>('presumido')
  const [setor, setSetor] = useState<Setor>('comercio')
  const [ano, setAno] = useState<Ano>(2033)
  const r = useMemo(() => {
    const e = { ...EMPRESA_PADRAO, regime, setor, compras: setor === 'servicos' || setor === 'tecnologia' ? EMPRESA_PADRAO.faturamento * 0.15 : EMPRESA_PADRAO.compras }
    const sim = simularAno(e, PARAMS_PADRAO, ano)
    const hojePct = sim.cargaAtual / e.faturamento
    const futuroPct = sim.cargaPct / 100
    // preço que mantém o mesmo valor líquido de tributos sobre consumo
    const novoPreco = preco * (1 - hojePct) / Math.max(0.01, 1 - futuroPct)
    return { hojePct, futuroPct, novoPreco, impostoHoje: preco * hojePct, impostoFuturo: preco * futuroPct }
  }, [preco, regime, setor, ano])

  return (
    <article className="card" aria-labelledby="titulo-calc">
      <h3 id="titulo-calc" className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Calculadora grátis</h3>
      <p className="mt-1 text-sm text-suave">Quanto de tributo sobre consumo cabe no seu preço?</p>
      <div className="mt-3 grid gap-3">
        <div>
          <label htmlFor="calc-preco" className="rotulo">Preço de venda hoje</label>
          <input id="calc-preco" className="campo tabular-nums" inputMode="numeric" value={preco.toLocaleString('pt-BR')} onChange={(e) => setPreco(Number(e.target.value.replace(/\D/g, '')) || 0)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="calc-regime" className="rotulo">Regime</label>
            <select id="calc-regime" className="campo" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
              {(['simples', 'presumido', 'real'] as Regime[]).map((k) => <option key={k} value={k}>{REGIMES[k]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="calc-ano" className="rotulo">Ano</label>
            <select id="calc-ano" className="campo" value={ano} onChange={(e) => setAno(Number(e.target.value) as Ano)}>
              {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="calc-setor" className="rotulo">Setor</label>
          <select id="calc-setor" className="campo" value={setor} onChange={(e) => setSetor(e.target.value as Setor)}>
            {Object.entries(SETORES).map(([k, s]) => <option key={k} value={k}>{s.rotulo}</option>)}
          </select>
        </div>
      </div>
      <div aria-live="polite" className="mt-4 rounded-xl bg-painel-2 p-3 text-sm">
        <p>Tributos no preço hoje: <strong className="tabular-nums">{fmtBRL2(r.impostoHoje)}</strong> ({fmtPct(r.hojePct * 100)})</p>
        <p>Em {ano}: <strong className="tabular-nums">{fmtBRL2(r.impostoFuturo)}</strong> ({fmtPct(r.futuroPct * 100)})</p>
        <p className="mt-2 text-base">Preço para manter o mesmo líquido: <strong className="tabular-nums text-teal">{fmtBRL2(r.novoPreco)}</strong></p>
      </div>
      <p className="mt-2 text-xs text-suave">Estimativa com premissas médias do setor. Com os documentos da empresa, o resultado fica exato.</p>
      <Link href="/simulador" className="btn-secundario mt-3 w-full">Ver a simulação completa</Link>
    </article>
  )
}
