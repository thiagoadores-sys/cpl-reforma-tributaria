import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'

/** Sem as variáveis de ambiente o app roda em modo demonstração (sem banco). */
export const supabaseConfigurado = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) &&
  !String(process.env.NEXT_PUBLIC_SUPABASE_URL).includes('placeholder')

let cliente: ReturnType<typeof createBrowserClient<Database>> | null = null

export function createClient() {
  if (!cliente) {
    cliente = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    )
  }
  return cliente
}
