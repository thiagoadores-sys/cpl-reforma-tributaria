'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Campo } from '@/components/checkout/Checkout'
import { LoginModal } from '@/components/LoginModal'
import { ABAS_CONTA } from '@/components/MenuConta'
import { MarcaRelatorio } from './MarcaRelatorio'
import type { FormaPagamento, MetodoPagamento } from '@/lib/data'
import { ORDEM, PLANOS, preco, type Ciclo, type PlanTier } from '@/lib/plans'
import { diasDeTeste, useApp } from '@/lib/store'
import { BotaoPagar } from './BotaoPagar'
import { fmtBRL2 } from '@/lib/taxEngine'
import {
  REGRA_SENHA,
  bandeira,
  forcaSenha,
  mascaraCartao,
  mascaraDocumento,
  mascaraValidade,
  nomeValido,
  requisitosSenha,
  soDigitos,
  validarCVV,
  validarDocumento,
  validarEmail,
  validarLuhn,
  validarValidade,
} from '@/lib/validators'

type Aba = (typeof ABAS_CONTA)[number]['id']
const ehAba = (v: string | null): v is Aba => ABAS_CONTA.some((a) => a.id === v)

export function MinhaConta() {
  const { pronto, usuario, tier, assinante } = useApp()
  const parametro = useSearchParams().get('aba')
  const abas = ABAS_CONTA.filter((a) => !a.pro || tier === 'pro')
  const aba: Aba = ehAba(parametro) && abas.some((a) => a.id === parametro) ? parametro : 'perfil'
  const [login, setLogin] = useState(false)

  if (!pronto) return null
  if (!usuario) {
    return (
      <div className="container-cpl max-w-xl py-16 text-center">
        <h1 className="text-3xl font-bold">Minha conta</h1>
        <p className="mt-2 text-suave">Entre para ver e alterar os dados da sua conta.</p>
        <button type="button" className="btn-primario mt-6" onClick={() => setLogin(true)}>Entrar</button>
        <LoginModal aberto={login} fechar={() => setLogin(false)} />
      </div>
    )
  }

  return (
    <div className="container-cpl py-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal">Minha conta</p>
      <h1 className="text-3xl font-bold tracking-tight">{abas.find((a) => a.id === aba)?.rotulo}</h1>
      {/* No sistema, as seções ficam na barra lateral; fora dele (sem assinatura ativa), aqui */}
      <div className={`mt-6 grid gap-6 ${assinante ? '' : 'md:grid-cols-[220px_1fr]'}`}>
        <nav aria-label="Seções da conta" className={`gap-1 overflow-x-auto md:flex-col ${assinante ? 'hidden' : 'flex'}`}>
          {abas.map((a) => (
            <Link
              key={a.id}
              href={`/conta?aba=${a.id}`}
              aria-current={aba === a.id ? 'page' : undefined}
              className={`whitespace-nowrap rounded-xl px-3 py-2.5 text-sm ${aba === a.id ? 'bg-teal/15 font-semibold text-teal' : 'text-suave hover:bg-painel hover:text-texto'}`}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          {aba === 'perfil' && <Perfil />}
          {aba === 'acesso' && <Acesso />}
          {aba === 'marca' && <MarcaRelatorio />}
          {aba === 'assinatura' && <GerenciarAssinatura />}
          {aba === 'pagamento' && <Pagamento />}
        </div>
      </div>
    </div>
  )
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {descricao && <p className="text-sm text-suave">{descricao}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Aviso({ ok, texto }: { ok: boolean; texto: string }) {
  if (!texto) return null
  return <p role={ok ? 'status' : 'alert'} className={`text-sm ${ok ? 'text-sucesso' : 'text-erro'}`}>{texto}</p>
}

// ---------- Perfil ----------
function Perfil() {
  const { usuario, perfil, salvarPerfil, modoDemo } = useApp()
  const [nome, setNome] = useState(usuario?.nome ?? '')
  const [documento, setDocumento] = useState(perfil.documento ? mascaraDocumento(perfil.documento) : '')
  const [organizacao, setOrganizacao] = useState(perfil.organizacao)
  const [msg, setMsg] = useState({ ok: true, texto: '' })
  const [salvando, setSalvando] = useState(false)
  const erros = {
    nome: !nomeValido(nome) && 'Informe nome e sobrenome.',
    documento: documento && !validarDocumento(documento) && 'CPF ou CNPJ inválido.',
    organizacao: organizacao.trim().length < 2 && 'Informe o nome da empresa ou do escritório.',
  }
  const valido = !erros.nome && !erros.documento && !erros.organizacao

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!valido) return setMsg({ ok: false, texto: 'Confira os campos destacados.' })
    setSalvando(true)
    try {
      await salvarPerfil({ nome: nome.trim(), documento: soDigitos(documento), organizacao: organizacao.trim() })
      setMsg({ ok: true, texto: 'Perfil atualizado.' })
    } catch (er) {
      setMsg({ ok: false, texto: (er as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Secao titulo="Perfil" descricao="Dados de quem usa a conta e da empresa ou escritório assinante.">
      <form onSubmit={enviar} className="grid max-w-xl gap-4" noValidate>
        <Campo rotulo="Nome completo" valor={nome} onChange={setNome} erro={erros.nome} autoComplete="name" />
        <Campo rotulo="CPF ou CNPJ" valor={documento} onChange={(v) => setDocumento(mascaraDocumento(v))} erro={erros.documento} inputMode="numeric" />
        <Campo rotulo="Empresa ou escritório" valor={organizacao} onChange={setOrganizacao} erro={erros.organizacao} autoComplete="organization" ajuda="Aparece nos relatórios e no cabeçalho da conta." />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar perfil'}</button>
          <Aviso {...msg} />
        </div>
        {modoDemo && <p className="text-xs text-suave">Ambiente de demonstração: as alterações ficam só neste navegador.</p>}
      </form>
    </Secao>
  )
}

// ---------- Login e senha ----------
function Acesso() {
  const { usuario, alterarEmail, alterarSenha } = useApp()
  const [email, setEmail] = useState('')
  const [msgEmail, setMsgEmail] = useState({ ok: true, texto: '' })
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [nova2, setNova2] = useState('')
  const [msgSenha, setMsgSenha] = useState({ ok: true, texto: '' })
  const [enviando, setEnviando] = useState<'' | 'email' | 'senha'>('')

  async function trocarEmail(e: FormEvent) {
    e.preventDefault()
    setEnviando('email')
    try {
      setMsgEmail({ ok: true, texto: await alterarEmail(email) })
      setEmail('')
    } catch (er) {
      setMsgEmail({ ok: false, texto: (er as Error).message })
    } finally {
      setEnviando('')
    }
  }

  async function trocarSenha(e: FormEvent) {
    e.preventDefault()
    if (!atual) return setMsgSenha({ ok: false, texto: 'Informe a senha atual.' })
    if (nova !== nova2) return setMsgSenha({ ok: false, texto: 'A confirmação não confere com a nova senha.' })
    setEnviando('senha')
    try {
      await alterarSenha(atual, nova)
      setMsgSenha({ ok: true, texto: 'Senha alterada. Use a nova senha no próximo login.' })
      setAtual('')
      setNova('')
      setNova2('')
    } catch (er) {
      setMsgSenha({ ok: false, texto: (er as Error).message })
    } finally {
      setEnviando('')
    }
  }

  return (
    <>
      <Secao titulo="E-mail de login" descricao={`Atual: ${usuario?.email}`}>
        <form onSubmit={trocarEmail} className="grid max-w-xl gap-4" noValidate>
          <Campo rotulo="Novo e-mail" tipo="email" valor={email} onChange={setEmail} erro={email && !validarEmail(email) && 'E-mail inválido.'} autoComplete="email" inputMode="email" />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-secundario" disabled={enviando === 'email' || !validarEmail(email)}>
              {enviando === 'email' ? 'Enviando…' : 'Alterar e-mail'}
            </button>
            <Aviso {...msgEmail} />
          </div>
        </form>
      </Secao>
      <Secao titulo="Senha" descricao={REGRA_SENHA}>
        <form onSubmit={trocarSenha} className="grid max-w-xl gap-4" noValidate>
          <Campo rotulo="Senha atual" tipo="password" valor={atual} onChange={setAtual} autoComplete="current-password" />
          <Campo rotulo="Nova senha" tipo="password" valor={nova} onChange={setNova} erro={nova && !forcaSenha(nova).ok && forcaSenha(nova).dica} autoComplete="new-password" />
          <ul className="grid gap-1 text-xs sm:grid-cols-2" aria-label="Requisitos da senha">
            {requisitosSenha(nova).map((r) => (
              <li key={r.texto} className={r.ok ? 'text-sucesso' : 'text-suave'}>
                <span aria-hidden="true">{r.ok ? '✓' : '○'}</span> {r.texto}
                <span className="sr-only">{r.ok ? ' (atendido)' : ' (pendente)'}</span>
              </li>
            ))}
          </ul>
          <Campo rotulo="Confirmar nova senha" tipo="password" valor={nova2} onChange={setNova2} erro={nova2 && nova2 !== nova && 'As senhas não conferem.'} autoComplete="new-password" />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primario" disabled={enviando === 'senha' || !forcaSenha(nova).ok || nova !== nova2}>
              {enviando === 'senha' ? 'Alterando…' : 'Alterar senha'}
            </button>
            <Aviso {...msgSenha} />
          </div>
        </form>
      </Secao>
    </>
  )
}

// ---------- Assinatura ----------
const STATUS: Record<string, string> = {
  ativa: 'Ativa',
  pendente: 'Aguardando pagamento',
  teste: 'Teste grátis',
  inadimplente: 'Pagamento em atraso',
  cancelada: 'Cancelada',
}
const fmtDataHora = (iso: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '')

function GerenciarAssinatura() {
  const { assinatura, pedidosAssinatura, pedirMudancaAssinatura } = useApp()
  const diasTeste = diasDeTeste(assinatura)
  const atualTier = assinatura?.tier ?? 'basica'
  const atualCiclo = assinatura?.ciclo ?? 'mensal'
  const [tier, setTier] = useState<PlanTier>(atualTier)
  const [ciclo, setCiclo] = useState<Ciclo>(atualCiclo)
  const [msgTroca, setMsgTroca] = useState({ ok: true, texto: '' })
  const [motivo, setMotivo] = useState('')
  const [ciente, setCiente] = useState(false)
  const [msgCancel, setMsgCancel] = useState({ ok: true, texto: '' })
  const [enviando, setEnviando] = useState<'' | 'troca' | 'cancelamento'>('')

  if (!assinatura) {
    return (
      <Secao titulo="Gerenciar assinatura" descricao="Sua conta ainda não tem assinatura.">
        <Link href="/#planos" className="btn-primario">Ver planos</Link>
      </Secao>
    )
  }

  const valorAtual = preco(atualTier, atualCiclo)
  const valorNovo = preco(tier, ciclo)
  const mesmo = tier === atualTier && ciclo === atualCiclo
  const abertos = pedidosAssinatura.filter((p) => p.status === 'aberto')
  const trocaAberta = abertos.find((p) => p.tipo === 'troca')
  const cancelAberto = abertos.find((p) => p.tipo === 'cancelamento')

  async function pedir(tipo: 'troca' | 'cancelamento') {
    setEnviando(tipo)
    try {
      await pedirMudancaAssinatura(tipo === 'troca' ? { tipo, tier, ciclo } : { tipo, motivo })
      if (tipo === 'troca') setMsgTroca({ ok: true, texto: 'Pedido de troca registrado. A CPL confirma a mudança e o novo valor por e-mail.' })
      else setMsgCancel({ ok: true, texto: 'Pedido de cancelamento registrado. O acesso continua até o fim do período já pago.' })
    } catch (er) {
      ;(tipo === 'troca' ? setMsgTroca : setMsgCancel)({ ok: false, texto: (er as Error).message })
    } finally {
      setEnviando('')
    }
  }

  return (
    <>
      <Secao titulo="Sua assinatura">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Plano</dt><dd className="font-bold">{PLANOS[atualTier].nome}</dd></div>
          <div className="rounded-xl bg-painel-2 p-3"><dt className="text-xs text-suave">Cobrança</dt><dd className="font-bold">{atualCiclo === 'anual' ? 'Anual' : 'Mensal'}</dd></div>
          <div className="rounded-xl bg-painel-2 p-3">
            <dt className="text-xs text-suave">Valor</dt>
            <dd className="font-bold">{fmtBRL2(valorAtual.total)}{atualCiclo === 'anual' ? '/ano' : '/mês'}</dd>
          </div>
          <div className="rounded-xl bg-painel-2 p-3">
            <dt className="text-xs text-suave">Situação</dt>
            <dd className={`font-bold ${assinatura.status === 'ativa' ? 'text-sucesso' : 'text-alerta'}`}>{STATUS[assinatura.status] ?? assinatura.status}</dd>
            {assinatura.desde && <dd className="text-xs text-suave">desde {fmtDataHora(assinatura.desde)}</dd>}
          </div>
        </dl>
        {assinatura.status !== 'ativa' && (
          <div className="mt-4 rounded-xl border border-teal/50 bg-teal/5 p-4">
            <p className="font-semibold">
              {assinatura.status === 'teste' && diasTeste > 0
                ? `Seu teste grátis termina em ${diasTeste} dia(s). Assine para não perder o acesso.`
                : assinatura.status === 'teste'
                  ? 'Seu teste grátis terminou. Assine para voltar a usar o sistema com os seus dados.'
                  : assinatura.status === 'inadimplente'
                    ? 'Há um pagamento em atraso. Regularize para manter o acesso.'
                    : 'Sua assinatura não está ativa.'}
            </p>
            <div className="mt-3"><BotaoPagar rotulo={assinatura.status === 'inadimplente' ? 'Pagar agora' : undefined} /></div>
          </div>
        )}
        {abertos.length > 0 && (
          <div className="mt-4 rounded-xl border border-alerta/40 p-3 text-sm">
            <p className="font-semibold text-alerta">Pedidos em andamento</p>
            <ul className="mt-1 space-y-0.5 text-suave">
              {abertos.map((p) => (
                <li key={p.id}>
                  {p.tipo === 'troca' ? `Troca para ${PLANOS[p.tier!].nome} (${p.ciclo === 'anual' ? 'anual' : 'mensal'})` : 'Cancelamento'} · pedido em {fmtDataHora(p.criadoEm)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Secao>

      <Secao titulo="Trocar de plano" descricao="Escolha o plano e a forma de cobrança. A diferença é calculada de forma proporcional na próxima cobrança.">
        <fieldset>
          <legend className="sr-only">Plano</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {ORDEM.map((t) => (
              <label key={t} className={`cursor-pointer rounded-xl border p-3 ${tier === t ? 'border-teal bg-teal/10' : 'border-borda hover:border-teal/50'}`}>
                <input type="radio" name="plano" value={t} checked={tier === t} onChange={() => setTier(t)} className="sr-only" />
                <span className="block font-semibold">{PLANOS[t].nome}{t === atualTier && <span className="chip ml-2 border-teal/40 text-teal">Atual</span>}</span>
                <span className="text-sm text-suave">{fmtBRL2(preco(t, ciclo).porMes)}/mês</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-4 flex flex-wrap gap-2">
          <legend className="rotulo w-full">Cobrança</legend>
          {(['mensal', 'anual'] as Ciclo[]).map((c) => (
            <label key={c} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${ciclo === c ? 'border-teal bg-teal/10 text-teal' : 'border-borda text-suave'}`}>
              <input type="radio" name="ciclo" value={c} checked={ciclo === c} onChange={() => setCiclo(c)} className="sr-only" />
              {c === 'anual' ? `Anual (${Math.round(PLANOS[tier].descontoAnual * 100)}% de desconto)` : 'Mensal'}
            </label>
          ))}
        </fieldset>
        <p className="mt-4 text-sm">
          {mesmo ? (
            <span className="text-suave">Este já é o seu plano atual.</span>
          ) : (
            <>
              Novo valor: <strong>{fmtBRL2(valorNovo.total)}{ciclo === 'anual' ? '/ano' : '/mês'}</strong>
              {ciclo === 'anual' && <span className="text-suave"> (economia de {fmtBRL2(valorNovo.desconto)} no ano)</span>}
            </>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primario" disabled={mesmo || Boolean(trocaAberta) || enviando === 'troca'} onClick={() => pedir('troca')}>
            {enviando === 'troca' ? 'Enviando…' : trocaAberta ? 'Troca já solicitada' : 'Solicitar troca de plano'}
          </button>
          <Aviso {...msgTroca} />
        </div>
      </Secao>

      <Secao titulo="Cancelar assinatura" descricao="O acesso continua até o fim do período já pago. Depois disso, a carteira e as simulações salvas ficam guardadas por 90 dias.">
        {cancelAberto ? (
          <p className="text-sm text-alerta">Cancelamento solicitado em {fmtDataHora(cancelAberto.criadoEm)}.</p>
        ) : (
          <details>
            <summary className="cursor-pointer text-sm text-erro hover:underline">Quero cancelar a assinatura</summary>
            <div className="mt-3 grid max-w-xl gap-3">
              <label htmlFor="motivo" className="rotulo">Conte o motivo (opcional)</label>
              <textarea id="motivo" className="campo min-h-24" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 accent-teal" checked={ciente} onChange={(e) => setCiente(e.target.checked)} />
                Entendo que, ao fim do período pago, perco o acesso ao simulador, à carteira e aos relatórios.
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn-secundario border-erro/60 text-erro" disabled={!ciente || enviando === 'cancelamento'} onClick={() => pedir('cancelamento')}>
                  {enviando === 'cancelamento' ? 'Enviando…' : 'Solicitar cancelamento'}
                </button>
                <Aviso {...msgCancel} />
              </div>
            </div>
          </details>
        )}
      </Secao>
    </>
  )
}

// ---------- Forma de pagamento ----------
const METODOS: { id: MetodoPagamento; rotulo: string }[] = [
  { id: 'credito', rotulo: 'Cartão de crédito' },
  { id: 'debito', rotulo: 'Cartão de débito' },
  { id: 'pix', rotulo: 'PIX' },
  { id: 'boleto', rotulo: 'Boleto' },
]
const ROTULO_METODO: Record<MetodoPagamento, string> = { credito: 'Cartão de crédito', debito: 'Cartão de débito', pix: 'PIX', boleto: 'Boleto' }

function descricaoPagamento(f: FormaPagamento) {
  if (f.metodo === 'credito' || f.metodo === 'debito') return `${f.bandeira ?? 'Cartão'} terminado em ${f.final} · validade ${f.validade}`
  if (f.metodo === 'pix') return 'QR Code PIX enviado por e-mail a cada cobrança'
  return 'Boleto enviado por e-mail com vencimento em 3 dias úteis'
}

function Pagamento() {
  const { pagamento, salvarPagamento } = useApp()
  const [editando, setEditando] = useState(!pagamento)
  const [metodo, setMetodo] = useState<MetodoPagamento>(pagamento?.metodo ?? 'credito')
  const [cartao, setCartao] = useState({ numero: '', nome: '', validade: '', cvv: '' })
  const [msg, setMsg] = useState({ ok: true, texto: '' })
  const [salvando, setSalvando] = useState(false)
  const ehCartao = metodo === 'credito' || metodo === 'debito'
  const amex = bandeira(cartao.numero) === 'Amex'
  const erros = {
    numero: !validarLuhn(cartao.numero) && 'Número de cartão inválido.',
    nome: cartao.nome.trim().length < 3 && 'Informe o nome como está no cartão.',
    validade: !validarValidade(cartao.validade) && 'Validade inválida ou vencida.',
    cvv: !validarCVV(cartao.cvv, amex) && 'Código de segurança inválido.',
  }
  const cartaoOk = !erros.numero && !erros.nome && !erros.validade && !erros.cvv
  const igual = !ehCartao && pagamento?.metodo === metodo

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (ehCartao && !cartaoOk) return setMsg({ ok: false, texto: 'Confira os dados do cartão.' })
    setSalvando(true)
    try {
      // Nunca guardamos o número completo nem o código de segurança: só bandeira, final e validade.
      await salvarPagamento({
        metodo,
        ...(ehCartao
          ? { bandeira: bandeira(cartao.numero) || 'Cartão', final: soDigitos(cartao.numero).slice(-4), validade: cartao.validade, titular: cartao.nome.trim().toUpperCase() }
          : {}),
        atualizadoEm: new Date().toISOString(),
      })
      setCartao({ numero: '', nome: '', validade: '', cvv: '' })
      setEditando(false)
      setMsg({ ok: true, texto: 'Forma de pagamento atualizada. Ela vale a partir da próxima cobrança.' })
    } catch (er) {
      setMsg({ ok: false, texto: (er as Error).message })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Secao titulo="Forma de pagamento" descricao="A assinatura precisa sempre de uma forma de pagamento. Você pode trocá-la, mas não removê-la; para encerrar, cancele a assinatura.">
      {pagamento ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-painel-2 p-4">
          <div>
            <p className="text-xs text-suave">Forma atual</p>
            <p className="font-semibold">{ROTULO_METODO[pagamento.metodo]}</p>
            <p className="text-sm text-suave">{descricaoPagamento(pagamento)}</p>
          </div>
          {!editando && (
            <button type="button" className="btn-secundario" onClick={() => { setEditando(true); setMsg({ ok: true, texto: '' }) }}>
              Trocar forma de pagamento
            </button>
          )}
        </div>
      ) : (
        <p role="alert" className="rounded-xl border border-alerta/50 p-4 text-sm text-alerta">
          Nenhuma forma de pagamento cadastrada. Cadastre uma para manter a assinatura ativa.
        </p>
      )}
      <div className="mt-3"><Aviso {...msg} /></div>

      {editando && (
        <form onSubmit={enviar} className="mt-4 grid max-w-xl gap-4" noValidate>
          <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {METODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={metodo === m.id}
                onClick={() => setMetodo(m.id)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${metodo === m.id ? 'border-teal bg-teal/10 text-teal' : 'border-borda text-suave hover:text-texto'}`}
              >
                {m.rotulo}
              </button>
            ))}
          </div>
          {ehCartao ? (
            <>
              <Campo
                rotulo="Número do cartão"
                valor={cartao.numero}
                onChange={(v) => setCartao({ ...cartao, numero: mascaraCartao(v) })}
                erro={erros.numero}
                inputMode="numeric"
                autoComplete="cc-number"
                ajuda={bandeira(cartao.numero) ? `Bandeira: ${bandeira(cartao.numero)}` : undefined}
              />
              <Campo rotulo="Nome impresso no cartão" valor={cartao.nome} onChange={(v) => setCartao({ ...cartao, nome: v })} erro={erros.nome} autoComplete="cc-name" />
              <div className="grid grid-cols-2 gap-4">
                <Campo rotulo="Validade (MM/AA)" valor={cartao.validade} onChange={(v) => setCartao({ ...cartao, validade: mascaraValidade(v) })} erro={erros.validade} inputMode="numeric" autoComplete="cc-exp" />
                <Campo rotulo="Código de segurança" valor={cartao.cvv} onChange={(v) => setCartao({ ...cartao, cvv: soDigitos(v).slice(0, 4) })} erro={erros.cvv} inputMode="numeric" autoComplete="cc-csc" />
              </div>
              <p className="text-xs text-suave">O cartão é validado pelo gateway de pagamento. Guardamos só a bandeira, os 4 últimos dígitos e a validade.</p>
            </>
          ) : (
            <p className="rounded-xl bg-painel-2 p-3 text-sm text-suave">
              {metodo === 'pix'
                ? 'A cada cobrança, você recebe por e-mail o QR Code e o código copia-e-cola do PIX.'
                : 'A cada cobrança, você recebe o boleto por e-mail, com vencimento em 3 dias úteis. A compensação leva até 2 dias úteis.'}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primario" disabled={salvando || igual || (ehCartao && !cartaoOk)}>
              {salvando ? 'Salvando…' : igual ? 'Já é a forma atual' : 'Salvar forma de pagamento'}
            </button>
            {pagamento && (
              <button type="button" className="btn-fantasma" onClick={() => setEditando(false)}>
                Manter a atual
              </button>
            )}
          </div>
        </form>
      )}
    </Secao>
  )
}
