const build=/*BUILD*/null;
if(build){
 const key='vivikeys-'+build.version,files=new Set(build.files);
 self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(build.shell)).then(()=>self.skipWaiting())));
 self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('vivikeys-')&&k!==key)await caches.delete(k);await self.clients.claim();})()));
 self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  if(e.request.mode==='navigate'){
   e.respondWith(fetch(e.request).catch(async()=>{const c=await caches.open(key);return await c.match('/index.html')||Response.error();}));return;
  }
  if(!files.has(u.pathname)||e.request.headers.has('range'))return;
  // Lazy, cache-on-use for model, workers, notation, encoders and samples.
  // Never treat a Netlify SPA fallback HTML page as a missing binary/JS.
  e.respondWith((async()=>{const c=await caches.open(key),hit=await c.match(e.request);if(hit)return hit;
   const r=await fetch(e.request),type=r.headers.get('content-type')||'';
   if(r.ok&&r.status===200&&!type.includes('text/html'))await c.put(e.request,r.clone()).catch(()=>{});
   return r;
  })());
 });
}
