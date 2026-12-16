'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { PLANOS, inicioDoAssinante, type PlanTier } from '@/lib/plans'
import { useApp } from '@/lib/store'
import { LoginModal } from './LoginModal'
import { Marca } from './Marca'

// Visitante: página de vendas. Assinante: só as telas do sistema que o plano cobre.
const LINKS_PUBLICOS = [
  { href: '/simulador', rotulo: 'Demonstração' },
  { href: '/#planos', rotulo: 'Planos' },
]

const linksDoSistema = (tier: PlanTier) => [
  ...(tier === 'pro' ? [{ href: '/carteira', rotulo: 'Carteira de clientes' }] : []),
  { href: '/simulador', rotulo: 'Simulador' },
  { href: '/relatorio', rotulo: 'Relatório' },
]

export function Header() {
  const { usuario, tier, sair, pronto, assinante } = useApp()
  const [loginAberto, setLoginAberto] = useState(false)
  const [menu, setMenu] = useState(false)
  const caminho = usePathname()
  const LINKS = pronto && assinante ? linksDoSistema(tier) : LINKS_PUBLICOS

  return (
    <header className="no-print sticky top-0 z-40 border-b border-borda bg-fundo/90 backdrop-blur">
      <div className="container-cpl flex h-16 items-center justify-between gap-4">
        <Marca href={pronto && assinante ? inicioDoAssinante(tier) : '/'} />
        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm ${caminho === l.href ? 'text-teal' : 'text-suave hover:text-texto'}`}
            >
              {l.rotulo}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {pronto && usuario ? (
            <>
              <span className="hidden text-right text-xs leading-tight sm:block">
                <span className="block font-medium text-texto">{usuario.nome}</span>
                <span className="text-suave">{assinante ? `Plano ${PLANOS[tier].nome}` : 'Sem assinatura ativa'}</span>
              </span>
              <button type="button" className="btn-secundario" onClick={() => sair()}>
                Sair
              </button>
            </>
          ) : (
            <button type="button" className="btn-primario" onClick={() => setLoginAberto(true)}>
              Entrar
            </button>
          )}
          <button
            type="button"
            className="btn-fantasma md:hidden"
            aria-expanded={menu}
            aria-controls="menu-movel"
            onClick={() => setMenu((m) => !m)}
          >
            <span className="sr-only">Abrir menu</span>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      {menu && (
        <nav id="menu-movel" aria-label="Menu móvel" className="border-t border-borda md:hidden">
          <div className="container-cpl flex flex-col py-2">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setMenu(false)} className="rounded-lg px-2 py-2.5 text-sm text-suave hover:text-texto">
                {l.rotulo}
              </Link>
            ))}
          </div>
        </nav>
      )}
      <LoginModal aberto={loginAberto} fechar={() => setLoginAberto(false)} />
    </header>
  )
}
