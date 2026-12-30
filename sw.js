const CACHE = "card-adventure-alpha-068-deckcost";
const ASSETS = ["./", "./index.html", "./style.css?v=068-deckcost", "./game.js?v=068-deckcost", "./ui-update.js?v=068-deckcost", "./manifest.webmanifest", "./duel.css?v=068-deckcost", "./duel.js?v=068-deckcost", "./animation.js?v=068-deckcost"];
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
