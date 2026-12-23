/* Static offline shell; local results and Supabase credentials are not cache entries. */
const VERSION="v1.1.1";
const PREFIX="hs-matchplay:"+self.registration.scope+":";
const CACHE=PREFIX+VERSION;
const PATHS=["./","./index.html","./style.css?v=1.1.1","./logic.js","./backup.js","./cloud.js","./app.js","./pwa.js","./manifest.webmanifest?v=1.1.1","./hs-emblem.png?v=1.1.1","./hs-apple-icon.jpg?v=1.1.1","./apple-touch-icon.png?v=1.1.1","./icon192.png?v=1.1.1","./icon512.png?v=1.1.1"];
const urls=new Set(PATHS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);await cache.addAll(PATHS.map(p=>new Request(new URL(p,self.registration.scope),{cache:"reload"})));await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 // Only the app shell; never Supabase or other sites.
 if(event.request.mode==="navigate"){
 event.respondWith((async()=>{try{const response=await fetch(event.request);if(response.ok)return response;}catch{}return (await caches.match(new URL("./index.html",self.registration.scope)))||Response.error();})());
 return;
 }
 if(urls.has(url.href))event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(event.request))||fetch(event.request);})());
});
