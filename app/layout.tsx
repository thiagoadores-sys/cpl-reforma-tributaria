import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { CookieBanner } from '@/components/CookieBanner'
import { Header } from '@/components/Header'
import { Rodape } from '@/components/Rodape'
import { AppProvider } from '@/lib/store'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: 'CPL Soluções Empresariais — Simulador da Reforma Tributária',
    template: '%s | CPL Soluções Empresariais',
  },
  description:
    'Simule o impacto da CBS, do IBS e do Imposto Seletivo na sua empresa de 2026 a 2033: carga, créditos, margem, Simples Híbrido e split payment.',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'CPL Soluções Empresariais',
    images: [{ url: '/brand/cpl-logo.png', width: 1400, height: 440, alt: 'CPL Soluções Empresariais' }],
  },
}

export const viewport: Viewport = { themeColor: '#0B2545' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="min-h-screen">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-teal focus:px-3 focus:py-2 focus:text-navy">
          Pular para o conteúdo
        </a>
        <AppProvider>
          <Header />
          <main id="conteudo">{children}</main>
          <Rodape />
          <CookieBanner />
        </AppProvider>
      </body>
    </html>
  )
}
