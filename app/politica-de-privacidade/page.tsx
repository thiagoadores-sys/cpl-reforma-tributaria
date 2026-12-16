import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description: 'Como a CPL Soluções Empresariais trata dados pessoais no simulador da Reforma Tributária (LGPD).',
}

export default function Page() {
  return (
    <article className="container-cpl max-w-3xl space-y-5 py-12 text-sm leading-relaxed text-suave">
      <h1 className="text-3xl font-bold text-texto">Política de Privacidade</h1>
      <p>Última atualização: [INSERIR DATA]. Documento-modelo — revisar com o jurídico antes da publicação.</p>
      <h2 className="text-lg font-semibold text-texto">1. Controlador</h2>
      <p>[INSERIR DADOS DO CONTROLADOR: razão social, CNPJ, endereço] — CPL Soluções Empresariais. Encarregado (DPO): [INSERIR NOME E E-MAIL].</p>
      <h2 className="text-lg font-semibold text-texto">2. Dados coletados</h2>
      <p>
        Cadastro: nome, e-mail, CPF ou CNPJ, razão social e senha (armazenada de forma criptografada pelo provedor de autenticação).
        Simulações: dados financeiros das empresas informadas (faturamento, compras, regime e parâmetros). Pagamento: os dados de cartão
        são tratados diretamente pelo gateway de pagamento [INSERIR NOME] e não são armazenados pela CPL.
      </p>
      <h2 className="text-lg font-semibold text-texto">3. Finalidades e bases legais</h2>
      <p>Execução do contrato (prestação do serviço e cobrança), cumprimento de obrigação legal (fiscal) e legítimo interesse (segurança e melhoria do serviço). Comunicações de marketing somente com consentimento.</p>
      <h2 className="text-lg font-semibold text-texto">4. Escritórios contábeis</h2>
      <p>Quando um escritório cadastra dados de seus clientes, o escritório atua como controlador desses dados e a CPL como operadora, tratando-os apenas para executar as simulações solicitadas.</p>
      <h2 className="text-lg font-semibold text-texto">5. Compartilhamento e armazenamento</h2>
      <p>Provedores de infraestrutura (Supabase e Vercel) e gateway de pagamento, com cláusulas de proteção de dados. Isolamento por organização no banco de dados (Row Level Security).</p>
      <h2 className="text-lg font-semibold text-texto">6. Cookies</h2>
      <p>Cookies essenciais para login e preferências; cookies opcionais apenas com autorização no aviso de cookies.</p>
      <h2 className="text-lg font-semibold text-texto">7. Direitos do titular</h2>
      <p>Confirmação, acesso, correção, anonimização, portabilidade, eliminação e revogação de consentimento pelo e-mail [INSERIR E-MAIL DO DPO].</p>
      <h2 className="text-lg font-semibold text-texto">8. Retenção</h2>
      <p>Dados mantidos durante a assinatura e pelo prazo legal aplicável após o encerramento. [CONFIRMAR PRAZOS]</p>
    </article>
  )
}
