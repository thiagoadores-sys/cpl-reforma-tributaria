'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useApp } from '@/lib/store'
import { LoginModal } from './LoginModal'

/** Tela para áreas exclusivas de assinantes (carteira, relatório, simulação com dados reais). */
export function SomenteAssinantes({ titulo, descricao }: { titulo: string; descricao: string }) {
  const { usuario, assinatura } = useApp()
  const testeAcabou = assinatura?.status === 'teste'
  const [login, setLogin] = useState(false)
  return (
    <div className="container-cpl max-w-2xl py-16 text-center">
      <div aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal/40 bg-teal/10 text-teal">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </div>
      <h1 className="mt-5 text-3xl font-bold tracking-tight">{titulo}</h1>
      <p className="mt-2 text-suave">{descricao}</p>
      <p className="mt-2 text-sm text-suave">
        {usuario && testeAcabou
          ? 'Seu teste grátis de 7 dias terminou. Assine para continuar com os seus dados.'
          : usuario
            ? `Sua conta (${usuario.email}) ainda não tem assinatura ativa.`
            : 'Disponível para assinantes com login.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {usuario ? (
          <Link href="/conta?aba=assinatura" className="btn-primario px-6 py-3">Assinar agora</Link>
        ) : (
          <Link href="/#planos" className="btn-primario px-6 py-3">Ver planos</Link>
        )}
        <Link href="/simulador" className="btn-secundario px-6 py-3">Ver a demonstração</Link>
        {!usuario && (
          <button type="button" className="btn-fantasma px-6 py-3" onClick={() => setLogin(true)}>
            Já sou assinante
          </button>
        )}
      </div>
      <LoginModal aberto={login} fechar={() => setLogin(false)} />
    </div>
  )
}
