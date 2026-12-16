import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

/**
 * Cliente com a chave secreta: ignora o RLS. Usar SÓ em rotas de servidor
 * (webhook de pagamento). Nunca importar em componente do navegador.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SECRET_KEY
  if (!url || !chave) throw new Error('SUPABASE_SECRET_KEY não configurada')
  return createClient<Database>(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
}
