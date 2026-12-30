/* Only the verified application shell belongs here. Meeting data lives elsewhere. */
const RELEASE = {"version":"3.33.0 · Speaking Club Companion","revision":"44588499adb46689570b","shell":"cdfe0e4f3f5d288d442e","files":{"index.html":"164722f8ff26c040fb8c46f9557ccf390bd7ea5ecb4d47df39d0a462b6e536e7","manifest.webmanifest":"21eb84020ebf1c6d88e50541bc0d87d69312445b9f18466db5cde7e94e0b684b","icon-192.png":"67750a0ae9ccc5eef6903f2b59d8746100d323661f1cc1fb103bb6f736ecc9b6","icon-512.png":"5f51c3279105ee8e1f10965130880ab8195b6955c123dfd906369cee9b7b7bfd","icon-maskable-512.png":"93ab533cd67a3ec8d28c1bdfb9eb1f3d5bb122ad045bbfd9608c4a3c456cc50f","apple-touch-icon.png":"60a6c5a4a622a3c44192106ccf641f9ddd1a72b4d24c1747f5902237de5b1978"}};
const ROOT=self.registration.scope;
const CACHE="speechcraft-v40-"+ROOT+"-"+RELEASE.revision;
const names=Object.keys(RELEASE.files);
const url=name=>new URL(name,ROOT).href;
async function valid(name,res){
  if(!res||res.status!==200||res.redirected)return false;
  const data=await res.arrayBuffer();
  const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",data));
  return Array.from(hash,b=>b.toString(16).padStart(2,"0")).join("")===RELEASE.files[name];
}
async function verified(cache){
  for(const name of names)if(!await valid(name,await cache.match(url(name))))return false;
  return true;
}
let repairing;
async function populate(){
  const cache=await caches.open(CACHE);
  const files=await Promise.all(names.map(async name=>{
    const res=await fetch(url(name),{cache:"no-store"});
    if(!await valid(name,res.clone()))throw Error("Incomplete download");
    return res;
  }));
  // Validate the complete download before touching any existing entry.
  for(let i=0;i<names.length;i++)await cache.put(url(names[i]),files[i]);
  if(!await verified(cache))throw Error("Offline verification failed");
}
function repair(){
  if(!repairing)repairing=populate().finally(()=>{repairing=null;});
  return repairing;
}
self.addEventListener("install",e=>e.waitUntil(repair()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  if(!await verified(await caches.open(CACHE)))return;
  for(const key of await caches.keys()){
    if(key===CACHE)continue;
    if(key.startsWith("speechcraft-v40-"+ROOT+"-"))await caches.delete(key);
    else if(/^speechcraft-v\d+$/.test(key)){
      const old=await caches.open(key);
      const requests=await old.keys();
      if(requests.every(r=>r.url.startsWith(ROOT)))await caches.delete(key);
    }
  }
  await self.clients.claim();
})()));
self.addEventListener("message",e=>{
  if(!e.ports[0]||!["check","repair","apply"].includes(e.data?.offline))return;
  e.waitUntil((async()=>{
    let ok=false;
    try{
      if(e.data.offline==="repair")await repair();
      ok=await verified(await caches.open(CACHE));
      if(e.data.offline==="apply"){
        if(!ok||e.data.shell!==RELEASE.shell||!e.source?.url||!e.source.url.startsWith(ROOT))return e.ports[0].postMessage({ok:false});
        const tabs=await self.clients.matchAll({type:"window",includeUncontrolled:true});
        if(tabs.some(t=>t.id!==e.source.id&&t.url.startsWith(ROOT)))return e.ports[0].postMessage({busy:true});
        ok=false;
        await self.skipWaiting();
        ok=true;
      }
    }catch{}
    e.ports[0].postMessage({ok,version:RELEASE.version,shell:RELEASE.shell});
  })());
});
async function serve(req,name){
  let cached;
  try{
    const hit=await (await caches.open(CACHE)).match(url(name));
    if(await valid(name,hit?.clone()))cached=hit;
  }catch{}
  if(name!=="index.html"&&cached)return cached;
  try{
    const res=await fetch(req);
    if(cached&&res.status>=500)return cached;
    // Keep navigation on the verified release while the replacement downloads or waits.
    if(cached&&res.status===200&&!await valid(name,res.clone()))return cached;
    return res;
  }catch(err){if(cached)return cached;throw err;}
}
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET")return;
  const u=new URL(req.url),nav=req.mode==="navigate";
  if(!nav&&(u.search||req.cache==="no-store"))return;
  u.search="";u.hash="";
  const name=u.href===ROOT?"index.html":names.find(n=>url(n)===u.href);
  if(!name||nav!==(name==="index.html"))return;
  e.respondWith(serve(req,name));
});
