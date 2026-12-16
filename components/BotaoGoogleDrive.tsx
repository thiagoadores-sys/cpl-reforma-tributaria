'use client'
import { useState } from 'react'
import { driveConfigurado, escolherNoDrive } from '@/lib/documentos/googleDrive'

/** "Escolher no Google Drive": seletor oficial do Google, arquivos baixados no navegador. */
export function BotaoGoogleDrive({
  onArquivos,
  onErro,
}: {
  onArquivos: (arquivos: { nome: string; bytes: Uint8Array }[]) => void
  onErro: (msg: string) => void
}) {
  const [baixando, setBaixando] = useState('')
  const configurado = driveConfigurado()

  async function abrir() {
    if (!configurado) {
      onErro('A integração com o Google Drive ainda não foi configurada neste ambiente (chaves do Google Cloud). Use o envio de arquivos por enquanto.')
      return
    }
    onErro('')
    try {
      const arquivos = await escolherNoDrive((feitos, total) => setBaixando(`Baixando do Drive… ${feitos} de ${total}`))
      setBaixando('')
      if (arquivos.length) onArquivos(arquivos)
    } catch (e) {
      setBaixando('')
      onErro((e as Error).message)
    }
  }

  return (
    <button type="button" className="btn-secundario" onClick={abrir} disabled={Boolean(baixando)} title={configurado ? undefined : 'Requer configuração das chaves do Google'}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
        <path d="M8 3h8l6 10-4 7H6L2 13z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M8 3l6 10H2M16 3L8 17M14 13h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      {baixando || 'Escolher no Google Drive'}
    </button>
  )
}
