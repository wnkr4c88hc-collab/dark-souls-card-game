const cacheName = 'card-adventure-alpha-09110';
const resources = ['./','./index.html','./manifest.webmanifest','./online.html','./campaign-link.html',
  ...['style.css','duel.css','game.js','ui-update.js','duel.js','animation.js','save.js','reward-choice.js','online.css'].map(name => './'+name+'?v=09110'), './online-entry.js?v=09110', './campaign-link.css?v=09110', './campaign-link.js?v=09110', './online.js?v=09110', './map-display.js?v=09110', './online-fx.js?v=09110', './reward-eligibility.js?v=09110', './system096.js?v=09110', './system096.css?v=09110', './journey097.js?v=09110', './journey097.css?v=09110', './enemies098.js?v=09110', './enemies098.css?v=09110'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(cacheName).then(cache => cache.addAll(resources)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==cacheName&&k.startsWith('card-adventure-alpha-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:"no-cache"}).catch(async()=>{
    const cache = await caches.open(cacheName);
    return await cache.match(e.request) || (e.request.mode==='navigate' && (await cache.match(e.request,{ignoreSearch:true}) || await cache.match('./index.html'))) || Response.error();
  }));
});
