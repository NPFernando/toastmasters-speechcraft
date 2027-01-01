/* Only the verified application shell belongs here. Meeting data lives elsewhere. */
const RELEASE = {"version":"3.33.0 · Speaking Club Companion","revision":"d220bd6e151b0411ec8b","shell":"a191d22c416c0689a11f","files":{"index.html":"87ba447a23e9a1521e98c5e7ac4c01d56dddede2fc6b819a9ee6138a3844ee26","manifest.webmanifest":"ac0d8826d5920f9dc7ba88cd794a325cdd68c4bb8176fac2997bdc12c054a72f","icon-192.png":"67750a0ae9ccc5eef6903f2b59d8746100d323661f1cc1fb103bb6f736ecc9b6","icon-512.png":"5f51c3279105ee8e1f10965130880ab8195b6955c123dfd906369cee9b7b7bfd","icon-maskable-512.png":"93ab533cd67a3ec8d28c1bdfb9eb1f3d5bb122ad045bbfd9608c4a3c456cc50f","apple-touch-icon.png":"60a6c5a4a622a3c44192106ccf641f9ddd1a72b4d24c1747f5902237de5b1978"}};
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
// This redundant copy contains only static, build-pinned files. Never copy meeting storage.
const RESCUE_PREFIX="speechcraft-rescue-"+ROOT+"-";
const RESCUE=RESCUE_PREFIX+RELEASE.revision;
async function checkedFile(cache,name){
  try{
    const hit=await cache.match(url(name));
    if(await valid(name,hit?.clone()))return hit;
  }catch{}
}
let recovering;
function recoverLaunch(){
  if(!recovering)recovering=restoreFiles().finally(()=>{recovering=null;});
  return recovering;
}
async function restoreFiles(){
  const primary=await caches.open(CACHE), reserve=await caches.open(RESCUE);
  for(const name of names){
    const main=await checkedFile(primary,name);
    const spare=await checkedFile(reserve,name);
    if(!main&&!spare)return false;
    if(!main)await primary.put(url(name),spare);
    if(!spare)await reserve.put(url(name),main);
  }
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
  const reserve=await caches.open(RESCUE);
  for(let i=0;i<names.length;i++)await reserve.put(url(names[i]),files[i].clone());
  if(!await verified(reserve))throw Error("Recovery verification failed");
  for(let i=0;i<names.length;i++)await cache.put(url(names[i]),files[i]);
  if(!await verified(cache))throw Error("Offline verification failed");
}
function repair(){
  if(!repairing)repairing=populate().finally(()=>{repairing=null;});
  return repairing;
}
self.addEventListener("install",e=>e.waitUntil(repair()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  if(!await recoverLaunch()||!await verified(await caches.open(CACHE)))return;
  for(const key of await caches.keys()){
    if(key===CACHE||key===RESCUE)continue;
    if(key.startsWith(RESCUE_PREFIX)){await caches.delete(key);continue;}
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
    if(name==="index.html")await recoverLaunch().catch(()=>false);
    cached=await checkedFile(await caches.open(CACHE),name);
    if(!cached)cached=await checkedFile(await caches.open(RESCUE),name);
  }catch{}
  if(name!=="index.html"&&cached)return cached;
  try{
    const res=await fetch(req);
    if(cached&&res.status>=500)return cached;
    // Keep navigation on the verified release while the replacement downloads or waits.
    if(res.status===200&&!await valid(name,res.clone())){
      if(cached)return cached;
      return new Response("The app files could not be verified. Reconnect and reopen this page. Your saved meetings have not been changed.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
    }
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
