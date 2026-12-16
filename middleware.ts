import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Renova a sessão do Supabase a cada requisição.
 * As rotas do app continuam navegáveis em modo demonstração; o controle de acesso
 * aos DADOS é feito pelo RLS no banco, e o de recursos por plano, na interface.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key || url.includes('placeholder')) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user && request.nextUrl.pathname === '/') {
    const { data: org } = await supabase.from('organizations').select('plan_tier, subscription_status, trial_ends_at').limit(1).maybeSingle()
    const emTeste = org?.subscription_status === 'teste' && org.trial_ends_at && new Date(org.trial_ends_at) > new Date()
    if (org?.subscription_status === 'ativa' || emTeste) {
      const destino = request.nextUrl.clone()
      destino.pathname = org.plan_tier === 'pro' ? '/carteira' : '/simulador'
      const redirecionar = NextResponse.redirect(destino)
      response.cookies.getAll().forEach((c) => redirecionar.cookies.set(c))
      return redirecionar
    }
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/|.*\\.(?:png|jpg|svg|csv|xlsx)$).*)'],
}
