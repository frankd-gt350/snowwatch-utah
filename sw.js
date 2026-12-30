const key='snowwatch-shell-3a-1'
const files=['./index.html','./manifest.webmanifest','./peak-180.png','./peak-192.png','./peak-512.png','./membership-config.js','./supabase.js','./membership.js','./growth.js']
const urls=files.map(f=>new URL(f,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(key)
 await c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('snowwatch-shell-')&&name!==key)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==self.location.origin)return
 u.search=''
 const home=u.href===self.registration.scope||u.href===urls[0]
 if(!home&&!urls.includes(u.href))return
 event.respondWith((async()=>{
  const c=await caches.open(key),url=home?urls[0]:u.href
  try{const res=await fetch(r,{cache:'no-cache'});if(res.ok){await c.put(url,res.clone());return res}if(res.status<500)return res}catch{}
  return await c.match(url)||Response.error()
 })())
})
