'use client'
import { useRef, useState } from 'react'
import { Bloqueado } from '@/components/Bloqueado'
import { ImportarDocumentos } from '@/components/ImportarDocumentos'
import { paraInput, type Empresa } from '@/lib/companies'
import { xlsxParaCsv } from '@/lib/documentos/leitores'
import { depsNavegador } from '@/lib/documentos/navegador'
import { validarPlanilha } from '@/lib/planilha'
import { temAcesso } from '@/lib/plans'
import { useApp } from '@/lib/store'
import { PERFIS, REDUCOES, REGIMES, SETORES, type Perfil, type Reducao, type Regime, type Setor } from '@/lib/taxEngine'
import { Alternar, CampoMoeda, Deslizante, Selecao } from './Campos'

/** Entradas da simulação, liberadas por plano. */
export function PainelEntradas() {
  const { entrada: e, setEntrada, tier, atualizar, nomeEmpresa } = useApp()
  const pro = temAcesso(tier, 'pro')

  return (
    <div className="space-y-5">
      <div className="card space-y-4">
        <h2 className="font-bold">Dados essenciais</h2>
        <div>
          <label htmlFor="nome-empresa" className="rotulo">Nome da empresa</label>
          <input id="nome-empresa" className="campo" value={nomeEmpresa} onChange={(ev) => atualizar({ nomeEmpresa: ev.target.value })} />
        </div>
        <CampoMoeda rotulo="Faturamento anual" valor={e.faturamento} onChange={(v) => setEntrada({ faturamento: v })} />
        <Selecao<Setor>
          rotulo="Setor"
          valor={e.setor}
          opcoes={Object.entries(SETORES).map(([k, s]) => ({ valor: k as Setor, rotulo: s.rotulo }))}
          onChange={(v) => setEntrada({ setor: v, reducao: pro ? SETORES[v].reducaoSugerida : 0, premissas: undefined })}
        />
        <div className="grid gap-3">
          <Selecao<Perfil>
            rotulo="Perfil de venda"
            valor={e.perfil}
            opcoes={Object.entries(PERFIS).map(([k, v]) => ({ valor: k as Perfil, rotulo: v }))}
            onChange={(v) => setEntrada({ perfil: v })}
          />
          <Selecao<Regime>
            rotulo="Regime atual"
            valor={e.regime}
            opcoes={Object.entries(REGIMES).map(([k, v]) => ({ valor: k as Regime, rotulo: v }))}
            onChange={(v) => setEntrada({ regime: v, simplesHibrido: v === 'simples' ? e.simplesHibrido : false })}
          />
        </div>
      </div>

      <Bloqueado minimo="intermediaria" titulo="Créditos de entrada e margem">
        <div className="card space-y-4">
          <h2 className="font-bold">Créditos e margem</h2>
          <CampoMoeda
            rotulo="Compras e insumos elegíveis a crédito (anual)"
            valor={e.compras}
            onChange={(v) => setEntrada({ compras: v })}
          />
          <Deslizante
            rotulo="Fornecedores com crédito aproveitável"
            valor={e.pctFornecedoresCredito}
            onChange={(v) => setEntrada({ pctFornecedoresCredito: v })}
            ajuda="Parte das compras feita de fornecedores que destacam CBS/IBS."
          />
          <Deslizante rotulo="Perdas de crédito na cadeia" valor={e.perdaCreditoPct} max={50} onChange={(v) => setEntrada({ perdaCreditoPct: v })} />
          <Deslizante rotulo="Margem líquida atual" valor={e.margemAtualPct} max={60} onChange={(v) => setEntrada({ margemAtualPct: v })} />
          <ImportarEmpresa />
        </div>
      </Bloqueado>

      <Bloqueado minimo="pro" titulo="Regimes diferenciados, IS, Simples Híbrido e split payment">
        <div className="card space-y-4">
          <h2 className="font-bold">Regras especiais</h2>
          <Selecao<Reducao>
            rotulo="Regime diferenciado / redução de alíquota"
            valor={e.reducao}
            opcoes={REDUCOES.map((r) => ({ valor: r.valor, rotulo: r.rotulo }))}
            onChange={(v) => setEntrada({ reducao: v })}
          />
          <Alternar
            rotulo="Produto sujeito ao Imposto Seletivo"
            marcado={e.isAplicavel}
            onChange={(v) => setEntrada({ isAplicavel: v })}
            ajuda="Desativado por padrão. Ex.: bebidas açucaradas, fumo, veículos, bens minerais."
          />
          {e.regime === 'simples' && (
            <>
              <Alternar rotulo="Simples Híbrido (CBS/IBS por fora do DAS)" marcado={e.simplesHibrido} onChange={(v) => setEntrada({ simplesHibrido: v })} />
              <Alternar
                rotulo="Recebeu ressarcimento em dinheiro de CBS/IBS no ano corrente ou anterior"
                marcado={e.ressarcimentoRecente}
                onChange={(v) => setEntrada({ ressarcimentoRecente: v })}
                ajuda="Usado no alerta do Decreto nº 13.194/2026."
              />
            </>
          )}
          <Alternar rotulo="Considerar split payment" marcado={e.splitPayment} onChange={(v) => setEntrada({ splitPayment: v })} />
          {e.splitPayment && (
            <div className="grid gap-3">
              <Deslizante rotulo="Prazo médio de recolhimento hoje" valor={e.prazoMedioDias} max={90} formatar={(v) => `${v} dias`} onChange={(v) => setEntrada({ prazoMedioDias: v })} />
              <Deslizante rotulo="Custo de capital" valor={e.custoCapitalPct} max={30} formatar={(v) => `${v}% a.a.`} onChange={(v) => setEntrada({ custoCapitalPct: v })} />
            </div>
          )}
        </div>
      </Bloqueado>
    </div>
  )
}

/** Intermediária: importa os dados da empresa a partir da Planilha Base (primeira linha válida). */
function ImportarEmpresa() {
  const { atualizar, entrada } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const [msg, setMsg] = useState('')

  // Aplica a empresa importada (planilha ou documentos) na simulação
  function aplicar(emp: Empresa, origem: string) {
    atualizar({ nomeEmpresa: emp.razaoSocial, empresaId: null, entrada: paraInput(emp, entrada), pendenciasDados: emp.pendencias ?? [] })
    setMsg(`Dados de "${emp.razaoSocial}" importados (${origem}).`)
  }

  async function lerPlanilha(arquivo: File) {
    try {
      const texto = /\.xlsx$/i.test(arquivo.name)
        ? await xlsxParaCsv(new Uint8Array(await arquivo.arrayBuffer()), depsNavegador)
        : await arquivo.text()
      const r = validarPlanilha(texto)
      if (r.erroCabecalho) return setMsg(r.erroCabecalho)
      const linha = r.linhas.find((l) => l.empresa)
      if (!linha?.empresa) return setMsg('Nenhuma linha válida encontrada.')
      aplicar(linha.empresa, `planilha, linha ${linha.linha}`)
    } catch (e) {
      setMsg(`Não foi possível ler a planilha: ${(e as Error).message}`)
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-borda p-3">
      <p className="text-sm font-medium">Importar dados da empresa</p>
      <p className="text-xs text-suave">Por documentos em PDF (DRE, Extrato do Simples) ou pela Planilha Base (.xlsx ou .csv).</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-primario px-3 py-1.5 text-xs" onClick={() => dialogo.current?.showModal()}>Documentos em PDF</button>
        <button type="button" className="btn-secundario px-3 py-1.5 text-xs" onClick={() => input.current?.click()}>Planilha</button>
        <a href="/planilha-base-cpl.xlsx" download className="btn-fantasma px-3 py-1.5 text-xs">Baixar Planilha Base</a>
      </div>
      <input ref={input} type="file" accept=".xlsx,.csv,text/csv" className="sr-only" aria-label="Arquivo da planilha" onChange={(ev) => ev.target.files?.[0] && lerPlanilha(ev.target.files[0])} />
      <p aria-live="polite" className="mt-1 text-xs text-teal">{msg}</p>
      <dialog ref={dialogo} aria-label="Importar por documentos em PDF" className="m-auto max-h-[90vh] w-[min(96vw,1000px)] overflow-y-auto rounded-2xl border border-borda bg-painel p-0 text-texto backdrop:bg-black/70">
        <div className="space-y-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Importar por documentos em PDF</h2>
              <p className="text-sm text-suave">Envie os PDFs da sua empresa (ou um ZIP com eles) e confira os valores lidos.</p>
            </div>
            <button type="button" className="btn-fantasma px-2" aria-label="Fechar" onClick={() => dialogo.current?.close()}>✕</button>
          </div>
          <ImportarDocumentos
            modo="empresa"
            onConfirmar={(lista) => {
              if (lista[0]) aplicar(lista[0], 'documentos em PDF')
              dialogo.current?.close()
            }}
          />
        </div>
      </dialog>
    </div>
  )
}
