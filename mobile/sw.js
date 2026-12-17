const cacheName='rave-mobile-v2'
const assets=['./','./index.html','./mobile.css','./mobile.js','./library.js','./transfer.js','./pairing.js','./manifest.webmanifest','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(key=>key.startsWith('rave-mobile-')&&key!==cacheName).map(key=>caches.delete(key))
))))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==location.origin||!assets.some(asset=>new URL(asset,self.registration.scope).href===url.href))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(event.request))||fetch(event.request)))
})
