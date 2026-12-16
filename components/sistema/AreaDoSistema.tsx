'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { MenuConta } from '@/components/MenuConta'
import { PLANOS, inicioDoAssinante } from '@/lib/plans'
import { useApp } from '@/lib/store'

type Icone = 'carteira' | 'simulador' | 'relatorio' | 'marca' | 'perfil' | 'senha' | 'assinatura' | 'pagamento' | 'sair'

const PATHS: Record<Icone, string> = {
  carteira: 'M3 7h18v12H3zM3 7l2-3h14l2 3M8 12h8',
  simulador: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
  relatorio: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  marca: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1-.8-1.4-.8-2.4 0-.8.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
  perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  senha: 'M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3',
  assinatura: 'M4 6h16v12H4zM4 10h16M8 15h3',
  pagamento: 'M3 6h18v12H3zM3 10h18M7 15h4',
  sair: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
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

function grupos(pro: boolean): { titulo: string; itens: Item[] }[] {
  const operacao: Item[] = [
    ...(pro ? [{ href: '/carteira', rotulo: 'Carteira de clientes', icone: 'carteira' as const, ativo: (c: string) => c.startsWith('/carteira') }] : []),
    { href: '/simulador', rotulo: 'Simulador', icone: 'simulador', ativo: (c) => c.startsWith('/simulador') },
    { href: '/relatorio', rotulo: 'Relatórios', icone: 'relatorio', ativo: (c) => c.startsWith('/relatorio') },
  ]
  const conta = (aba: string, rotulo: string, icone: Icone): Item => ({
    href: `/conta?aba=${aba}`,
    rotulo,
    icone,
    ativo: (c, a) => c.startsWith('/conta') && (a ?? 'perfil') === aba,
  })
  return [
    { titulo: 'Operação', itens: operacao },
    {
      titulo: 'Configurações',
      itens: [
        ...(pro ? [conta('marca', 'Marca do relatório', 'marca')] : []),
        conta('perfil', 'Perfil', 'perfil'),
        conta('acesso', 'Login e senha', 'senha'),
        conta('assinatura', 'Assinatura', 'assinatura'),
        conta('pagamento', 'Forma de pagamento', 'pagamento'),
      ],
    },
  ]
}

const TITULOS: [string, string][] = [
  ['/carteira/cliente', 'Ficha do cliente'],
  ['/carteira', 'Carteira de clientes'],
  ['/simulador', 'Simulador'],
  ['/relatorio', 'Relatórios'],
  ['/conta', 'Minha conta'],
]

function Navegacao({ aoNavegar }: { aoNavegar?: () => void }) {
  const { tier, usuario, sair, pagamento, branding } = useApp()
  const caminho = usePathname()
  const aba = useSearchParams().get('aba')
  const router = useRouter()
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
        {grupos(pro).map((g) => (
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
                    {i.icone === 'pagamento' && !pagamento && <span className="h-2 w-2 rounded-full bg-alerta" title="Pendente" />}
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
        <button
          type="button"
          onClick={async () => {
            aoNavegar?.()
            await sair()
            router.push('/')
          }}
          className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-suave hover:bg-white/5 hover:text-erro"
        >
          <Svg nome="sair" />
          Sair
        </button>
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
        <span className="hidden items-center gap-2 rounded-full border border-teal/30 bg-teal/5 px-3 py-1 font-mono text-[11px] text-teal md:flex">
          EC 132/2023 · LC 214/2025
        </span>
        <MenuConta />
      </div>
    </header>
  )
}

/** Moldura do sistema: barra lateral fixa (desktop) ou gaveta (celular) + barra superior. */
export function AreaDoSistema({ children }: { children: ReactNode }) {
  const [gaveta, setGaveta] = useState(false)
  const caminho = usePathname()
  useEffect(() => setGaveta(false), [caminho])

  return (
    <div className="sistema min-h-screen">
      <aside className="lateral no-print fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Suspense fallback={null}>
          <Navegacao />
        </Suspense>
      </aside>

      {gaveta && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu do sistema">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={() => setGaveta(false)} />
          <aside className="lateral relative h-full w-72 max-w-[85vw]">
            <Suspense fallback={null}>
              <Navegacao aoNavegar={() => setGaveta(false)} />
            </Suspense>
          </aside>
        </div>
      )}

      <div className="sistema-conteudo lg:pl-64">
        <BarraSuperior abrirMenu={() => setGaveta(true)} />
        <main id="conteudo" className="pb-12">{children}</main>
        <p className="no-print px-4 pb-6 text-center text-[11px] text-suave/70 lg:px-8">
          Simulações com parâmetros editáveis (EC 132/2023, LC 214/2025). Resultados estimados; não substituem análise técnica.{' '}
          <Link href="/politica-de-privacidade" className="hover:text-texto">Privacidade</Link> ·{' '}
          <Link href="/termos-de-uso" className="hover:text-texto">Termos</Link>
        </p>
      </div>
    </div>
  )
}
