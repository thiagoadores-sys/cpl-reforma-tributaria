"""Gera public/planilha-base-cpl.xlsx e .csv (modelo da importação em lote).
Uso: python3 scripts/gerar_planilha_base.py  (requer openpyxl)
"""
import csv
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

RAIZ = Path(__file__).resolve().parent.parent / "public"
COLUNAS = [
    "codigo_cliente", "razao_social", "cnpj", "regime_atual", "simples_hibrido",
    "ressarcimento_dinheiro_recente", "setor_atividade", "perfil_cliente",
    "faturamento_anual_brl", "compras_elegiveis_brl", "pct_fornecedores_credito", "pct_repasse_preco_base",
]
# Empresas e CNPJs FICTÍCIOS (dígitos válidos só para teste)
EXEMPLOS = [
    ["CLI-101", "Exemplo Mercado Bom Preço Ltda", "94.781.203/0001-06", "presumido", "nao", "nao", "comercio", "b2c", 5400000, 3600000, 80, 60],
    ["CLI-102", "Exemplo Serviços Contábeis ME", "10.769.619/0001-19", "simples", "sim", "nao", "servicos", "b2b", 980000, 120000, 50, 30],
    ["CLI-103", "Exemplo Indústria Têxtil S.A.", "38.517.246/0001-08", "real", "nao", "nao", "industria", "misto", 31000000, 18500000, 90, 65],
]
# Arquivo de teste com erros e avisos de propósito (para demonstrar a validação)
COM_ERROS = EXEMPLOS + [
    ["CLI-104", "Exemplo Loja Sem CNPJ Válido", "11.111.111/1111-11", "presumido", "nao", "nao", "comercio", "b2c", 800000, 400000, 70, 50],
    ["CLI-105", "Exemplo Simples com Ressarcimento", "47.290.318/0001-18", "simples", "sim", "sim", "comercio", "b2b", 2500000, 1500000, 60, 40],
    ["CLI-106", "Exemplo Regime Errado", "62.602.041/0001-05", "lucro", "nao", "nao", "padaria", "b2b", "abc", 100, 150, 50],
]

AZUL, TEAL = "0B2545", "2DD4BF"


def gerar_xlsx():
    wb = Workbook()
    ws = wb.active
    ws.title = "clientes"
    ws.append(COLUNAS)
    for linha in EXEMPLOS:
        ws.append(linha)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=AZUL)
        c.alignment = Alignment(horizontal="center")
    larguras = [14, 38, 20, 14, 15, 28, 16, 14, 20, 20, 22, 22]
    for i, w in enumerate(larguras):
        ws.column_dimensions[chr(65 + i)].width = w
    for col in "IJ":
        for r in range(2, 1001):
            ws[f"{col}{r}"].number_format = '#,##0.00'
    ws.freeze_panes = "A2"

    regras = [
        ("D", '"mei,simples,presumido,real"'),
        ("E", '"sim,nao"'),
        ("F", '"sim,nao"'),
        ("G", '"comercio,industria,servicos,tecnologia,saude,educacao,construcao,agro"'),
        ("H", '"b2b,b2c,misto"'),
    ]
    for col, lista in regras:
        dv = DataValidation(type="list", formula1=lista, allow_blank=False)
        dv.error = "Escolha um valor da lista."
        ws.add_data_validation(dv)
        dv.add(f"{col}2:{col}1000")
    pct = DataValidation(type="decimal", operator="between", formula1="0", formula2="100")
    pct.error = "Informe um percentual entre 0 e 100."
    ws.add_data_validation(pct)
    pct.add("K2:L1000")

    inst = wb.create_sheet("instrucoes")
    textos = [
        ("Planilha Base — CPL Soluções Empresariais", True),
        ("1. Preencha um cliente por linha na aba 'clientes'. Apague as linhas de exemplo.", False),
        ("2. Salve como CSV UTF-8 (Arquivo › Salvar como › CSV UTF-8) e envie em Carteira › Importação em lote.", False),
        ("3. regime_atual: mei, simples, presumido ou real.", False),
        ("4. simples_hibrido e ressarcimento_dinheiro_recente: sim ou nao.", False),
        ("5. Decreto nº 13.194/2026: ressarcimento em dinheiro de CBS/IBS no ano corrente ou anterior impede o retorno ao DAS até o fim do ano seguinte.", False),
        ("6. Valores em reais sem símbolo; percentuais de 0 a 100.", False),
        ("Os exemplos usam empresas e CNPJs fictícios.", False),
    ]
    for i, (t, negrito) in enumerate(textos, start=1):
        c = inst.cell(row=i, column=1, value=t)
        c.font = Font(bold=negrito, size=14 if negrito else 11, color=AZUL if negrito else "000000")
    inst.column_dimensions["A"].width = 120
    wb.save(RAIZ / "planilha-base-cpl.xlsx")


def gerar_csv(nome, linhas):
    with open(RAIZ / nome, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(COLUNAS)
        w.writerows(linhas)


if __name__ == "__main__":
    RAIZ.mkdir(exist_ok=True)
    gerar_xlsx()
    gerar_csv("planilha-base-cpl.csv", EXEMPLOS)
    gerar_csv("exemplo-importacao-com-erros.csv", COM_ERROS)
    print("Gerados em", RAIZ)
