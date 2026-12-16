/**
 * Tratamento de CBS/IBS por produto (NCM) — PRINCIPAIS ITENS dos anexos da LC 214/2025.
 * Tabela resumida para estimar a redução média do cliente a partir das notas. A classificação
 * oficial de cada operação é feita pelo código cClassTrib da Receita: [CONFIRMAR] com o contador
 * antes de usar em apuração. Prefixos mais longos têm prioridade.
 */
export interface TratamentoNcm {
  reducao: 0 | 30 | 60 | 100
  grupo: string
  seletivo?: boolean
}

const ENTRADAS: [string, TratamentoNcm][] = [
  // Cesta Básica Nacional — alíquota zero (Anexo I)
  ['1006', { reducao: 100, grupo: 'Cesta básica (arroz)' }],
  ['071333', { reducao: 100, grupo: 'Cesta básica (feijão)' }],
  ['0401', { reducao: 100, grupo: 'Cesta básica (leite)' }],
  ['040210', { reducao: 100, grupo: 'Cesta básica (leite em pó)' }],
  ['040221', { reducao: 100, grupo: 'Cesta básica (leite em pó)' }],
  ['040510', { reducao: 100, grupo: 'Cesta básica (manteiga)' }],
  ['151710', { reducao: 100, grupo: 'Cesta básica (margarina)' }],
  ['0901', { reducao: 100, grupo: 'Cesta básica (café)' }],
  ['210111', { reducao: 100, grupo: 'Cesta básica (café)' }],
  ['1507', { reducao: 100, grupo: 'Cesta básica (óleo de soja)' }],
  ['1101', { reducao: 100, grupo: 'Cesta básica (farinha de trigo)' }],
  ['110220', { reducao: 100, grupo: 'Cesta básica (farinha de milho)' }],
  ['110620', { reducao: 100, grupo: 'Cesta básica (farinha de mandioca)' }],
  ['1701', { reducao: 100, grupo: 'Cesta básica (açúcar)' }],
  ['1902', { reducao: 100, grupo: 'Cesta básica (massas)' }],
  ['0201', { reducao: 100, grupo: 'Cesta básica (carnes)' }],
  ['0202', { reducao: 100, grupo: 'Cesta básica (carnes)' }],
  ['0203', { reducao: 100, grupo: 'Cesta básica (carnes)' }],
  ['0207', { reducao: 100, grupo: 'Cesta básica (carnes)' }],
  ['0302', { reducao: 100, grupo: 'Cesta básica (peixes)' }],
  ['0303', { reducao: 100, grupo: 'Cesta básica (peixes)' }],
  ['0406', { reducao: 100, grupo: 'Cesta básica (queijos)' }],
  ['2501', { reducao: 100, grupo: 'Cesta básica (sal)' }],
  // Hortícolas, frutas e ovos — alíquota zero
  ['0701', { reducao: 100, grupo: 'Hortícolas' }],
  ['0702', { reducao: 100, grupo: 'Hortícolas' }],
  ['0703', { reducao: 100, grupo: 'Hortícolas' }],
  ['0704', { reducao: 100, grupo: 'Hortícolas' }],
  ['0705', { reducao: 100, grupo: 'Hortícolas' }],
  ['0706', { reducao: 100, grupo: 'Hortícolas' }],
  ['0709', { reducao: 100, grupo: 'Hortícolas' }],
  ['0714', { reducao: 100, grupo: 'Hortícolas' }],
  ['0803', { reducao: 100, grupo: 'Frutas' }],
  ['0804', { reducao: 100, grupo: 'Frutas' }],
  ['0805', { reducao: 100, grupo: 'Frutas' }],
  ['0806', { reducao: 100, grupo: 'Frutas' }],
  ['0807', { reducao: 100, grupo: 'Frutas' }],
  ['0808', { reducao: 100, grupo: 'Frutas' }],
  ['040721', { reducao: 100, grupo: 'Ovos' }],
  ['040729', { reducao: 100, grupo: 'Ovos' }],
  // Redução de 60%
  ['0306', { reducao: 60, grupo: 'Alimentos (crustáceos)' }],
  ['0307', { reducao: 60, grupo: 'Alimentos (moluscos)' }],
  ['0811', { reducao: 60, grupo: 'Alimentos (polpas de fruta)' }],
  ['2009', { reducao: 60, grupo: 'Alimentos (sucos naturais)' }],
  ['3003', { reducao: 60, grupo: 'Medicamentos' }],
  ['3004', { reducao: 60, grupo: 'Medicamentos' }],
  ['9018', { reducao: 60, grupo: 'Dispositivos médicos' }],
  ['9021', { reducao: 60, grupo: 'Dispositivos médicos' }],
  ['3101', { reducao: 60, grupo: 'Insumos agropecuários (fertilizantes)' }],
  ['3102', { reducao: 60, grupo: 'Insumos agropecuários (fertilizantes)' }],
  ['3105', { reducao: 60, grupo: 'Insumos agropecuários (fertilizantes)' }],
  ['3808', { reducao: 60, grupo: 'Insumos agropecuários (defensivos)' }],
  ['1209', { reducao: 60, grupo: 'Insumos agropecuários (sementes)' }],
  ['2309', { reducao: 60, grupo: 'Insumos agropecuários (rações)' }],
  ['1201', { reducao: 60, grupo: 'Produtos agropecuários in natura (soja)' }],
  ['1005', { reducao: 60, grupo: 'Produtos agropecuários in natura (milho)' }],
  ['340111', { reducao: 60, grupo: 'Higiene pessoal (sabonete)' }],
  ['330610', { reducao: 60, grupo: 'Higiene pessoal (creme dental)' }],
  ['960321', { reducao: 60, grupo: 'Higiene pessoal (escova de dentes)' }],
  ['481810', { reducao: 60, grupo: 'Higiene pessoal (papel higiênico)' }],
  // Imposto Seletivo (além de CBS/IBS normais)
  ['220210', { reducao: 0, grupo: 'Bebidas açucaradas', seletivo: true }],
  ['2203', { reducao: 0, grupo: 'Bebidas alcoólicas', seletivo: true }],
  ['2204', { reducao: 0, grupo: 'Bebidas alcoólicas', seletivo: true }],
  ['2208', { reducao: 0, grupo: 'Bebidas alcoólicas', seletivo: true }],
  ['2402', { reducao: 0, grupo: 'Produtos de fumo', seletivo: true }],
]
const TABELA = [...ENTRADAS].sort((a, b) => b[0].length - a[0].length)

const PADRAO: TratamentoNcm = { reducao: 0, grupo: 'Alíquota padrão' }

export function tratamentoNcm(ncm: string): TratamentoNcm {
  const d = ncm.replace(/\D/g, '')
  return TABELA.find(([pre]) => d.startsWith(pre))?.[1] ?? PADRAO
}

export const fmtNcm = (ncm: string) => {
  const d = ncm.replace(/\D/g, '')
  return d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d
}
