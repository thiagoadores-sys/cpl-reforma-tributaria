import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description: 'Condições de uso e assinatura do simulador da Reforma Tributária da CPL Soluções Empresariais.',
}

export default function Page() {
  return (
    <article className="container-cpl max-w-3xl space-y-5 py-12 text-sm leading-relaxed text-suave">
      <h1 className="text-3xl font-bold text-texto">Termos de Uso</h1>
      <p>Última atualização: [INSERIR DATA]. Documento-modelo — revisar com o jurídico antes da publicação.</p>
      <h2 className="text-lg font-semibold text-texto">1. Natureza do serviço</h2>
      <p>
        O simulador produz estimativas com base em parâmetros editáveis pelo usuário e na legislação da Reforma Tributária
        (EC 132/2023, LC 214/2025 e regulamentos). Os resultados não constituem parecer contábil ou jurídico e não substituem
        a análise de um profissional habilitado.
      </p>
      <h2 className="text-lg font-semibold text-texto">2. Planos e cobrança</h2>
      <p>Planos Básico, Intermediária e PRO, em ciclo mensal ou anual. O desconto do ciclo anual aplica-se ao pagamento antecipado do período. Renovação automática: [DEFINIR]. Cancelamento e reembolso: [DEFINIR, observando o Código de Defesa do Consumidor].</p>
      <h2 className="text-lg font-semibold text-texto">3. Responsabilidades do usuário</h2>
      <p>Informar dados verdadeiros, manter a senha em sigilo e possuir autorização para cadastrar dados de terceiros (clientes do escritório).</p>
      <h2 className="text-lg font-semibold text-texto">4. Limitação de responsabilidade</h2>
      <p>[DEFINIR COM O JURÍDICO]</p>
      <h2 className="text-lg font-semibold text-texto">5. Foro</h2>
      <p>[INSERIR FORO]</p>
    </article>
  )
}
