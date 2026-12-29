"""Private loopback-only last trade adapter. No credentials sent to the site."""
import re,getpass,json,urllib.request,datetime,http.server,os
from pathlib import Path
os.chdir(Path(__file__).parent)
host='127.0.0.1:8765'
token=getpass.getpass('Т-Инвестиции · токен только для чтения: ').strip()
items=json.loads(Path('facts.json').read_text())['items']
codes=sorted(set(items)|{k for v in items.values() for k in v[3]})
def quotes():
 req=urllib.request.Request('https://invest-public-api.tbank.ru/rest/tinkoff.public.invest.api.contract.v1.MarketDataService/GetLastPrices',data=json.dumps({'instrumentId':[c+'_TQBR' for c in codes]}).encode(),headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=8) as r:data=json.load(r)
 out=[]
 for row in data['lastPrices']:
  if not row.get('price') or row.get('ticker') not in codes:continue
  p=row['price']
  out.append([row['ticker'],int(p['units'])+int(p.get('nano',0))/1e9,row['time'][:10],row['time'][11:19]+' UTC'])
 if not out:raise ValueError()
 return dict(securities=dict(columns=[],data=[]),marketdata=dict(columns=['SECID','LAST','SYSTIME','TIME'],data=out))
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.headers.get('Host')!=host or self.headers.get('Sec-Fetch-Site') not in ('same-origin','none',None):return self.send_error(403)
  if self.path=='/quotes':
   try:b=json.dumps(quotes()).encode()
   except Exception:return self.send_error(503)
   self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b)
  elif re.fullmatch(r'/data/(?:manifest|live|20[0-9]{2})[.]json',self.path.split('?')[0]) or self.path.split('?')[0] in ('/','/index.html','/sw.js','/app.js','/style.css','/logo.svg','/app.webmanifest','/history.json','/portfolio.js','/facts.json'):super().do_GET()
  else:self.send_error(404)
print('http://'+host+'/?broker')
http.server.HTTPServer(('127.0.0.1',8765),Handler).serve_forever()
