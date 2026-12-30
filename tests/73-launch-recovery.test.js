const T=require("./lib"),assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
module.exports=async browser=>{
 const script=fs.readFileSync(path.join(T.ROOT,"sw.js"),"utf8");
 const manifest=JSON.parse(script.match(/const RELEASE = (.*);/)[1]);
 const server=http.createServer((req,res)=>{
   const f=req.url.split("?")[0].slice(1)||"index.html";
   if(f!=="sw.js"&&!Object.hasOwn(manifest.files,f)){res.writeHead(404);return res.end();}
   res.setHeader("Content-Type",f==="sw.js"?"text/javascript":f==="index.html"?"text/html; charset=utf-8":f.endsWith("png")?"image/png":"application/manifest+json");
   res.setHeader("Cache-Control","no-store");
   res.end(fs.readFileSync(path.join(T.ROOT,f)));
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const ctx=await browser.newContext();
 try{
   const p=await ctx.newPage(),url="http://127.0.0.1:"+server.address().port+"/";
   await p.goto(url);await p.waitForSelector('#offlineEntry[data-state="ready"]');
   await T.solo(p,"Tester",["timer"]);
   await p.click("[data-tab=ps]");await p.fill("#qname","Preserved speaker");await p.click("#qstart");
   await p.waitForSelector("#live .clock");
   const saved=await T.stored(p);
   await p.evaluate(async()=>{
     const keys=await caches.keys();
     const primary=await caches.open(keys.find(k=>k.startsWith("speechcraft-v40-")));
     const spare=await caches.open(keys.find(k=>k.startsWith("speechcraft-rescue-")));
     await primary.put("index.html",new Response("<html>partial"));
     await primary.delete("icon-192.png");
     await spare.delete("icon-512.png");
     await (await caches.open("unrelated")).put("sample",new Response("keep"));
   });
   server.close();server.closeAllConnections();
   await p.reload();await p.waitForSelector("#live .clock");
   assert.equal(await T.stored(p),saved);
   const verify=()=>p.evaluate(async files=>{
     const cachesHere=(await caches.keys()).filter(k=>k.startsWith("speechcraft-"));
     for(const key of cachesHere){
       const cache=await caches.open(key);
       for(const [name,hash] of Object.entries(files)){
         const bytes=await (await cache.match(name)).arrayBuffer();
         const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
         if(actual!==hash)return false;
       }
     }
     return cachesHere.length===2&&(await (await caches.match("sample")).text())==="keep";
   },manifest.files);
   assert(await verify());
   await p.evaluate(async()=>{for(const k of await caches.keys())if(k.startsWith("speechcraft-v40-"))await caches.delete(k);});
   await p.reload();await p.waitForSelector("#live .clock");assert(await verify());
   assert.equal(await T.stored(p),saved);
 }finally{await ctx.close();if(server.listening){server.close();server.closeAllConnections();}}
};
