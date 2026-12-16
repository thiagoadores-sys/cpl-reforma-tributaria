"""Pacote de empresas FICTÍCIAS com documentação completa, uma por regime e setor.

Gera public/exemplos/empresas-exemplo-completas.zip contendo:
  01-documentos-para-importar.zip   -> Carteira > Importação em lote > Documentos em PDF (ZIP)
  02-notas-fiscais/<empresa>.zip    -> Ficha do cliente > Enviar notas fiscais (um ZIP por empresa)
  LEIA-ME.txt
Cobre os 4 regimes (MEI, Simples, Presumido, Real) e os 8 setores do simulador.
Rode com: npm run empresas-exemplo   (requer reportlab)
"""
import io
import random
import zipfile
from datetime import date
from pathlib import Path

import gerar_notas_exemplo as nf
from gerar_pdfs_exemplo import AVISO, brl, cnpj as cnpj_fmt, pdf_balancete, pdf_dre, pdf_pgdas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

random.seed(2027)
SAIDA = Path(__file__).resolve().parent.parent / "public" / "exemplos" / "empresas-exemplo-completas.zip"

# nome, raiz do CNPJ, regime, CNAE, descrição do CNAE, receita 2025, custo/compras, margem alvo, venda (nfe/nfce/nfse), rótulo das compras
EMPRESAS = [
    dict(pasta="01-MEI - Servicos (salao de beleza)", nome="EXEMPLO SALAO BELEZA PURA", raiz=31415926, regime="mei",
         cnae="9602-5/01", desc="Cabeleireiros, manicure e pedicure", receita=76_000, compras=18_000, margem=0.30, venda="nfse_pf",
         rotulo="Compras de insumos", servico="Servicos de cabeleireiro"),
    dict(pasta="02-Simples - Comercio varejista", nome="EXEMPLO MODA E ACESSORIOS LTDA", raiz=27182818, regime="simples",
         cnae="4781-4/00", desc="Comércio varejista de artigos do vestuário", receita=1_850_000, compras=1_020_000, margem=0.08, venda="nfce",
         rotulo="Compras de mercadorias", aliquota=0.0812),
    dict(pasta="03-Simples - Tecnologia", nome="EXEMPLO SOLUCOES EM SOFTWARE LTDA", raiz=16180339, regime="simples",
         cnae="6201-5/01", desc="Desenvolvimento de programas de computador sob encomenda", receita=2_400_000, compras=260_000, margem=0.18, venda="nfse_pj",
         rotulo="Compras de insumos", aliquota=0.1135, servico="Desenvolvimento de software sob encomenda"),
    dict(pasta="04-Presumido - Saude (odontologia)", nome="EXEMPLO CLINICA ODONTOLOGICA SORRISO LTDA", raiz=14142135, regime="presumido",
         cnae="8630-5/04", desc="Atividade odontológica", receita=3_200_000, compras=480_000, margem=0.15, venda="nfse_pf",
         rotulo="Compras de insumos", servico="Tratamento odontologico"),
    dict(pasta="05-Presumido - Construcao", nome="EXEMPLO CONSTRUTORA HORIZONTE LTDA", raiz=17320508, regime="presumido",
         cnae="4120-4/00", desc="Construção de edifícios", receita=12_500_000, compras=6_900_000, margem=0.09, venda="nfse_pj",
         rotulo="Compras de materiais de construção", servico="Construcao de edificio residencial - medicao"),
    dict(pasta="06-Presumido - Educacao", nome="EXEMPLO ESCOLA SABER LTDA", raiz=22360679, regime="presumido",
         cnae="8513-9/00", desc="Ensino fundamental", receita=4_100_000, compras=350_000, margem=0.12, venda="nfse_pf",
         rotulo="Compras de insumos", servico="Mensalidade escolar - ensino fundamental"),
    dict(pasta="07-Presumido - Servicos (consultoria)", nome="EXEMPLO CONSULTORIA EMPRESARIAL LTDA", raiz=26457513, regime="presumido",
         cnae="7020-4/00", desc="Atividades de consultoria em gestão empresarial", receita=2_800_000, compras=140_000, margem=0.22, venda="nfse_pj",
         rotulo="Compras de insumos", servico="Consultoria em gestao empresarial"),
    dict(pasta="08-Real - Industria (metalurgia)", nome="EXEMPLO ESTRUTURAS METALICAS S.A.", raiz=28284271, regime="real",
         cnae="2511-0/00", desc="Fabricação de estruturas metálicas", receita=64_000_000, compras=38_000_000, margem=0.07, venda="nfe",
         rotulo="Compras de matérias-primas"),
    dict(pasta="09-Real - Comercio atacadista", nome="EXEMPLO ATACADO DE ALIMENTOS S.A.", raiz=30000001, regime="real",
         cnae="4639-7/01", desc="Comércio atacadista de produtos alimentícios em geral", receita=95_000_000, compras=72_000_000, margem=0.04, venda="nfe",
         rotulo="Compras de mercadorias"),
    dict(pasta="10-Real - Agro (soja)", nome="EXEMPLO AGROPECUARIA CAMPOS VERDES S.A.", raiz=33166247, regime="real",
         cnae="0115-6/00", desc="Cultivo de soja", receita=48_000_000, compras=26_000_000, margem=0.11, venda="nfe",
         rotulo="Compras de insumos"),
]
# Produtos vendidos (NCM) por empresa que emite NF-e/NFC-e
MIX = {
    "02-Simples - Comercio varejista": [("61091000", "CAMISETA ALGODAO", 0.45), ("62034200", "CALCA JEANS", 0.35), ("64039990", "CALCADO COURO", 0.20)],
    "08-Real - Industria (metalurgia)": [("73089010", "ESTRUTURA METALICA", 0.80), ("73181500", "PARAFUSOS", 0.20)],
    "09-Real - Comercio atacadista": nf.MIX_ALIMENTOS,
    "10-Real - Agro (soja)": [("12019000", "SOJA EM GRAO", 0.85), ("10059010", "MILHO EM GRAO", 0.15)],
}
REGIME_TEXTO = {"mei": "Microempreendedor Individual (MEI)", "simples": "Simples Nacional", "presumido": "Lucro Presumido", "real": "Lucro Real"}


def pdf_dasn(nome, doc, ano, receita, cnae):
    """Declaração Anual do Simples Nacional para o MEI (DASN-SIMEI)."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    _, h = A4
    y = h - 20 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, "DASN-SIMEI - Declaração Anual do Simples Nacional para o Microempreendedor Individual")
    y -= 10 * mm
    c.setFont("Helvetica", 9)
    linhas = [
        ("CNPJ:", doc), ("Nome empresarial:", nome), ("Ano-calendário:", str(ano)), ("CNAE principal:", cnae),
        ("Receita bruta referente a atividades de comércio, indústria e transporte:", "0,00"),
        ("Receita bruta referente a prestação de serviços:", brl(receita)),
        ("Valor da receita bruta total:", brl(receita)),
        ("Empregado contratado durante o período:", "Não"),
    ]
    for rot, val in linhas:
        c.drawString(20 * mm, y, rot)
        c.drawRightString(190 * mm, y, val)
        y -= 6 * mm
    c.setFont("Helvetica-Oblique", 7)
    c.drawString(20 * mm, 12 * mm, AVISO)
    c.save()
    return buf.getvalue()


def documentos(e):
    """PDFs da empresa conforme o regime: o mínimo que o sistema precisa para ficar 'pronta'."""
    doc = cnpj_fmt(e["raiz"])
    r, compras, m = e["receita"], e["compras"], e["margem"]
    # despesas que levam à margem desejada: lucro = 0,88R − custo − d·R = m·0,88R
    custo = compras * 0.97
    despesas_pct = max(0.02, 0.88 - custo / r - 0.88 * m)
    servico = e["venda"].startswith("nfse")
    dre = pdf_dre(e["nome"], doc, REGIME_TEXTO[e["regime"]], 2025, r, round(custo, 2), compras=compras, despesas_pct=despesas_pct,
                  cnae=f'{e["cnae"]} - {e["desc"]}', rotulo_compras=e["rotulo"],
                  rotulo_custo="(-) Custo dos Serviços Prestados (CSP)" if servico else "(-) Custo das Mercadorias Vendidas (CMV)")
    arq = {"dre-2025.pdf": dre}
    if e["regime"] == "mei":
        arq["dasn-simei-2025.pdf"] = pdf_dasn(e["nome"], doc, 2025, r, f'{e["cnae"]} - {e["desc"]}')
    if e["regime"] == "simples":
        rbt12 = r * 1.04
        for mes in (9, 10, 11):
            rpa = round(rbt12 / 12 * (0.95 + 0.05 * (mes - 9)), 2)
            arq[f"extrato-pgdas-2026-{mes:02d}.pdf"] = pdf_pgdas(e["nome"], doc, f"{mes:02d}/2026", rpa, round(rbt12 + (mes - 9) * rbt12 * 0.01, 2),
                                                                 e["aliquota"], cnae=f'{e["cnae"]} - {e["desc"]}')
    if e["regime"] == "real":
        arq["balancete-2025.pdf"] = pdf_balancete(e["nome"], doc, 2025, r * 0.99, compras, cnae=f'{e["cnae"]} - {e["desc"]}', rotulo_compras=e["rotulo"])
    return arq


def cpf_aleatorio():
    def dig(s, peso):
        t = sum(int(a) * b for a, b in zip(s, range(peso, 1, -1))) % 11
        return "0" if t < 2 else str(11 - t)
    b = "".join(str(random.randint(0, 9)) for _ in range(9))
    b += dig(b, 10)
    return b + dig(b, 11)


def notas(e):
    """Um ano (2026) de notas de venda e de compra, coerentes com a DRE (≈ +5%)."""
    cli = e["cnpj_dig"]
    eu = (cli, e["nome"])
    vendas_ano, compras_ano = e["receita"] * 1.05, e["compras"] * 1.05
    clientes = [(nf.cnpj_aleatorio(), f"Cliente Exemplo {i + 1} Ltda") for i in range(6)]
    fornecedores = [(nf.cnpj_aleatorio(), f"Fornecedor Exemplo {i + 1} Ltda", 3) for i in range(4)] + \
                   [(nf.cnpj_aleatorio(), f"Fornecedor Exemplo {i + 5} ME", 1) for i in range(2)]
    arquivos = {}
    n = 0
    for mes in range(1, 13):
        sazonal = 1 + 0.15 * (mes in (11, 12)) - 0.07 * (mes in (1, 2))
        qv, qc = 4, 3
        for _ in range(qv):
            n += 1
            d = date(2026, mes, random.randint(1, 28))
            v = round(vendas_ano / 12 / qv * sazonal * random.uniform(0.85, 1.15), 2)
            if e["venda"] == "nfe":
                c = random.choice(clientes)
                ch = nf.chave("35", d, cli, "55", 1, n)
                arquivos[f"vendas/{ch}-nfe.xml"] = nf.nfe(ch, "55", n, d, 1, 1, eu, c, 3, v, itens=MIX.get(e["pasta"]))
            elif e["venda"] == "nfce":
                ch = nf.chave("35", d, cli, "65", 1, n)
                arquivos[f"vendas/{ch}-nfce.xml"] = nf.nfe(ch, "65", n, d, 1, 1, eu, None, 1, v, itens=MIX.get(e["pasta"]))
            else:
                toma = (cpf_aleatorio(), f"Cliente Pessoa Fisica {n}") if e["venda"] == "nfse_pf" else random.choice(clientes)
                ch = "3550308" + "2" + cli + f"26{mes:02d}" + f"{n:013d}" + f"{random.randint(0, 9_999_999_999):010d}"
                arquivos[f"vendas/nfse-{n:04d}.xml"] = nf.nfse_nacional(ch, n, d, eu, toma, v, desc=e.get("servico", "Prestacao de servicos"))
        for k in range(qc):
            d = date(2026, mes, random.randint(1, 28))
            f = random.choice(fornecedores)
            v = round(compras_ano / 12 / qc * sazonal * random.uniform(0.85, 1.15), 2)
            nnf = random.randint(10_000, 99_999)
            ch = nf.chave("35", d, f[0], "55", 1, nnf)
            arquivos[f"compras/{ch}-nfe.xml"] = nf.nfe(ch, "55", nnf, d, 1, 1, (f[0], f[1]), eu, f[2], v)
    return arquivos


def zipar(arquivos):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for nome, conteudo in arquivos.items():
            z.writestr(nome, conteudo)
    return buf.getvalue()


LEIA_ME = """EMPRESAS DE EXEMPLO — DOCUMENTAÇÃO COMPLETA (DADOS FICTÍCIOS)
CPL Soluções Empresariais · Simulador da Reforma Tributária

Todas as empresas, CNPJs, valores e notas são FICTÍCIOS, gerados só para testar o sistema.
Nenhum documento tem valor fiscal.

COMO USAR
1) Carteira de clientes > Importação em lote > Documentos em PDF (ZIP)
   Envie o arquivo 01-documentos-para-importar.zip (sem descompactar).
   As 10 empresas devem aparecer como "pronta", com regime, setor e perfil já preenchidos.
2) Em cada empresa: botão "Abrir" > Enviar notas fiscais
   Envie o ZIP da empresa que está em 02-notas-fiscais (sem descompactar).
   A ficha mostra o faturamento e as compras de 2026 mês a mês; use "Atualizar dados do cliente".

EMPRESAS E DOCUMENTOS
{tabela}

O QUE CADA REGIME PRECISA PARA FICAR COMPLETO
- MEI: DASN-SIMEI (faturamento) + DRE simplificada (margem).
- Simples Nacional: Extrato do Simples (PGDAS-D) mais recente (faturamento e alíquota real do DAS) + DRE (compras e margem).
- Lucro Presumido: DRE (faturamento, compras e margem).
- Lucro Real: DRE + balancete (compras confirmadas).
Em todos: CNAE principal no documento (o sistema sugere setor e perfil de venda).
"""


def principal():
    pdfs, pacote, linhas = {}, {}, []
    for e in EMPRESAS:
        doc = cnpj_fmt(e["raiz"])
        e["cnpj_dig"] = "".join(ch for ch in doc if ch.isdigit())
        arq = documentos(e)
        for nome, dados in arq.items():
            pdfs[f'{e["pasta"]}/{nome}'] = dados
        nts = notas(e)
        pacote[f'02-notas-fiscais/{e["pasta"]}.zip'] = zipar(nts)
        linhas.append(f'- {e["pasta"]}\n  {e["nome"]} · CNPJ {doc} · CNAE {e["cnae"]}\n  PDFs: {", ".join(sorted(arq))} · {len(nts)} notas (XML)')
    pacote["01-documentos-para-importar.zip"] = zipar(pdfs)
    pacote["LEIA-ME.txt"] = LEIA_ME.format(tabela="\n".join(linhas)).encode("utf-8")
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_bytes(zipar(pacote))
    print(f"{len(EMPRESAS)} empresas · {len(pdfs)} PDFs -> {SAIDA} ({SAIDA.stat().st_size // 1024} kB)")


if __name__ == "__main__":
    principal()
