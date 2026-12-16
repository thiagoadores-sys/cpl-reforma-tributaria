'use client'
import { useState, type ReactNode } from 'react'
import { CookieBanner } from '@/components/CookieBanner'
import { Header } from '@/components/Header'
import { Rodape } from '@/components/Rodape'
import { useApp } from '@/lib/store'
import { BarraSuperior, LateralSistema, RodapeSistema } from './AreaDoSistema'

/**
 * Moldura da página: site público (cabeçalho + rodapé) para visitantes e área de sistema
 * (barra lateral + barra superior) para assinantes. O conteúdo fica sempre no MESMO <main>,
 * para que a página não seja recriada (e não perca o que estava na tela) quando a pessoa
 * vira assinante — por exemplo, ao começar o teste grátis ou ao concluir o pagamento.
 */
export function Moldura({ children }: { children: ReactNode }) {
  const { pronto, assinante } = useApp()
  const [gaveta, setGaveta] = useState(false)
  const sistema = pronto && assinante
  return (
    <div className={sistema ? 'sistema min-h-screen' : 'min-h-screen'}>
      {sistema ? <LateralSistema gaveta={gaveta} fechar={() => setGaveta(false)} /> : null}
      <div className={sistema ? 'sistema-conteudo lg:pl-64' : ''}>
        {sistema ? <BarraSuperior abrirMenu={() => setGaveta(true)} /> : pronto ? <Header /> : null}
        <main id="conteudo" className={sistema ? 'pb-12' : ''}>{children}</main>
        {sistema ? <RodapeSistema /> : <Rodape />}
      </div>
      <CookieBanner />
    </div>
  )
}
