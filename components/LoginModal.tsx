'use client'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useApp } from '@/lib/store'
import { validarEmail } from '@/lib/validators'

export function LoginModal({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const { entrar, modoDemo, entrarComoAssinanteTeste } = useApp()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!validarEmail(email)) return setErro('Informe um e-mail válido.')
    if (senha.length < 6) return setErro('A senha deve ter ao menos 6 caracteres.')
    setEnviando(true)
    const r = await entrar(email, senha)
    setEnviando(false)
    if (!r.ok) return setErro(r.erro ?? 'Não foi possível entrar.')
    setErro('')
    setSenha('')
    fechar()
  }

  return (
    <dialog
      ref={dialogo}
      onClose={fechar}
      aria-labelledby="titulo-login"
      className="m-auto w-[min(92vw,420px)] rounded-2xl border border-borda bg-painel p-0 text-texto backdrop:bg-black/70"
    >
      <form onSubmit={enviar} className="space-y-4 p-6" noValidate>
        <div className="flex items-start justify-between">
          <div>
            <h2 id="titulo-login" className="text-lg font-bold">Entrar na sua conta</h2>
            <p className="text-sm text-suave">Simulação com dados reais é exclusiva para assinantes ativos.</p>
          </div>
          <button type="button" onClick={fechar} className="btn-fantasma -mr-2 -mt-1 px-2" aria-label="Fechar">
            ✕
          </button>
        </div>
        <div>
          <label htmlFor="login-email" className="rotulo">E-mail</label>
          <input id="login-email" type="email" autoComplete="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="login-senha" className="rotulo">Senha</label>
          <input id="login-senha" type="password" autoComplete="current-password" className="campo" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <p aria-live="polite" className="min-h-4 text-xs text-erro">{erro}</p>
        <button type="submit" className="btn-primario w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        {modoDemo && (
          <div className="space-y-2 rounded-lg bg-painel-2 p-2 text-xs text-suave">
            <p>Ambiente de teste: o login comum entra sem assinatura (continua na demonstração).</p>
            <p className="font-mono text-[11px] leading-relaxed">
              pro@cpl.teste · CplPro#2026<br />
              intermediaria@cpl.teste · CplInter#2026<br />
              basico@cpl.teste · CplBasico#2026
            </p>
            <button
              type="button"
              className="btn-secundario w-full py-2 text-xs"
              onClick={() => {
                entrarComoAssinanteTeste()
                fechar()
              }}
            >
              Entrar como assinante de teste (PRO)
            </button>
          </div>
        )}
        <p className="text-center text-sm text-suave">
          Ainda não tem conta?{' '}
          <Link href="/#planos" onClick={fechar} className="font-semibold text-teal hover:underline">
            Escolha um plano
          </Link>
        </p>
      </form>
    </dialog>
  )
}
