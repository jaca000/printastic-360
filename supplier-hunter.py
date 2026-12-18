"""Read public supplier catalogues and generate a daily Printastic 360 edition."""
import json
import re
import time
import unicodedata
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser
from zoneinfo import ZoneInfo

import requests
from bs4 import BeautifulSoup

SOURCES = [
    ("Garrampa", "PT", "https://garrampa.pt/c/acessorios-lar", 'a[href*="/p/"]'),
    ("Paul Stricker", "PT", "https://stricker-europe.com/pt/catalogo/bebidas-garrafas-de-desporto/94448/", 'a[href*="/pt/catalogo/"]'),
    ("Print e Poupe", "PT", "https://printepoupe.com/loja/novidades", "h4 a, .product-thumb h4 a"),
    ("Cola-me", "PT", "https://www.colame.net/loja/", "a.woocommerce-LoopProduct-link, a.woocommerce-loop-product__link"),
    ("Sublimet", "ES", "https://www.sublimet.com/es/productos-nuevos/", ".product-title a, .product-miniature h2 a, .product-miniature h3 a"),
    ("Brildor", "ES", "https://www.brildor.com/pt/novidades", ".product-item-link, .product-item-name a"),
    ("Brildor", "ES", "https://www.brildor.com/pt/personalizaveis", ".product-item-link, .product-item-name a"),
    ("Brildor", "ES", "https://www.brildor.com/pt/personalizaveis/paineis-sublimacao/madeira", ".product-item-link, .product-item-name a"),
]
BRILDOR_FICHAS = (
    "https://www.brildor.com/pt/fotopaineis-bambu-placa-sublimavel",
    "https://www.brildor.com/pt/paineis-fotograficos-ardosia-sublimaveis",
    "https://www.brildor.com/pt/puzzle-cartao-sublimaveis",
    "https://www.brildor.com/pt/placas-bambu",
)
RULES = [['Animais','chapa.*(animal|cao|gato|mascota)|medalha.*(cao|gato)',0,'Clínicas veterinárias','Grava um contacto'],['Acessórios','broche|alfinete de peito',0,'Lojas de moda','Grava um monograma'],['Bijuteria','pulseira|pulsera|pendente|colgante',0,'Casais e grupos','Grava uma data especial'],['Troféus', 'trofe|trofeo|medalh|medall|galard', 1.5, 'Clubes e associações', 'Grava o emblema, o escalão e a data do torneio'], ['Agendas', 'agend|cadern|cuaderno|bloco de notas', 1.2, 'Empresas e professores', 'Cria uma capa com iniciais e um grafismo da profissão'], ['Porta-chaves', 'porta.chav|llavero|chaveiro', 0.45, 'Escolas, clubes e eventos', 'Combina o nome com uma pequena ilustração da turma ou equipa'], ['Natal', 'bola.*natal|adorno.*navidad|enfeite.*natal', 0.7, 'Famílias', 'Cria um enfeite com nome e ano para a árvore'], ['Fotografia', 'fotopain|fotopanel|ardosia|pizarra|moldura|azulejo|luminaria|almofada|cojin', 2.0, 'Famílias e casais', 'Combina uma fotografia com uma dedicatória e a data especial'], ['Jogos', 'puzzle|quebra.cabe|domino', 1.5, 'Famílias e escolas', 'Transforma uma fotografia da turma num puzzle de final de ano'], ['Canecas', 'caneca|taza|chavena', 1.0, 'Famílias e professores', 'Ilustra uma profissão com o nome e uma frase divertida'], ['Garrafas e copos', 'garrafa|botella|copo|vaso termico', 1.2, 'Clubes e empresas', 'Aplica o emblema da equipa e um nome diferente em cada peça'], ['Têxtil', 'camiset|t.shirt|avental|delantal|sweat|gorro|bone(s)?\\b', 2.0, 'Equipas e comércio local', 'Prepara um conjunto com logótipo à frente e nome nas costas'], ['Mochilas e sacos', 'mochila|saco de algod|tote', 1.5, 'Escolas e associações', 'Aplica o símbolo do grupo e as iniciais de cada participante'], ['Escolar', 'estojo|lancheira|marmita|graduad', 1.0, 'Escolas e finalistas', 'Combina o nome com a mascote da turma'], ['Cerimónias', 'batizad|comunh|casamento|marcador de mesa', 0.8, 'Famílias e organizadores de eventos', 'Cria uma lembrança com monograma e data da cerimónia'], ['Madeira e acrílico', 'madeira|madera|bambu|cortica|corcho|\\bmdf\\b|acrilic|tabua|placa', 1.5, 'Empresas e eventos', 'Prepara uma gravação com monograma e data comemorativa']]
DENY = re.compile('telemov|telefone|movil|celular|smartphone|iphone|airpod|ipad|tablet|auricular|fones?\\b|headphone|earbud|altifalante|altavoz|coluna de som|bluetooth|carregador|cargador|power.?bank|wireless|sem fios|usb|smartwatch|eletron|electron|samsung|xiaomi|capas?\\b|fundas?\\b|carcasa|impressora|impresora|prensa|tinta|maquina|papel |pelicula|bobina|resistencia|recambio|repuesto')
PRODUCTS = [(pattern, idea, audience, "Natal" if label=="Natal" else "") for label, pattern, cost, audience, idea in RULES]
EXCLUDE = re.compile(r"impresora|impressora|plancha|prensa|recambio|resist[eê]ncia|consum[ií]ve|bobina|papel|tinta|pel[ií]cula|plotter|maquina|m[aá]quina|software|grabadora|cortadora|laserpecker|xTool|engraver|cutter|fecho da|fita term|acess[oó]ri[oa] para prens|repuesto|cabe[cç]al de impress", re.I)
PRICE = re.compile(r"(?:€\s*)?\d[\d .]*[,.]\d{2}\s*€|€\s*\d[\d .]*[,.]\d{2}")
AGENT = "Printastic360Catalog/1.0"
HTTP = requests.Session()
HTTP.headers["User-Agent"] = AGENT


def campaign(month):
    if month in (10, 11, 12):
        return "Natal e presentes de equipa"
    if month in (1, 2):
        return "São Valentim e Dia do Pai"
    if month in (3, 4):
        return "Dia do Pai, Páscoa e Dia da Mãe"
    if month in (5, 6):
        return "Final de aulas, torneios e eventos"
    if month in (7, 8):
        return "Verão e regresso às aulas"
    return "Regresso às aulas e campanhas de outono"


def permitted(url):
    root = urlsplit(url)
    response = HTTP.get(f"{root.scheme}://{root.netloc}/robots.txt", timeout=15)
    if response.status_code == 404:
        return True
    response.raise_for_status()
    robots = RobotFileParser()
    robots.parse(response.text.splitlines())
    return robots.can_fetch(AGENT, url)


def product_family(name):
    name = "".join(c for c in unicodedata.normalize("NFD", name.lower()) if not unicodedata.combining(c))
    if DENY.search(name):
        return len(PRODUCTS)
    return next((index for index, row in enumerate(PRODUCTS) if re.search(row[0], name, re.I)), len(PRODUCTS))


def records(supplier, country, source, selector, season):
    if not permitted(source):
        raise ValueError("robots.txt restringe esta página")
    time.sleep(1)
    response = HTTP.get(source, timeout=25)
    response.raise_for_status()
    soup = BeautifulSoup(response.content, "html.parser")
    anchors = soup.select(selector)
    if not anchors:
        raise ValueError("página sem fichas de produto legíveis")
    items = []
    seen = set()
    for anchor in anchors[:150]:
        href = urljoin(source, anchor.get("href", ""))
        original = urlsplit(source)
        target = urlsplit(href)
        if target.scheme != "https" or target.hostname != original.hostname or target.path == original.path:
            continue
        href = target._replace(query="", fragment="").geturl()
        price_area = anchor.find_parent(class_=re.compile(r"product-thumb|product-miniature|product-item-info")) or anchor
        price = PRICE.search(price_area.get_text(" ", strip=True))
        image = price_area.select_one("img.product-image-photo, img.attachment-woocommerce_thumbnail, img")
        image_url = urljoin(source, (image.get("data-src") or image.get("src") or "") if image else "")
        if urlsplit(image_url).scheme != "https" or image_url == source:
            image_url = ""
        name_node = anchor.select_one(".woocommerce-loop-product__title, h2, h3")
        name = (name_node or anchor).get_text(" ", strip=True)
        name = unicodedata.normalize("NFC", name).strip()
        family = product_family(name)
        match = PRODUCTS[family] if family < len(PRODUCTS) else None
        if re.search(r"palhinha|talheres|abridor|descapsulador|toalha.*estojo|\bnfc\b|cabo usb", name, re.I) or href in seen or len(name) < 4 or len(name) > 170 or not match or EXCLUDE.search(name):
            continue
        if match[3] == "Natal" and "Natal" not in season:
            continue
        seen.add(href)
        items.append({
            "name": name, "supplier": supplier, "country": country, "url": href,
            "season": match[3] or season, "idea": match[1], "audience": match[2],
            "image": image_url,
            "buyPrice": (price.group().strip() + " no catálogo") if price else "Consultar ficha",
            "sellPrice": "A calcular após portes e personalização",
            "recommendation": "Faz uma amostra e abre pré-encomendas para a campanha " + (match[3] or season) + ".",
        })
    return items


def brildor_product(url, season):
    if not permitted(url):
        raise ValueError("robots.txt restringe esta ficha")
    time.sleep(1)
    response = HTTP.get(url, timeout=15)
    response.raise_for_status()
    if urlsplit(response.url).path.rstrip("/") != urlsplit(url).path.rstrip("/"):
        raise ValueError("a ficha redireciona para outra página")
    soup = BeautifulSoup(response.content, "html.parser")
    title = soup.select_one("main h1, h1.page-title, h1")
    name = title.get_text(" ", strip=True) if title else ""
    if not name or EXCLUDE.search(name) or product_family(name) == len(PRODUCTS):
        raise ValueError("ficha de produto indisponível")
    _, idea, audience, occasion = PRODUCTS[product_family(name)]
    picture = soup.select_one('meta[property="og:image"]')
    image = urljoin(url, picture.get("content", "")) if picture else ""
    price = soup.select_one('meta[property="product:price:amount"], meta[itemprop="price"]')
    amount = price.get("content", "") if price else ""
    buy_price = amount + " € na ficha" if re.fullmatch(r"\d+(?:[.,]\d{1,2})?", amount) else "Consultar ficha"
    return {
        "name": name, "supplier": "Brildor", "country": "ES", "url": url,
        "season": occasion or season, "idea": idea, "audience": audience, "image": image,
        "buyPrice": buy_price, "sellPrice": "A calcular após portes e personalização",
        "recommendation": "Valida as dimensões e a técnica com uma amostra antes de abrir pré-encomendas.",
    }


def identity(item):
    return item["supplier"], " ".join(re.findall(r"\w+", item["name"].casefold()))


def select_edition(candidates, previous, today, limit=16):
    available = {item["url"]: item for item in candidates}
    first_seen = previous.get("seen", {})
    last_shown = dict(previous.get("lastShown", {}))
    for item in previous.get("items", []):
        last_shown.setdefault(item["url"], previous.get("date", ""))
    cutoff = (datetime.fromisoformat(today) - timedelta(days=30)).date().isoformat()
    recent = dict(previous.get("recentNames", {}))
    for old in previous.get("items", []):
        recent[identity(old)[1]] = previous.get("date", "")
    def fresh(item):
        return not any(cutoff < d < today for d in (last_shown.get(item["url"], ""), recent.get(identity(item)[1], "")))
    selected = []
    names = set()
    counts = {}
    families = {}

    def add(item):
        selected.append(item)
        names.add(identity(item)[1])
        supplier = item["supplier"]
        family = product_family(item["name"])
        counts[supplier] = counts.get(supplier, 0) + 1
        families[family] = families.get(family, 0) + 1

    if previous.get("date") == today:
        for item in previous.get("items", []):
            current = available.get(item["url"])
            if current and fresh(current) and not families.get(product_family(current["name"])) and identity(current)[1] not in names and len(selected) < limit:
                add(current)

    current_urls = {entry["url"] for entry in selected}
    remaining = [item for item in candidates if item["url"] not in current_urls and fresh(item)]
    while len(selected) < limit:
        eligible = [item for item in remaining if identity(item)[1] not in names and families.get(product_family(item["name"]), 0) < 1]
        if not eligible:
            break
        item = min(eligible, key=lambda entry: (
            families.get(product_family(entry["name"]), 0),
            last_shown.get(entry["url"], ""),
            counts.get(entry["supplier"], 0),
            first_seen.get(entry["url"], today) != today,
            entry["name"].casefold(),
            entry["url"],
        ))
        add(item)
    last_shown.update((item["url"], today) for item in selected)
    recent.update((identity(item)[1], today) for item in selected)
    previous["recentNames"] = {k:v for k,v in recent.items() if v > cutoff}
    return selected, last_shown


def main():
    now = datetime.now(ZoneInfo("Europe/Lisbon"))
    target = Path("oportunidades-diarias.json")
    previous = json.loads(target.read_text()) if target.exists() else {}
    seen = previous.get("seen", {})
    today = now.date().isoformat()
    available = {}
    summaries = {}
    for supplier, country, url, selector in SOURCES:
        summary = summaries.setdefault(supplier, {"supplier": supplier, "country": country,
            "checked": False, "pagesChecked": 0, "pagesUnavailable": 0})
        try:
            items = records(supplier, country, url, selector, campaign(now.month))
            summary["checked"] = True
            summary["pagesChecked"] += 1
            for item in items:
                available.setdefault(item["url"], item)
        except (requests.RequestException, ValueError) as error:
            summary["pagesUnavailable"] += 1
            print(f"{supplier} · {url}: {error}", flush=True)
    brildor = summaries["Brildor"]
    if not any(item["supplier"] == "Brildor" for item in available.values()):
        for url in BRILDOR_FICHAS:
            try:
                item = brildor_product(url, campaign(now.month))
                brildor["checked"] = True
                brildor["pagesChecked"] += 1
                available.setdefault(url, item)
            except (requests.RequestException, ValueError) as error:
                brildor["pagesUnavailable"] += 1
                print(f"Brildor · {url}: {error}", flush=True)
    candidates = list(available.values())
    stats = list(summaries.values())
    for source in stats:
        source["found"] = sum(item["supplier"] == source["supplier"] for item in candidates)
    if not candidates:
        print("Nenhum produto confirmado hoje. A última edição continua disponível.", flush=True)
        raise RuntimeError("Sem candidatos verificáveis")
    selected, last_shown = select_edition(candidates, previous, today)
    for item in candidates:
        seen.setdefault(item["url"], today)
    today_edition = {"date": today, "recentNames": previous["recentNames"], "checkedEmpty": not selected, "items": selected, "sources": stats, "seen": seen, "lastShown": last_shown}
    target.write_text(json.dumps(today_edition, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"date": today, "selected": len(selected), "sources": stats}))


if __name__ == "__main__":
    main()
