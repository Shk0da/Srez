'use strict';
let archive,plan={basis:'fixed',end:2025,n:10,initial:1000000,fee:0,weights:{},policy:'block'},portfolioCsv='';
const ranks={a:[1,3,'Топ-3'],b:[1,5,'Топ-5'],c:[2,5,'Места 2–5'],d:[2,6,'Места 2–6'],e:[1,10,'Топ-10']};
try{selected=JSON.parse(localStorage.srezSelection||'[]');Object.assign(plan,JSON.parse(localStorage.srezPlan||'{}'))}catch{}
const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽', percent=v=>fmt(v*100)+'%', signed=v=>(v>0?'+':'')+percent(v);
function selectionBar(){
 const n=items.filter(r=>selected.includes(r.code)).length;
 $('selection').innerHTML=`<label class="check"><input type="checkbox" id="selectAll" onchange="pickAll(this.checked)" ${items.length===0?'disabled':''}>Все из фильтра · ${items.length}</label>${selected.length?btn('Снять · '+selected.length,'selected=[];render()'):''}`;
 $('selectAll').checked=n>0&&n===items.length;$('selectAll').indeterminate=n>0&&n<items.length;
 $('build').textContent=selected.length?'Портфель · '+selected.length:'Собрать портфель';
 try{localStorage.srezSelection=JSON.stringify(selected)}catch{}
}
function pickAll(yes){
 const listed=items.map(x=>x.code);
 selected=yes?[...new Set([...selected,...listed])]:selected.filter(t=>!listed.includes(t));render()
}
function codes(model){
 if(model.basis==='fixed')return model.tickers;
 const [lo,hi]=ranks[model.basis];return Array.from({length:hi-lo+1},(_,i)=>'#'+(i+lo))
}
function equal(keys){return Object.fromEntries(keys.map(k=>[k,1/keys.length]))}
function portfolio(){
 const old=plan.tickers||[];
 plan.tickers=selected.length?[...selected]:items.map(x=>x.code);
 if(old.join()!==plan.tickers.join()||plan.basis!=='fixed')plan.weights={};
 plan.basis=plan.tickers.length?'fixed':'a';
 if(!archive){modal('Портфель','Дождитесь загрузки архива или обновите страницу.');return}
 editor()
}
function setMode(mode){plan.basis=mode;plan.weights={};editor()}
function removeSecurity(c){plan.tickers=plan.tickers.filter(t=>t!==c);delete plan.weights[c];selected=[...plan.tickers];render();editor()}
function normalize(keys,w){
 const sum=keys.reduce((a,t)=>a+(w[t]||0),0);
 return sum>0?Object.fromEntries(keys.map(k=>[k,(w[k]||0)/sum])):equal(keys)
}
function weightsChanged(i,val,typing){
 if(val===''||!ok(+val))return;
 const keys=codes(plan),key=keys[i],other=keys.filter(k=>k!==key),v=other.length?Math.min(100,Math.max(0,+val))/100:1;
 const rest=normalize(other,plan.weights);
 plan.weights[key]=v;for(let t of other)plan.weights[t]=(1-v)*rest[t];
 updateInputs(typing?i:-1);coverage()
}
function updateInputs(skip=-1){
 codes(plan).forEach((t,i)=>{let v=+(plan.weights[t]*100).toFixed(3);$('range'+i).value=v;if(i!==skip)$('weight'+i).value=v});
}
function currentTargets(p,y,h){
 return Object.entries(p.weights).filter(([,w])=>w>0).map(([key,w])=>[key.startsWith('#')?h.scores[y][+key.slice(1)-1]?.[0]:key,w,key])
}
function missing(p,h){
 const result=new Set();
 for(let y=p.end-p.n+1;y<=p.end;y++)for(const [t] of currentTargets(p,y,h)){
 if(!h.prices[t]?.[y-1]?.[0]||!h.prices[t]?.[y]?.[0])result.add(t)
 }
 return [...result]
}
function coverage(){
 const m=missing(plan,archive);
 const blocking=m.filter(t=>Object.keys(archive.prices[t]||{}).some(k=>+k<plan.end&&+k>=plan.end-plan.n&&!archive.prices[t][+k+1]));
 $('periodInfo').textContent=(plan.end-plan.n+1)+'–'+plan.end+(plan.end===2026?' · 2026 неполный, декабрьский снимок':' · полные годы');
 $('gaps').innerHTML=m.length?`<div class="warn">Не хватает цен · ${m.map(esc).join(', ')}. ${blocking.length?'История обрывается у '+blocking.join(', ')+'. Измените период или состав.':'Уменьшите срок или выберите деньги до начала торгов.'}</div>`:'<small>Цены есть для всех выбранных лет.</small>';
 $('runTest').disabled=!codes(plan).length||blocking.length>0||!!m.length&&plan.policy==='block';
 $('runTest').textContent=$('runTest').disabled?'Нужны цены · '+m.length:'Рассчитать · 100%';
}
function editor(){
 const keys=codes(plan),manual=plan.basis==='fixed';
 plan.weights=normalize(keys,plan.weights);
 modal('Собрать портфель',`<div class="segments">${btn('Мои бумаги',"setMode('fixed')",manual)}${btn('Рейтинг по годам',"setMode('a')",!manual)}</div>
 ${manual?`<p>Состав зафиксирован сегодня. В портфеле ${keys.length}, вне фильтра ${keys.filter(t=>!items.some(r=>r.code===t)).length}. Исторического отбора нет.</p>${btn('Взять только из фильтра · '+items.length,'plan.tickers=items.map(r=>r.code);plan.weights={};editor()')}`:`<p>Каждый год заново выбираем эмитентов по Грэму из всей базы. Доли закрепляются за местами. Сегодняшние фильтры не применяются.</p><div class="wrap">${Object.entries(ranks).map(([k,v])=>btn(v[2],`setMode('${k}')`,k===plan.basis)).join('')}</div>`}
 <div class="pair"><span>Последний год</span><select id="last" onchange="plan.end=+this.value;plan.n=Math.min(plan.n,plan.end-2015);editor()">${Array.from({length:11},(_,i)=>option(2026-i,i?2026-i:'2026 · неполный',plan.end)).join('')}</select></div>
 <div class="pair"><span>Срок, лет</span><select id="spanY" onchange="plan.n=+this.value;coverage()">${Array.from({length:Math.min(10,plan.end-2015)},(_,i)=>option(i+1,i+1,plan.n)).join('')}</select></div>
 <small id="periodInfo"></small><label class="pair"><span>Старт, ₽</span><input id="principal" type="number" min="1" max="1000000000000" value="${plan.initial}" oninput="plan.initial=+this.value"></label>
 <label class="pair"><span>Комиссия за сделку, %</span><input id="fee" type="number" min="0" max="5" step="0.01" value="${plan.fee}" oninput="plan.fee=+this.value"></label>
 <div id="gaps"></div>
 <label class="check"><input type="checkbox" id="cash" onchange="plan.policy=this.checked?'cash':'block';coverage()" ${plan.policy==='cash'?'checked':''}>До появления цен держать долю в рублях под 0%</label>
 <div class="line"><h3>Доли · 100%</h3>${btn('Поровну','plan.weights=equal(codes(plan));updateInputs();coverage()')}</div>
 <small>При изменении доли остальные меняются пропорционально. Значения округлены.</small>
 ${keys.map((t,i)=>`<div class="weight"><b>${esc(t)}</b><input type="range" min="0" max="100" step="0.1" aria-label="Доля ${esc(t)}" id="range${i}" oninput="weightsChanged(${i},this.value,false)"><input type="number" min="0" max="100" step="any" aria-label="Процент ${esc(t)}" id="weight${i}" oninput="weightsChanged(${i},this.value,true)" onchange="updateInputs()">%${manual?btn('×',`removeSecurity('${t}')`):''}</div>`).join('')}
 <p class="muted">Ребалансировка раз в год. Дивиденды до налогов остаются в деньгах до следующей ребалансировки.</p>
 <div class="bottom line"><button class="primary" id="runTest" onclick="runPortfolio()">Рассчитать</button></div>`);
 updateInputs();coverage()
}
// Target holdings after fees solve net = gross - rate * sum(abs(target - before)).
function simulate(p,h){
 let value=p.initial,peak=value,dd=0,positions={},years=[],feeRate=p.fee/100,first=p.end-p.n+1;
 for(let y=first;y<=p.end;y++){
 const start=value,target={},tags={},held=[];
 for(let [t,w,key] of currentTargets(p,y,h)){
 const a=h.prices[t];
 if(!a?.[y-1]?.[0]||!a?.[y]?.[0]){
 if(p.policy!=='cash'||Object.keys(a||{}).some(k=>+k<y))throw Error('Нет непрерывных цен для '+t+' за '+y+'. Измените период или исключите бумагу.');
 held.push(t);continue
 }
 target[t]=w;tags[t]=key
 }
 let names=[...new Set([...Object.keys(target),...Object.keys(positions)])],net=start;
 for(let i=0;i<18;i++)net=start-feeRate*names.reduce((a,t)=>a+Math.abs(net*(target[t]||0)-(positions[t]||0)),0);
 let next={},dividends=0,details=[],cash=net*(1-Object.values(target).reduce((a,b)=>a+b,0));
 for(const t of names){
 const before=positions[t]||0,w=target[t]||0,amount=w*net,price=h.prices[t],buy=price[y-1]?.[0],sell=price[y]?.[0],d=price[y]?.[1]||0;
 if(w){next[t]=amount*sell/buy;dividends+=amount*d/buy}
 details.push({t,key:tags[t],before:before/start,w,trade:amount-before,profit:w?amount*((sell+d)/buy-1):0,div:w?amount*d/buy:0,buy,sell,d})
 }
 value=Object.values(next).reduce((a,b)=>a+b,0)+cash+dividends;
 peak=Math.max(peak,value);dd=Math.min(dd,value/peak-1);
 years.push({y,value,start,r:value/start-1,draw:value/peak-1,dividends,details,held,cash,fee:start-net,index:h.index[y]?p.initial*h.index[y]/h.index[first-1]:null});
 positions=next
 }
 return {years,value,total:value/p.initial-1,cagr:(value/p.initial)**(1/p.n)-1,dd}
}
function plot(result,draw=false){
 const a=[draw?0:plan.initial,...result.years.map(r=>draw?r.draw:r.value)],b=draw?[]:[plan.initial,...result.years.map(r=>r.index)];
 const top=draw?0:Math.max(...a,...b)*1.04,low=draw?Math.min(-.01,...a):0;
 const x=i=>58+294*i/(a.length-1),y=v=>12+135*(top-v)/(top-low);
 const lab=v=>draw?Math.round(v*100)+'%':v>=1e6?fmt(v/1e6)+'м':v>=1e3?fmt(v/1e3)+'к':fmt(v);
 const path=ar=>ar.map((v,i)=>ok(v)?(i?'L':'M')+x(i)+' '+y(v):'').join(' ');
 let g=[0,.5,1].map(q=>{const v=low+(top-low)*q;return `<text x="0" y="${y(v)+4}">${lab(v)}</text><path d="M56 ${y(v)}H356" stroke="currentColor" opacity=".16"/>`}).join('');
 const color=draw?'#d56b46':'#119877';
 g+=`<path d="${path(a)} L352 ${y(0)} H58 Z" fill="${color}" opacity=".10"/>`;
 if(!draw)g+=`<path d="${path(b)}" stroke="#9780d9" stroke-width="2.5" stroke-dasharray="5 3" fill="none"/>`;
 g+=`<path d="${path(a)}" stroke="${color}" stroke-width="3" fill="none"/>`;
 return `<svg class="performance" viewBox="0 0 372 176" role="img" aria-label="${draw?'Просадка':'Капитал'}">${g}${a.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${color}"><title>${draw?percent(v):money(v)}</title></circle>${a.length<=7||i%2===0||i===a.length-1?`<text x="${x(i)}" y="167" text-anchor="middle">${i?String(plan.end-plan.n+i).slice(-2):'Старт'}</text>`:''}`).join('')}</svg>`
}
function runPortfolio(){
 if(!(plan.initial>=1&&plan.initial<=1e12&&plan.fee>=0&&plan.fee<=5))return alert('Введите стартовую сумму от 1 ₽ и комиссию от 0 до 5%.');
 let r;try{r=simulate(plan,archive)}catch(e){return alert(e.message)}
 try{localStorage.srezPlan=JSON.stringify(plan)}catch{}
 const years=r.years,end=plan.end,partial=end===2026;
 const alt=Object.entries(ranks).map(([k,a])=>{
 const scenario={...plan,basis:k};scenario.weights=equal(codes(scenario));let other=simulate(scenario,archive);
 return `<tr><td>${a[2]}</td><td>${money(other.value)}</td><td>${percent(other.cagr)}</td><td>${percent(other.dd)}</td></tr>`}).join('');
 portfolioCsv=['Год;Бумага;Место;Доля до;Цель;Сделка руб.;Цена начала;Цена конца;Дивиденд на акцию;Дивиденды руб.;Вклад руб.;Комиссии всего за год;Итог портфеля;MCFTR руб.'];
 function historyRow(v){
 for(const i of v.details)portfolioCsv.push([v.y,i.t,i.key?.startsWith('#')?i.key.slice(1):'',i.before,i.w,i.trade,i.buy,i.sell,i.d,i.div,i.profit,v.fee,v.value,v.index].map(k=>ok(k)?String(+k.toFixed(7)).replace('.',','):k).join(';'));
 if(v.cash>.01)portfolioCsv.push([v.y,'RUB','','',v.cash/(v.start-v.fee),'','','','','','',v.fee,v.value,v.index].join(';').replaceAll('.',','));
 return `<details class="yearlog"><summary><span>${v.y}</span><b>${signed(v.r)}</b><span>${money(v.value)}</span></summary>
 <small>Старт ${money(v.start)} · дивиденды ${money(v.dividends)} · комиссии ${money(v.fee)}${v.index?' · MCFTR '+money(v.index):''}</small>
 ${v.held.length?`<p>В деньгах · ${v.held.join(', ')} — ${money(v.cash)}</p>`:''}
 <div class="trade"><small>Бумага</small><small>Доля до → цель</small><small>Сделка, ₽</small></div>
 ${v.details.map(i=>`<div class="trade"><b>${i.t}${i.key?.startsWith('#')?' '+i.key:''}</b><span>${percent(i.before)} → ${percent(i.w)}</span><span>${i.trade>=.5?'+':''}${money(i.trade)}</span></div>`).join('')}
 <small>Плюс — покупка, минус — продажа на старте года. Доли до сделки учитывают накопленные деньги.</small>
 <details><summary>Дневные цены бумаг · MOEX</summary><div class="wrap">${v.details.filter(i=>i.w).map(i=>btn(i.t,`inspectPrice('${i.t}',${v.y})`)).join('')}</div><div class="muted" id="daily${v.y}">Выберите бумагу. Данные сохраняются на устройстве.</div></details></details>`
 }
 modal('Результат бэктеста',`<section class="hero"><small>${plan.basis==='fixed'?'Мои бумаги':ranks[plan.basis][2]} · ${years[0].y}–${end} · из ${money(plan.initial)}</small><h2>${money(r.value)}</h2><div class="line"><div><small>За период</small><br>${signed(r.total)}</div><div><small>CAGR${partial?' ≈':''}</small><br>${percent(r.cagr)}</div><div><small>Просадка</small><br>${percent(r.dd)}</div></div></section>
 ${partial?'<p class="warn">2026 не завершён. Использован снимок декабря, точная дата цен не подтверждена. CAGR приблизительный. Индекс показан до 2025 года.</p>':''}
 <p class="muted">${plan.basis==='fixed'?'Состав выбран сегодня. Результат зависит от знания текущего списка.':'Исторический отбор среди 59 нынешних компаний. Возможна ошибка выжившего.'} Комиссия ${plan.fee}% за сделку. Без налогов.</p>
 <h3>Рост капитала · ₽</h3><small><b style="color:#119877">● Портфель</b>　<b style="color:#9780d9">┄ MCFTR брутто</b></small>${plot(r)}
 <h3>Просадка по итогам лет</h3><small>В течение года потери могли быть глубже.</small>${plot(r,true)}
 <h3>Сравнение стратегий</h3><small>Ежегодный рейтинг, равные доли, тот же срок и комиссия. Весь архив без фильтра.</small>
 <table class="alts"><tr><th>Места</th><th>Итог</th><th>CAGR</th><th>Просадка</th></tr>${alt}</table>
 <h3>История ребалансировок</h3><small>Нажмите на год, чтобы увидеть сделки.</small>${years.map(historyRow).join('')}
 <details><summary>Методика и ограничения</summary>
 <p>На границе года восстанавливаем доли. Дивиденды относим к году реестра, до ребалансировки они остаются в рублях. Отсутствие записи о дивиденде считаем нулём. Дробные акции, без налогов, лотов, спреда, процентов и комиссии за финальную ликвидацию.</p>
 <p>Для года Y берём капитализацию M на конец Y−1 и годовую прибыль N и капитал E за Y−2. Рейтинг √(22,5 × N × E) / M, положительные значения, один выпуск на эмитента. Это приближение к доступности данных: полная история дат публикации и первоначальных версий отчётов отсутствует. Состав рынка в прошлом не восстановлен. Цены для отбора и сделок совпадают.</p>
 <p>Архив за 2015–2025 годы и декабрь 2026 года. <a href="https://smart-lab.ru/q/shares/">Smart-Lab</a>, <a href="https://www.dohod.ru/ik/analytics/dividend/">ДОХОДЪ</a>, <a href="https://cfpro.ru/learn/indices/mcftr.html">MCFTR</a>. Корпоративные события и приостановки торгов могут искажать расчёт. Не является прогнозом.</p></details>
 <div class="bottom line">${btn('Изменить','editor()')}<button class="primary" onclick="exportTrades()">Скачать CSV</button></div>`)
}
function exportTrades(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+portfolioCsv.join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='Srez-'+plan.end+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
// One share and year at a time. Never mix unadjusted daily closes into adjusted annual returns.
async function candles(t,y){
 const key=t+'_'+y;
 let connection,stored;
 try{
 connection=await new Promise((resolve,reject)=>{
 const q=indexedDB.open('srez-daily',1);
 q.onupgradeneeded=()=>q.result.createObjectStore('prices');
 q.onsuccess=()=>resolve(q.result);q.onerror=reject
 });
 stored=await new Promise((resolve,reject)=>{
 const q=connection.transaction('prices').objectStore('prices').get(key);
 q.onsuccess=()=>resolve(q.result);q.onerror=reject
 });
 if(stored&&(y<new Date().getFullYear()&&stored.complete||Date.now()-stored.at<6*3600000)){connection.close();return {...stored,saved:true}}
 }catch{}
 try{
 const points=stored?.points?.slice()||[];
 // Today's provisional close may have changed. Completed sessions stay local.
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
 const previousSession=stored&&new Date(stored.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
 if(points.length&&[today,previousSession].includes(points.at(-1)[0]))points.pop();
 const from=points.length?new Date(Date.parse(points.at(-1)[0])+86400000).toISOString().slice(0,10):y+'-01-01';
 for(let start=0;start<370&&from<=y+"-12-31";){
 const resp=await fetch(`https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities/${encodeURIComponent(t)}/candles.json?interval=24&from=${from}&till=${y}-12-31&iss.meta=off&candles.columns=begin,close&start=${start}`,{signal:AbortSignal.timeout(10500)});
 if(!resp.ok)throw Error();
 const {columns,data}= (await resp.json()).candles;
 if(!data.length)break;
 for(let row of data){
 const dt=row[columns.indexOf('begin')].slice(0,10),p=row[columns.indexOf('close')];
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)||+dt.slice(0,4)!==y||!ok(p)||p<=0||points.at(-1)?.[0]>=dt)throw Error();
 points.push([dt,p])
 }
 start+=data.length;if(data.length<100)break
 }
 if(!points.length)throw Error();
 const item={points,at:Date.now(),complete:y<new Date().getFullYear()};
 try{connection.transaction('prices','readwrite').objectStore('prices').put(item,key)}catch{}
 return item
 }catch(e){if(stored)return {...stored,saved:true};throw e}finally{connection?.close()}
}
async function inspectPrice(t,y){
 const el=$('daily'+y);el.textContent='Загружаем дневные цены '+t+'…';el.dataset.t=t;
 try{
 const {points,saved}=await candles(t,y);if(el.dataset.t!==t)return;
 const ps=points.map(a=>a[1]),m=Math.min(...ps),max=Math.max(...ps);
 const path=ps.map((v,i)=>(i?'L':'M')+(5+330*i/Math.max(1,ps.length-1))+' '+(97-90*(v-m)/(max-m||1))).join(' ');
 el.innerHTML=`<h3>${t} · ${points.length} сессий</h3><small>MOEX TQBR · ${saved?'из кеша':'цены закрытия'} · ${fmt(m)}–${fmt(max)} ₽</small><svg viewBox="0 0 340 105"><path d="${path}" stroke="#119877" stroke-width="1.7" fill="none"/></svg><div class="line"><small>${points[0][0]}</small><small>${points.at(-1)[0]}</small></div><p class="muted">Без поправки на дивиденды и дробления. Этот график не участвует в расчёте портфеля.</p>`
 }catch{if(el.dataset.t===t)el.textContent='Нет дневных данных MOEX для '+t+' за '+y+' г. Годовой расчёт доступен.'}
}
