'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Importacao } from '@/components/Carteira'
import { EnviarNotas } from '@/components/cliente/FichaCliente'
import { ImportarDocumentos } from '@/components/ImportarDocumentos'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { paraInput } from '@/lib/companies'
import { temAcesso } from '@/lib/plans'
import { useApp } from '@/lib/store'
import { mascaraDocumento } from '@/lib/validators'

/** O que cada regime precisa enviar para a simulação usar só números reais. */
const NECESSARIOS = [
  {
    regime: 'MEI',
    documentos: ['DASN-SIMEI (declaração anual do MEI) do último ano', 'DRE simplificada ou livro-caixa do ano'],
    le: 'Faturamento do ano e margem.',
  },
  {
    regime: 'Simples Nacional',
    documentos: ['Extrato do Simples (PGDAS-D) do mês mais recente', 'DRE do último exercício'],
    le: 'Faturamento dos últimos 12 meses (RBT12), alíquota real do DAS, compras e margem.',
  },
  {
    regime: 'Lucro Presumido',
    documentos: ['DRE do último exercício'],
    le: 'Faturamento, compras (ou custo) e margem.',
  },
  {
    regime: 'Lucro Real',
    documentos: ['DRE do último exercício', 'Balancete do mesmo período'],
    le: 'Faturamento, compras confirmadas no balancete e margem.',
  },
]

type Aba = 'documentos' | 'notas'

export function CentralImportacao() {
  const { pronto, assinante, tier } = useApp()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>('documentos')
  const pro = tier === 'pro'
  const liberado = temAcesso(tier, 'intermediaria')

  useEffect(() => {
    if (pronto && assinante && !liberado) router.replace('/simulador')
  }, [pronto, assinante, liberado, router])

  if (!pronto) return null
  if (!assinante) return <SomenteAssinantes titulo="Importar arquivos" descricao="A importação de documentos fica na área do assinante." />
  if (!liberado) return null

  return (
    <div className="container-cpl space-y-6 py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Importar arquivos</h1>
        <p className="text-sm text-suave">
          {pro
            ? 'Traga clientes pelos documentos contábeis ou pela Planilha Base, e mantenha cada um atualizado com as notas fiscais.'
            : 'Traga os dados da sua empresa pelos documentos contábeis ou pela Planilha Base.'}
        </p>
      </div>

      <DocumentosNecessarios pro={pro} />

      <section className="card" aria-labelledby="titulo-enviar-arquivos">
        <h2 id="titulo-enviar-arquivos" className="text-lg font-bold">Enviar arquivos</h2>
        {pro && (
          <div role="tablist" aria-label="O que importar" className="mt-3 flex w-fit gap-1 rounded-xl border border-borda bg-fundo p-1">
            {(
              [
                ['documentos', 'Clientes (documentos ou planilha)'],
                ['notas', 'Notas fiscais (XML)'],
              ] as const
            ).map(([id, rot]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aba === id}
                onClick={() => setAba(id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${aba === id ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}
              >
                {rot}
              </button>
            ))}
          </div>
        )}
        <div className="mt-4">{pro ? aba === 'documentos' ? <Importacao /> : <NotasPorCliente /> : <ImportarMinhaEmpresa />}</div>
      </section>
    </div>
  )
}

function DocumentosNecessarios({ pro }: { pro: boolean }) {
  return (
    <section className="card" aria-labelledby="titulo-necessarios">
      <h2 id="titulo-necessarios" className="text-lg font-bold">Documentos necessários</h2>
      <p className="text-sm text-suave">
        Com estes documentos a simulação usa só números reais. Se faltar algum, a empresa entra como “dados incompletos” e o sistema monta a
        mensagem pedindo o que falta.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {NECESSARIOS.map((n) => (
          <article key={n.regime} className="rounded-xl border border-borda bg-fundo/40 p-4">
            <h3 className="font-semibold text-teal">{n.regime}</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {n.documentos.map((d) => (
                <li key={d} className="flex gap-2">
                  <span aria-hidden="true" className="text-teal">✓</span>
                  {d}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-suave">O sistema lê: {n.le}</p>
          </article>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl bg-painel-2 p-4 text-sm">
          <p className="font-semibold">Em todos os regimes</p>
          <p className="mt-1 text-suave">O CNAE principal no cabeçalho do documento faz o sistema sugerir o setor e o perfil de venda.</p>
        </div>
        <div className="rounded-xl bg-painel-2 p-4 text-sm">
          <p className="font-semibold">Formatos aceitos</p>
          <ul className="mt-1 space-y-0.5 text-suave">
            <li><strong className="text-texto">PDF gerado pelo sistema contábil</strong>: leitura exata (recomendado).</li>
            <li><strong className="text-texto">PDF escaneado ou foto</strong> (JPG, PNG): lido por OCR; confira os valores.</li>
            <li><strong className="text-texto">ZIP</strong> com uma pasta por empresa{pro ? '' : ' (ou os arquivos soltos)'}.</li>
            <li><strong className="text-texto">Planilha Base</strong> (.xlsx ou .csv).</li>
          </ul>
        </div>
        <div className="rounded-xl bg-painel-2 p-4 text-sm">
          <p className="font-semibold">{pro ? 'Notas fiscais (por cliente)' : 'Modelos e exemplos'}</p>
          <p className="mt-1 text-suave">
            {pro
              ? 'XML de NF-e, NFC-e e NFS-e (padrão nacional), soltos ou em ZIP: atualizam faturamento e compras mês a mês na ficha do cliente.'
              : 'Use os arquivos abaixo para conhecer o formato antes de enviar os seus.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <a href="/planilha-base-cpl.xlsx" download className="text-teal hover:underline">Planilha Base</a>
            <a href="/exemplos/empresas-exemplo-completas.zip" download className="text-teal hover:underline">Empresas de exemplo (documentação completa)</a>
            <a href="/exemplos/documentos-exemplo.zip" download className="text-teal hover:underline">ZIP com casos incompletos</a>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-suave">
        Privacidade: os arquivos são lidos no seu navegador. Guardamos só os números confirmados por você e, das notas, um resumo (sem o XML).
      </p>
    </section>
  )
}

/** PRO: escolhe o cliente e envia as notas dele. */
function NotasPorCliente() {
  const { empresas } = useApp()
  const ordenadas = useMemo(() => [...empresas].sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR')), [empresas])
  const [id, setId] = useState('')
  const emp = ordenadas.find((e) => e.id === id)
  if (!ordenadas.length) {
    return (
      <p className="text-sm text-suave">
        Cadastre ou importe clientes primeiro (aba “Clientes”). As notas são sempre vinculadas a um cliente da carteira.
      </p>
    )
  }
  return (
    <div className="space-y-4">
      <div className="max-w-xl">
        <label htmlFor="notas-cliente" className="rotulo">Cliente</label>
        <select id="notas-cliente" className="campo" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Escolha o cliente…</option>
          {ordenadas.map((e) => (
            <option key={e.id} value={e.id}>{e.razaoSocial} · {mascaraDocumento(e.cnpj)}</option>
          ))}
        </select>
        {emp && (
          <p className="mt-1 text-xs text-suave">
            Só entram notas em que este CNPJ é emitente ou destinatário.{' '}
            <Link href={`/carteira/cliente?id=${encodeURIComponent(emp.id)}`} className="text-teal hover:underline">Abrir a ficha do cliente</Link>
          </p>
        )}
      </div>
      {emp && <EnviarNotas key={emp.id} emp={emp} />}
    </div>
  )
}

/** Intermediária: importa os dados da própria empresa e abre a simulação. */
function ImportarMinhaEmpresa() {
  const { atualizar, entrada } = useApp()
  const router = useRouter()
  return (
    <ImportarDocumentos
      modo="empresa"
      onConfirmar={(lista) => {
        const emp = lista[0]
        if (!emp) return
        atualizar({ nomeEmpresa: emp.razaoSocial, empresaId: null, entrada: paraInput(emp, entrada), pendenciasDados: emp.pendencias ?? [] })
        router.push('/simulador')
      }}
    />
  )
}
