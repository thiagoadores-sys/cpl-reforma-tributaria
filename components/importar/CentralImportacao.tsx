'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Importacao } from '@/components/Carteira'
import { EnviarNotas } from '@/components/cliente/FichaCliente'
import { ImportarDocumentos } from '@/components/ImportarDocumentos'
import { OpcoesClientes } from '@/components/OpcoesClientes'
import { ConfirmarAtualizacao } from './ConfirmarAtualizacao'
import { SomenteAssinantes } from '@/components/SomenteAssinantes'
import { paraInput } from '@/lib/companies'
import { depsNavegador } from '@/lib/documentos/navegador'
import { distribuirNotas } from '@/lib/notas/arquivos'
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
  const [aviso, setAviso] = useState('')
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
                onClick={() => {
                  setAviso('')
                  setAba(id)
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${aba === id ? 'bg-teal text-navy' : 'text-suave hover:text-texto'}`}
              >
                {rot}
              </button>
            ))}
          </div>
        )}
        <div className="mt-4">
          {aviso && <p role="status" className="mb-4 rounded-xl border border-sucesso/40 p-3 text-sm text-sucesso">{aviso}</p>}
          {pro ? (
            aba === 'documentos' ? (
              <Importacao
                aoConcluir={(qtd) => {
                  setAviso(`${qtd} cliente(s) importado(s) para a carteira. Agora, se quiser, envie as notas fiscais deles — de todos de uma vez.`)
                  setAba('notas')
                }}
              />
            ) : (
              <NotasFiscais
                voltar={() => {
                  setAviso('')
                  setAba('documentos')
                }}
              />
            )
          ) : (
            <ImportarMinhaEmpresa />
          )}
        </div>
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

/** PRO: notas de todos os clientes de uma vez (separadas pelo CNPJ) ou de um cliente só. */
function NotasFiscais({ voltar }: { voltar: () => void }) {
  const { empresas } = useApp()
  const [modo, setModo] = useState<'todos' | 'um'>('todos')
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Para quem são as notas</legend>
          {(
            [
              ['todos', 'Todos os clientes', 'o sistema separa cada nota pelo CNPJ'],
              ['um', 'Um cliente', 'escolha o cliente'],
            ] as const
          ).map(([id, rot, dica]) => (
            <label key={id} className={`cursor-pointer rounded-xl border px-4 py-2.5 text-sm ${modo === id ? 'border-teal bg-teal/10' : 'border-borda hover:border-teal/50'}`}>
              <input type="radio" name="modo-notas" value={id} checked={modo === id} onChange={() => setModo(id)} className="sr-only" />
              <span className={`block font-semibold ${modo === id ? 'text-teal' : ''}`}>{rot}</span>
              <span className="text-xs text-suave">{dica}</span>
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn-secundario" onClick={voltar}>← Voltar para enviar clientes</button>
      </div>
      {!empresas.length ? (
        <p className="text-sm text-suave">
          Cadastre ou importe clientes primeiro. As notas são sempre vinculadas a um cliente da carteira.{' '}
          <button type="button" className="text-teal hover:underline" onClick={voltar}>Enviar clientes</button>
        </p>
      ) : modo === 'todos' ? (
        <NotasDeTodos voltar={voltar} />
      ) : (
        <NotasDeUm />
      )}
    </div>
  )
}

function NotasDeTodos({ voltar }: { voltar: () => void }) {
  const { empresas, enviarNotasCarteira } = useApp()
  const entrada = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const [res, setRes] = useState<{
    clientes: { id: string; nome: string; novas: number; repetidas: number; canceladas: number }[]
    semCliente: { docs: string[]; arquivos: number }[]
    ignorados: { arquivo: string; motivo: string }[]
    cancelSemNota: number
    chave: number
  } | null>(null)

  async function processar(arquivos: FileList | File[]) {
    const lista = [...arquivos]
    if (!lista.length) return
    setLendo(true)
    setErro('')
    setRes(null)
    try {
      const brutos = await Promise.all(lista.map(async (f) => ({ nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })))
      const dist = await distribuirNotas(brutos, empresas.map((e) => ({ id: e.id, cnpj: e.cnpj })), depsNavegador)
      const enviados = await enviarNotasCarteira(dist.porCliente)
      const aplicadas = new Set(enviados.flatMap((x) => x.resultado.canceladas))
      const ignoradosLeitura = enviados.flatMap((x) => x.resultado.ignorados).filter((i) => !/outro CNPJ/.test(i.motivo))
      setRes({
        clientes: enviados
          .map(({ id, resultado }) => ({
            id,
            nome: empresas.find((e) => e.id === id)?.razaoSocial ?? id,
            novas: resultado.novas.length,
            repetidas: resultado.repetidas,
            canceladas: resultado.canceladas.length,
          }))
          .filter((c) => c.novas + c.repetidas + c.canceladas > 0)
          .sort((a, b) => b.novas - a.novas),
        semCliente: dist.semCliente,
        ignorados: [...dist.ignorados, ...ignoradosLeitura],
        cancelSemNota: Math.max(0, dist.cancelamentos - aplicadas.size),
        chave: Date.now(),
      })
    } catch {
      setErro('Não foi possível ler ou salvar as notas. Confira se são XML de notas fiscais ou ZIPs com eles.')
    } finally {
      setLendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  const total = res?.clientes.reduce((s, c) => s + c.novas, 0) ?? 0
  return (
    <div>
      <div
        className={`rounded-2xl border border-dashed p-6 text-center ${arrastando ? 'border-teal bg-teal/5' : 'border-borda'}`}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastando(false)
          processar(e.dataTransfer.files)
        }}
      >
        <p className="font-semibold">Arraste as notas de todos os clientes aqui</p>
        <p className="mx-auto mt-1 max-w-xl text-sm text-suave">
          XML soltos, ZIPs ou ZIPs de ZIPs (um por cliente). Cada nota vai para o cliente cujo CNPJ é emitente ou destinatário; notas repetidas
          são ignoradas e cancelamentos são aplicados.
        </p>
        <label className="btn-primario mt-4 cursor-pointer">
          {lendo ? 'Lendo e separando as notas…' : 'Escolher arquivos'}
          <input
            ref={entrada}
            type="file"
            multiple
            accept=".xml,.zip,text/xml,application/xml,application/zip"
            className="sr-only"
            disabled={lendo}
            aria-label="Notas fiscais de todos os clientes"
            onChange={(e) => e.target.files && processar(e.target.files)}
          />
        </label>
      </div>
      <div aria-live="polite" className="mt-4 space-y-3 text-sm">
        {erro && <p className="text-erro">{erro}</p>}
        {res && (
          <>
            <p className="font-semibold">
              {total > 0 ? `${total.toLocaleString('pt-BR')} notas novas em ${res.clientes.filter((c) => c.novas).length} cliente(s).` : 'Nenhuma nota nova.'}
            </p>
            <ConfirmarAtualizacao key={res.chave} ids={res.clientes.map((c) => c.id)} />
            {res.clientes.length > 0 && (
              <div className="overflow-x-auto">
                <table className="tabela min-w-[560px]">
                  <thead><tr><th>Cliente</th><th>Novas</th><th>Já estavam</th><th>Canceladas</th><th><span className="sr-only">Ficha</span></th></tr></thead>
                  <tbody>
                    {res.clientes.map((c) => (
                      <tr key={c.id}>
                        <td>{c.nome}</td>
                        <td>{c.novas}</td>
                        <td className="text-suave">{c.repetidas}</td>
                        <td className="text-suave">{c.canceladas}</td>
                        <td><Link href={`/carteira/cliente?id=${encodeURIComponent(c.id)}`} className="text-teal hover:underline">Abrir ficha</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {res.semCliente.length > 0 && (
              <div className="rounded-xl border border-alerta/40 p-3">
                <p className="font-semibold text-alerta">
                  {res.semCliente.reduce((s, g) => s + g.arquivos, 0)} nota(s) não são de nenhum cliente da carteira
                </p>
                <p className="text-xs text-suave">
                  Cadastre o cliente e envie de novo (as que já entraram não duplicam).{' '}
                  <button type="button" className="text-teal hover:underline" onClick={voltar}>Enviar clientes</button>
                </p>
                <ul className="mt-1 space-y-0.5 text-xs text-suave">
                  {res.semCliente.slice(0, 8).map((g) => (
                    <li key={g.docs.join('|')}>{g.docs.map(mascaraDocumento).join(' ↔ ')} · {g.arquivos} nota(s)</li>
                  ))}
                </ul>
              </div>
            )}
            {res.cancelSemNota > 0 && <p className="text-xs text-suave">{res.cancelSemNota} cancelamento(s) de notas que não estão na carteira.</p>}
            {res.ignorados.length > 0 && (
              <details>
                <summary className="cursor-pointer text-alerta">{res.ignorados.length} arquivo(s) não aproveitado(s)</summary>
                <ul className="mt-1 space-y-0.5 text-xs text-suave">
                  {res.ignorados.slice(0, 50).map((i, k) => (
                    <li key={k}><span className="text-texto">{i.arquivo.split('/').pop()}</span>: {i.motivo}</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function NotasDeUm() {
  const { empresas } = useApp()
  const ordenadas = useMemo(() => [...empresas].sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR')), [empresas])
  const [id, setId] = useState('')
  const emp = ordenadas.find((e) => e.id === id)
  return (
    <div className="space-y-4">
      <div className="max-w-xl">
        <label htmlFor="notas-cliente" className="rotulo">Cliente</label>
        <select id="notas-cliente" className="campo" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Escolha o cliente…</option>
          <OpcoesClientes empresas={ordenadas} comCnpj />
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
