"""Public trend reports. Never access accounts or customer information."""
from datetime import datetime, date
from zoneinfo import ZoneInfo
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser
from pathlib import Path
import os,json,re,time
import requests
from bs4 import BeautifulSoup

ET='https://community.etsy.com/forum/etsy-success-300/'
PIN='https://newsroom.pinterest.com/en-gb/'
agent='Printastic360Catalog/1.0'
today=datetime.now(ZoneInfo('Europe/Lisbon')).date()
robots={}
last={}
def page(url):
    root=urlsplit(url)
    assert root.scheme=='https' and root.netloc in ('community.etsy.com','newsroom.pinterest.com')
    def get(u):
        r=requests.get(u,headers={'User-Agent':agent},timeout=(6,15),allow_redirects=False)
        if r.is_redirect:
            dest=urljoin(u,r.headers['Location'])
            if not dest.startswith('https://newsroom.pinterest.com/') or not dest.rstrip('/').endswith(urlsplit(u).path.rstrip('/')): raise ValueError('redirect')
            if host in robots and not robots[host].can_fetch(agent,dest): raise ValueError('robots')
            r=requests.get(dest,headers={'User-Agent':agent},timeout=(6,15),allow_redirects=False)
            if r.is_redirect: raise ValueError('redirect')
        r.raise_for_status()
        return r.content
    host=root.netloc
    if host not in robots:
        policy=RobotFileParser()
        policy.parse(get('https://'+host+'/robots.txt').decode().splitlines())
        robots[host]=policy
    policy=robots[host]
    if not policy.can_fetch(agent,url): raise ValueError('robots.txt')
    time.sleep(max(0,(policy.crawl_delay(agent) or 2)+last.get(host,0)-time.monotonic()))
    last[host]=time.monotonic()
    return BeautifulSoup(get(url),'html.parser')

def reports(source):
    base=ET if source=='Etsy' else PIN
    links=[]
    try:
        index=page(base)
        for a in index.select('a[href]'):
            url=urljoin(base,a['href']).split('?')[0].split('#')[0]
            if not url.startswith(base) or url in links: continue
            if source=='Etsy':
                if not re.fullmatch(r'topic/etsy-insights-[a-z0-9-]*(?:trend|shopping|gift)[a-z0-9-]+/',url[len(base):]): continue
            elif not re.fullmatch(r'news/[a-z0-9-]*(?:predicts|trend)[a-z0-9-]*/?',url[len(base):]): continue
            links.append(url)
    except Exception as exc: print(source,'index',type(exc).__name__)
    if source=='Etsy':
        links=links[:4]+[ET+'topic/etsy-insights-etsy-trend-edit-fallwinter-26-190171/',ET+'topic/etsy-insights-pet-shopping-trends-186666/']
    else:
        links=links[:3]+[PIN+'news/pinterest-predicts-'+str(today.year+(today.month==12))]
    return list(dict.fromkeys(links))

def extract(source,url,soup):
    title=soup.title.get_text(strip=True) if soup.title else ''
    result=[]
    if source=='Etsy':
        body=soup.select_one('article [class*="details_content"]')
        stamp=soup.select_one('meta[property="article:published_time"]')
        if not body or not stamp or not title.startswith('Etsy Insights'): raise ValueError('article')
        stamp=stamp['content'][:10]
        if not 0 <= (today-date.fromisoformat(stamp)).days <= 180: return []
        words=body.get_text(' ',strip=True)
        for topic,pattern in [('friends',r'personalized friend gifts are up'),('pets',r'pet memorial searches are (?:also )?up'),('craft',r'DIY activities are up'),('jewel',r'vintage jewelry is up'),('table',r'lace table items (?:are )?up'),('paper',r'journal(?:ing|s) searches are up'),('game',r'puzzle searches are up')]:
            match=re.search(pattern+r' ([0-9,]+)%',words,re.I)
            if match: result.append((topic,'etsy',match[1].replace(',','')))
    else:
        year=re.search(r'Pinterest Predicts (20\d\d)',title)
        if not year or int(year[1]) not in (today.year,today.year+1): raise ValueError('report')
        stamp='Pinterest Predicts '+year[1]
        for p in soup.select('p'):
            line=p.get_text(' ',strip=True)
            kind=line.partition(':')[0].lower()
            if kind not in ('searches','saves','outbound clicks'): continue
            for topic,pattern in [('bird','bird motif jewellery'),('paper','journaling party'),('game','puzzle night'),('paint','painting party kit'),('tabletop','tabletop game accessories'),('jewel','vintage jewelry')]:
                match=re.search(r'(?:^|[:;])\s*'+pattern+r'\s*\+([0-9,]+)%',line,re.I)
                if match: result.append((topic,kind,match[1].replace(',','')))
    return [dict(topic=k,metric=m,growth=int(n),report=stamp,url=url,source=source) for k,m,n in result if n.isdigit() and 0<int(n)<1000000]

def main():
    path=Path('tendencias.json')
    old=json.loads(path.read_text()) if path.exists() else {}
    output={}
    for source in ['Etsy','Pinterest']:
        saved=old.get(source,{})
        if os.getenv('GITHUB_EVENT_NAME','schedule')=='schedule' and saved.get('checked')==str(today) and saved.get('ok'):
            output[source]=saved
            continue
        found={}
        for url in reports(source):
            try:
                for signal in extract(source,url,page(url)):
                    found.setdefault(signal['topic'],signal)
            except Exception as exc: print(source,url,type(exc).__name__)
        output[source]=dict(checked=str(today),ok=bool(found),updated=str(today) if found else saved.get('updated'),signals=list(found.values()) if found else saved.get('signals',[]))
        print(source,len(found))
    path.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__': main()
