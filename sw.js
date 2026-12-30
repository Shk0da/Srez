const nameCache='srez-top3-v3';
self.oninstall=e=>e.waitUntil(caches.open(nameCache).then(c=>c.addAll(['./','./index.html','./style.css','./logo.svg','./app.js','./monthly.js','./rebalance.js','./rebalance.html','./portfolio.js','./app.webmanifest'])).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onfetch=e=>{
 let u=new URL(e.request.url);
 if(u.href.startsWith(self.registration.scope+'data/'))return;
 if(!u.href.startsWith(self.registration.scope)||u.pathname.endsWith('/quotes'))return;
 e.respondWith(fetch(e.request).then(r=>{if(!r.ok)throw Error();let copy=r.clone();caches.open(nameCache).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))
};
