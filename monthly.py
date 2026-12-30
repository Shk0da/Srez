"""Append closed monthly signals. Never overwrite an existing portfolio."""
import csv, json, statistics, urllib.request, re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path
from lxml import html

PATH = Path('data/monthly.json')

def month(d, shift):
    y, m = divmod(d.year * 12 + d.month - 1 + shift, 12)
    return f'{y}-{m+1:02}'

def get(url):
    with urllib.request.urlopen(url, timeout=14) as r:
        return r.read().decode('utf-8-sig')

def rates(today):
    start = month(today, -9).split('-')
    url = ('https://www.cbr.ru/hd_base/KeyRate/?UniDbQuery.Posted=True'
           f'&UniDbQuery.From=01.{start[1]}.{start[0]}&UniDbQuery.To={today:%d.%m.%Y}')
    values = {}
    for tr in html.fromstring(get(url)).xpath('//tr')[1:]:
        day, value = tr.text_content().split()[:2]
        values[datetime.strptime(day, '%d.%m.%Y')] = float(value.replace(',', '.'))
    return {month(d, 0): values[d] for d in sorted(values)}

def series(k, field):
    rows = csv.reader(get(f'https://api.okama.io/api/ts/{field}/{k}.MOEX').splitlines())
    if next(rows)[1] != k+'.MOEX':
        raise ValueError(k)
    return [(d[:7],float(v)) for d,v in rows]

def group(k):
    for i, codes in enumerate([
        'SBER CBOM SVCB VTBR BSPB MBNK','GAZP LKOH ROSN TATN NVTK SIBN SNGS BANE',
        'MAGN PLZL SELG NLMK ALRS CHMF AKRN PHOR GMKN RUAL MTLR ENPG SGZH',
        'TRNFP IRAO FEES HYDR TGKA UPRO FLOT NMTP NKHP RTKM MTSS']):
        if k in codes.split():
            return i
    return 4

def build(d, items, rates_by_month):
    signal = month(d,-2)
    year = int(month(d,-1)[:4])-2
    anchor = str(year+1)+'-12'
    def row(k):
        name, _, history, _ = items[k]
        g = group(k)
        report = history.get(str(year))
        if not report or k in ('SFIN','MOEX','RENI') or not re.fullmatch('[A-Z0-9]+',k):
            return
        if not report[0] or datetime.strptime(report[0],'%d.%m.%Y').year>year+1:
            return
        e, book, nd, fc = report[2], report[3], report[7], report[9]
        inc = [history[str(y)][2] for y in range(year-2,year+1)
               if history.get(str(y),[None,None,None])[2] is not None]
        if not e or e<=0 or not book or book<=0 or sum(x>0 for x in inc)<2:
            return
        if g and (not report[1] or nd is None or nd/book>1.5):
            return
        prior = history.get(str(year+1))
        shares = report[18]
        if not shares and not (prior and prior[4]):
            return
        prices = dict(series(k, 'close'))
        price = prices[signal]
        if prior and prior[4] and prior[4]>0:
            cap = prior[4]*price/prices[anchor]
        else:
            codes = k+'P'
            cap = price*shares/1000
            if report[19] and k not in ('VTBR','MBNK'):
                if k=='TRNFP':
                    cap += price*report[19]/1000
                else:
                    try:
                        preferred = dict(series(codes,'close'))[signal]
                    except Exception:
                        print('Preferred share price proxy:', k)
                        preferred = price
                    cap += preferred*report[19]/1000
        dividends = sum(x for t,x in series(k,'dividends') if month(d,-14)<t<=signal)
        return dict(k=k,name=name,g=g,ef=(e+statistics.median(inc))/2,cap=cap,
                    book=book,nd=nd if g else 0,fc=fc if g else None,dp=dividends/price)
    with ThreadPoolExecutor(4) as pool:
        rows = [r for r in pool.map(row,sorted(items)) if r]
    if len(rows)<20 or len({r['g'] for r in rows})<5:
        raise ValueError('Incomplete monthly snapshot')
    return dict(year=year,priceMonth=signal,rate=rates_by_month[signal],
                now=rates_by_month[month(d,-3)],prev=rates_by_month[month(d,-6)],rows=rows)

def update():
    today = date.today()
    data = json.loads(PATH.read_text())
    missing = [month(today,i) for i in (0,1) if month(today,i) not in data['periods']]
    if not missing:
        return
    items = json.loads(Path('facts.json').read_text())['items']
    series_rates = rates(today)
    for key in missing:
        data['periods'][key] = build(date.fromisoformat(key+'-01'),items,series_rates)
        PATH.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False))

if __name__ == '__main__':
    update()
