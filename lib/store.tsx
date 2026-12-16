'use client'
/**
 * Estado global do app (React Context).
 * - Modo demonstração: tudo salvo no navegador (localStorage).
 * - Com Supabase configurado: login real, organização e carteira vêm do banco (RLS).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CARTEIRA_DEMO, paraInput, type Empresa } from './companies'
import type { ChavePendencia, Pendencia } from './documentos/extracao'
import {
  abrirPedidoNoBanco,
  atualizarEmpresaNoBanco,
  carregarConta,
  carregarDadosConta,
  enviarLogoNoBanco,
  carregarNotas,
  salvarBranding,
  salvarEmpresas,
  salvarNotas,
  salvarPagamentoNoBanco,
  salvarPerfilNoBanco,
  type FormaPagamento,
  type PedidoAssinatura,
} from './data'
import { mesclarNotas, type Lido, type NotaFiscal, type ResultadoEnvio } from './notas/nfe'
import type { Ciclo, PlanTier } from './plans'
import { forcaSenha, validarEmail } from './validators'
import { createClient, supabaseConfigurado } from './supabase/client'
import { EMPRESA_PADRAO, PARAMS_PADRAO, type Ano, type CenarioId, type EmpresaInput, type TaxParams } from './taxEngine'

export interface Usuario {
  nome: string
  email: string
}

export interface Assinatura {
  tier: PlanTier
  ciclo: Ciclo
  status: 'ativa' | 'pendente' | 'teste' | 'inadimplente' | 'cancelada'
  /** Fim do teste grátis (ISO), quando status = 'teste' */
  fimTeste?: string
  metodo: string
  desde: string
}

export interface Branding {
  nomeEscritorio: string
  logoUrl: string
  corPrimaria: string
  corSecundaria: string
  rodape: string
}

export const BRANDING_CPL: Branding = {
  nomeEscritorio: 'CPL Soluções Empresariais',
  logoUrl: '',
  corPrimaria: '#2DD4BF',
  corSecundaria: '#0B2545',
  rodape: 'Simulação elaborada pela CPL Soluções Empresariais. Valores estimados; não substituem parecer técnico.',
}

interface Estado {
  usuario: Usuario | null
  assinatura: Assinatura | null
  orgId: string | null
  tierDemo: PlanTier // legado: não libera recursos (mantido para não quebrar dados salvos)
  params: TaxParams
  empresas: Empresa[]
  empresaId: string | null
  nomeEmpresa: string
  entrada: EmpresaInput
  cenario: CenarioId
  ano: Ano
  branding: Branding
  /** Pendências da empresa em simulação (dados estimados por falta de documento) */
  pendenciasDados: Pendencia[]
  /** Resumo das notas fiscais por empresa (id da empresa → notas) */
  notas: Record<string, NotaFiscal[]>
  /** Minha conta */
  perfil: { documento: string; organizacao: string }
  pagamento: FormaPagamento | null
  pedidosAssinatura: PedidoAssinatura[]
}

const INICIAL: Estado = {
  usuario: null,
  assinatura: null,
  orgId: null,
  tierDemo: 'basica',
  params: PARAMS_PADRAO,
  empresas: CARTEIRA_DEMO,
  empresaId: null,
  nomeEmpresa: 'Minha empresa',
  entrada: EMPRESA_PADRAO,
  cenario: 'base',
  ano: 2033,
  branding: BRANDING_CPL,
  pendenciasDados: [],
  notas: {},
  perfil: { documento: '', organizacao: '' },
  pagamento: null,
  pedidosAssinatura: [],
}

const CHAVE = 'cpl-reforma-v1'

/**
 * Contas de TESTE do modo demonstração (sem Supabase). Não valem com o banco configurado:
 * em produção, login e assinatura vêm só do Supabase.
 */
export const CONTAS_TESTE: Record<string, { senha: string; plano: PlanTier }> = {
  'pro@cpl.teste': { senha: 'Cplreforma@2027', plano: 'pro' },
  'intermediaria@cpl.teste': { senha: 'Cplreforma@2027', plano: 'intermediaria' },
  'basico@cpl.teste': { senha: 'Cplreforma@2027', plano: 'basica' },
}

interface Contexto extends Estado {
  tier: PlanTier
  /** Login + assinatura ATIVA. Sem isso, o simulador mostra só a demonstração com empresas fictícias. */
  assinante: boolean
  pronto: boolean
  modoDemo: boolean
  atualizar: (p: Partial<Estado>) => void
  setEntrada: (p: Partial<EmpresaInput>) => void
  setParams: (p: Partial<TaxParams>) => void
  selecionarEmpresa: (id: string | null) => void
  adicionarEmpresas: (lista: Empresa[], origem?: 'manual' | 'planilha' | 'documentos') => Promise<void>
  atualizarBranding: (b: Branding) => Promise<void>
  entrar: (email: string, senha: string) => Promise<{ ok: boolean; erro?: string }>
  sair: () => Promise<void>
  assinar: (a: Assinatura, u: Usuario, pagamento?: FormaPagamento, perfil?: Estado['perfil']) => void
  entrarComoAssinanteTeste: () => void
  restaurarPadroes: () => void
  carregarNotasEmpresa: (empresaId: string) => Promise<void>
  enviarNotas: (empresaId: string, lidos: { arquivo: string; lido: Lido }[]) => Promise<ResultadoEnvio>
  /** Lote de vários clientes: cada um recebe as notas dele (já distribuídas pelo CNPJ) */
  enviarNotasCarteira: (porCliente: Map<string, { arquivo: string; lido: Lido }[]>) => Promise<{ id: string; resultado: ResultadoEnvio }[]>
  atualizarEmpresa: (empresaId: string, dados: Partial<Empresa>) => Promise<void>
  salvarPerfil: (p: { nome: string; documento: string; organizacao: string }) => Promise<void>
  alterarSenha: (atual: string, nova: string) => Promise<void>
  alterarEmail: (novo: string) => Promise<string>
  salvarPagamento: (f: FormaPagamento) => Promise<void>
  pedirMudancaAssinatura: (p: { tipo: 'troca' | 'cancelamento'; tier?: PlanTier; ciclo?: Ciclo; motivo?: string }) => Promise<void>
  /** Envia a imagem da logo e devolve o endereço para usar no relatório */
  enviarLogo: (arquivo: File) => Promise<string>
}

const Ctx = createContext<Contexto | null>(null)

/** Ativa, ou em teste grátis ainda dentro do prazo. */
export function assinaturaValida(a: Assinatura | null | undefined, agora = Date.now()) {
  if (!a) return false
  if (a.status === 'ativa') return true
  return a.status === 'teste' && Boolean(a.fimTeste) && new Date(a.fimTeste!).getTime() > agora
}

/** Dias que faltam no teste grátis (0 quando acabou ou não há teste). */
export function diasDeTeste(a: Assinatura | null | undefined, agora = Date.now()) {
  if (!a || a.status !== 'teste' || !a.fimTeste) return 0
  return Math.max(0, Math.ceil((new Date(a.fimTeste).getTime() - agora) / 86_400_000))
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(INICIAL)
  const [pronto, setPronto] = useState(false)
  const modoDemo = !supabaseConfigurado()
  const carregou = useRef(false)

  // Carrega do navegador depois de montar (evita divergência de hidratação)
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE)
      if (salvo) {
        const dados = JSON.parse(salvo) as Partial<Estado>
        dados.pendenciasDados ??= []
        dados.notas ??= {}
        dados.perfil ??= { documento: '', organizacao: '' }
        dados.pedidosAssinatura ??= []
        if (!modoDemo) {
          // Com banco configurado, login e assinatura só valem se vierem do Supabase
          delete dados.usuario
          delete dados.assinatura
          delete dados.orgId
          delete dados.notas // notas vêm do banco
          delete dados.perfil
          delete dados.pagamento
          delete dados.pedidosAssinatura
        }
        setEstado((e) => ({ ...e, ...dados, params: { ...PARAMS_PADRAO, ...dados.params }, entrada: { ...EMPRESA_PADRAO, ...dados.entrada } }))
      }
    } catch {
      /* armazenamento indisponível: segue com o padrão */
    }
    carregou.current = true
    setPronto(true)
  }, [modoDemo])

  useEffect(() => {
    if (!carregou.current) return
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado))
    } catch {
      /* ignora */
    }
  }, [estado])

  const aplicarConta = useCallback(async (email: string, nome?: string) => {
    const conta = await carregarConta()
    if (!conta) return
    const extra = await carregarDadosConta(conta.orgId).catch(() => null)
    setEstado((e) => ({
      ...e,
      usuario: { email, nome: nome ?? e.usuario?.nome ?? email },
      orgId: conta.orgId,
      assinatura: {
        tier: conta.tier,
        ciclo: conta.ciclo,
        status: (['ativa', 'teste', 'inadimplente', 'cancelada'].includes(conta.status) ? conta.status : 'pendente') as Assinatura['status'],
        fimTeste: conta.fimTeste ?? undefined,
        metodo: '',
        desde: '',
      },
      empresas: conta.empresas,
      empresaId: null,
      notas: {},
      perfil: { documento: extra?.documento ?? '', organizacao: conta.orgNome },
      pagamento: extra?.pagamento ?? null,
      pedidosAssinatura: extra?.pedidos ?? [],
      branding: conta.branding ? { ...e.branding, ...conta.branding, nomeEscritorio: conta.orgNome } : e.branding,
    }))
  }, [])

  // Sessão existente no Supabase
  useEffect(() => {
    if (modoDemo) return
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) aplicarConta(data.user.email, data.user.user_metadata?.nome as string | undefined)
    })
  }, [modoDemo, aplicarConta])

  const atualizar = useCallback((p: Partial<Estado>) => setEstado((e) => ({ ...e, ...p })), [])
  const setEntrada = useCallback(
    (p: Partial<EmpresaInput>) =>
      setEstado((e) => {
        // Se a pessoa informar o dado à mão, a pendência correspondente deixa de valer
        const resolvidas = new Set<ChavePendencia>()
        if ('faturamento' in p) resolvidas.add('faturamento')
        if ('compras' in p) resolvidas.add('compras')
        if ('margemAtualPct' in p) resolvidas.add('margem')
        if (p.premissas?.das !== undefined) resolvidas.add('das')
        return { ...e, entrada: { ...e.entrada, ...p }, pendenciasDados: e.pendenciasDados.filter((x) => !resolvidas.has(x.chave)) }
      }),
    []
  )
  const setParams = useCallback((p: Partial<TaxParams>) => setEstado((e) => ({ ...e, params: { ...e.params, ...p } })), [])

  const selecionarEmpresa = useCallback((id: string | null) => {
    setEstado((e) => {
      const emp = e.empresas.find((x) => x.id === id)
      if (!emp) return { ...e, empresaId: null }
      return { ...e, empresaId: emp.id, nomeEmpresa: emp.razaoSocial, entrada: paraInput(emp, e.entrada), pendenciasDados: emp.pendencias ?? [] }
    })
  }, [])

  const adicionarEmpresas = useCallback(
    async (lista: Empresa[], origem: 'manual' | 'planilha' | 'documentos' = 'planilha') => {
      let salvas = lista
      if (!modoDemo && estado.orgId) salvas = await salvarEmpresas(estado.orgId, lista, origem)
      setEstado((e) => {
        const primeira = salvas[0]
        return {
          ...e,
          empresas: [...e.empresas, ...salvas],
          ...(primeira ? { empresaId: primeira.id, nomeEmpresa: primeira.razaoSocial, entrada: paraInput(primeira, e.entrada), pendenciasDados: primeira.pendencias ?? [] } : {}),
        }
      })
    },
    [modoDemo, estado.orgId]
  )

  const atualizarBranding = useCallback(
    async (b: Branding) => {
      if (!modoDemo && estado.orgId) await salvarBranding(estado.orgId, b)
      setEstado((e) => ({ ...e, branding: b }))
    },
    [modoDemo, estado.orgId]
  )

  const entrar = useCallback(
    async (email: string, senha: string) => {
      if (modoDemo) {
        // Sem banco: contas de teste entram com o plano delas; qualquer outro login entra SEM assinatura
        const conta = CONTAS_TESTE[email.trim().toLowerCase()]
        if (conta && conta.senha !== senha) return { ok: false, erro: 'Senha incorreta para esta conta de teste.' }
        setEstado((e) => ({
          ...e,
          usuario: { email, nome: conta ? `Teste ${conta.plano}` : (e.usuario?.nome ?? email.split('@')[0]) },
          ...(conta
            ? {
                assinatura: { tier: conta.plano, ciclo: 'anual' as const, status: 'ativa' as const, metodo: 'credito', desde: new Date().toISOString() },
                pagamento: { metodo: 'credito' as const, bandeira: 'Visa', final: '4242', validade: '12/30', titular: 'TITULAR TESTE', atualizadoEm: new Date().toISOString() },
                perfil: { documento: '', organizacao: `Empresa Teste ${conta.plano}` },
                entrada: EMPRESA_PADRAO,
                nomeEmpresa: 'Minha empresa',
                empresaId: null,
                pendenciasDados: [],
              }
            : {}),
        }))
        return { ok: true }
      }
      const { data, error } = await createClient().auth.signInWithPassword({ email, password: senha })
      if (error || !data.user) return { ok: false, erro: 'E-mail ou senha inválidos.' }
      await aplicarConta(email, data.user.user_metadata?.nome as string | undefined)
      return { ok: true }
    },
    [modoDemo, aplicarConta]
  )

  const sair = useCallback(async () => {
    if (!modoDemo) await createClient().auth.signOut()
    setEstado((e) => ({ ...e, usuario: null, assinatura: null, orgId: null, pagamento: null, pedidosAssinatura: [], perfil: INICIAL.perfil }))
  }, [modoDemo])

  const assinar = useCallback((a: Assinatura, u: Usuario, pagamento?: FormaPagamento, perfil?: Estado['perfil']) => {
    // Nova assinatura: a simulação passa a usar os dados da própria empresa
    setEstado((e) => ({
      ...e,
      assinatura: a,
      usuario: u,
      entrada: EMPRESA_PADRAO,
      nomeEmpresa: 'Minha empresa',
      empresaId: null,
      cenario: 'base',
      ...(pagamento ? { pagamento } : {}),
      ...(perfil ? { perfil } : {}),
    }))
  }, [])

  // Só no modo demonstração (sem banco): abre a conta de um escritório assinante PRO de teste
  const entrarComoAssinanteTeste = useCallback(() => {
    if (!modoDemo) return
    setEstado((e) => {
      const primeira = e.empresas[0]
      return {
        ...e,
        usuario: { nome: 'Assinante de teste', email: 'teste@escritorio-exemplo.com.br' },
        assinatura: { tier: 'pro', ciclo: 'anual', status: 'ativa', metodo: 'teste', desde: new Date().toISOString() },
        ...(primeira ? { empresaId: primeira.id, nomeEmpresa: primeira.razaoSocial, entrada: paraInput(primeira, e.entrada) } : {}),
      }
    })
  }, [modoDemo])

  const restaurarPadroes = useCallback(() => {
    setEstado((e) => ({ ...e, params: PARAMS_PADRAO, entrada: EMPRESA_PADRAO, cenario: 'base', empresaId: null, nomeEmpresa: 'Minha empresa' }))
  }, [])

  const carregarNotasEmpresa = useCallback(
    async (empresaId: string) => {
      if (modoDemo) return
      const lista = await carregarNotas(empresaId)
      setEstado((e) => ({ ...e, notas: { ...e.notas, [empresaId]: lista } }))
    },
    [modoDemo]
  )

  const enviarNotas = useCallback(
    async (empresaId: string, lidos: { arquivo: string; lido: Lido }[]) => {
      const existentes = estado.notas[empresaId] ?? (modoDemo ? [] : await carregarNotas(empresaId))
      const { todas, resultado } = mesclarNotas(existentes, lidos)
      if (!modoDemo && estado.orgId) await salvarNotas(estado.orgId, empresaId, resultado.novas, resultado.canceladas)
      setEstado((e) => ({ ...e, notas: { ...e.notas, [empresaId]: todas } }))
      return resultado
    },
    [modoDemo, estado.orgId, estado.notas]
  )

  const enviarNotasCarteira = useCallback(
    async (porCliente: Map<string, { arquivo: string; lido: Lido }[]>) => {
      const saida: { id: string; resultado: ResultadoEnvio; todas: NotaFiscal[] }[] = []
      for (const [id, lidos] of porCliente) {
        // Com banco, parte das notas que o cliente já tem (para contar repetidas e aplicar cancelamentos)
        const existentes = modoDemo ? (estado.notas[id] ?? []) : (estado.notas[id] ?? (await carregarNotas(id)))
        const { todas, resultado } = mesclarNotas(existentes, lidos)
        if (!modoDemo && estado.orgId) await salvarNotas(estado.orgId, id, resultado.novas, resultado.canceladas)
        saida.push({ id, resultado, todas })
      }
      setEstado((e) => ({ ...e, notas: { ...e.notas, ...Object.fromEntries(saida.map((x) => [x.id, x.todas])) } }))
      return saida.map(({ id, resultado }) => ({ id, resultado }))
    },
    [modoDemo, estado.orgId, estado.notas]
  )

  const atualizarEmpresa = useCallback(
    async (empresaId: string, dados: Partial<Empresa>) => {
      if (!modoDemo) await atualizarEmpresaNoBanco(empresaId, dados)
      setEstado((e) => {
        const empresas = e.empresas.map((x) => (x.id === empresaId ? { ...x, ...dados } : x))
        const emp = empresas.find((x) => x.id === empresaId)
        // Se for a empresa aberta no simulador, a simulação passa a usar os dados novos
        return { ...e, empresas, ...(e.empresaId === empresaId && emp ? { entrada: paraInput(emp, e.entrada) } : {}) }
      })
    },
    [modoDemo]
  )

  // ---------- Minha conta ----------
  const salvarPerfil = useCallback(
    async (p: { nome: string; documento: string; organizacao: string }) => {
      if (!modoDemo && estado.orgId) await salvarPerfilNoBanco(estado.orgId, p)
      setEstado((e) => ({
        ...e,
        usuario: e.usuario ? { ...e.usuario, nome: p.nome } : e.usuario,
        perfil: { documento: p.documento, organizacao: p.organizacao },
        branding: e.branding.nomeEscritorio && p.organizacao ? { ...e.branding, nomeEscritorio: p.organizacao } : e.branding,
      }))
    },
    [modoDemo, estado.orgId]
  )

  const alterarSenha = useCallback(
    async (atual: string, nova: string) => {
      if (!forcaSenha(nova).ok) throw new Error(forcaSenha(nova).dica)
      if (atual === nova) throw new Error('A nova senha precisa ser diferente da atual.')
      const email = estado.usuario?.email ?? ''
      if (modoDemo) {
        const conta = CONTAS_TESTE[email.toLowerCase()]
        if (conta && conta.senha !== atual) throw new Error('Senha atual incorreta.')
        return // demonstração: nada é gravado
      }
      const supabase = createClient()
      // Confirma a senha atual antes de trocar
      const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: atual })
      if (e1) throw new Error('Senha atual incorreta.')
      const { error } = await supabase.auth.updateUser({ password: nova })
      if (error) throw new Error('Não foi possível trocar a senha. Tente novamente.')
    },
    [modoDemo, estado.usuario?.email]
  )

  const alterarEmail = useCallback(
    async (novo: string) => {
      const email = novo.trim().toLowerCase()
      if (!validarEmail(email)) throw new Error('Informe um e-mail válido.')
      if (email === estado.usuario?.email.toLowerCase()) throw new Error('Este já é o seu e-mail.')
      if (modoDemo) {
        setEstado((e) => ({ ...e, usuario: e.usuario ? { ...e.usuario, email } : e.usuario }))
        return 'E-mail alterado (demonstração).'
      }
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? (typeof location !== 'undefined' ? location.origin : '')
      const { error } = await createClient().auth.updateUser({ email }, { emailRedirectTo: `${site}/conta?aba=acesso` })
      if (error) throw new Error('Não foi possível alterar o e-mail. Ele pode já estar em uso.')
      return `Enviamos um link de confirmação para ${email}. O login muda depois que você clicar no link.`
    },
    [modoDemo, estado.usuario?.email]
  )

  const salvarPagamento = useCallback(
    async (f: FormaPagamento) => {
      if (!modoDemo && estado.orgId) await salvarPagamentoNoBanco(estado.orgId, f)
      setEstado((e) => ({ ...e, pagamento: f, assinatura: e.assinatura ? { ...e.assinatura, metodo: f.metodo } : e.assinatura }))
    },
    [modoDemo, estado.orgId]
  )

  const pedirMudancaAssinatura = useCallback(
    async (p: { tipo: 'troca' | 'cancelamento'; tier?: PlanTier; ciclo?: Ciclo; motivo?: string }) => {
      let id = `pedido-${Date.now()}`
      if (!modoDemo && estado.orgId) id = await abrirPedidoNoBanco(estado.orgId, p)
      const pedido: PedidoAssinatura = {
        id,
        tipo: p.tipo,
        tier: p.tier ?? null,
        ciclo: p.ciclo ?? null,
        motivo: p.motivo ?? '',
        status: 'aberto',
        criadoEm: new Date().toISOString(),
      }
      setEstado((e) => ({ ...e, pedidosAssinatura: [pedido, ...e.pedidosAssinatura] }))
    },
    [modoDemo, estado.orgId]
  )

  const enviarLogo = useCallback(
    async (arquivo: File) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) throw new Error('Use uma imagem PNG, JPG ou WEBP.')
      if (arquivo.size > 1024 * 1024) throw new Error('A imagem deve ter até 1 MB.')
      if (!modoDemo && estado.orgId) return enviarLogoNoBanco(estado.orgId, arquivo)
      // Demonstração: a imagem fica neste navegador
      return await new Promise<string>((ok, falha) => {
        const leitor = new FileReader()
        leitor.onload = () => ok(String(leitor.result))
        leitor.onerror = () => falha(new Error('Não foi possível ler a imagem.'))
        leitor.readAsDataURL(arquivo)
      })
    },
    [modoDemo, estado.orgId]
  )

  const valor = useMemo<Contexto>(
    () => ({
      ...estado,
      // Só uma assinatura ATIVA (com login) libera recursos; sem ela, demonstração
      // Assinatura ativa ou teste grátis dentro do prazo liberam os recursos do plano
      tier: assinaturaValida(estado.assinatura) ? estado.assinatura!.tier : 'basica',
      assinante: Boolean(estado.usuario) && assinaturaValida(estado.assinatura),
      pronto,
      modoDemo,
      atualizar,
      setEntrada,
      setParams,
      selecionarEmpresa,
      adicionarEmpresas,
      atualizarBranding,
      entrar,
      sair,
      assinar,
      entrarComoAssinanteTeste,
      restaurarPadroes,
      carregarNotasEmpresa,
      enviarNotas,
      enviarNotasCarteira,
      atualizarEmpresa,
      salvarPerfil,
      alterarSenha,
      alterarEmail,
      salvarPagamento,
      pedirMudancaAssinatura,
      enviarLogo,
    }),
    [estado, pronto, modoDemo, atualizar, setEntrada, setParams, selecionarEmpresa, adicionarEmpresas, atualizarBranding, entrar, sair, assinar, entrarComoAssinanteTeste, restaurarPadroes, carregarNotasEmpresa, enviarNotas, enviarNotasCarteira, atualizarEmpresa, salvarPerfil, alterarSenha, alterarEmail, salvarPagamento, pedirMudancaAssinatura, enviarLogo]
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp precisa estar dentro de <AppProvider>')
  return c
}
