"""
skill_web_research.py  (ENRICHED v2)
─────────────────────────────────────
Deep web research knowledge for your AI.
PUBLIC, LEGAL sources only:
  - Wikipedia (REST API)
  - DuckDuckGo Instant Answer API
  - arXiv academic papers
  - Public RSS news feeds
  - Open library APIs
  - Public data APIs (World Bank, REST Countries, Open Meteo)
  - Research strategies & source evaluation

SETUP:  pip install requests beautifulsoup4
"""

import re, json, urllib.parse, xml.etree.ElementTree as ET
from datetime import datetime

try:
    import requests
    from bs4 import BeautifulSoup
    REQUESTS_OK = True
except ImportError:
    REQUESTS_OK = False

HEADERS = {"User-Agent": "UniversalAI-Research/2.0 (educational, non-commercial)"}
TIMEOUT = 8


# ═══════════════════════════════════════════════════
#  SECTION 1 — WIKIPEDIA
# ═══════════════════════════════════════════════════

def wikipedia_summary(topic: str) -> dict:
    """Fetch a summary from Wikipedia's official REST API."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    slug = urllib.parse.quote(topic.replace(" ", "_"))
    url  = f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
    try:
        r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        if r.status_code == 404:
            # Try search fallback
            results = wikipedia_search(topic, limit=1)
            if results and "error" not in results[0]:
                return wikipedia_summary(results[0]["title"])
            return {"error": f"No article found for: {topic}"}
        r.raise_for_status()
        d = r.json()
        return {
            "title":       d.get("title",""),
            "summary":     d.get("extract","")[:1500],
            "url":         d.get("content_urls",{}).get("desktop",{}).get("page",""),
            "thumbnail":   d.get("thumbnail",{}).get("source",""),
            "description": d.get("description",""),
            "source":      "Wikipedia"
        }
    except Exception as e:
        return {"error": str(e)}

def wikipedia_search(query: str, limit: int = 5) -> list:
    """Search Wikipedia for matching articles."""
    if not REQUESTS_OK: return [{"error": "requests not installed."}]
    url    = "https://en.wikipedia.org/w/api.php"
    params = {"action":"search","list":"search","srsearch":query,
               "srlimit":limit,"format":"json","utf8":1}
    try:
        r       = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        results = r.json().get("query",{}).get("search",[])
        return [{"title":   x["title"],
                 "snippet": BeautifulSoup(x["snippet"],"html.parser").get_text(),
                 "url":     f"https://en.wikipedia.org/wiki/{urllib.parse.quote(x['title'])}",
                 "size":    x.get("size",0)}
                for x in results]
    except Exception as e:
        return [{"error": str(e)}]

def wikipedia_categories(topic: str) -> list:
    """Get Wikipedia categories for a topic."""
    if not REQUESTS_OK: return []
    url    = "https://en.wikipedia.org/w/api.php"
    params = {"action":"query","titles":topic,"prop":"categories",
               "cllimit":10,"format":"json"}
    try:
        r    = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        pages= r.json().get("query",{}).get("pages",{})
        for page in pages.values():
            return [c["title"].replace("Category:","")
                    for c in page.get("categories",[])]
        return []
    except:
        return []

def wikipedia_related(topic: str) -> list:
    """Get related Wikipedia articles via links."""
    if not REQUESTS_OK: return []
    url    = "https://en.wikipedia.org/w/api.php"
    params = {"action":"query","titles":topic,"prop":"links",
               "pllimit":10,"plnamespace":0,"format":"json"}
    try:
        r    = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        pages= r.json().get("query",{}).get("pages",{})
        for page in pages.values():
            return [l["title"] for l in page.get("links",[])]
        return []
    except:
        return []


# ═══════════════════════════════════════════════════
#  SECTION 2 — DUCKDUCKGO INSTANT ANSWER
# ═══════════════════════════════════════════════════

def ddg_instant(query: str) -> dict:
    """DuckDuckGo Instant Answer API — no key needed."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url    = "https://api.duckduckgo.com/"
    params = {"q":query,"format":"json","no_html":1,"skip_disambig":1}
    try:
        r    = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        d    = r.json()
        return {
            "heading":      d.get("Heading",""),
            "abstract":     d.get("AbstractText","")[:1000],
            "abstract_url": d.get("AbstractURL",""),
            "source":       d.get("AbstractSource",""),
            "answer":       d.get("Answer",""),
            "answer_type":  d.get("AnswerType",""),
            "related":      [t.get("Text","")[:100] for t in d.get("RelatedTopics",[])[:5]],
            "definition":   d.get("Definition",""),
            "entity_type":  d.get("Type",""),
        }
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 3 — ARXIV ACADEMIC PAPERS
# ═══════════════════════════════════════════════════

ARXIV_CATEGORIES = {
    "cs.AI":   "Artificial Intelligence",
    "cs.CR":   "Cryptography and Security",
    "cs.LG":   "Machine Learning",
    "cs.CV":   "Computer Vision",
    "cs.CL":   "Computation and Language (NLP)",
    "cs.NE":   "Neural and Evolutionary Computing",
    "cs.SE":   "Software Engineering",
    "cs.DB":   "Databases",
    "cs.DC":   "Distributed Computing",
    "cs.NI":   "Networking and Internet Architecture",
    "math.ST": "Statistics Theory",
    "q-bio":   "Quantitative Biology",
    "econ":    "Economics",
    "physics": "Physics",
}

def arxiv_search(query: str, max_results: int = 5,
                 category: str = "") -> list:
    """Search arXiv for academic papers."""
    if not REQUESTS_OK: return [{"error": "requests not installed."}]
    url   = "http://export.arxiv.org/api/query"
    q     = f"cat:{category} AND all:{query}" if category else f"all:{query}"
    params= {"search_query":q, "max_results":max_results, "sortBy":"relevance"}
    try:
        r    = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        root = ET.fromstring(r.text)
        ns   = {"atom":"http://www.w3.org/2005/Atom"}
        papers=[]
        for entry in root.findall("atom:entry",ns):
            cats=[c.get("term","") for c in entry.findall("{http://www.w3.org/2005/Atom}category")]
            papers.append({
                "title":    entry.find("atom:title",ns).text.strip().replace("\n",""),
                "summary":  entry.find("atom:summary",ns).text.strip()[:500],
                "url":      entry.find("atom:id",ns).text.strip(),
                "authors":  [a.find("atom:name",ns).text
                              for a in entry.findall("atom:author",ns)][:4],
                "published":entry.find("atom:published",ns).text[:10],
                "categories":cats[:3],
                "source":   "arXiv"
            })
        return papers
    except Exception as e:
        return [{"error": str(e)}]

def arxiv_latest(category: str = "cs.AI", limit: int = 5) -> list:
    """Get latest submissions in an arXiv category."""
    return arxiv_search("", max_results=limit, category=category)


# ═══════════════════════════════════════════════════
#  SECTION 4 — NEWS RSS FEEDS
# ═══════════════════════════════════════════════════

NEWS_FEEDS = {
    "bbc":        "http://feeds.bbci.co.uk/news/rss.xml",
    "bbc_tech":   "http://feeds.bbci.co.uk/news/technology/rss.xml",
    "bbc_science":"http://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
    "reuters":    "https://feeds.reuters.com/reuters/topNews",
    "arxiv_ai":   "http://export.arxiv.org/rss/cs.AI",
    "arxiv_sec":  "http://export.arxiv.org/rss/cs.CR",
    "arxiv_ml":   "http://export.arxiv.org/rss/cs.LG",
    "hacker_news":"https://hnrss.org/frontpage",
    "techcrunch": "https://techcrunch.com/feed/",
}

def get_news(source: str = "bbc", limit: int = 7) -> list:
    """Fetch headlines from public RSS feeds."""
    if not REQUESTS_OK: return [{"error": "requests not installed."}]
    url = NEWS_FEEDS.get(source.lower())
    if not url:
        return [{"error": f"Unknown source. Available: {list(NEWS_FEEDS.keys())}"}]
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        root = ET.fromstring(r.content)
        items= root.findall(".//item")[:limit]
        results=[]
        for item in items:
            title= item.find("title")
            link = item.find("link")
            desc = item.find("description")
            pub  = item.find("pubDate")
            results.append({
                "title":   title.text if title is not None else "",
                "url":     link.text  if link  is not None else "",
                "summary": BeautifulSoup(
                    desc.text if desc is not None else "","html.parser"
                ).get_text()[:200],
                "published": pub.text[:25] if pub is not None else "",
                "source":  source,
            })
        return results
    except Exception as e:
        return [{"error": str(e)}]


# ═══════════════════════════════════════════════════
#  SECTION 5 — PUBLIC DATA APIs
# ═══════════════════════════════════════════════════

def get_country_info(country: str) -> dict:
    """Get country data from REST Countries public API."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url = f"https://restcountries.com/v3.1/name/{urllib.parse.quote(country)}"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        if isinstance(data, list) and data:
            c = data[0]
            return {
                "name":        c.get("name",{}).get("common",""),
                "official":    c.get("name",{}).get("official",""),
                "capital":     c.get("capital",[""])[0],
                "region":      c.get("region",""),
                "subregion":   c.get("subregion",""),
                "population":  c.get("population",0),
                "area_km2":    c.get("area",0),
                "languages":   list(c.get("languages",{}).values()),
                "currencies":  [v.get("name","") for v in c.get("currencies",{}).values()],
                "timezones":   c.get("timezones",[]),
                "calling_code":c.get("idd",{}).get("root",""),
                "flag":        c.get("flag",""),
                "tld":         c.get("tld",[]),
                "independent": c.get("independent",True),
                "un_member":   c.get("unMember",True),
            }
        return {"error": f"Country not found: {country}"}
    except Exception as e:
        return {"error": str(e)}

def get_weather(lat: float, lon: float, location: str = "") -> dict:
    """Get current weather from Open-Meteo (free, no API key)."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url    = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude":  lat, "longitude": lon,
        "current_weather": True,
        "hourly": "temperature_2m,relativehumidity_2m,windspeed_10m",
        "forecast_days": 1
    }
    WMO_CODES = {
        0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",
        45:"Foggy",48:"Icy fog",51:"Light drizzle",61:"Slight rain",
        63:"Moderate rain",65:"Heavy rain",71:"Slight snow",80:"Rain showers",
        95:"Thunderstorm",96:"Thunderstorm with hail"
    }
    try:
        r    = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        cw   = data.get("current_weather",{})
        code = cw.get("weathercode",0)
        return {
            "location":    location or f"{lat},{lon}",
            "temperature": f"{cw.get('temperature','?')}°C",
            "windspeed":   f"{cw.get('windspeed','?')} km/h",
            "condition":   WMO_CODES.get(code, f"Code {code}"),
            "is_day":      bool(cw.get("is_day",1)),
            "time":        cw.get("time",""),
            "source":      "Open-Meteo"
        }
    except Exception as e:
        return {"error": str(e)}

def get_world_bank_indicator(country_code: str,
                              indicator: str = "NY.GDP.MKTP.CD") -> dict:
    """
    Fetch World Bank economic indicators (public API, no key).
    Common indicators:
      NY.GDP.MKTP.CD  — GDP (current US$)
      SP.POP.TOTL     — Population total
      SI.POV.GINI     — GINI inequality index
      SE.ADT.LITR.ZS  — Adult literacy rate
      SH.DYN.MORT     — Child mortality rate
    """
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url    = (f"https://api.worldbank.org/v2/country/{country_code}"
              f"/indicator/{indicator}?format=json&mrv=5")
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        if len(data) < 2: return {"error": "No data returned."}
        entries = [{"year":e["date"],"value":e["value"]}
                   for e in data[1] if e["value"] is not None][:5]
        return {
            "country":   country_code.upper(),
            "indicator": indicator,
            "data":      entries,
            "source":    "World Bank"
        }
    except Exception as e:
        return {"error": str(e)}

def get_open_library(title: str) -> dict:
    """Search Open Library for book information."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url    = f"https://openlibrary.org/search.json?title={urllib.parse.quote(title)}&limit=3"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        docs = r.json().get("docs",[])
        return {"results": [
            {"title":   d.get("title",""),
             "author":  d.get("author_name",["Unknown"])[0],
             "year":    d.get("first_publish_year",""),
             "subjects":d.get("subject",[])[:5],
             "url":     f"https://openlibrary.org{d.get('key','')}"}
            for d in docs[:3]
        ]}
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 6 — PAGE FETCHER
# ═══════════════════════════════════════════════════

def fetch_page(url: str, max_chars: int = 4000) -> dict:
    """Extract plain text from any public URL."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    if not url.startswith("http"): return {"error": "URL must start with http(s)://"}
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        soup = BeautifulSoup(r.text, "html.parser")
        for tag in soup(["script","style","nav","footer","aside","ads"]): tag.decompose()
        # Prefer article/main content
        main = (soup.find("article") or soup.find("main") or
                soup.find("div",{"id":"content"}) or soup.find("div",{"class":"content"}) or soup)
        text = re.sub(r"\s+"," ", main.get_text(separator=" ",strip=True))[:max_chars]
        title= soup.find("title")
        return {
            "url":   url,
            "title": title.text.strip() if title else "",
            "text":  text,
            "chars": len(text),
        }
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════════════
#  SECTION 7 — RESEARCH METHODOLOGY
# ═══════════════════════════════════════════════════

RESEARCH_METHODOLOGY = {
    "Source_Evaluation_CRAAP": {
        "Currency":   "Is the information recent enough for your topic?",
        "Relevance":  "Does it relate to your question? Is it at the right level?",
        "Authority":  "Who created it? What are their credentials?",
        "Accuracy":   "Is the information supported by evidence? Can you verify it?",
        "Purpose":    "Why was it created? To inform, sell, persuade, entertain?"
    },
    "Source_Hierarchy": {
        "Primary":    "Original research, raw data, first-hand accounts.",
        "Secondary":  "Synthesis of primary sources — textbooks, reviews, articles.",
        "Tertiary":   "Summaries of secondary — encyclopedias, databases.",
    },
    "Academic_Databases": {
        "arXiv":          "Preprints in physics, maths, CS, biology. Free.",
        "PubMed":         "Biomedical and life science literature. Free.",
        "SSRN":           "Social sciences and economics preprints. Free.",
        "Google_Scholar": "Broad academic search. Tracks citations.",
        "Semantic_Scholar": "AI-powered academic search. Free.",
        "JSTOR":          "Humanities and social sciences. Limited free access.",
        "IEEE_Xplore":    "Engineering and technology. Subscription.",
        "ACM_DL":         "Computer science. Subscription + open access.",
    },
    "Search_Operators": {
        "site:":       "Limit to a domain: site:gov.uk NHS",
        "filetype:":   "Find file types: filetype:pdf annual report",
        "\"phrase\"":  "Exact phrase match",
        "AND":         "Both terms required",
        "OR":          "Either term",
        "NOT / -":     "Exclude term: jaguar -car",
        "intitle:":    "Term in page title",
        "after: before:": "Date range: after:2023-01-01",
    },
    "Citing_Sources": {
        "APA":     "Author (Year). Title. Publisher. https://doi",
        "MLA":     "Author. 'Title.' Journal, vol., no., year, pp.",
        "Chicago": "Author, Title (Place: Publisher, Year).",
        "Harvard": "Author (Year) Title. Edition. Publisher.",
    }
}

OPEN_DATA_SOURCES = {
    "Government_Data": [
        "data.gov (US open data)",
        "data.gov.uk (UK open data)",
        "data.europa.eu (EU open data)",
        "data.worldbank.org (World Bank)",
        "data.un.org (United Nations)",
        "stats.oecd.org (OECD statistics)",
    ],
    "Science_Data": [
        "NASA Open Data Portal (space, climate, earth)",
        "NOAA Climate Data Online",
        "USGS National Map (geology, geography)",
        "GenBank (genetic sequences)",
        "Protein Data Bank (molecular structures)",
        "Zenodo (research data repository)",
    ],
    "Technology_Data": [
        "GitHub (code, projects)",
        "Kaggle Datasets (ML datasets)",
        "UCI ML Repository (classic ML datasets)",
        "Common Crawl (web crawl data)",
        "OpenStreetMap (geographic data)",
        "Wikidata (structured knowledge graph)",
    ],
    "Economics_Finance": [
        "FRED (Federal Reserve Economic Data)",
        "IMF Data (international monetary)",
        "Yahoo Finance (historical market data)",
        "Quandl/Nasdaq Data Link",
        "BLS (Bureau of Labor Statistics)",
    ]
}

FACT_CHECKING_RESOURCES = {
    "General":     ["Snopes.com","FactCheck.org","PolitiFact","AFP Fact Check","Reuters Fact Check"],
    "Science":     ["SciCheck (FactCheck.org)","Climate Feedback","Health Feedback"],
    "Images":      ["Google Reverse Image Search","TinEye","FotoForensics"],
    "Videos":      ["InVID/WeVerify","YouTube DataViewer","Forensically"],
    "Academic":    ["Retraction Watch (retracted papers)","PubPeer (post-pub review)"],
}


# ═══════════════════════════════════════════════════
#  MAIN RUN FUNCTION
# ═══════════════════════════════════════════════════

def run(query: str) -> str:
    q = query.lower()

    if "arxiv" in q or "paper" in q or "research paper" in q:
        topic = re.sub(r"(search|find|arxiv|paper|research|latest)\s*","",query).strip()
        cat   = ""
        for code, name in ARXIV_CATEGORIES.items():
            if name.lower().split()[0] in q: cat=code; break
        papers = arxiv_search(topic or "neural network", max_results=3, category=cat)
        if papers and "error" not in papers[0]:
            return "\n\n".join(
                f"📄 {p['title']}\n"
                f"   Authors: {', '.join(p['authors'][:2])}\n"
                f"   {p['summary'][:200]}...\n"
                f"   {p['url']}"
                for p in papers)
        return str(papers)

    if "news" in q:
        src = "bbc"
        for s in NEWS_FEEDS:
            if s.replace("_"," ") in q or s in q: src=s; break
        items = get_news(src, limit=5)
        if items and "error" not in items[0]:
            return f"Latest from {src}:\n" + "\n".join(
                f"  • {i['title']}\n    {i['url']}" for i in items)
        return str(items)

    if "country" in q or "population" in q or "capital of" in q:
        country = re.sub(r"(country|info|population|capital of|what is the)\s*","",query,flags=re.I).strip()
        result  = get_country_info(country)
        if "error" not in result:
            return (f"{result['name']} ({result['official']})\n"
                    f"Capital:    {result['capital']}\n"
                    f"Region:     {result['region']} / {result['subregion']}\n"
                    f"Population: {result['population']:,}\n"
                    f"Languages:  {', '.join(result['languages'])}\n"
                    f"Currency:   {', '.join(result['currencies'])}\n"
                    f"Flag:       {result['flag']}")
        return result.get("error","Not found.")

    if "book" in q or "library" in q:
        title = re.sub(r"(book|find book|search book|library)\s*","",query,flags=re.I).strip()
        result= get_open_library(title)
        if result.get("results"):
            return "\n".join(
                f"📚 {b['title']} by {b['author']} ({b['year']})\n   {b['url']}"
                for b in result["results"])
        return "No books found."

    if "gdp" in q or "world bank" in q or "indicator" in q:
        country_codes = re.findall(r"\b[A-Z]{2,3}\b", query)
        cc = country_codes[0] if country_codes else "US"
        ind = "NY.GDP.MKTP.CD"
        if "population" in q: ind = "SP.POP.TOTL"
        if "gini" in q:       ind = "SI.POV.GINI"
        result = get_world_bank_indicator(cc, ind)
        if "data" in result:
            return (f"{result['country']} — {result['indicator']}\n" +
                    "\n".join(f"  {d['year']}: {d['value']:,.0f}" if isinstance(d['value'],float)
                              else f"  {d['year']}: {d['value']}"
                              for d in result["data"]))

    if "wikipedia" in q or "wiki" in q or "what is" in q or "who is" in q:
        topic = re.sub(r"(wikipedia|wiki|what is|who is|define|explain)\s*","",query,flags=re.I).strip()
        result= wikipedia_summary(topic or query)
        text  = result.get("summary","")
        url   = result.get("url","")
        if text: return f"{text}\n\nSource: {url}"
        return result.get("error","Not found.")

    if "fact check" in q:
        return "Fact-checking resources:\n" + "\n".join(
            f"  {k}: {', '.join(v[:3])}" for k,v in FACT_CHECKING_RESOURCES.items())

    if "data source" in q or "open data" in q or "dataset" in q:
        return json.dumps(OPEN_DATA_SOURCES, indent=2)

    if "research method" in q or "how to research" in q or "craap" in q:
        return json.dumps(RESEARCH_METHODOLOGY["Source_Evaluation_CRAAP"], indent=2)

    if "search operator" in q or "google dork" in q:
        return json.dumps(RESEARCH_METHODOLOGY["Search_Operators"], indent=2)

    if "academic database" in q:
        return json.dumps(RESEARCH_METHODOLOGY["Academic_Databases"], indent=2)

    # Default: DuckDuckGo → Wikipedia fallback
    ddg = ddg_instant(query)
    if ddg.get("abstract"):
        return ddg["abstract"] + (f"\nSource: {ddg['abstract_url']}" if ddg.get("abstract_url") else "")
    if ddg.get("answer"):
        return f"Answer: {ddg['answer']}"
    wiki = wikipedia_summary(query)
    if wiki.get("summary"):
        return wiki["summary"] + f"\n\nSource: {wiki.get('url','')}"
    search = wikipedia_search(query, limit=3)
    if search and "error" not in search[0]:
        return "Related articles:\n" + "\n".join(f"  • {r['title']} — {r['url']}" for r in search)
    return f"No results found for: {query}"


if __name__ == "__main__":
    print("=== Wikipedia ===")
    print(wikipedia_summary("RSA cryptography")["summary"][:200])
    print("\n=== DuckDuckGo ===")
    print(ddg_instant("TLS handshake").get("abstract","")[:200])
    print("\n=== arXiv ===")
    for p in arxiv_search("large language model security", max_results=2):
        print(f"  {p.get('title',p)[:80]}")
    print("\n=== Country ===")
    c = get_country_info("Japan")
    print(f"  {c.get('name')} — Pop: {c.get('population',0):,}")
    print("\n=== News ===")
    for item in get_news("bbc_tech", limit=3):
        print(f"  • {item.get('title','')[:60]}")

# ═══════════════════════════════════════════════════
#  SECTION 8 — SCIENCE & KNOWLEDGE APIs
# ═══════════════════════════════════════════════════

def get_wikipedia_on_this_day(month: int = None, day: int = None) -> dict:
    """Get historical events on a given date from Wikipedia."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    now   = datetime.now()
    month = month or now.month
    day   = day   or now.day
    url   = f"https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/{month}/{day}"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        events = data.get("events", [])[:5]
        return {
            "date":   f"{month}/{day}",
            "events": [{"year": e["year"], "text": e["text"][:200]}
                       for e in events]
        }
    except Exception as e:
        return {"error": str(e)}

def search_pubmed(query: str, max_results: int = 5) -> list:
    """Search PubMed biomedical literature via NCBI E-utilities (free, no key)."""
    if not REQUESTS_OK: return [{"error": "requests not installed."}]
    # Step 1: search for IDs
    search_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
    params     = {"db":"pubmed","term":query,"retmax":max_results,
                  "retmode":"json","usehistory":"y"}
    try:
        r    = requests.get(search_url, params=params, headers=HEADERS, timeout=TIMEOUT)
        ids  = r.json()["esearchresult"]["idlist"]
        if not ids: return [{"error": f"No PubMed results for: {query}"}]

        # Step 2: fetch summaries
        summary_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
        r2  = requests.get(summary_url,
                           params={"db":"pubmed","id":",".join(ids),"retmode":"json"},
                           headers=HEADERS, timeout=TIMEOUT)
        docs= r2.json().get("result",{})
        results = []
        for pmid in ids:
            d = docs.get(pmid, {})
            results.append({
                "pmid":    pmid,
                "title":   d.get("title",""),
                "authors": [a["name"] for a in d.get("authors",[])[:3]],
                "journal": d.get("source",""),
                "year":    d.get("pubdate","")[:4],
                "url":     f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                "source":  "PubMed"
            })
        return results
    except Exception as e:
        return [{"error": str(e)}]

def get_open_definitions(word: str) -> dict:
    """Get word definitions from the free Dictionary API."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url = f"https://api.dictionaryapi.dev/api/v2/entries/en/{urllib.parse.quote(word)}"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        if r.status_code == 404:
            return {"error": f"Word '{word}' not found."}
        data = r.json()
        if not data: return {"error": "No definitions found."}
        entry    = data[0]
        meanings = entry.get("meanings", [])
        result   = {
            "word":       entry.get("word",""),
            "phonetic":   entry.get("phonetic",""),
            "meanings":   []
        }
        for m in meanings[:3]:
            defs = m.get("definitions",[])[:2]
            result["meanings"].append({
                "part_of_speech": m.get("partOfSpeech",""),
                "definitions":    [d["definition"] for d in defs],
                "examples":       [d["example"] for d in defs if "example" in d],
                "synonyms":       m.get("synonyms",[])[:5],
                "antonyms":       m.get("antonyms",[])[:5],
            })
        return result
    except Exception as e:
        return {"error": str(e)}

def get_exchange_rates(base: str = "USD") -> dict:
    """Get current exchange rates from the free Open Exchange Rates API."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url = f"https://open.er-api.com/v6/latest/{base.upper()}"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        if data.get("result") != "success":
            return {"error": data.get("error-type","Unknown error")}
        rates = data.get("rates",{})
        common = ["EUR","GBP","JPY","CAD","AUD","CHF","CNY","INR",
                  "MXN","BRL","ZAR","NGN","KES","GHS","UGX","SGD","HKD"]
        return {
            "base":      data.get("base_code",""),
            "updated":   data.get("time_last_update_utc",""),
            "common_rates": {k: rates[k] for k in common if k in rates},
            "source":    "Open Exchange Rates"
        }
    except Exception as e:
        return {"error": str(e)}

def get_github_trending(language: str = "") -> list:
    """Fetch trending GitHub repositories (public API)."""
    if not REQUESTS_OK: return [{"error": "requests not installed."}]
    lang_q = f"+language:{language}" if language else ""
    url    = "https://api.github.com/search/repositories"
    params = {
        "q": f"stars:>1000{lang_q} created:>{datetime.now().strftime('%Y-%m-01')}",
        "sort": "stars", "order": "desc", "per_page": 10
    }
    try:
        r     = requests.get(url, params=params, headers=HEADERS, timeout=TIMEOUT)
        items = r.json().get("items", [])
        return [{
            "name":        item["full_name"],
            "description": item.get("description","")[:150],
            "stars":       item["stargazers_count"],
            "language":    item.get("language",""),
            "url":         item["html_url"],
            "topics":      item.get("topics",[])[:5],
        } for item in items[:8]]
    except Exception as e:
        return [{"error": str(e)}]

def get_ip_info(ip: str = "") -> dict:
    """Get geolocation and info for an IP address (public API, no key)."""
    if not REQUESTS_OK: return {"error": "requests not installed."}
    url = f"https://ipapi.co/{ip}/json/" if ip else "https://ipapi.co/json/"
    try:
        r    = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        data = r.json()
        if "error" in data:
            return {"error": data.get("reason","Unknown error")}
        return {
            "ip":          data.get("ip",""),
            "city":        data.get("city",""),
            "region":      data.get("region",""),
            "country":     data.get("country_name",""),
            "country_code":data.get("country_code",""),
            "timezone":    data.get("timezone",""),
            "isp":         data.get("org",""),
            "latitude":    data.get("latitude"),
            "longitude":   data.get("longitude"),
            "currency":    data.get("currency_name",""),
            "languages":   data.get("languages",""),
            "source":      "ipapi.co"
        }
    except Exception as e:
        return {"error": str(e)}

# ═══════════════════════════════════════════════════
#  SECTION 9 — KNOWLEDGE DOMAINS REFERENCE
# ═══════════════════════════════════════════════════

KNOWLEDGE_DOMAINS = {
    "Science": {
        "Physics":    ["Classical mechanics","Quantum mechanics","Thermodynamics","Electromagnetism","Relativity","Particle physics","Cosmology","Optics","Acoustics","Nuclear physics"],
        "Chemistry":  ["Organic","Inorganic","Physical","Analytical","Biochemistry","Electrochemistry","Polymer","Environmental","Computational","Green chemistry"],
        "Biology":    ["Cell biology","Genetics","Molecular biology","Ecology","Evolution","Microbiology","Neuroscience","Botany","Zoology","Bioinformatics"],
        "Mathematics":["Algebra","Calculus","Statistics","Number theory","Topology","Graph theory","Logic","Geometry","Analysis","Combinatorics"],
        "Computer_Science":["Algorithms","Data structures","AI/ML","Networking","Security","Databases","Operating systems","Compilers","Theory of computation","HCI"],
    },
    "Humanities": {
        "History":    ["Ancient","Medieval","Modern","Military","Social","Economic","Cultural","Intellectual","Oral history","Historiography"],
        "Philosophy": ["Epistemology","Ethics","Logic","Metaphysics","Political philosophy","Philosophy of mind","Philosophy of science","Aesthetics","Existentialism","Analytic"],
        "Linguistics":["Phonetics","Morphology","Syntax","Semantics","Pragmatics","Sociolinguistics","Psycholinguistics","Historical linguistics","Computational linguistics","Discourse analysis"],
        "Literature": ["Fiction","Poetry","Drama","Non-fiction","Literary criticism","Comparative literature","World literature","Genre studies"],
    },
    "Social_Sciences": {
        "Economics":  ["Microeconomics","Macroeconomics","Behavioural economics","Development economics","International economics","Game theory","Econometrics","Public economics"],
        "Psychology": ["Cognitive","Social","Clinical","Developmental","Neuropsychology","Industrial-organisational","Positive","Forensic","Health","Educational"],
        "Sociology":  ["Social stratification","Culture","Institutions","Deviance","Race & ethnicity","Gender","Urban sociology","Religion","Political sociology"],
        "Political_Science":["Comparative politics","International relations","Political theory","Public policy","Electoral systems","Governance","Diplomacy"],
    },
    "Technology": {
        "Engineering":["Civil","Mechanical","Electrical","Chemical","Aerospace","Biomedical","Environmental","Software","Industrial","Nuclear"],
        "Computing":  ["Hardware","Software","Networks","AI","Robotics","HCI","Data science","Cloud","Embedded systems","Quantum computing"],
        "Medicine":   ["Anatomy","Physiology","Pharmacology","Pathology","Surgery","Diagnostics","Public health","Medical devices","Telemedicine","Genomic medicine"],
    }
}

RESEARCH_SKILLS = {
    "Critical_Reading": [
        "Identify the main claim and supporting evidence.",
        "Check methodology — sample size, controls, reproducibility.",
        "Look for conflicts of interest and funding sources.",
        "Compare with other sources — is this finding replicated?",
        "Check citation count and peer review status.",
        "Distinguish correlation from causation.",
        "Note limitations acknowledged by the authors.",
        "Check publication date — is it current?",
    ],
    "Effective_Searching": [
        "Start broad, then narrow: 'climate change' → 'climate change agriculture sub-Saharan Africa'.",
        "Use Boolean operators: AND, OR, NOT.",
        "Try synonyms and related terms.",
        "Use field searches: title:, author:, abstract:.",
        "Check references in good papers — snowball searching.",
        "Search for reviews and meta-analyses first for overview.",
        "Use Google Scholar's 'Cited by' to find newer related work.",
        "Set date filters for current topics.",
    ],
    "Note_Taking_Systems": {
        "Cornell":    "Divide page: notes column, cue column, summary row.",
        "Zettelkasten":"Atomic notes linked by concept. Every note has unique ID.",
        "Outline":    "Hierarchical structure. Main points → sub-points.",
        "Mind_Map":   "Visual branching from central concept.",
        "Charting":   "Table comparing sources across criteria.",
        "Sentence":   "One sentence per new idea — simple and fast.",
    },
    "Writing_Research": [
        "State your thesis clearly in the introduction.",
        "Each paragraph = one main idea with evidence.",
        "Cite every non-trivial claim.",
        "Distinguish your analysis from source material.",
        "Use hedging language for uncertain claims: 'suggests', 'appears to'.",
        "Include counter-arguments and address them.",
        "Conclusion should synthesise, not just summarise.",
        "Proofread for clarity, not just grammar.",
    ]
}

