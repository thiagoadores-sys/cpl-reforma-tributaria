'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { gerarBoleto, gerarPixCopiaECola, matrizIlustrativa, somarDiasUteis } from '@/lib/pagamentos'
import { ORDEM, PLANOS, isCiclo, isPlanTier, preco, type Ciclo, type PlanTier } from '@/lib/plans'
import { useApp } from '@/lib/store'
import { createClient } from '@/lib/supabase/client'
import { fmtBRL2 } from '@/lib/taxEngine'
import {
  bandeira, forcaSenha, REGRA_SENHA, mascaraCEP, mascaraCartao, mascaraDocumento, mascaraValidade, nomeValido, soDigitos,
  validarCEP, validarCVV, validarDocumento, validarEmail, validarLuhn, validarValidade,
} from '@/lib/validators'

type Metodo = 'pix' | 'credito' | 'debito' | 'boleto'
const METODOS: { id: Metodo; rotulo: string }[] = [
  { id: 'pix', rotulo: 'PIX' },
  { id: 'credito', rotulo: 'Cartão de crédito' },
  { id: 'debito', rotulo: 'Cartão de débito' },
  { id: 'boleto', rotulo: 'Boleto' },
]

/** Campo com validação em tempo real (erro aparece após o primeiro toque). */
export function Campo({
  rotulo, valor, onChange, erro, tipo = 'text', autoComplete, inputMode, placeholder, ajuda,
}: {
  rotulo: string; valor: string; onChange: (v: string) => void; erro?: string | false; tipo?: string
  autoComplete?: string; inputMode?: 'numeric' | 'email' | 'text'; placeholder?: string; ajuda?: ReactNode
}) {
  const id = useId()
  const [tocado, setTocado] = useState(false)
  const mostrar = tocado && erro
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      <input
        id={id}
        type={tipo}
        className={`campo ${mostrar ? 'campo-erro' : ''}`}
        value={valor}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-invalid={Boolean(mostrar)}
        aria-describedby={mostrar ? `${id}-erro` : undefined}
        onBlur={() => setTocado(true)}
        onChange={(e) => {
          if (valor.length > 2) setTocado(true)
          onChange(e.target.value)
        }}
      />
      {mostrar ? <p id={`${id}-erro`} className="msg-erro">{erro}</p> : ajuda ? <p className="mt-1 text-xs text-suave">{ajuda}</p> : null}
    </div>
  )
}

export function Checkout() {
  const busca = useSearchParams()
  const router = useRouter()
  const { assinar, modoDemo } = useApp()

  const [tier, setTier] = useState<PlanTier>('intermediaria')
  const [ciclo, setCiclo] = useState<Ciclo>('anual')
  useEffect(() => {
    const p = busca.get('plano')
    const c = busca.get('ciclo')
    if (isPlanTier(p)) setTier(p)
    if (isCiclo(c)) setCiclo(c)
  }, [busca])

  // Cadastro
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [documento, setDocumento] = useState('')
  const [escritorio, setEscritorio] = useState(false)
  const [razao, setRazao] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')

  // Pagamento (dados de cartão ficam só neste componente; nunca são persistidos)
  const [metodo, setMetodo] = useState<Metodo>('pix')
  const [cartao, setCartao] = useState({ numero: '', nome: '', validade: '', cvv: '', parcelas: 1 })
  const [cep, setCep] = useState('')
  const [pix, setPix] = useState<{ codigo: string; status: 'aguardando' | 'verificando' | 'pago' } | null>(null)
  const [boleto, setBoleto] = useState<{ linha: string; vencimento: Date } | null>(null)
  const [termos, setTermos] = useState(false)
  // Teste grátis de 7 dias sem cartão é o caminho padrão; pagar agora só existe na demonstração (simulado).
  // No site publicado, o pagamento é feito depois, pela página segura do gateway (Minha conta → Assinatura).
  const [modo, setModo] = useState<'teste' | 'pagar'>('teste')
  const [estado, setEstado] = useState<'form' | 'processando' | 'concluido'>('form')
  const [erroGeral, setErroGeral] = useState('')

  const v = preco(tier, ciclo)
  const plano = PLANOS[tier]
  const docDig = soDigitos(documento)
  const exigeRazao = escritorio || docDig.length === 14

  const erros = {
    nome: !nomeValido(nome) && 'Informe nome e sobrenome.',
    email: !validarEmail(email) && 'E-mail inválido.',
    documento: !validarDocumento(documento) && 'CPF ou CNPJ inválido (confira os dígitos).',
    razao: exigeRazao && razao.trim().length < 3 && 'Informe a razão social ou o nome do escritório.',
    senha: !forcaSenha(senha).ok && forcaSenha(senha).dica,
    senha2: (senha2 !== senha || !senha2) && 'As senhas não conferem.',
  }
  const cadastroOk = !Object.values(erros).some(Boolean)

  const amex = bandeira(cartao.numero) === 'Amex'
  const errosCartao = {
    numero: !validarLuhn(cartao.numero) && 'Número de cartão inválido.',
    nome: cartao.nome.trim().length < 3 && 'Informe o nome como está no cartão.',
    validade: !validarValidade(cartao.validade) && 'Validade inválida ou vencida (MM/AA).',
    cvv: !validarCVV(cartao.cvv, amex) && (amex ? 'CVV com 4 dígitos.' : 'CVV com 3 ou 4 dígitos.'),
  }
  const cartaoOk = !Object.values(errosCartao).some(Boolean)
  const erroCep = !validarCEP(cep) && 'CEP inválido.'

  const pagamentoOk =
    metodo === 'pix' ? pix?.status === 'pago' : metodo === 'boleto' ? Boolean(boleto) && !erroCep && validarDocumento(documento) : cartaoOk
  const podeConfirmar = cadastroOk && (modo === 'teste' || pagamentoOk) && termos && estado === 'form'

  const parcelasMax = ciclo === 'anual' ? 12 : 1
  const txid = useMemo(() => `CPL${Date.now().toString(36).toUpperCase()}`, [])

  function gerarPix() {
    setPix({ codigo: gerarPixCopiaECola(v.total, txid), status: 'aguardando' })
  }
  function verificarPix() {
    setPix((p) => (p ? { ...p, status: 'verificando' } : p))
    setTimeout(() => setPix((p) => (p ? { ...p, status: 'pago' } : p)), 1500) // [SIMULADO] webhook do gateway
  }
  function gerarBoletoAgora() {
    const venc = somarDiasUteis(new Date(), 3)
    setBoleto({ linha: gerarBoleto(v.total, `${docDig}${Date.now()}`, venc).linha, vencimento: venc })
  }

  async function confirmar() {
    if (!podeConfirmar) return
    setEstado('processando')
    setErroGeral('')
    try {
      if (!modoDemo) {
        // Cria a conta; o trigger do banco cria a organização com status "pendente".
        // A ativação do plano deve vir do webhook do gateway (servidor, chave secreta).
        const { error } = await createClient().auth.signUp({
          email,
          password: senha,
          options: { data: { nome, documento: docDig, organizacao: razao || nome, escritorio, plano: tier, ciclo, teste: modo === 'teste' } },
        })
        if (error) throw new Error(error.message)
      } else {
        await new Promise((r) => setTimeout(r, 900))
      }
      const ativa = modoDemo && metodo !== 'boleto'
      const cartaoUsado = modo === 'pagar' && (metodo === 'credito' || metodo === 'debito')
      const fimTeste = new Date(Date.now() + 7 * 86_400_000).toISOString()
      assinar(
        modo === 'teste'
          ? { tier, ciclo, status: modoDemo ? 'teste' : 'pendente', fimTeste, metodo: '', desde: new Date().toISOString() }
          : { tier, ciclo, status: ativa ? 'ativa' : 'pendente', metodo, desde: new Date().toISOString() },
        { nome, email },
        // Só bandeira, final e validade: o número completo e o CVV nunca são guardados
        modo === 'teste' ? undefined : {
          metodo,
          ...(cartaoUsado
            ? { bandeira: bandeira(cartao.numero), final: soDigitos(cartao.numero).slice(-4), validade: cartao.validade, titular: cartao.nome.trim().toUpperCase() }
            : {}),
          atualizadoEm: new Date().toISOString(),
        },
        { documento: docDig, organizacao: razao || nome }
      )
      setEstado('concluido')
    } catch (e) {
      setErroGeral((e as Error).message || 'Não foi possível concluir. Tente novamente.')
      setEstado('form')
    }
  }

  if (estado === 'concluido' && modo === 'teste') {
    return (
      <div className="container-cpl max-w-2xl py-16 text-center">
        <div aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal text-3xl text-navy">✓</div>
        <h1 className="mt-5 text-3xl font-bold">Seu teste grátis de 7 dias começou!</h1>
        <p className="mt-2 text-suave">
          Plano <strong className="text-texto">{plano.nome}</strong> completo, com dados reais, sem cartão. Depois do teste: {fmtBRL2(v.total)}
          {ciclo === 'anual' ? ' por ano' : ' por mês'}.
        </p>
        <p className="mt-2 text-sm text-suave">
          {modoDemo
            ? 'Ambiente de demonstração: o teste já está ativo neste navegador.'
            : `Confirme o e-mail que enviamos para ${email} e entre com sua senha. Para continuar depois do teste, assine em Minha conta → Assinatura.`}
        </p>
        <div className="mt-8 flex justify-center gap-3">
          {modoDemo ? (
            <button type="button" className="btn-primario" onClick={() => router.push(tier === 'pro' ? '/carteira' : '/simulador')}>
              {tier === 'pro' ? 'Abrir a carteira' : 'Abrir o simulador'}
            </button>
          ) : (
            <Link href="/" className="btn-primario">Ir para o login</Link>
          )}
        </div>
      </div>
    )
  }

  if (estado === 'concluido') {
    const pendente = metodo === 'boleto' || !modoDemo
    return (
      <div className="container-cpl max-w-2xl py-16 text-center">
        <div aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal text-3xl text-navy">✓</div>
        <h1 className="mt-5 text-3xl font-bold">{pendente ? 'Pedido registrado!' : 'Assinatura ativada!'}</h1>
        <p className="mt-2 text-suave">
          Plano <strong className="text-texto">{plano.nome}</strong> · {ciclo === 'anual' ? 'Anual' : 'Mensal'} · {fmtBRL2(v.total)}
          {metodo === 'credito' && cartao.parcelas > 1 ? ` em ${cartao.parcelas}x de ${fmtBRL2(v.total / cartao.parcelas)}` : ''}
        </p>
        <p className="mt-2 text-sm text-suave">
          {metodo === 'boleto'
            ? 'O acesso é liberado após a compensação do boleto (até 3 dias úteis).'
            : !modoDemo
              ? 'Confirme seu e-mail. O plano é liberado assim que o pagamento for confirmado.'
              : `Enviamos a confirmação para ${email}.`}
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <button type="button" className="btn-primario" onClick={() => router.push(tier === 'pro' ? '/carteira' : '/simulador')}>
            {tier === 'pro' ? 'Abrir a carteira' : 'Abrir o simulador'}
          </button>
          <Link href="/" className="btn-secundario">Início</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container-cpl py-8">
      <h1 className="text-3xl font-bold tracking-tight">Cadastro e assinatura</h1>
      <p className="mb-6 text-sm text-suave">Plano {plano.nome}, ciclo {ciclo}. Você pode trocar no resumo ao lado.</p>
      {modoDemo && (
        <p className="mb-6 rounded-xl border border-alerta/50 bg-alerta/10 p-3 text-sm">
          Ambiente de demonstração: nenhuma cobrança real é feita. PIX e boleto são simulados; use cartões de teste do gateway.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card space-y-4" aria-labelledby="t-cadastro">
            <h2 id="t-cadastro" className="font-bold">1. Dados de cadastro</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Nome completo do responsável" valor={nome} onChange={setNome} erro={erros.nome} autoComplete="name" />
              <Campo rotulo="E-mail" tipo="email" valor={email} onChange={setEmail} erro={erros.email} autoComplete="email" inputMode="email" />
              <Campo rotulo="CPF ou CNPJ" valor={documento} onChange={(x) => setDocumento(mascaraDocumento(x))} erro={erros.documento} inputMode="numeric" />
              <Campo
                rotulo={`Razão social / escritório${exigeRazao ? '' : ' (opcional)'}`}
                valor={razao}
                onChange={setRazao}
                erro={erros.razao}
                autoComplete="organization"
              />
              <Campo rotulo="Senha" tipo="password" valor={senha} onChange={setSenha} erro={erros.senha} autoComplete="new-password" ajuda={REGRA_SENHA} />
              <Campo rotulo="Confirmar senha" tipo="password" valor={senha2} onChange={setSenha2} erro={erros.senha2} autoComplete="new-password" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-teal" checked={escritorio} onChange={(e) => setEscritorio(e.target.checked)} />
              Sou escritório de contabilidade / consultoria
            </label>
          </section>

          <section className="card" aria-labelledby="t-comeco">
            <h2 id="t-comeco" className="font-bold">2. Como quer começar?</h2>
            <div role="radiogroup" aria-label="Como quer começar" className="mt-3 grid gap-3 sm:grid-cols-2">
              <button type="button" role="radio" aria-checked={modo === 'teste'} onClick={() => setModo('teste')}
                className={`rounded-xl border p-4 text-left ${modo === 'teste' ? 'border-teal bg-teal/10' : 'border-borda hover:border-teal/50'}`}>
                <span className="block font-semibold">7 dias grátis</span>
                <span className="text-sm text-suave">Sem cartão. Plano completo com os seus dados; assine quando quiser.</span>
              </button>
              {modoDemo ? (
                <button type="button" role="radio" aria-checked={modo === 'pagar'} onClick={() => setModo('pagar')}
                  className={`rounded-xl border p-4 text-left ${modo === 'pagar' ? 'border-teal bg-teal/10' : 'border-borda hover:border-teal/50'}`}>
                  <span className="block font-semibold">Assinar agora</span>
                  <span className="text-sm text-suave">PIX, cartão ou boleto (simulados na demonstração).</span>
                </button>
              ) : (
                <p className="rounded-xl border border-borda p-4 text-sm text-suave">
                  Para assinar, comece pelo teste: o pagamento é feito depois, em <strong className="text-texto">Minha conta → Assinatura</strong>, na página segura do gateway
                  (PIX, boleto ou cartão). Não guardamos dados de cartão.
                </p>
              )}
            </div>
          </section>

          {modo === 'pagar' && (
          <section className="card" aria-labelledby="t-pagamento">
            <h2 id="t-pagamento" className="font-bold">3. Forma de pagamento</h2>
            <div role="tablist" aria-label="Formas de pagamento" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {METODOS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={metodo === m.id}
                  onClick={() => setMetodo(m.id)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${metodo === m.id ? 'border-teal bg-teal/10 text-teal' : 'border-borda text-suave hover:text-texto'}`}
                >
                  {m.rotulo}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="mt-5">
              {metodo === 'pix' && (
                <div className="space-y-4">
                  {!pix ? (
                    <button type="button" className="btn-primario" onClick={gerarPix}>Gerar cobrança PIX de {fmtBRL2(v.total)}</button>
                  ) : (
                    <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
                      <QrIlustrativo semente={pix.codigo} />
                      <div className="space-y-3">
                        <p className="text-sm">Valor: <strong>{fmtBRL2(v.total)}</strong> · expira em 30 minutos</p>
                        <label className="rotulo" htmlFor="pix-codigo">PIX copia e cola (simulado)</label>
                        <textarea id="pix-codigo" readOnly rows={3} className="campo font-mono text-xs" value={pix.codigo} />
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className="btn-secundario" onClick={() => navigator.clipboard?.writeText(pix.codigo)}>Copiar código</button>
                          <button type="button" className="btn-primario" disabled={pix.status !== 'aguardando'} onClick={verificarPix}>
                            {pix.status === 'verificando' ? 'Verificando…' : 'Já paguei — verificar'}
                          </button>
                        </div>
                        <p aria-live="polite" className={`text-sm font-semibold ${pix.status === 'pago' ? 'text-sucesso' : 'text-alerta'}`}>
                          {pix.status === 'pago' ? '✓ Pagamento confirmado' : pix.status === 'verificando' ? 'Consultando o pagamento…' : 'Aguardando pagamento'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(metodo === 'credito' || metodo === 'debito') && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Campo
                      rotulo="Número do cartão"
                      valor={cartao.numero}
                      onChange={(x) => setCartao({ ...cartao, numero: mascaraCartao(x) })}
                      erro={errosCartao.numero}
                      inputMode="numeric"
                      autoComplete="cc-number"
                      ajuda={bandeira(cartao.numero) ? `Bandeira: ${bandeira(cartao.numero)}` : undefined}
                    />
                  </div>
                  <Campo
                    rotulo={metodo === 'credito' ? 'Nome impresso no cartão' : 'Titular do cartão'}
                    valor={cartao.nome}
                    onChange={(x) => setCartao({ ...cartao, nome: x.toUpperCase() })}
                    erro={errosCartao.nome}
                    autoComplete="cc-name"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Campo rotulo="Validade (MM/AA)" valor={cartao.validade} onChange={(x) => setCartao({ ...cartao, validade: mascaraValidade(x) })} erro={errosCartao.validade} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" />
                    <Campo rotulo={metodo === 'credito' ? 'CVV' : 'Código de segurança'} valor={cartao.cvv} onChange={(x) => setCartao({ ...cartao, cvv: soDigitos(x).slice(0, 4) })} erro={errosCartao.cvv} inputMode="numeric" autoComplete="cc-csc" />
                  </div>
                  {metodo === 'credito' ? (
                    <div className="sm:col-span-2">
                      <label htmlFor="parcelas" className="rotulo">Parcelamento</label>
                      <select id="parcelas" className="campo" value={cartao.parcelas} onChange={(e) => setCartao({ ...cartao, parcelas: Number(e.target.value) })}>
                        {Array.from({ length: parcelasMax }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>{n}x de {fmtBRL2(v.total / n)} sem juros</option>
                        ))}
                      </select>
                      {ciclo === 'mensal' && <p className="mt-1 text-xs text-suave">Parcelamento disponível no ciclo anual.</p>}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-painel-2 p-3 text-sm sm:col-span-2">
                      Débito à vista de <strong>{fmtBRL2(v.total)}</strong>. Você confirmará no app do seu banco (3-D Secure).
                    </p>
                  )}
                </div>
              )}

              {metodo === 'boleto' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo rotulo="CPF/CNPJ do pagador" valor={documento} onChange={(x) => setDocumento(mascaraDocumento(x))} erro={erros.documento} inputMode="numeric" />
                    <Campo rotulo="CEP do pagador" valor={cep} onChange={(x) => setCep(mascaraCEP(x))} erro={erroCep} inputMode="numeric" autoComplete="postal-code" />
                  </div>
                  <button type="button" className="btn-primario" disabled={Boolean(erroCep) || !validarDocumento(documento)} onClick={gerarBoletoAgora}>
                    Gerar boleto de {fmtBRL2(v.total)}
                  </button>
                  {boleto && (
                    <div className="rounded-xl border border-borda bg-fundo p-4">
                      <p className="text-xs text-suave">Linha digitável (simulada)</p>
                      <p className="mt-1 break-all font-mono text-sm">{boleto.linha}</p>
                      <p className="mt-3 text-sm">Vencimento: <strong>{boleto.vencimento.toLocaleDateString('pt-BR')}</strong></p>
                      <ul className="mt-2 list-inside list-disc text-xs text-suave">
                        <li>Pague em qualquer banco, lotérica ou app até o vencimento.</li>
                        <li>A compensação leva até 3 dias úteis; o plano é liberado em seguida.</li>
                        <li>Não receber após o vencimento.</li>
                      </ul>
                      <button type="button" className="btn-secundario mt-3" onClick={() => navigator.clipboard?.writeText(boleto.linha.replace(/\D/g, ''))}>
                        Copiar linha digitável
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
          )}
        </div>

        <aside aria-labelledby="t-resumo" className="lg:sticky lg:top-24 lg:self-start">
          <section className="card space-y-4">
            <h2 id="t-resumo" className="font-bold">Resumo do pedido</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="r-plano" className="rotulo">Plano</label>
                <select id="r-plano" className="campo" value={tier} onChange={(e) => setTier(e.target.value as PlanTier)}>
                  {ORDEM.map((t) => <option key={t} value={t}>{PLANOS[t].nome}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="r-ciclo" className="rotulo">Ciclo</label>
                <select id="r-ciclo" className="campo" value={ciclo} onChange={(e) => { setCiclo(e.target.value as Ciclo); setCartao((c) => ({ ...c, parcelas: 1 })) }}>
                  <option value="mensal">Mensal</option>
                  <option value="anual">Anual</option>
                </select>
              </div>
            </div>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-suave">Valor cheio</dt><dd className="tabular-nums">{fmtBRL2(v.cheio)}</dd></div>
              <div className="flex justify-between">
                <dt className="text-suave">Desconto {ciclo === 'anual' ? `anual (${Math.round(v.descontoPct * 100)}%)` : ''}</dt>
                <dd className="tabular-nums text-sucesso">− {fmtBRL2(v.desconto)}</dd>
              </div>
              <div className="flex justify-between border-t border-borda pt-2 text-base font-bold">
                <dt>Total {ciclo === 'anual' ? 'por ano' : 'por mês'}</dt><dd className="tabular-nums">{fmtBRL2(v.total)}</dd>
              </div>
            </dl>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5 accent-teal" checked={termos} onChange={(e) => setTermos(e.target.checked)} />
              <span>
                Li e aceito os <Link href="/termos-de-uso" target="_blank" className="text-teal underline">Termos de Uso</Link> e a{' '}
                <Link href="/politica-de-privacidade" target="_blank" className="text-teal underline">Política de Privacidade</Link>.
              </span>
            </label>
            <ul className="space-y-1 text-xs" aria-label="Pendências">
              <li className={cadastroOk ? 'text-sucesso' : 'text-suave'}>{cadastroOk ? '✓' : '○'} Cadastro completo</li>
              {modo === 'pagar' && (
                <li className={pagamentoOk ? 'text-sucesso' : 'text-suave'}>
                  {pagamentoOk ? '✓' : '○'} {metodo === 'pix' ? 'PIX confirmado' : metodo === 'boleto' ? 'Boleto gerado' : 'Cartão válido'}
                </li>
              )}
              <li className={termos ? 'text-sucesso' : 'text-suave'}>{termos ? '✓' : '○'} Termos aceitos</li>
            </ul>
            <p aria-live="assertive" className="text-sm text-erro">{erroGeral}</p>
            <button type="button" className="btn-primario w-full py-3" disabled={!podeConfirmar} onClick={confirmar}>
              {estado === 'processando' ? 'Processando…' : modo === 'teste' ? 'Começar 7 dias grátis' : metodo === 'boleto' ? 'Finalizar pedido' : 'Confirmar assinatura'}
            </button>
            <p className="text-center text-xs text-suave">
              {modo === 'teste' ? `Sem cobrança agora. Depois do teste, ${fmtBRL2(v.total)}${ciclo === 'anual' ? ' por ano' : ' por mês'} se você assinar.` : 'Pagamento processado em ambiente seguro. Não armazenamos dados de cartão.'}
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

function QrIlustrativo({ semente }: { semente: string }) {
  const m = useMemo(() => matrizIlustrativa(semente), [semente])
  const n = m.length
  return (
    <figure className="w-44">
      <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className="h-44 w-44 rounded-xl bg-white" role="img" aria-label="QR Code ilustrativo da cobrança PIX simulada">
        {m.flatMap((linha, i) => linha.map((on, j) => (on ? <rect key={`${i}-${j}`} x={j} y={i} width="1" height="1" fill="#0B2545" /> : null)))}
      </svg>
      <figcaption className="mt-1 text-center text-[11px] text-suave">QR ilustrativo (simulação)</figcaption>
    </figure>
  )
}
