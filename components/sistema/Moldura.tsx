'use client'
import type { ReactNode } from 'react'
import { CookieBanner } from '@/components/CookieBanner'
import { Header } from '@/components/Header'
import { Rodape } from '@/components/Rodape'
import { useApp } from '@/lib/store'
import { AreaDoSistema } from './AreaDoSistema'

/**
 * Escolhe a moldura da página: site público (cabeçalho + rodapé) para visitantes,
 * área de sistema (barra lateral) para assinantes logados.
 */
export function Moldura({ children }: { children: ReactNode }) {
  const { pronto, assinante } = useApp()
  if (pronto && assinante) {
    return (
      <>
        <AreaDoSistema>{children}</AreaDoSistema>
        <CookieBanner />
      </>
    )
  }
  return (
    <>
      {pronto && <Header />}
      <main id="conteudo">{children}</main>
      <Rodape />
      <CookieBanner />
    </>
  )
}
