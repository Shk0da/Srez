"""Generate deterministic yearly chunks; publish the manifest last."""
import hashlib
import json
from pathlib import Path

def build():
    facts = json.loads(Path('facts.json').read_text())
    hist = json.loads(Path('history.json').read_text())
    out = Path('data')
    out.mkdir(exist_ok=True)
    parts = {'live': {'keys':facts['keys'], 'items':{}}}
    for ticker, (name, sector, reports, payments) in facts['items'].items():
        parts['live']['items'][ticker]=[name,sector,list(payments),reports.get('LTM')]
        for year, row in reports.items():
            if year != 'LTM':
                parts.setdefault(year,{}).setdefault('reports',{})[ticker]=row
        for code, values in payments.items():
            for year, amount in values.items():
                parts.setdefault(year,{}).setdefault('dividends',{}).setdefault(ticker,{})[code]=amount
    for code, values in hist['prices'].items():
        for year, value in values.items():
            parts.setdefault(year,{}).setdefault('prices',{})[code]=value
    for field in ('scores','index'):
        for year, value in hist[field].items():
            parts.setdefault(year,{})[field]=value
    def write(name,obj):
        blob=json.dumps(obj,ensure_ascii=False,allow_nan=False,sort_keys=True,separators=(',',':')).encode()
        (out/(name+'.json')).write_bytes(blob)
        return hashlib.sha256(blob).hexdigest()
    versions={name:write(name,obj) for name,obj in parts.items()}
    write('manifest',dict(checked=facts['checked'],parts=versions))

if __name__=='__main__':
    build()
