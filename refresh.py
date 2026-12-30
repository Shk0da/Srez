"""Rebuild compact annual facts from public statements. Run from repository root."""
import json,re,sys,time,urllib.request
from pathlib import Path
from lxml import html
from datetime import date
groups={'Банки':'SBER BSPB VTBR CBOM SVCB MBNK','Финансы':'MOEX SFIN','Страхование':'RENI','Нефть и газ':'GAZP LKOH ROSN SIBN BANE TATN NVTK TRNFP SNGS','Металлы':'CHMF ALRS GMKN MAGN NLMK PLZL SELG RUAL MTLR','Энергетика':'FEES HYDR IRAO UPRO ENPG','Технологии':'YDEX POSI VKCO ASTR DIAS HEAD','Телеком':'MTSS RTKM','Промышленность':'AKRN PHOR SGZH KMAZ UWGN','Потребление':'X5 LENT MGNT BELU HNFG OZON MVID VSEH','Строительство':'PIKK LSRG SMLT','Транспорт':'FLOT NMTP NKHP AFL'}
keys='revenue net_income net_assets market_cap assets ebitda net_debt debt fcf capex operating_income dividend_payout net_intertest_margin cost_of_risk_ratio total_capital_adequacy_ratio investment_portfolio premiums_non_life number_of_shares number_of_priv_shares roe roa'.split()
def get(folder,t):
 if '--local' in sys.argv:return html.fromstring(Path('../'+folder+'/'+t).read_text())
 time.sleep(2)
 url='https://smart-lab.ru/q/'+t+('/dividend/' if folder=='divs' else '/f/y/msfo/')
 return html.fromstring(urllib.request.urlopen(url,timeout=18).read().decode())
def val(s):
 try:return float(s.replace('%','').replace(',','.').replace('₽',''))
 except ValueError:return None
def cells(row):return [''.join(c.text_content().split()) for c in row.xpath('./td')]
def run(t,g):
 d=get('reports',t)
 h=d.xpath('//tr')[2]
 years=[int(c.text_content().strip()) for c in h if re.fullmatch('20[0-9]{2}',c.text_content().strip())]
 assert years and max(years)<date.today().year+1
 rows={x.get('field'):cells(x)[1:-2]+cells(x)[-1:] for x in d.xpath('//tr[@field]')}
 result={}
 for i,y in enumerate(years+["LTM"]):
  def read(k):
   a=rows.get(k,[])
   return a[i] if len(a)==len(years)+1 else ''
  if read('currency')!='RUB' or not read('date'):continue
  vals=[val(read(k)) for k in keys]
  for j,k in [(1,'net_income_ns'),(2,'capital'),(4,'bank_assets')]:
   if val(read(k)) is not None:vals[j]=val(read(k))
  if vals[1] is None:continue
  if g in ['Банки','Финансы','Страхование']:vals[5:11]=[None]*6
  result[str(y)]=[read('date'),*vals]
 if 'LTM' not in result and not result:return
 if 'LTM' in result and any(v[0].split('.')[::-1]>result['LTM'][0].split('.')[::-1] for v in result.values()): del result['LTM']
 div={}
 try:
  for row in get('divs',t).xpath('//tr'):
   if 'cancel' in row.get('class',''):continue
   a=cells(row)
   if len(a)<5 or a[0] not in (t,t+'P') or not re.fullmatch(r'\d\d\.\d\d\.20\d\d',a[2]) or '₽' not in a[4]:continue
   y=a[2][-4:]
   if int(y)>date.today().year or int(y)<2011 or val(a[4]) is None:continue
   z=div.setdefault(a[0],{})
   z[y]=round(z.get(y,0)+val(a[4]),6)
 except Exception as e:print(t,'dividends',e)
 return [h[0].text_content().split('smart-lab')[0].strip(),g,result,div]
out={}
for g,ts in groups.items():
 for t in ts.split():
  try:
   r=run(t,g)
   if r:out[t]=r
  except Exception as e:print(t,e)
file=Path('facts.json')
if file.exists() and '--local' not in sys.argv:
 assert len(out)>=45
 old=json.loads(file.read_text())['items']
 for t,(_,_,history,div) in old.items():
  if t not in out:out[t]=old[t];continue
  out[t][2]={**history,**out[t][2]}
  for code,years in div.items():out[t][3][code]={**years,**out[t][3].get(code,{})}
assert len(out)>25
file.write_text(json.dumps(dict(keys=keys,items=out,checked=date.today().isoformat()),ensure_ascii=False,separators=(',',':'),allow_nan=False))

from pack import build
build()

# A provider outage should not block publishing other financial updates.
try:
    import monthly
    monthly.update()
except Exception as error:
    print('::warning::Monthly snapshot not updated:', error)
