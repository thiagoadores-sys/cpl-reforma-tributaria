'use client'
import { useMemo, useState } from 'react'
import { propostaDasNotas } from '@/lib/notas/proposta'
import { resumir } from '@/lib/notas/nfe'
import { useApp } from '@/lib/store'
import { fmtBRL, fmtPct } from '@/lib/taxEngine'

/**
 * Depois de enviar notas: mostra o que muda no cadastro de cada cliente e aplica com um clique,
 * para a simulação passar a usar os dados reais.
 */
export function ConfirmarAtualizacao({ ids }: { ids: string[] }) {
  const { empresas, notas, atualizarEmpresa } = useApp()
  const linhas = useMemo(
    () =>
      ids
        .map((id) => {
          const emp = empresas.find((e) => e.id === id)
          const r = resumir(notas[id] ?? [])
          if (!emp || !r) return null
          return { emp, r, p: propostaDasNotas(emp, r) }
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x && x.p.mudou)),
    [ids, empresas, notas]
  )
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(linhas.map((l) => l.emp.id)))
  const [estado, setEstado] = useState<'' | 'salvando' | 'ok' | 'erro'>('')
  const [feitos, setFeitos] = useState(0)

  if (estado === 'ok') {
    return (
      <p role="status" className="rounded-xl border border-sucesso/40 p-3 text-sm text-sucesso">
        Dados de {feitos} cliente(s) atualizados com as notas. A carteira, os alertas e as simulações já usam os números reais.
      </p>
    )
  }
  if (!linhas.length) return null

  async function aplicar() {
    setEstado('salvando')
    let n = 0
    try {
      for (const l of linhas) {
        if (!marcados.has(l.emp.id)) continue
        await atualizarEmpresa(l.emp.id, {
          faturamento: l.p.faturamento,
          compras: l.p.compras,
          pctFornecedoresCredito: l.p.pctFornecedoresCredito,
          ...(l.p.reducaoMedia !== undefined ? { reducaoMedia: l.p.reducaoMedia } : {}),
        })
        n++
      }
      setFeitos(n)
      setEstado('ok')
    } catch {
      setEstado('erro')
    }
  }

  const alternar = (id: string) =>
    setMarcados((m) => {
      const novo = new Set(m)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })

  return (
    <section className="rounded-xl border border-teal/50 bg-teal/5 p-4" aria-labelledby="titulo-confirmar">
      <h3 id="titulo-confirmar" className="font-semibold text-teal">Atualizar os dados dos clientes com as notas?</h3>
      <p className="text-xs text-suave">
        Faturamento e compras dos últimos 12 meses (projetados para 12 meses quando houver menos) e a parte das compras feita de fornecedores fora do
        Simples. Desmarque quem não quiser atualizar.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="tabela min-w-[680px]">
          <thead>
            <tr><th><span className="sr-only">Atualizar</span></th><th>Cliente</th><th>Faturamento</th><th>Compras</th><th>Fornec. com crédito</th><th>Redução pelos produtos</th></tr>
          </thead>
          <tbody>
            {linhas.map(({ emp, r, p }) => (
              <tr key={emp.id}>
                <td>
                  <input type="checkbox" className="accent-teal" checked={marcados.has(emp.id)} onChange={() => alternar(emp.id)} aria-label={`Atualizar ${emp.razaoSocial}`} />
                </td>
                <td>
                  <p className="font-medium">{emp.razaoSocial}</p>
                  <p className="text-xs text-suave">{r.mesesCobertos} {r.mesesCobertos === 1 ? 'mês' : 'meses'} de notas</p>
                </td>
                <td><span className="text-suave line-through">{fmtBRL(emp.faturamento)}</span><br />{fmtBRL(p.faturamento)}</td>
                <td><span className="text-suave line-through">{fmtBRL(emp.compras)}</span><br />{fmtBRL(p.compras)}</td>
                <td><span className="text-suave line-through">{fmtPct(emp.pctFornecedoresCredito, 0)}</span><br />{fmtPct(p.pctFornecedoresCredito, 0)}</td>
                <td>{p.reducaoMedia !== undefined ? <>{emp.reducaoMedia !== undefined && <><span className="text-suave line-through">{fmtPct(emp.reducaoMedia)}</span><br /></>}{fmtPct(p.reducaoMedia)}</> : <span className="text-suave">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primario" disabled={!marcados.size || estado === 'salvando'} onClick={aplicar}>
          {estado === 'salvando' ? 'Atualizando…' : `Confirmar e atualizar ${marcados.size} cliente(s)`}
        </button>
        {estado === 'erro' && <span className="text-sm text-erro">Não foi possível salvar. Tente de novo.</span>}
      </div>
    </section>
  )
}
