'use client'
/**
 * Escolher documentos no Google Drive com o Google Picker (seletor oficial do Google).
 *
 * Escopo: drive.file (não sensível). O app só acessa os arquivos que a pessoa marca no
 * seletor; não precisa da verificação de escopo restrito nem da avaliação de segurança
 * anual do Google. Limitação desse escopo: escolher uma PASTA não dá acesso aos arquivos
 * já existentes nela — por isso a pessoa abre a pasta e marca os PDFs (ou o ZIP).
 *
 * Os arquivos são baixados direto no navegador, como no upload: não passam pelo servidor.
 * Configuração (Google Cloud): ver README › Google Drive.
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_API_KEY
const APP_ID = process.env.NEXT_PUBLIC_GOOGLE_APP_ID // número do projeto no Google Cloud
const ESCOPO = 'https://www.googleapis.com/auth/drive.file'
const TIPOS = 'application/pdf,application/zip,application/x-zip-compressed'

export const driveConfigurado = () => Boolean(CLIENT_ID && API_KEY && APP_ID)

/* eslint-disable @typescript-eslint/no-explicit-any -- APIs do Google carregadas em tempo de execução */
type Win = Window & { google?: any; gapi?: any }
const w = () => window as Win

const scripts = new Map<string, Promise<void>>()
function carregarScript(src: string) {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise<void>((ok, erro) => {
        const s = document.createElement('script')
        s.src = src
        s.async = true
        s.onload = () => ok()
        s.onerror = () => {
          scripts.delete(src)
          erro(new Error('Não foi possível carregar o Google. Verifique a conexão.'))
        }
        document.head.appendChild(s)
      })
    )
  }
  return scripts.get(src)!
}

let tokenAtual: { valor: string; expira: number } | null = null

/** Login Google (janela do próprio Google) e token de acesso só aos arquivos escolhidos. */
async function obterToken(): Promise<string> {
  if (tokenAtual && tokenAtual.expira > Date.now() + 60_000) return tokenAtual.valor
  await carregarScript('https://accounts.google.com/gsi/client')
  return new Promise((ok, erro) => {
    const cliente = w().google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: ESCOPO,
      callback: (r: { access_token?: string; expires_in?: number; error?: string }) => {
        if (r.error || !r.access_token) return erro(new Error('Acesso ao Google Drive não autorizado.'))
        tokenAtual = { valor: r.access_token, expira: Date.now() + (r.expires_in ?? 3600) * 1000 }
        ok(r.access_token)
      },
      error_callback: () => erro(new Error('A janela do Google foi fechada antes de autorizar.')),
    })
    cliente.requestAccessToken({ prompt: '' })
  })
}

interface Escolhido {
  id: string
  nome: string
}

async function abrirSeletor(token: string): Promise<Escolhido[]> {
  await carregarScript('https://apis.google.com/js/api.js')
  await new Promise<void>((ok) => w().gapi.load('picker', () => ok()))
  const p = w().google.picker
  return new Promise((ok) => {
    const visao = new p.DocsView(p.ViewId.DOCS)
      .setMimeTypes(TIPOS)
      .setIncludeFolders(true) // navega pelas pastas dos clientes
      .setSelectFolderEnabled(false) // escolher a pasta não daria acesso aos arquivos dela
      .setMode(p.DocsViewMode.LIST)
    const seletor = new p.PickerBuilder()
      .addView(visao)
      .enableFeature(p.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token)
      .setDeveloperKey(API_KEY)
      .setAppId(APP_ID)
      .setLocale('pt-BR')
      .setTitle('Abra a pasta do cliente e marque os PDFs (ou o ZIP)')
      .setCallback((d: { action: string; docs?: { id: string; name: string }[] }) => {
        if (d.action === p.Action.PICKED) ok((d.docs ?? []).map((x) => ({ id: x.id, nome: x.name })))
        else if (d.action === p.Action.CANCEL) ok([])
      })
      .build()
    seletor.setVisible(true)
  })
}

async function baixar(id: string, token: string): Promise<Uint8Array> {
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!r.ok) throw new Error(`O Google Drive recusou o download (${r.status}).`)
  return new Uint8Array(await r.arrayBuffer())
}

/** Abre o seletor do Drive e devolve os arquivos escolhidos, já baixados. */
export async function escolherNoDrive(progresso?: (feitos: number, total: number) => void): Promise<{ nome: string; bytes: Uint8Array }[]> {
  if (!driveConfigurado()) throw new Error('A integração com o Google Drive ainda não foi configurada neste ambiente.')
  const token = await obterToken()
  const escolhidos = await abrirSeletor(token)
  const out: { nome: string; bytes: Uint8Array }[] = []
  for (const [i, f] of escolhidos.entries()) {
    out.push({ nome: f.nome, bytes: await baixar(f.id, token) })
    progresso?.(i + 1, escolhidos.length)
  }
  return out
}
