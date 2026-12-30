'use strict';
const $=id=>document.getElementById(id), ok=Number.isFinite, esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=x=>ok(x)?x.toLocaleString('ru-RU',{maximumFractionDigits:Math.abs(x)<0.1?5:2}):'н/д';
let monthScores={};
const label={quality:'Балл Т3',G:'Грэм ×',price:'Цена ₽',pe:'P/E',pb:'P/B',roe:'ROE %',yield:'Див. %',lev:'ND/EBITDA',ps:'P/S',ev:'EV/EBITDA',roa:'ROA %',margin:'Маржа %',de:'D/E',fy:'FCF Yield %',payout:'Payout %',roic:'ROIC≈ %',growth:'Рост выплат, лет',paid:'Выплаты, лет',profit:'Прибыль, лет',flow:'FCF > 0, лет',ytd:'Див. YTD ₽',dps:'Див. ₽',revenue:'Выручка',net_income:'Прибыль',market_cap:'Капитализация',net_assets:'Капитал',assets:'Активы',debt:'Долг',net_debt:'Чистый долг',ebitda:'EBITDA',fcf:'FCF',capex:'CAPEX',net_intertest_margin:'NIM %',cost_of_risk_ratio:'Риск %',total_capital_adequacy_ratio:'Достаточность %',investment_portfolio:'Инвестпортфель',premiums_non_life:'Премии не-жизнь'};
for(let n of [3,5,10])for(let k of ['revenue','net_income'])label[k+n]=label[k]+' CAGR '+n+' г. %';
const presets=[
 ['Все',{}],['Недооценённые',{pe:[0,8,'>'],pb:[0,1.5,'>'],roe:[12]}],['Дешевле капитала',{pb:[0,1,'><']}],['Дивидендные аристократы',{growth:[5]}],['Качественный бизнес',{roe:[20],profit:[5]}],['Низкий долг',{lev:[null,1,'<']}],['Растущие',{revenue3:[15],net_income3:[15]}],['Денежные генераторы',{fy:[10],flow:[3]}],['Стабильные дивиденды',{paid:[10]}]];
let db,items=[],selected=[],quote={},status='Проверяем доступность котировок…',busy=false,focus=[],metric='roe',period=5,source='',draft={},back=null;
let s={year:'LTM',rules:{},name:'Все',saved:[],fav:[],sector:'Все отрасли',only:false,sort:'quality',dir:-1,cols:['quality','G','pe','pb','roe','price','lev','yield'],cards:false,dark:matchMedia('(prefers-color-scheme:dark)').matches};
try{Object.assign(s,JSON.parse(localStorage.srez||'{}'))}catch{}
const save=()=>{try{localStorage.srez=JSON.stringify(s)}catch{}};
function toggle(){s.dark=!s.dark;document.documentElement.classList.toggle('dark',s.dark);save()}
document.documentElement.classList.toggle('dark',s.dark);
const div=(a,b)=>ok(a)&&b>0?a/b:NaN;
function facts(t,y){
 const a=db.items[t][2][y]||[];
 return Object.fromEntries([['date',a[0]],...db.keys.map((k,i)=>[k,a[i+1]??NaN])])
}
function calc(code,y=s.year){
 const t=db.items[code]?code:code.slice(0,-1),[name,sector,h,ds]=db.items[t],d=ds[code]||{},r=facts(t,y),live=y==='LTM',end=live?new Date().getFullYear()-1:+y;
 const q=live?quote[code]:null, a=quote[t],b=quote[t+'P'];
 let fresh=false;
 if(live&&a&&t!=='TRNFP'&&(!r.number_of_priv_shares||b)){
  const cap=(a.p*(a.n||r.number_of_shares)+(r.number_of_priv_shares?b.p*(b.n||r.number_of_priv_shares):0))/1000;
  if(cap>0){r.market_cap=cap;fresh=true}
 }
 const {market_cap:m,net_income:n,net_assets:e,assets:u,net_debt:z,ebitda:eb,revenue:v}=r,prev=facts(t,+y-1);
 const pe=m>0?div(m,n):NaN,pb=m>0?div(m,e):NaN;
 const streak=(f)=>{let i=0;while(i<25&&f(end-i))i++;return i||NaN};
 const avg=(k)=>prev[k]>0&&r[k]>0?(r[k]+prev[k])/2:NaN;
 for(const k of ['revenue','net_income'])for(const i of [3,5,10]){
 const last=facts(t,end)[k],first=facts(t,end-i)[k];r[k+i]=first>0&&last>0?100*((last/first)**(1/i)-1):NaN}
 return {...r,t,code,quality:live?monthScores[code]:undefined,name:name+(t!==code?' ап':''),sector,price:q?.p,time:q?.time,fresh,pe,pb,G:Math.sqrt(22.5/(pe*pb)),ps:div(m,v),lev:div(z,eb),ev:div(m+z,eb),roe:e>0?(live?r.roe:100*div(n,avg('net_assets'))):NaN,roa:live?r.roa:100*div(n,avg('assets')),margin:100*div(n,v),de:div(r.debt,e),fy:100*div(r.fcf,m),payout:100*div(r.dividend_payout,n),yield:100*div(r.dividend_payout,m),roic:100*div(r.operating_income*(end>=2025?.75:.8),e+z),ytd:live?d[new Date().getFullYear()]:NaN,dps:d[end],growth:streak(i=>d[i]>d[i-1]&&d[i-1]>0),paid:streak(i=>d[i]>0),profit:streak(i=>facts(t,i).net_income>0),flow:streak(i=>facts(t,i).fcf>0)}
}
function matches(r,o){return Object.entries(o).every(([k,[a,b,c='']])=>ok(r[k])&&(a==null||(c.includes('>')?r[k]>a:r[k]>=a))&&(b==null||(c.includes('<')?r[k]<b:r[k]<=b)))}
const btn=(txt,fn,on='')=>`<button class="${on?'on':''}" onclick="${fn}">${txt}</button>`;
const option=(k,v,x)=>`<option value="${k}" ${k==x?'selected':''}>${v}</option>`;
const strategies=()=>[...presets,...s.saved];
function choose(i){[s.name,s.rules]=strategies()[i];closeSheet();render()}
function flip(k){s[k]=!s[k];render()}
function order(k){s.dir=s.sort===k?-s.dir:['pe','pb','lev'].includes(k)?1:-1;s.sort=k;closeSheet();render()}
function pick(c){if(selected.includes(c))selected=selected.filter(v=>v!==c);else selected.push(c);render()}
function star(c){s.fav=s.fav.includes(c)?s.fav.filter(v=>v!==c):[...s.fav,c];render();if($('sheet').open)detail(c)}
function render(){
 if(!db)return;save();
 const live=s.year==='LTM',narrow=innerWidth<=750;
 let all=Object.entries(db.items).flatMap(([t,v])=>[t,...Object.keys(v[3]).filter(c=>c!==t)]).map(c=>calc(c));
 let list=all.filter(r=>(s.sector==='Все отрасли'||r.sector===s.sector)&&(!s.only||s.fav.includes(r.code))&&(r.name+' '+r.code).toLowerCase().includes($('query').value.trim().toLowerCase()));
 items=list.filter(r=>matches(r,s.rules)).sort((a,b)=>{let x=a[s.sort],y=b[s.sort];return ok(x)&&ok(y)?s.dir*(x-y):Number(ok(y))-Number(ok(x))});
 let cols=s.cols.filter(k=>live||k!=='quality').slice(0,narrow?3:8);if(!cols.length)cols=['G'];
 document.documentElement.style.setProperty('--cols',cols.length);
 $('feed').textContent=live?status:'Годовая МСФО · '+s.year;
 $('fresh').textContent=(live?'Последние 12 мес. · ':'Капитализация за выбранный год · ')+'Сводка '+db.checked+' · '+source+(Date.now()-Date.parse(db.checked)>7*864e5?' · устарела':'');
 $('count').textContent=items.length+' из '+list.length+' бумаг'+(Object.keys(s.rules).length?' · '+s.name:'');
 $('mode').textContent=s.cards?'☷ Таблица':'▦ Карточки';$('star').textContent=s.only?'★':'☆';$('sort').textContent=label[s.sort]+(s.dir>0?' ↑':' ↓');
 $('compare').textContent='Сравнить · '+selected.length;
 $('rows').className=s.cards?'cards':'';
 selectionBar();
 const header='<div class="row head"><span></span><span>Акция</span>'+cols.map(k=>btn(label[k]+(s.sort===k?(s.dir>0?' ↑':' ↓'):''),`order('${k}')`)).join('')+'</div>';
 $('rows').innerHTML=(items.length?(s.cards?'':header)+items.map(r=>{
 const c=r.code,sel=`<label class="check"><input type="checkbox" aria-label="Выбрать ${c}" onchange="pick('${c}')" ${selected.includes(c)?'checked':''}></label>`,fn=`detail('${c}')`,title=`<button class="name" onclick="${fn}">${s.fav.includes(c)?'★ ':''}${c}<small>${esc(r.name)}</small></button>`;
 if(s.cards)return `<article><div class="line">${sel}${title}${btn(s.fav.includes(c)?'★':'☆',`star('${c}')`)}</div><div class="stat">${s.cols.map(k=>`<div><small>${label[k]}</small><b>${fmt(r[k])}</b></div>`).join('')}</div><details><summary>Почему в выборке?</summary>${explain(r)}</details></article>`;
 return `<div class="row">${sel}${title}${cols.map(k=>btn(['G','quality'].includes(k)&&ok(r[k])?`<span class="score">${fmt(r[k])}</span>`:fmt(r[k]),fn)).join('')}</div>`}).join(''):'<article>Нет совпадений. Проверьте период и условия. Пропуски не считаются нулями.<br>'+btn('Сбросить всё',"s.only=false;s.sector='Все отрасли';$('sector').value=s.sector;$('query').value='';choose(0)")+'</article>');
}
function explain(r){return Object.entries(s.rules).map(([k,[a,b,c='']])=>`<p>${label[k]} · ${fmt(r[k])} ✓ <br><small>${a==null?'':(c.includes('>')?'&gt; ':'≥ ')+fmt(a)} ${b==null?'':(c.includes('<')?'&lt; ':'≤ ')+fmt(b)}</small></p>`).join('')||'Без числовых ограничений'}
function modal(title,body){let el=$('sheet');el.innerHTML=`<div class="line top"><h2>${title}</h2>${btn('✕','closeSheet()')}</div>`+body;if(!el.open){history.pushState({sheet:true},'');el.showModal()}el.scrollTop=0}
function closeSheet(){if($('sheet').open){$('sheet').close();$('sheet').classList.remove('wide');if(history.state?.sheet)history.back()}}
onpopstate=()=>{$('sheet').close();$('sheet').classList.remove('wide')};
$('sheet').oncancel=e=>{e.preventDefault();closeSheet()};
function sorter(){modal('Сортировка','<div class="wrap">'+Object.keys(label).map(k=>btn(label[k],`order('${k}')`,s.sort===k)).join('')+'</div>')}
function columns(){modal('Настройки','<label class="pair"><span>Стратегия</span><select style="max-width:65%" onchange="if(this.value===&quot;custom&quot;)filters();else choose(+this.value)">'+strategies().map(([n],i)=>option(i,esc(n),s.name===n?i:-1)).join('')+'<option value="custom" '+(s.name==='Мои условия'?'selected':'')+'>Мои условия</option></select></label><a href="#rules" onclick="filters();return false">Условия отбора</a><h3>Столбцы</h3><p>Выберите до восьми. На телефоне видны первые три в порядке выбора.</p><div id="order"></div>'+Object.keys(label).map(k=>`<label><input type="checkbox" value="${k}" ${s.cols.includes(k)?'checked':''} onchange="changeCol(this)">${label[k]}</label>`).join('')+'<div class="bottom">'+btn('Готово','closeSheet()')+'</div>');showCols()}
function showCols(){$('order').textContent=s.cols.map(k=>label[k]).join(' · ')}
function changeCol(el){if(el.checked&&s.cols.length>=8||!el.checked&&s.cols.length===1){el.checked=!el.checked;return alert('От 1 до 8 столбцов')}s.cols=el.checked?[...s.cols,el.value]:s.cols.filter(k=>k!==el.value);showCols();render()}
function filters(){
 const keys=[...new Set([...Object.keys(s.rules),...Object.keys(label)])];
 modal('Условия отбора','<small>Суммы в млрд ₽. Строгие границы отмечены в поле. Для денежных показателей допустимы отрицательные числа.</small>'+keys.map(k=>{
 let [a,b,c='']=s.rules[k]||[];
 return `<div class="pair"><span>${label[k]} ${c?'<br><small>'+esc(c)+'</small>':''}</span><input aria-label="Минимум ${label[k]}" placeholder="от" type="number" step="any" id="a${k}" value="${a??''}"><input aria-label="Максимум ${label[k]}" placeholder="до" type="number" step="any" id="b${k}" value="${b??''}"></div>`}).join('')+'<div class="bottom line">'+btn('Сброс','choose(0)')+btn('Сохранить','applyRules(true)')+'<button class="primary" onclick="applyRules(false)">Применить</button></div>')
}
function applyRules(store){
 let rules={};
 for(let k in label){let [a,b]=['a','b'].map(p=>$(p+k).valueAsNumber);if(ok(a)&&ok(b)&&a>b)return alert('Проверьте '+label[k]);if(ok(a)||ok(b))rules[k]=[ok(a)?a:null,ok(b)?b:null,s.rules[k]?.[2]||'']}
 let n=store?prompt('Имя стратегии')?.trim():'Мои условия';if(!n)return;
 if(store){if(strategies().some(([v])=>v===n))return alert('Имя уже занято');s.saved.push([n,rules])}
 s.name=n;s.rules=rules;closeSheet();render()
}
function about(){modal('Как читать Срез',`<h3>Грэм × · относительная оценка</h3><p>√(22,5 / (P/E × P/B)). Это отношение <a href="https://www.tradingview.com/support/solutions/43000597084-what-is-graham-s-number/">числа Грэма</a> к цене при одинаковой базе акций. Выше 1 — дешевле ориентира. Чем выше коэффициент, тем выше место. При убытке или неположительном капитале оценки нет.</p><p>Расчёт на уровне компании по всей капитализации. Для разных классов результат общий. Модель не учитывает риски, рост и качество прибыли. Сравнивайте внутри отрасли.</p><h3>Данные и периоды</h3><p>Бесплатный <a href="https://www.moex.com/a2193">MOEX ISS</a> с задержкой, опрос раз в минуту при открытой вкладке. Последняя сделка может быть старой. Если цены всех классов недоступны, остаётся капитализация из сводки с неизвестной датой. У Транснефти используется сводка. Оценки по разным датам не полностью сопоставимы.</p><p>МСФО и LTM — сводки Smart-Lab. Проверка трижды в день при работающем GitHub Actions. При наличии берём нескорректированную прибыль. ROE и ROA за год — прибыль / средняя база за два года, для LTM — значения источника. ROIC≈ — операционная прибыль после условного налога 25% с 2025 года (ранее 20%) / (капитал + чистый долг). EV≈ — капитализация плюс чистый долг. ND — чистый долг.</p><p>Див. % — совокупные дивиденды из сводки / капитализация. Payout — выплаты / прибыль. Ряды на акцию и серии по классу — по году отсечки до налога, без самостоятельной проверки дроблений. YTD — сумма по отсечкам текущего года, включая уже указанные в источнике. Для LTM серии и CAGR заканчиваются последним завершённым годом. Рост выплат требует последовательных увеличений, данные могут быть неполными. Пропуски не равны нулю.</p><p>Добавьте страницу на главный экран через меню браузера. Настройки и копия данных хранятся на устройстве.</p>`)}
function detail(c){
 const r=calc(c);focus=[c];metric='roe';period=5;
 modal(esc(r.name),`<div class="line"><b>${c} · ${r.sector}</b>${btn(s.fav.includes(c)?'★ Убрать':'☆ В избранное',`star('${c}')`)}</div>
 <div class="warn">Отчёт · ${esc(r.date||'нет данных')} · ${s.year}<br>${s.year==='LTM'?(r.fresh?'Капитализация по последним сделкам':'Капитализация из сводки, дата не указана'):'Капитализация за год'}<br>${r.time?'Биржа · '+esc(r.time):''}</div>
 <p id="quoteLine">${r.time?'Цена '+fmt(r.price)+' ₽ · '+esc(r.time):''}</p><h3>Грэм ×　${fmt(r.G)}</h3><p>${ok(r.G)?'√(22,5 / ('+fmt(r.pe)+' × '+fmt(r.pb)+')) · место '+(1+new Set(items.filter(a=>a.G>r.G).map(a=>a.t)).size)+' в выборке':'Нужны положительные прибыль, капитал и капитализация.'}</p>
 <div id="chart"></div><details><summary>Условия отбора</summary>${explain(r)}</details><h3>Показатели · суммы в млрд ₽</h3>${Object.keys(label).filter(k=>ok(r[k])).map(k=>`<div class="pair"><span>${label[k]}</span><b>${fmt(r[k])}</b></div>`).join('')}<p><a target="_blank" rel="noopener" href="https://smart-lab.ru/q/${r.t}/f/y/msfo/">Сводка и отчёты ↗</a>　<a href="https://smart-lab.ru/q/${r.t}/dividend/" target="_blank" rel="noopener">Дивиденды ↗</a></p>`);
 chart()
}
function compare(){
 if(selected.length>4)return modal('Сравнение','<p>Для сравнения выберите до четырёх бумаг. Для портфеля такого ограничения нет.</p>'+btn('Собрать портфель','portfolio()'));if(selected.length<2)return modal('Сравнение','<p>Отметьте квадратом слева от тикера от двух до четырёх бумаг.</p>');
 focus=[...selected];metric='roe';period=5;modal('Сравнение','<div id="chart"></div>'+btn('Снять отметки','selected=[];closeSheet();render()'));chart()
}
function chart(){
 const palette=['#109c82','#906be2','#d7882b','#408be4'],end=s.year==='LTM'?(metric==='dps'?new Date().getFullYear():Math.min(new Date().getFullYear()-1,Math.max(...Object.values(db.items).flatMap(v=>Object.keys(v[2]).filter(k=>k!=='LTM').map(Number))))):+s.year,years=Array.from({length:period},(_,i)=>end-period+1+i);
 let lines=focus.map(c=>years.map(y=>calc(c,y)[metric])),values=lines.flat().filter(ok);
 let lo=Math.min(0,...values),hi=Math.max(0,...values);if(lo===hi)hi++;
 let x=i=>58+284*i/(period-1),y=v=>156-136*(v-lo)/(hi-lo);
 let svg=`<svg viewBox="0 0 360 190" aria-label="График по годам">`;
 for(let v of [hi,(hi+lo)/2,lo])svg+=`<path stroke="currentColor" opacity=".16" d="M56 ${y(v)}H350"/><text fill="currentColor" font-size="10" x="0" y="${y(v)+4}">${fmt(v)}</text>`;
 years.forEach((v,i)=>{svg+=`<text text-anchor="middle" fill="currentColor" font-size="10" x="${x(i)}" y="179">${v}</text>`});
 lines.forEach((a,j)=>a.forEach((v,i)=>{if(ok(v)){
 if(ok(a[i-1]))svg+=`<path stroke="${palette[j]}" stroke-width="2.5" d="M${x(i-1)} ${y(a[i-1])}L${x(i)} ${y(v)}"/>`;
 svg+=`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${palette[j]}"><title>${focus[j]} · ${years[i]} · ${fmt(v)}</title></circle>`}}));
 $('chart').innerHTML=`<div class="line"><select id="measure" onchange="metric=this.value;chart()">${Object.keys(label).filter(k=>k!=='price'&&k!=='ytd'&&k!=='quality').map(k=>option(k,label[k],metric)).join('')}</select>${btn('⛶',"$('sheet').classList.toggle('wide')")}</div><div class="wrap">${[3,5,10].map(n=>btn(n+' г.','period='+n+';chart()',period===n)).join('')}${btn('Дивиденды',"metric='dps';chart()",metric==='dps')}</div><small>${metric==='dps'?'₽ на акцию · год отсечки · текущий год неполный':'Годовые значения · суммы в млрд ₽'}</small>${values.length?svg+'</svg>':'<p>Нет данных за период</p>'}<table><tr><th>Год</th>${focus.map((c,j)=>`<th><span style="color:${palette[j]}">●</span> ${c}</th>`).join('')}</tr>${years.map((yr,i)=>`<tr><td>${yr}</td>${lines.map(a=>`<td>${fmt(a[i])}</td>`).join('')}</tr>`).reverse().join('')}</table>`
}
const localData=new URL('./data/',location.href).href;
const origins=location.hostname==='shk0da.github.io'
 ? ['https://raw.githubusercontent.com/Shk0da/Srez/main/data/',localData] : [localData];
const memoryParts=new Map();
const localStore=Promise.resolve().then(()=>caches.open('srez-data-v1')).catch(()=>null);
async function readFile(url){
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.text()
}
async function hashOf(raw){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),n=>n.toString(16).padStart(2,'0')).join('')
}
async function loadPart(name,hash,origin){
 if(!/^(live|20\d\d)$/.test(name)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid manifest');
 const path=name+'.json?v='+hash,key=localData+path;
 if(memoryParts.has(key))return memoryParts.get(key);
 const store=await localStore;
 let raw=await store?.match(key).then(r=>r?.text()).catch(()=>null);
 const missing=!raw||await hashOf(raw)!==hash;
 if(missing){
  if(!origin)throw Error('Incomplete cache');
  raw=await readFile(origin+path);
  if(await hashOf(raw)!==hash)throw Error('Version mismatch');
 }
 const value=JSON.parse(raw);
 memoryParts.set(key,value);
 if(store&&missing)await store.put(key,new Response(raw)).catch(()=>{});
 return value
}
async function snapshot(origin){
 const key=localData+'manifest.json',store=await localStore;
 const raw=origin?await readFile(origin+'manifest.json'):await (await store?.match(key))?.text();
 if(!raw)throw Error('No snapshot');
 const {checked,parts}=JSON.parse(raw);
 if(!checked||!parts?.live||!parts['2025']||db&&db.checked>checked)throw Error('Invalid snapshot');
 const chunks=await Promise.all(Object.entries(parts).map(async ([name,hash])=>[name,await loadPart(name,hash,origin)]));
 const {live,...years}=Object.fromEntries(chunks),items={},series={prices:{},scores:{},index:{}};
 for(const [t,[name,sector,codes,ltm]] of Object.entries(live.items)){
  items[t]=[name,sector,ltm?{LTM:ltm}:{},Object.fromEntries(codes.map(c=>[c,{}]))]
 }
 for(const [y,part] of Object.entries(years)){
  for(const [t,row] of Object.entries(part.reports||{}))items[t][2][y]=row;
  for(const [t,rows] of Object.entries(part.dividends||{}))
   for(const [c,v] of Object.entries(rows))items[t][3][c][y]=v;
  for(const [c,v] of Object.entries(part.prices||{}))(series.prices[c]??={})[y]=v;
  if(part.scores)series.scores[y]=part.scores;
  if(part.index)series.index[y]=part.index
 }
 if(store&&origin)await store.put(key,new Response(raw)).catch(()=>{});
 archive=series;db={keys:live.keys,checked,items};
}
async function quotes(){
 if(!db||busy||document.hidden||s.year!=='LTM')return;
 busy=true;
 try{
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const url=local&&location.search.includes('broker')?'./quotes':'https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities.json?iss.meta=off&iss.only=marketdata,securities&marketdata.columns=SECID,LAST,SYSTIME,TIME&securities.columns=SECID,ISSUESIZE';
 const resp=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!resp.ok)throw Error();
 const data=await resp.json(), next={};
 const rows=o=>o.data.map(a=>Object.fromEntries(o.columns.map((k,i)=>[k,a[i]])));
 const shares=Object.fromEntries(rows(data.securities).map(i=>[i.SECID,i.ISSUESIZE/1e6]));
 for(const i of rows(data.marketdata))if(i.LAST>0&&ok(i.LAST)&&(db.items[i.SECID]||db.items[i.SECID.replace(/P$/,'')]))next[i.SECID]={p:i.LAST,n:shares[i.SECID],time:(i.SYSTIME||'').slice(0,10)+' '+(i.TIME||'')};
 if(!Object.keys(next).length)throw Error();
 quote=next;status=(url==='./quotes'?'Т-Инвестиции':'MOEX · с задержкой')+' · '+Object.keys(next).length+' бумаг · опрос '+new Date().toLocaleTimeString('ru');
 }catch{quote={};status='Котировки недоступны · оценка по сводке'}
 finally{busy=false;render();if($('sheet').open&&$('quoteLine')&&s.year==='LTM'){const now=calc(focus[0]);$('quoteLine').textContent=now.time?'Последняя цена '+fmt(now.price)+' ₽ · '+now.time+' · Грэм × '+fmt(now.G)+' (остальные данные на момент открытия)':'Нет текущей котировки'}}
}
function init(){
 const years=[...new Set(Object.values(db.items).flatMap(v=>Object.keys(v[2])))].sort().reverse();
 $('year').innerHTML=years.map(v=>option(v,v==='LTM'?'LTM · 12 мес.':v,s.year)).join('');
 $('sector').innerHTML=['Все отрасли',...new Set(Object.values(db.items).map(v=>v[1]))].map(v=>option(v,v,s.sector)).join('');
 render()
}
let syncing=false;
async function refresh(){
 if(syncing)return;
 syncing=true;
 try{
  source='локальная копия';
  for(const origin of origins){
   try{await snapshot(origin);source='версии проверены';break}catch{}
  }
  if(!db){$('feed').textContent='Нет данных · повторите загрузку';return}
  init();quotes()
 }finally{syncing=false}
}
$('query').oninput=render;$('mode').onclick=()=>flip('cards');$('star').onclick=()=>flip('only');
$('year').onchange=e=>{s.year=e.target.value;if(s.year!=='LTM'&&s.sort==='quality')s.sort='G';render();quotes()};$('sector').onchange=e=>{s.sector=e.target.value;render()};
addEventListener('resize',render);document.addEventListener('visibilitychange',()=>{if(!document.hidden)quotes()});
snapshot(null).then(()=>{source='кеш';init()}).catch(()=>{}).finally(refresh);
setInterval(quotes,location.search.includes('broker')&&['localhost','127.0.0.1'].includes(location.hostname)?5000:60000);
setInterval(()=>{if(!document.hidden)refresh()},1800000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

Monthly.load().then(data=>{
 const m=Monthly.month(),p=data.periods[m];
 if(!p){$('monthStatus').textContent='Нет свежего сигнала · архив';return}
 const rows=Monthly.rank(p);
 monthScores=Object.fromEntries(rows.map(x=>[x.k,x.score]));
 $('monthStatus').textContent=m+' · '+(rows.filter(x=>x.weight).map(x=>x.k).join(' · ')||'Резерв');
 if(!s.cols.includes('quality')&&!s.seenQuality){s.cols=['quality',...s.cols].slice(0,8)}
 s.seenQuality=true;
 if(db)render();
}).catch(()=>{$('monthStatus').textContent='Рейтинг временно недоступен'});
