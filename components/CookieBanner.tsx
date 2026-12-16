'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

const CHAVE = 'cpl-cookies'

export function CookieBanner() {
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    try {
      setVisivel(!localStorage.getItem(CHAVE))
    } catch {
      setVisivel(true)
    }
  }, [])

  const decidir = (valor: 'essenciais' | 'todos') => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ valor, em: new Date().toISOString() }))
    } catch {
      /* ignora */
    }
    setVisivel(false)
  }

  if (!visivel) return null
  return (
    <div role="region" aria-label="Aviso de cookies" className="no-print fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-borda bg-painel p-4 shadow-2xl sm:flex sm:items-center sm:gap-4">
      <p className="text-sm text-suave">
        Usamos cookies essenciais para login e para guardar suas simulações neste navegador. Cookies opcionais só com sua autorização.{' '}
        <Link href="/politica-de-privacidade" className="text-teal underline">Política de Privacidade</Link>.
      </p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button type="button" className="btn-secundario" onClick={() => decidir('essenciais')}>Só essenciais</button>
        <button type="button" className="btn-primario" onClick={() => decidir('todos')}>Aceitar</button>
      </div>
    </div>
  )
}
