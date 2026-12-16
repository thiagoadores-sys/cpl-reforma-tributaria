"""Gera XMLs fictícios de NF-e/NFC-e/NFS-e para testar a ficha do cliente.

Cliente: Exemplo Distribuidora de Alimentos Ltda (CNPJ 62.602.041/0001-05, da carteira de demonstração).
Saída: public/exemplos/notas-exemplo.zip  (pastas vendas/, compras/, eventos/, outros/)
Todos os dados são fictícios. Rode com: npm run notas-exemplo
"""
import io
import random
import zipfile
from datetime import date, datetime
from pathlib import Path

random.seed(2026)
CLIENTE = "62602041000105"
NOME_CLIENTE = "Exemplo Distribuidora de Alimentos Ltda"
SAIDA = Path(__file__).resolve().parent.parent / "public" / "exemplos" / "notas-exemplo.zip"


def dv_cnpj(base12: str) -> str:
    def dig(s, pesos):
        r = sum(int(a) * b for a, b in zip(s, pesos)) % 11
        return "0" if r < 2 else str(11 - r)
    d1 = dig(base12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
    d2 = dig(base12 + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
    return base12 + d1 + d2


def cnpj_aleatorio() -> str:
    return dv_cnpj("".join(str(random.randint(0, 9)) for _ in range(8)) + "0001")


def chave(cuf, data: date, cnpj, mod, serie, nnf) -> str:
    base = f"{cuf}{data:%y%m}{cnpj}{mod}{serie:03d}{nnf:09d}1{random.randint(0, 99999999):08d}"
    pesos = [2, 3, 4, 5, 6, 7, 8, 9]
    s = sum(int(d) * pesos[i % 8] for i, d in enumerate(reversed(base)))
    r = s % 11
    return base + ("0" if r < 2 else str(11 - r))


CLIENTES = [(cnpj_aleatorio(), n) for n in [
    "Exemplo Supermercados Ltda", "Mercado Exemplo do Bairro Ltda", "Exemplo Atacarejo S.A.",
    "Restaurante Exemplo Ltda", "Exemplo Padaria e Confeitaria Ltda", "Exemplo Hotelaria Ltda",
    "Cantina Escolar Exemplo Ltda", "Exemplo Mercearia ME"]]
# Mix de produtos de um distribuidor de alimentos (cesta básica, padrão e Imposto Seletivo)
MIX_ALIMENTOS = [
    ("10063021", "ARROZ TIPO 1 5KG", 0.24), ("07133319", "FEIJAO CARIOCA 1KG", 0.16), ("15079011", "OLEO DE SOJA 900ML", 0.10),
    ("09012100", "CAFE TORRADO E MOIDO 500G", 0.12), ("19053100", "BISCOITO RECHEADO 130G", 0.18), ("22021000", "REFRIGERANTE 2L", 0.20),
]
FORNECEDORES = [(cnpj_aleatorio(), n, crt) for n, crt in [
    ("Exemplo Alimentos Industriais S.A.", 3), ("Exemplo Laticínios Ltda", 3), ("Exemplo Bebidas S.A.", 3),
    ("Exemplo Grãos e Cereais Ltda", 3), ("Exemplo Embalagens Ltda", 3), ("Exemplo Frigorífico Ltda", 3),
    ("Sítio Exemplo Hortifrúti ME", 1), ("Exemplo Distribuidora Regional ME", 1), ("Exemplo Doces Artesanais ME", 1)]]


def nfe(ch, mod, nnf, data, tpnf, fin, emit, dest, crt_emit, vnf, ibscbs=True, cstat="100", itens=None):
    """emit/dest: (cnpj, nome)"""
    icms = round(vnf * 0.12, 2)
    pis = round(vnf * 0.0165, 2)
    cofins = round(vnf * 0.076, 2)
    cbs = round(vnf * 0.009, 2)
    ibs = round(vnf * 0.001, 2)
    dest_xml = "" if dest is None else (
        f"<dest><CNPJ>{dest[0]}</CNPJ><xNome>{dest[1]}</xNome><indIEDest>1</indIEDest></dest>")
    # itens: [(ncm, descrição, fração do total)] -> <det> com NCM e valor de cada produto
    dets = ""
    if itens:
        resto = round(vnf, 2)
        for k, (ncm, desc, frac) in enumerate(itens, start=1):
            v = resto if k == len(itens) else round(vnf * frac, 2)
            resto = round(resto - v, 2)
            dets += f"<det nItem=\"{k}\"><prod><cProd>{k:04d}</cProd><xProd>{desc}</xProd><NCM>{ncm}</NCM><CFOP>5102</CFOP><vProd>{v:.2f}</vProd></prod></det>"
    grupo = (f"<IBSCBSTot><vBCIBSCBS>{vnf:.2f}</vBCIBSCBS><gIBS><gIBSUF><vIBSUF>{ibs:.2f}</vIBSUF></gIBSUF>"
             f"<vIBS>{ibs:.2f}</vIBS></gIBS><gCBS><vCBS>{cbs:.2f}</vCBS></gCBS></IBSCBSTot>") if ibscbs else ""
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe{ch}" versao="4.00">
<ide><cUF>35</cUF><natOp>{'Devolucao' if fin == 4 else 'Venda de mercadoria'}</natOp><mod>{mod}</mod><serie>1</serie><nNF>{nnf}</nNF>
<dhEmi>{data:%Y-%m-%d}T10:{random.randint(10, 59)}:00-03:00</dhEmi><tpNF>{tpnf}</tpNF><finNFe>{fin}</finNFe></ide>
<emit><CNPJ>{emit[0]}</CNPJ><xNome>{emit[1]}</xNome><CRT>{crt_emit}</CRT></emit>{dest_xml}{dets}
<total><ICMSTot><vBC>{vnf:.2f}</vBC><vICMS>{icms:.2f}</vICMS><vST>0.00</vST><vIPI>0.00</vIPI><vPIS>{pis:.2f}</vPIS><vCOFINS>{cofins:.2f}</vCOFINS><vNF>{vnf:.2f}</vNF></ICMSTot>{grupo}</total>
</infNFe></NFe><protNFe versao="4.00"><infProt><chNFe>{ch}</chNFe><cStat>{cstat}</cStat></infProt></protNFe></nfeProc>"""


def evento_cancelamento(ch):
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<procEventoNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><evento><infEvento Id="ID110111{ch}01">
<cOrgao>35</cOrgao><CNPJ>{CLIENTE}</CNPJ><chNFe>{ch}</chNFe><dhEvento>2026-11-20T09:00:00-03:00</dhEvento>
<tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento><detEvento><descEvento>Cancelamento</descEvento><xJust>Erro na digitacao do pedido</xJust></detEvento>
</infEvento></evento></procEventoNFe>"""


def nfse_nacional(ch, nnfse, data, prest, toma, vserv, desc="Servicos de contabilidade"):
    iss = round(vserv * 0.03, 2)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infNFSe Id="NFS{ch}">
<nNFSe>{nnfse}</nNFSe><dhProc>{data:%Y-%m-%d}T12:00:00-03:00</dhProc>
<emit><CNPJ>{prest[0]}</CNPJ><xNome>{prest[1]}</xNome></emit>
<valores><vBC>{vserv:.2f}</vBC><vISSQN>{iss:.2f}</vISSQN><vLiq>{vserv - iss:.2f}</vLiq></valores>
<DPS><infDPS><dhEmi>{data:%Y-%m-%d}T11:00:00-03:00</dhEmi><prest><CNPJ>{prest[0]}</CNPJ></prest>
<toma><{"CPF" if len(toma[0]) == 11 else "CNPJ"}>{toma[0]}</{"CPF" if len(toma[0]) == 11 else "CNPJ"}><xNome>{toma[1]}</xNome></toma><serv><cServ><xDescServ>{desc}</xDescServ></cServ></serv>
<valores><vServPrest><vServ>{vserv:.2f}</vServ></vServPrest></valores></infDPS></DPS>
</infNFSe></NFSe>"""


def principal():
    arquivos = {}
    nnf_venda = 1000
    cancelar = None
    devolver = None
    for mes in range(1, 13):
        sazonal = 1 + 0.18 * (mes in (11, 12)) - 0.08 * (mes in (1, 2))
        for _ in range(8):  # vendas
            nnf_venda += 1
            d = date(2026, mes, random.randint(1, 28))
            c = random.choice(CLIENTES)
            v = round(random.uniform(300_000, 490_000) * sazonal, 2)
            ch = chave("35", d, CLIENTE, "55", 1, nnf_venda)
            arquivos[f"vendas/{ch}-nfe.xml"] = nfe(ch, "55", nnf_venda, d, 1, 1, (CLIENTE, NOME_CLIENTE), c, 3, v, itens=MIX_ALIMENTOS)
            if mes == 11 and cancelar is None:
                cancelar = ch
            if mes == 9 and devolver is None:
                devolver = (c, round(v * 0.1, 2), d)
        for _ in range(5):  # compras
            d = date(2026, mes, random.randint(1, 28))
            f = random.choice(FORNECEDORES)
            v = round(random.uniform(300_000, 560_000) * sazonal * (0.35 if f[2] == 1 else 1), 2)
            nnf = random.randint(10_000, 99_999)
            ch = chave("35", d, f[0], "55", 1, nnf)
            arquivos[f"compras/{ch}-nfe.xml"] = nfe(ch, "55", nnf, d, 1, 1, (f[0], f[1]), (CLIENTE, NOME_CLIENTE), f[2], v)

    # Devolução de venda (o cliente do nosso cliente devolve 10% de uma venda)
    c, v, d = devolver
    ch = chave("35", date(2026, 9, 29), c[0], "55", 1, 777)
    arquivos[f"compras/{ch}-devolucao.xml"] = nfe(ch, "55", 777, date(2026, 9, 29), 1, 4, c, (CLIENTE, NOME_CLIENTE), 3, v)
    # Devolução de compra emitida pelo próprio cliente
    f = FORNECEDORES[1]
    ch = chave("35", date(2026, 10, 15), CLIENTE, "55", 1, 5001)
    arquivos[f"vendas/{ch}-devolucao-compra.xml"] = nfe(ch, "55", 5001, date(2026, 10, 15), 1, 4, (CLIENTE, NOME_CLIENTE), (f[0], f[1]), 3, 18_500.00)
    # NFC-e (venda no balcão, sem destinatário)
    ch = chave("35", date(2026, 12, 5), CLIENTE, "65", 1, 1)
    arquivos[f"vendas/{ch}-nfce.xml"] = nfe(ch, "65", 1, date(2026, 12, 5), 1, 1, (CLIENTE, NOME_CLIENTE), None, 3, 1_250.40)
    # Cancelamento de uma venda de novembro
    arquivos[f"eventos/{cancelar}-cancelamento.xml"] = evento_cancelamento(cancelar)
    # NFS-e nacional: serviço contábil tomado pelo cliente
    contab = (cnpj_aleatorio(), "Exemplo Contabilidade Ltda")
    arquivos["compras/nfse-contabilidade-dez.xml"] = nfse_nacional("3550308" + "2" + contab[0] + "26120000000000123" + "1234567890", 123, date(2026, 12, 10), contab, (CLIENTE, NOME_CLIENTE), 4_800.00)
    # Nota de outro CNPJ (deve ser recusada) e um arquivo que não é nota
    x, y = random.choice(FORNECEDORES), random.choice(CLIENTES)
    ch = chave("35", date(2026, 6, 10), x[0], "55", 1, 4242)
    arquivos[f"outros/{ch}-outro-cnpj.xml"] = nfe(ch, "55", 4242, date(2026, 6, 10), 1, 1, (x[0], x[1]), y, 3, 9_999.99)
    arquivos["outros/leia-me.txt"] = ("Notas fiscais FICTÍCIAS para testar a ficha do cliente "
                                      f"({NOME_CLIENTE}, CNPJ 62.602.041/0001-05). Nenhum dado é real.\n")

    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for nome, conteudo in arquivos.items():
            z.writestr(nome, conteudo)
    SAIDA.write_bytes(buf.getvalue())
    print(f"{len(arquivos)} arquivos -> {SAIDA} ({len(buf.getvalue()) // 1024} kB)")


if __name__ == "__main__":
    principal()
