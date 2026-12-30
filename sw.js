const CACHE = "card-adventure-alpha-0740-starter";
const ASSETS = ["./", "./index.html", "./style.css?v=0740-starter", "./game.js?v=0740-starter", "./ui-update.js?v=0740-starter", "./manifest.webmanifest", "./duel.css?v=0740-starter", "./duel.js?v=0740-starter", "./animation.js?v=0740-starter", "./save.js?v=0740-starter"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && /^card-adventure-alpha-/.test(key)).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    if (event.request.mode === "navigate") return (await caches.match("./index.html")) || Response.error();
    return Response.error();
  }));
});
