"""Gera public/exemplos/documentos-exemplo.zip: PDFs FICTÍCIOS para testar a importação.
Uso: python3 scripts/gerar_pdfs_exemplo.py [pasta_saida] [qtd_empresas_extras]
Cada pasta do ZIP é uma empresa. Requer reportlab e Pillow.
"""
import io
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

AVISO = "DOCUMENTO FICTÍCIO GERADO PARA DEMONSTRAÇÃO — NÃO TEM VALOR FISCAL"


def dv(base):
    pesos = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] if len(base) == 12 else [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    r = sum(int(x) * p for x, p in zip(base, pesos)) % 11
    return "0" if r < 2 else str(11 - r)


def cnpj(raiz8):
    b = f"{raiz8:08d}0001"
    b += dv(b)
    b += dv(b)
    return f"{b[:2]}.{b[2:5]}.{b[5:8]}/{b[8:12]}-{b[12:]}"


def brl(v):
    s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"({s})" if v < 0 else s


def pdf_pgdas(nome, doc, pa, rpa, rbt12, aliquota, cnae=None):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 20 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, "Extrato do Simples Nacional")
    y -= 6 * mm
    c.setFont("Helvetica", 9)
    c.drawString(20 * mm, y, "PGDAS-D - Programa Gerador do Documento de Arrecadação do Simples Nacional - Declaratório")
    y -= 10 * mm
    linhas = [
        ("Período de Apuração (PA):", pa),
        ("CNPJ Matriz:", doc),
        ("Nome empresarial:", nome),
        ("Data de abertura no CNPJ:", "01/03/2018"),
        ("Optante pelo Simples Nacional:", "Sim"),
    ]
    if cnae:
        linhas.append(("CNAE principal:", cnae))
    for rot, val in linhas:
        c.drawString(20 * mm, y, rot)
        c.drawString(75 * mm, y, val)
        y -= 5.5 * mm
    y -= 4 * mm
    c.setFont("Helvetica-Bold", 10)
    c.drawString(20 * mm, y, "2.1) Discriminativo de Receitas")
    y -= 7 * mm
    c.setFont("Helvetica", 9)
    for rot, val in [
        ("Receita Bruta do PA (RPA) - Competência", rpa),
        ("Receita bruta acumulada nos doze meses anteriores ao PA (RBT12)", rbt12),
        ("Receita bruta acumulada no ano-calendário corrente (RBA)", rbt12 * 0.9),
    ]:
        c.drawString(20 * mm, y, rot)
        c.drawRightString(190 * mm, y, brl(val))
        y -= 5.5 * mm
    y -= 6 * mm
    c.setFont("Helvetica-Bold", 10)
    c.drawString(20 * mm, y, "Valor Total do Débito Declarado (R$)")
    c.drawRightString(190 * mm, y, brl(round(rpa * aliquota, 2)))
    c.setFont("Helvetica-Oblique", 7)
    c.drawString(20 * mm, 12 * mm, AVISO)
    c.save()
    return buf.getvalue()


def pdf_dre(nome, doc, regime, ano, receita, custo, compras=None, paginas_extras=0, despesas_pct=0.14, cnae=None, rotulo_compras="Compras de mercadorias", rotulo_custo="(-) Custo das Mercadorias Vendidas (CMV)"):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 20 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawCentredString(w / 2, y, "DEMONSTRAÇÃO DO RESULTADO DO EXERCÍCIO")
    y -= 7 * mm
    c.setFont("Helvetica", 9)
    c.drawString(20 * mm, y, f"Empresa: {nome}")
    y -= 5 * mm
    c.drawString(20 * mm, y, f"CNPJ: {doc}")
    y -= 5 * mm
    c.drawString(20 * mm, y, f"Regime de tributação: {regime}    Exercício: {ano}")
    if cnae:
        y -= 5 * mm
        c.drawString(20 * mm, y, f"CNAE principal: {cnae}")
    y -= 10 * mm
    deducoes = -round(receita * 0.12, 2)
    liquida = receita + deducoes
    lucro_bruto = liquida - custo
    despesas = -round(receita * despesas_pct, 2)
    lucro = round(lucro_bruto + despesas, 2)
    itens = [
        ("RECEITA OPERACIONAL BRUTA", receita, True),
        ("(-) Deduções da receita bruta", deducoes, False),
        ("RECEITA OPERACIONAL LÍQUIDA", liquida, True),
        (rotulo_custo, -custo, False),
        ("LUCRO BRUTO", lucro_bruto, True),
        ("(-) Despesas operacionais", despesas, False),
        ("LUCRO LÍQUIDO DO EXERCÍCIO", lucro, True),
    ]
    if compras is not None:
        itens.insert(3, (rotulo_compras, -compras, False))
    for rot, val, neg in itens:
        c.setFont("Helvetica-Bold" if neg else "Helvetica", 9)
        c.drawString(20 * mm, y, rot)
        c.drawRightString(190 * mm, y, brl(val))
        y -= 6 * mm
    c.setFont("Helvetica-Oblique", 7)
    c.drawString(20 * mm, 12 * mm, AVISO)
    for p in range(paginas_extras):  # notas explicativas (só para medir páginas longas)
        c.showPage()
        c.setFont("Helvetica-Bold", 11)
        c.drawString(20 * mm, h - 20 * mm, f"Notas explicativas — página {p + 2}")
        c.setFont("Helvetica", 8)
        for i in range(60):
            c.drawString(20 * mm, h - 30 * mm - i * 4 * mm, f"Nota {i + 1}: texto explicativo fictício sobre políticas contábeis e saldos do exercício {ano}.")
    c.save()
    return buf.getvalue()


def pdf_balancete(nome, doc, ano, vendas, compras, cnae=None, rotulo_compras="Compras de mercadorias"):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 20 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, f"BALANCETE DE VERIFICAÇÃO — 01/01/{ano} a 31/12/{ano}")
    y -= 7 * mm
    c.setFont("Helvetica", 9)
    c.drawString(20 * mm, y, f"Razão social: {nome}   CNPJ: {doc}   Lucro Real")
    if cnae:
        y -= 5 * mm
        c.drawString(20 * mm, y, f"CNAE principal: {cnae}")
    y -= 10 * mm
    for rot, val in [("Vendas de mercadorias", vendas), (rotulo_compras, compras), ("Despesas com pessoal", vendas * 0.08)]:
        c.drawString(20 * mm, y, rot)
        c.drawRightString(190 * mm, y, brl(val))
        y -= 6 * mm
    c.setFont("Helvetica-Oblique", 7)
    c.drawString(20 * mm, 12 * mm, AVISO)
    c.save()
    return buf.getvalue()


def escanear(pdf_bytes, dpi=150, angulo=0.7, formato="PDF"):
    """Simula digitalização: rasteriza o PDF, inclina, acinzenta e põe ruído (o texto deixa de ser texto)."""
    import random as _r
    import subprocess
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        origem = Path(tmp) / "doc.pdf"
        origem.write_bytes(pdf_bytes)
        subprocess.run(["pdftoppm", "-r", str(dpi), "-f", "1", "-l", "1", "-png", str(origem), str(Path(tmp) / "p")], check=True)
        img = Image.open(next(Path(tmp).glob("p*.png"))).convert("L")
    img = img.rotate(angulo, expand=True, fillcolor=245)
    _r.seed(7)
    px = img.load()
    for _ in range(img.width * img.height // 120):  # poeira/ruído
        x, y = _r.randrange(img.width), _r.randrange(img.height)
        px[x, y] = _r.choice((120, 170, 200))
    buf = io.BytesIO()
    if formato == "PDF":
        img.convert("RGB").save(buf, "PDF", resolution=dpi)
    else:
        img.convert("RGB").save(buf, "JPEG", quality=72)
    return buf.getvalue()


def pdf_escaneado(nome, doc, formato="PDF"):
    """DRE de Lucro Presumido 'escaneada' (imagem): lida por OCR no sistema."""
    original = pdf_dre(nome, doc, "Lucro Presumido", 2025, 1250000, 180000, compras=175000, despesas_pct=0.55,
                       cnae="7020-4/00 - Consultoria em gestão empresarial", rotulo_compras="Compras de insumos",
                       rotulo_custo="(-) Custo dos Serviços Prestados (CSP)")
    return escanear(original, angulo=0.7 if formato == "PDF" else -1.2, formato=formato)


def montar(extras=0):
    arquivos = {}
    a, b, c, d = cnpj(41782563), cnpj(53920417), cnpj(67154390), cnpj(72468135)
    p = "01-Exemplo Comercio de Pecas ME"
    arquivos[f"{p}/extrato-pgdas-2026-10.pdf"] = pdf_pgdas("EXEMPLO COMERCIO DE PECAS ME", a, "10/2026", 168000, 1980000, 0.0731)
    arquivos[f"{p}/extrato-pgdas-2026-11.pdf"] = pdf_pgdas("EXEMPLO COMERCIO DE PECAS ME", a, "11/2026", 175000, 2050000, 0.0740)
    p = "02-Exemplo Clinica Saude Ltda"
    arquivos[f"{p}/dre-2025.pdf"] = pdf_dre("EXEMPLO CLINICA SAUDE LTDA", b, "Lucro Presumido", 2025, 3400000, 610000, despesas_pct=0.6)
    p = "03-Exemplo Industria Metal SA"
    arquivos[f"{p}/dre-2025.pdf"] = pdf_dre("EXEMPLO INDUSTRIA METAL S.A.", c, "Lucro Real", 2025, 58000000, 34000000, compras=31500000)
    arquivos[f"{p}/balancete-2025.pdf"] = pdf_balancete("EXEMPLO INDUSTRIA METAL S.A.", c, 2025, 57600000, 31500000)
    p = "04-Exemplo Documento Escaneado"
    arquivos[f"{p}/dre-escaneada.pdf"] = pdf_escaneado("EXEMPLO SERVICOS LTDA", cnpj(81726354))
    arquivos[f"{p}/dre-foto-celular.jpg"] = pdf_escaneado("EXEMPLO SERVICOS LTDA", cnpj(81726354), formato="JPEG")
    arquivos[f"{p}/leia-me.txt"] = "Arquivo que não é PDF: deve ser ignorado.".encode()
    arquivos["05-Exemplo Cliente Sem Documentos/"] = b""  # pasta vazia: deve aparecer como pendente
    for i in range(extras):  # volume para teste de desempenho
        doc = cnpj(10000000 + i * 7919)
        pasta = f"{i + 5:03d}-Empresa Exemplo {i + 1}"
        arquivos[f"{pasta}/extrato-pgdas.pdf"] = pdf_pgdas(f"EMPRESA EXEMPLO {i + 1} LTDA", doc, "11/2026", 90000 + i * 1000, 1000000 + i * 12000, 0.06)
        arquivos[f"{pasta}/dre-2025.pdf"] = pdf_dre(f"EMPRESA EXEMPLO {i + 1} LTDA", doc, "Simples Nacional", 2025, 1000000 + i * 12000, 400000, paginas_extras=2)
    return arquivos


if __name__ == "__main__":
    saida = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "public" / "exemplos"
    extras = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    saida.mkdir(parents=True, exist_ok=True)
    nome = "documentos-exemplo.zip" if not extras else f"documentos-{extras}-empresas.zip"
    with zipfile.ZipFile(saida / nome, "w", zipfile.ZIP_DEFLATED) as z:
        for caminho, dados in montar(extras).items():
            z.writestr(caminho, dados)
    print(saida / nome, (saida / nome).stat().st_size // 1024, "kB")
