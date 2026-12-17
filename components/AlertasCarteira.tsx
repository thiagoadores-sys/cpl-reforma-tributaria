'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { alertasDaCarteira, type Gravidade } from '@/lib/alertasCarteira'
import { useApp } from '@/lib/store'
import type { Ano } from '@/lib/taxEngine'

const ESTILO: Record<Gravidade, { borda: string; ponto: string; rotulo: string }> = {
  alta: { borda: 'border-erro/40', ponto: 'bg-erro', rotulo: 'Urgente' },
  media: { borda: 'border-alerta/40', ponto: 'bg-alerta', rotulo: 'Atenção' },
  info: { borda: 'border-borda', ponto: 'bg-suave', rotulo: 'Aviso' },
}

/** Painel de alertas da carteira: o que olhar primeiro. */
export function AlertasCarteira() {
  const { empresas, params, notas, selecionarEmpresa, atualizar } = useApp()
  const router = useRouter()
  const [todos, setTodos] = useState(false)
  const alertas = useMemo(() => alertasDaCarteira(empresas, params, notas), [empresas, params, notas])
  if (!empresas.length) return null
  const visiveis = todos ? alertas : alertas.slice(0, 6)
  const conta = (g: Gravidade) => alertas.filter((a) => a.gravidade === g).length

  function abrir(acao: string, id?: string, ano?: number) {
    if (acao === 'preco' && id) {
      selecionarEmpresa(id)
      if (ano) atualizar({ ano: ano as Ano })
      router.push('/simulador#formacao-preco')
    } else if (acao === 'simulador' && id) {
      selecionarEmpresa(id)
      router.push('/simulador')
    } else if (acao === 'ficha' && id) router.push(`/carteira/cliente?id=${encodeURIComponent(id)}`)
    else if (acao === 'importar') router.push('/importar')
    else router.push('/simulador')
  }

  return (
    <section className="card" aria-labelledby="titulo-alertas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-alertas" className="font-bold">Alertas da carteira</h2>
        <p className="flex gap-3 text-xs text-suave">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-erro" />{conta('alta')} urgente(s)</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-alerta" />{conta('media')} atenção</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-suave" />{conta('info')} aviso(s)</span>
        </p>
      </div>
      {alertas.length === 0 ? (
        <p className="mt-3 text-sm text-sucesso">Nenhum alerta: a carteira está em dia.</p>
      ) : (
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          {visiveis.map((a) => (
            <li key={a.id} className={`rounded-xl border ${ESTILO[a.gravidade].borda} bg-fundo/40 p-3`}>
              <div className="flex items-start gap-2">
                <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ESTILO[a.gravidade].ponto}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold"><span className="sr-only">{ESTILO[a.gravidade].rotulo}: </span>{a.titulo}</p>
                  <p className="text-xs text-suave">{a.texto}</p>
                </div>
                <button type="button" className={`shrink-0 px-2 py-1 text-xs ${a.acao === 'preco' ? 'btn-secundario' : 'btn-fantasma'}`} onClick={() => abrir(a.acao, a.empresaId, a.ano)}>
                  {a.acao === 'preco' ? 'Rever preço' : a.acao === 'simulador' ? 'Simular' : a.acao === 'importar' ? 'Enviar' : 'Abrir'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {alertas.length > 6 && (
        <button type="button" className="btn-fantasma mt-2 text-xs" onClick={() => setTodos((t) => !t)}>
          {todos ? 'Mostrar menos' : `Ver todos os ${alertas.length} alertas`}
        </button>
      )}
      <p className="mt-2 text-xs text-suave">
        Atualizados a cada cliente importado ou nota enviada. <Link href="/importar" className="text-teal hover:underline">Importar arquivos</Link>
      </p>
    </section>
  )
}
