'use client'
/**
 * Estado global do app (React Context).
 * - Modo demonstração: tudo salvo no navegador (localStorage).
 * - Com Supabase configurado: login real, organização e carteira vêm do banco (RLS).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CARTEIRA_DEMO, paraInput, type Empresa } from './companies'
import type { ChavePendencia, Pendencia } from './documentos/extracao'
import { carregarConta, salvarBranding, salvarEmpresas } from './data'
import type { Ciclo, PlanTier } from './plans'
import { createClient, supabaseConfigurado } from './supabase/client'
import { EMPRESA_PADRAO, PARAMS_PADRAO, type Ano, type CenarioId, type EmpresaInput, type TaxParams } from './taxEngine'

export interface Usuario {
  nome: string
  email: string
}

export interface Assinatura {
  tier: PlanTier
  ciclo: Ciclo
  status: 'ativa' | 'pendente'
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
  assinar: (a: Assinatura, u: Usuario) => void
  entrarComoAssinanteTeste: () => void
  restaurarPadroes: () => void
}

const Ctx = createContext<Contexto | null>(null)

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
        if (!modoDemo) {
          // Com banco configurado, login e assinatura só valem se vierem do Supabase
          delete dados.usuario
          delete dados.assinatura
          delete dados.orgId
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
    setEstado((e) => ({
      ...e,
      usuario: { email, nome: nome ?? e.usuario?.nome ?? email },
      orgId: conta.orgId,
      assinatura: {
        tier: conta.tier,
        ciclo: conta.ciclo,
        status: conta.status === 'ativa' ? 'ativa' : 'pendente',
        metodo: '',
        desde: '',
      },
      empresas: conta.empresas.length ? conta.empresas : e.empresas,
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
                assinatura: { tier: conta.plano, ciclo: 'anual' as const, status: 'ativa' as const, metodo: 'conta de teste', desde: new Date().toISOString() },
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
    setEstado((e) => ({ ...e, usuario: null, assinatura: null, orgId: null }))
  }, [modoDemo])

  const assinar = useCallback((a: Assinatura, u: Usuario) => {
    // Nova assinatura: a simulação passa a usar os dados da própria empresa
    setEstado((e) => ({ ...e, assinatura: a, usuario: u, entrada: EMPRESA_PADRAO, nomeEmpresa: 'Minha empresa', empresaId: null, cenario: 'base' }))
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

  const valor = useMemo<Contexto>(
    () => ({
      ...estado,
      // Só uma assinatura ATIVA (com login) libera recursos; sem ela, demonstração
      tier: estado.assinatura?.status === 'ativa' ? estado.assinatura.tier : 'basica',
      assinante: Boolean(estado.usuario) && estado.assinatura?.status === 'ativa',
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
    }),
    [estado, pronto, modoDemo, atualizar, setEntrada, setParams, selecionarEmpresa, adicionarEmpresas, atualizarBranding, entrar, sair, assinar, entrarComoAssinanteTeste, restaurarPadroes]
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp precisa estar dentro de <AppProvider>')
  return c
}
