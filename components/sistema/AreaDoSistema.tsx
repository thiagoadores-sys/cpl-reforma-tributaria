'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { MenuConta } from '@/components/MenuConta'
import { PLANOS, inicioDoAssinante } from '@/lib/plans'
import { diasDeTeste, useApp } from '@/lib/store'

type Icone = 'carteira' | 'importar' | 'simulador' | 'relatorio' | 'renda'

const PATHS: Record<Icone, string> = {
  carteira: 'M3 7h18v12H3zM3 7l2-3h14l2 3M8 12h8',
  importar: 'M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  simulador: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
  relatorio: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  renda: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
}

function Svg({ nome }: { nome: Icone }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[nome]} />
    </svg>
  )
}

interface Item {
  href: string
  rotulo: string
  icone: Icone
  ativo: (caminho: string, aba: string | null) => boolean
}

function grupos(pro: boolean, importa: boolean): { titulo: string; itens: Item[] }[] {
  const operacao: Item[] = [
    ...(pro ? [{ href: '/carteira', rotulo: 'Carteira de clientes', icone: 'carteira' as const, ativo: (c: string) => c.startsWith('/carteira') }] : []),
    ...(importa ? [{ href: '/importar', rotulo: 'Importar arquivos', icone: 'importar' as const, ativo: (c: string) => c.startsWith('/importar') }] : []),
    { href: '/simulador', rotulo: 'Simulador', icone: 'simulador', ativo: (c) => c.startsWith('/simulador') },
    { href: '/relatorio', rotulo: 'Relatórios', icone: 'relatorio', ativo: (c) => c.startsWith('/relatorio') },
    { href: '/quanto-vou-receber', rotulo: 'Quanto vou receber?', icone: 'renda', ativo: (c) => c.startsWith('/quanto-vou-receber') },
  ]
  // Perfil, login e senha, marca, assinatura, pagamento e Sair ficam só no menu do perfil (canto superior direito)
  return [{ titulo: 'Operação', itens: operacao }]
}

const TITULOS: [string, string][] = [
  ['/carteira/cliente', 'Ficha do cliente'],
  ['/carteira', 'Carteira de clientes'],
  ['/importar', 'Importar arquivos'],
  ['/simulador', 'Simulador'],
  ['/relatorio', 'Relatórios'],
  ['/quanto-vou-receber', 'Quanto vou receber?'],
  ['/conta', 'Minha conta'],
]

function Navegacao({ aoNavegar }: { aoNavegar?: () => void }) {
  const { tier, usuario, branding } = useApp()
  const caminho = usePathname()
  const aba = useSearchParams().get('aba')
  const pro = tier === 'pro'
  return (
    <div className="flex h-full flex-col">
      <Link href={inicioDoAssinante(tier)} onClick={aoNavegar} className="flex items-center gap-2.5 px-5 py-5" aria-label="CPL Soluções Empresariais — início do sistema">
        <Image src="/brand/cpl-simbolo.png" alt="" width={34} height={34} className="rounded-lg" priority />
        <span className="leading-none">
          <span className="block text-base font-extrabold tracking-tight text-white">CPL</span>
          <span className="block text-[9px] font-semibold uppercase tracking-[0.24em] text-suave">Reforma Tributária</span>
        </span>
      </Link>

      <nav aria-label="Sistema" className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        {grupos(pro, tier !== 'basica').map((g) => (
          <div key={g.titulo}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-suave/70">{g.titulo}</p>
            <ul className="space-y-0.5">
              {g.itens.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    onClick={aoNavegar}
                    aria-current={i.ativo(caminho, aba) ? 'page' : undefined}
                    className="lateral-link flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-suave transition hover:bg-white/5 hover:text-texto"
                  >
                    <Svg nome={i.icone} />
                    <span className="flex-1">{i.rotulo}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/5 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span className="ponto-vivo h-2 w-2 shrink-0 rounded-full bg-sucesso" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-xs leading-tight">
            <p className="truncate font-medium text-texto">{branding.nomeEscritorio && pro ? branding.nomeEscritorio : usuario?.nome}</p>
            <p className="text-suave">Plano {PLANOS[tier].nome} · ativo</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function BarraSuperior({ abrirMenu }: { abrirMenu: () => void }) {
  const caminho = usePathname()
  const titulo = TITULOS.find(([p]) => caminho.startsWith(p))?.[1] ?? 'Sistema'
  const [agora, setAgora] = useState('')
  useEffect(() => {
    const d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
    setAgora(d.charAt(0).toUpperCase() + d.slice(1))
  }, [])
  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/5 bg-fundo/70 px-4 backdrop-blur lg:px-8">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-fantasma px-2 lg:hidden" onClick={abrirMenu} aria-label="Abrir menu do sistema">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        <div>
          <p className="text-sm font-semibold">{titulo}</p>
          <p className="hidden text-xs text-suave sm:block">{agora}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <AvisoTeste />
        <span className="hidden items-center gap-2 rounded-full border border-teal/30 bg-teal/5 px-3 py-1 font-mono text-[11px] text-teal xl:flex">
          EC 132/2023 · LC 214/2025
        </span>
        <MenuConta />
      </div>
    </header>
  )
}

function AvisoTeste() {
  const { assinatura } = useApp()
  const dias = diasDeTeste(assinatura)
  if (assinatura?.status !== 'teste' || dias <= 0) return null
  return (
    <Link href="/conta?aba=assinatura" className={`rounded-full border px-3 py-1 text-xs font-semibold ${dias <= 2 ? 'border-alerta/60 text-alerta' : 'border-teal/50 text-teal'}`}>
      Teste grátis: {dias} dia(s) · Assinar
    </Link>
  )
}

/** Barra lateral fixa (desktop) e gaveta (celular) do sistema. */
export function LateralSistema({ gaveta, fechar }: { gaveta: boolean; fechar: () => void }) {
  const caminho = usePathname()
  useEffect(() => fechar(), [caminho]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <aside className="lateral no-print fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Suspense fallback={null}>
          <Navegacao />
        </Suspense>
      </aside>
      {gaveta && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu do sistema">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={fechar} />
          <aside className="lateral relative h-full w-72 max-w-[85vw]">
            <Suspense fallback={null}>
              <Navegacao aoNavegar={fechar} />
            </Suspense>
          </aside>
        </div>
      )}
    </>
  )
}

export { BarraSuperior }

export function RodapeSistema() {
  return (
    <p className="no-print px-4 pb-6 text-center text-[11px] text-suave/70 lg:px-8">
      Simulações com parâmetros editáveis (EC 132/2023, LC 214/2025). Resultados estimados; não substituem análise técnica.{' '}
      <Link href="/politica-de-privacidade" className="hover:text-texto">Privacidade</Link> ·{' '}
      <Link href="/termos-de-uso" className="hover:text-texto">Termos</Link>
    </p>
  )
}
