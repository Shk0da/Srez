'use strict';
const Monthly=(()=>{
 const groups=['Банки','Нефть и газ','Материалы','Инфраструктура и связь','Внутренний рынок'];
 function rank(p){
  const rows=p.rows.map(x=>({...x,ep:x.ef/x.cap,score:0,weight:0}));
  for(const [key,weight,metric] of [
   ['Q',40,x=>x.ef/x.book],['L',30,x=>x.g?-x.nd/x.book:null],
   ['F',20,x=>x.g&&x.fc!=null?x.fc/x.cap:null],['D',10,x=>x.dp]
  ]){
   const all=rows.map(metric).filter(Number.isFinite);
   for(const x of rows){
    const v=metric(x);
    x[key]=Number.isFinite(v)?(all.filter(n=>n<v).length+(1+all.filter(n=>n===v).length)/2)/all.length:.5;
    x.score+=weight*x[key];
   }
  }
  rows.sort((a,b)=>b.score-a.score||a.k.localeCompare(b.k));
  const seen=new Set();
  for(const x of rows){
   if(seen.size===3||seen.has(x.g)||x.ef<=0)continue;
   seen.add(x.g);x.place=seen.size;
   x.reason=p.now>p.prev?'Ставка выросла':x.ep*100<=p.rate+5?'Ниже порога E/P':'';
   if(!x.reason)x.weight=(5-x.place)/9;
  }
  return rows;
 }
 function plan(rows,capital,quotes,positions={},exclude=false,fee=.0005){
  const universe=rows.concat(Object.keys(positions).filter(k=>!rows.some(x=>x.k===k)&&/^[A-Z0-9]+$/.test(k)).map(k=>({k,weight:0})));
  const lines=universe.filter(x=>x.place||positions[x.k]>0).map(x=>{
   const [price,lot,date]=quotes[x.k]||[];
   const w=exclude&&x.k==='NKHP'?0:x.weight;
   const held=positions[x.k]||0;
   const count=w?(price>0&&Number.isInteger(lot)&&lot>0?Math.floor(capital*w/(price*lot*(1+fee)))*lot:null):0;
   return {...x,w,price,lot,date,held,count,delta:count==null?null:count-held};
  });
  const spent=lines.reduce((s,x)=>s+(x.count*x.price||0),0);
  const fees=lines.reduce((s,x)=>s+(Math.abs(x.delta)*x.price*fee||0),0);
  return {lines,fees,spent,rest:capital-spent-fees,reserve:1-lines.reduce((s,x)=>s+x.w,0)};
 }
 function month(offset=0){
  const d=new Date(Date.now()+10800000);
  return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset,1)).toISOString().slice(0,7);
 }
 async function load(){
  const local='./data/monthly.json',key='srez.monthly.v1';
  let data;
  try{data=JSON.parse(localStorage.getItem(key))}catch{}
  for(const url of (location.hostname==='shk0da.github.io'?['https://raw.githubusercontent.com/Shk0da/Srez/main/data/monthly.json',local]:[local])){
   try{
    const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!r.ok)continue;
    const d=await r.json();
    if(!d.periods||!Object.keys(d.periods).length)continue;
    if(!data||Object.keys(d.periods).sort().pop()>=Object.keys(data.periods).sort().pop())data=d;
    if(data.periods[month()])break;
   }catch{}
  }
  if(!data)throw Error('Нет месячных данных');
  try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  return data;
 }
 return {groups,rank,plan,month,load};
})();
if(typeof module!=='undefined')module.exports=Monthly;
