
'use strict';
const prefix='tvattkartan-'+self.registration.scope+'-';
const cacheName=prefix+'2026-12-17-1';
const shell=[
  'index.html','stationsdata.js','tider.js','karta.js','app.js','stil.css',
  'installera.js','manifest.webmanifest','ikon-180.png','ikon-192.png','ikon-512.png'
];
const urls=new Set(shell.map(path=>new URL(path,self.registration.scope).href));

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...urls])));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key))
  )));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  const isNavigation=request.mode==='navigate';
  const fallback=isNavigation?new URL('index.html',self.registration.scope).href:request.url;
  if(!urls.has(fallback))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const response=await fetch(request);
      if(response.ok)await cache.put(fallback,response.clone()).catch(()=>{});
      return response;
    }catch(error){
      return await cache.match(fallback)||Response.error();
    }
  })());
});