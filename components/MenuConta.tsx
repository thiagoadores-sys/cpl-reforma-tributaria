'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { PLANOS } from '@/lib/plans'
import { useApp } from '@/lib/store'

export const ABAS_CONTA = [
  { id: 'perfil', rotulo: 'Perfil', pro: false },
  { id: 'acesso', rotulo: 'Login e senha', pro: false },
  { id: 'marca', rotulo: 'Marca do relatório', pro: true },
  { id: 'assinatura', rotulo: 'Gerenciar assinatura', pro: false },
  { id: 'pagamento', rotulo: 'Forma de pagamento', pro: false },
] as const

/** Menu da conta (no lugar do antigo botão "Sair"). */
export function MenuConta() {
  const { usuario, assinante, tier, sair, pagamento } = useApp()
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false)
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false)
        botao.current?.focus()
      }
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  if (!usuario) return null
  const iniciais = usuario.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
  const semPagamento = assinante && !pagamento

  return (
    <div ref={raiz} className="relative">
      <button
        ref={botao}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls="menu-conta"
        onClick={() => setAberto((a) => !a)}
        className="flex items-center gap-2 rounded-xl border border-borda px-2 py-1.5 hover:border-teal/60"
      >
        <span aria-hidden="true" className="relative flex h-8 w-8 items-center justify-center rounded-full bg-teal/15 text-xs font-bold text-teal">
          {iniciais || '?'}
          {semPagamento && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-alerta" />}
        </span>
        <span className="hidden text-left text-xs leading-tight sm:block">
          <span className="block max-w-[160px] truncate font-medium text-texto">{usuario.nome}</span>
          <span className="text-suave">{assinante ? `Plano ${PLANOS[tier].nome}` : 'Sem assinatura ativa'}</span>
        </span>
        <span className="sr-only">Abrir menu da conta</span>
        <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" className={`text-suave transition ${aberto ? 'rotate-180' : ''}`}>
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {aberto && (
        <div id="menu-conta" role="menu" aria-label="Minha conta" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-borda bg-painel shadow-2xl">
          <div className="border-b border-borda px-4 py-3">
            <p className="truncate text-sm font-semibold">{usuario.nome}</p>
            <p className="truncate text-xs text-suave">{usuario.email}</p>
          </div>
          <div className="py-1">
            {ABAS_CONTA.filter((a) => !a.pro || tier === 'pro').map((a) => (
              <Link
                key={a.id}
                role="menuitem"
                href={`/conta?aba=${a.id}`}
                onClick={() => setAberto(false)}
                className="flex items-center justify-between px-4 py-2.5 text-sm text-suave hover:bg-painel-2 hover:text-texto focus:bg-painel-2 focus:text-texto focus:outline-none"
              >
                {a.rotulo}
                {a.id === 'pagamento' && semPagamento && <span className="chip border-alerta/50 text-alerta">Pendente</span>}
              </Link>
            ))}
          </div>
          <div className="border-t border-borda py-1">
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setAberto(false)
                await sair()
                router.push('/')
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-erro hover:bg-painel-2 focus:bg-painel-2 focus:outline-none"
            >
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
