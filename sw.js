const cacheName = 'card-adventure-alpha-0882';
const resources = ['./','./index.html','./manifest.webmanifest','./online.html','./campaign-link.html',
  ...['style.css','duel.css','game.js','ui-update.js','duel.js','animation.js','save.js','reward-choice.js','online-entry.js','online.css','campaign-link.css'].map(name => './'+name+'?v=0880'), './campaign-link.js?v=0882', './online.js?v=0882'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(cacheName).then(cache => cache.addAll(resources)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==cacheName&&k.startsWith('card-adventure-alpha-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).catch(async()=>{
    const cache = await caches.open(cacheName);
    return await cache.match(e.request) || (e.request.mode==='navigate' && await cache.match('./index.html')) || Response.error();
  }));
});
