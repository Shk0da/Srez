const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const h = require('./history.json')
const env = {}
vm.runInNewContext(fs.readFileSync(__dirname+'/portfolio.js','utf8'),env)
const {simulate,codes,equal}=env
for (const [year,ranking] of Object.entries(h.scores)){
  const seen=new Set()
  let previous=Infinity
  for(const [t,g,m,e,n] of ranking){
    assert.ok(!seen.has(t) && g>0 && g<=previous)
    assert.ok(Math.abs(g-Math.sqrt(22.5*e*n)/m)<1e-7)
    assert.ok(h.prices[t][year-1][0]>0)
    previous=g
    seen.add(t)
  }
}
for(const [basis,expected] of Object.entries({a:4251912,b:4633191,c:6770063,d:8316610,e:4060118})){
 const p={basis,initial:1e6,n:10,end:2025,fee:0}
 p.weights=equal(codes(p))
 assert.equal(Math.round(simulate(p,h).value),expected)
 for (const end of [2025,2026]){
  const r=simulate({...p,end,fee:0.1},h)
  assert.ok(r.value>0)
  for(const yr of r.years){
   assert.ok(Math.abs(yr.start-yr.fee+yr.details.reduce((a,x)=>a+x.profit,0)-yr.value)<1e-5)
   assert.ok(Math.abs(yr.fee-0.001*yr.details.reduce((a,x)=>a+Math.abs(x.trade),0))<1e-5)
  }
 }
}
const p={basis:'fixed',weights:{SBER:1},initial:1e6,n:1,end:2025,fee:0}
assert.ok(Math.abs(simulate(p,h).value-1e6*(300.28+34.84)/279.15)<0.01)
assert.throws(()=>simulate({...p,weights:{MBNK:1},end:2018},h))
assert.equal(simulate({...p,weights:{MBNK:1},end:2018,policy:'cash'},h).value,1e6)
assert.equal(h.prices.GAZP[2022][1],51.03)
console.log('Backtest checks passed.')
