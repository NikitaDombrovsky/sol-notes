const shell=['./index.html','./app.webmanifest','./icon-192.png','./icon-512.png'];
const cache='sol-shell-'+new URL(self.registration.scope).pathname+'-7df23182e67ea7b1';
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(shell)));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(cache.slice(0,-16))&&k!==cache).map(k=>caches.delete(k)))));
self.onfetch=e=>{if(e.request.mode==='navigate'&&new URL(e.request.url).origin===location.origin)e.respondWith(fetch(e.request).catch(()=>caches.open(cache).then(c=>c.match('./index.html'))));else if(shell.some(p=>new URL(p,self.registration.scope).href===e.request.url))e.respondWith(caches.open(cache).then(c=>c.match(e.request)).then(hit=>hit||fetch(e.request)))};
