'use strict';
const el=id=>document.getElementById(id),fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2}),pct=n=>fmt(n*100)+'%',money=n=>fmt(n)+' ₽';
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ym=m=>new Date(m+'-15').toLocaleDateString('ru',{month:'long',year:'numeric'});
let data,rows,quotes={},held={},saved={},codes=[];
try{saved=JSON.parse(localStorage.srezRebalance||'{}');held=saved.held||{};document.documentElement.classList.toggle('dark',!!JSON.parse(localStorage.srez||'{}').dark)}catch{}
const colors=['#68e0b0','#8fc7ff','#f9cf81'];
function rankList(){
 const q=el('find').value.trim().toLowerCase();
 el('ranking').innerHTML=rows.map((x,i)=>!(x.k+' '+x.name).toLowerCase().includes(q)?'':`<details><summary><span>${i+1}</span><span>${x.k} ${x.place?'· №'+x.place:''}<small>${safe(x.name)}</small></span><b>${fmt(x.score)}</b><span>${pct(x.ep)}</span></summary><p>${Monthly.groups[x.g]} · ${x.place?x.reason||'В топ-3':'Вне тройки'}<br>Баллы за прибыльность ${fmt(40*x.Q)} · долг ${fmt(30*x.L)} · FCF ${fmt(20*x.F)} · дивиденды ${fmt(10*x.D)}<br>Прибыль E ${fmt(x.ef)} · капитализация ${fmt(x.cap)} млрд ₽</p></details>`).join('')||'Нет совпадений';
}
function recalc(){
 const cap=el('amount').valueAsNumber,fee=el('fee').valueAsNumber;
 const valid=cap>0&&Number.isFinite(fee)&&fee>=0&&fee<=10;
 const z=Monthly.plan(rows,valid?cap:0,quotes,held,el('skip').checked,valid?fee/100:0);
 const trades=[];
 let missing=false;
 for(const x of z.lines){
  const node=el('calc'+x.k);
  if(node)node.innerHTML=!valid?'—':`<b>${pct(x.w)} · ${money(x.w*cap)}</b><br>${x.w===0?x.reason||'Доля в резерве':x.count==null?'Введите цену и лот':fmt(x.count)+' шт. · '+fmt(x.count/x.lot)+' лот. · '+money(x.count*x.price)}`;
  if(x.count==null||x.delta&&!(x.price>0))missing=true;
  if(x.delta)trades.push(`<p>${x.k} · ${x.delta>0?'Купить':'Продать'} ${fmt(Math.abs(x.delta))} шт. ${x.price>0?' · '+money(Math.abs(x.delta)*x.price):' · цена неизвестна'}${!x.lot||x.delta%x.lot?' · проверьте лот':''}</p>`);
 }
 el('summary').innerHTML=!valid?'Проверьте капитал и комиссию':`<div class="line"><b>Акции ${pct(1-z.reserve)}</b><span>Резерв ${pct(z.reserve)}</span></div><div id="strip">${z.lines.filter(x=>x.place).map(x=>'<span style="background:'+colors[x.place-1]+';width:'+x.w*100+'%"></span>').join('')}</div>${missing?'Для точного остатка нужны цены и лоты':'После сделок в резерве '+money(z.rest)+' · комиссия '+money(z.fees)}${z.rest<0?' · уменьшите объём покупки':''}`;
 el('trades').innerHTML=valid?'<h3>Изменения портфеля</h3>'+(trades.join('')||'Сделок с известными ценами нет'):'';
 try{if(valid)localStorage.srezRebalance=JSON.stringify({held,cap,fee,skip:el('skip').checked})}catch{}
}
function cards(){
 el('cards').innerHTML=rows.filter(x=>x.place).map(x=>{
  const [p,l,date]=quotes[x.k]||[];
  return `<article style="border-top:5px solid ${colors[x.place-1]}"><div class="line"><b class="num">${x.place}. ${x.k}</b><span class="badge">${fmt(x.score)}</span></div><small>${safe(x.name)} · E/P ${pct(x.ep)}</small><p id="calc${x.k}"></p><div class="price"><label>Цена, ₽<input type="number" step="any" min="0" data-code="${x.k}" data-field="0" value="${p||''}"></label><label>Лот, шт.<input type="number" min="1" data-code="${x.k}" data-field="1" value="${l||''}"></label></div><small id="date${x.k}">${safe(date||'Нужна котировка')}</small></article>`;
 }).join('');
 recalc();
}
function select(){
 const d=el('period').value,p=data.periods[d];rows=Monthly.rank(p);
 el('status').textContent=(d<Monthly.month()?'Архив · данные за текущий месяц недоступны. ':d>Monthly.month()?'План на следующий месяц. ':'Действующий состав. ')+rows.length+' компаний · отчёты по '+p.year+' год';
 el('signal').textContent='Цены для отбора — '+ym(p.priceMonth)+' · E/P > '+fmt(p.rate+5)+'% · ставка '+fmt(p.prev)+' → '+fmt(p.now)+'%'+(p.now>p.prev?' · только резерв':'');
 el('access').hidden=!rows.some(x=>x.place&&x.k==='NKHP');
 rankList();cards();
}
async function refreshPrices(){
 const btn=el('refreshPrices');btn.disabled=true;el('source').textContent='Проверяем котировки MOEX…';
 const before=Object.fromEntries(Object.entries(quotes).map(([k,v])=>[k,v[2]]));
 try{
  const response=await fetch('https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities.json?iss.meta=off&iss.only=marketdata,securities&marketdata.columns=SECID,LAST,SYSTIME,TIME&securities.columns=SECID,LOTSIZE',{cache:'no-store',signal:AbortSignal.timeout(8500)});
  const d=await response.json(),lots=Object.fromEntries(d.securities.data);let n=0;
  for(const [k,p,day,time] of d.marketdata.data){
   if(!codes.includes(k)||!(p>0&&lots[k]>0)||!day||quotes[k]?.[2]!==before[k])continue;
   if(day.slice(0,10)<new Date(Date.now()+10800000).toISOString().slice(0,10))continue;
   quotes[k]=[p,lots[k],'MOEX · '+day.slice(0,10)+' '+time];n++;
  }
  if(!n)throw Error();
  el('source').textContent='MOEX с задержкой · проверьте время под каждой ценой. Цены можно изменить.';
  cards();
 }catch{el('source').textContent='Свежие цены MOEX недоступны. Сверьте даты снимка или укажите свои цены и лоты.'}
 finally{btn.disabled=false}
}
Monthly.load().then(d=>{
 data=d;quotes=d.prices||{};
 const months=Object.keys(data.periods).sort();
 el('period').innerHTML=months.map(m=>'<option value="'+m+'">'+ym(m)+'</option>').join('');
 el('period').value=months.includes(Monthly.month())?Monthly.month():months.at(-1);
 codes=[...new Set([...months.flatMap(m=>d.periods[m].rows.map(x=>x.k)),...Object.keys(held)])].filter(k=>/^[A-Z0-9]+$/.test(k)).sort();
 if(saved.cap)el('amount').value=saved.cap;
 el('fee').value=saved.fee??.05;el('skip').checked=!!saved.skip;
 el('positions').innerHTML=codes.map(k=>`<label>${k}<input type="number" min="0" step="1" data-hold="${k}" placeholder="0" value="${+held[k]||''}"></label>`).join('');
 el('clear').onclick=()=>{held={};document.querySelectorAll('[data-hold]').forEach(x=>x.value='');recalc()};
 el('body').hidden=false;select();el('period').onchange=select;
 el('refreshPrices').onclick=refreshPrices;el('find').oninput=rankList;
 for(const id of ['amount','fee','skip'])el(id).oninput=recalc;
 el('cards').oninput=({target:t})=>{
  const k=t.dataset.code;quotes[k]??=[];quotes[k][+t.dataset.field]=t.valueAsNumber;
  el('date'+k).textContent=quotes[k][2]='Вручную';recalc();
 };
 el('positions').oninput=({target:t})=>{held[t.dataset.hold]=Math.max(0,Math.floor(t.valueAsNumber||0));recalc()};
 refreshPrices();
}).catch(e=>{el('status').textContent='Не удалось загрузить модель. Обновите страницу.';console.error(e)});
