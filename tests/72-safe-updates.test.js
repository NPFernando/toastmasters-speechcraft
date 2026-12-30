const T=require("./lib"),http=require("node:http"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
module.exports=async browser=>{
 const read=file=>fs.readFileSync(path.join(T.ROOT,file));
 const script=read("sw.js").toString(),release=JSON.parse(script.match(/const RELEASE = (.*);/)[1]);
 const before=release.shell;
 release.shell="abcd"+before;release.revision+="next";
 const html=read("index.html").toString().replace('const offlineShell="'+before+'"','const offlineShell="'+release.shell+'"');
 release.files["index.html"]=crypto.createHash("sha256").update(html).digest("hex");
 const next=script.replace(/const RELEASE = .*;/,"const RELEASE = "+JSON.stringify(release)+";");
 let upgrade=false;
 const server=http.createServer((req,res)=>{
   const f=req.url.split("?")[0].slice(1)||"index.html";
   if(f!=="sw.js"&&!Object.hasOwn(release.files,f)){res.writeHead(404);return res.end();}
   res.setHeader("Cache-Control","no-store");
   res.setHeader("Content-Type",f==="sw.js"?"text/javascript":f==="index.html"?"text/html; charset=utf-8":f.endsWith("png")?"image/png":"application/manifest+json");
   res.end(upgrade&&f==="sw.js"?next:upgrade&&f==="index.html"?html:read(f));
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const ctx=await browser.newContext();
 try{
   const p=await ctx.newPage(),url="http://127.0.0.1:"+server.address().port+"/";
   await p.goto(url);await p.waitForSelector('#offlineEntry[data-state="ready"]');
   await T.solo(p,"Tester",["timer"]);
   await p.click("[data-tab=ps]");await p.fill('#view input[placeholder^="Speaker name"]',"Speaker");await p.click("#qstart");
   await p.waitForSelector("#live .clock");
   const record=()=>p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.v2"]).rows.ps);
   const start=(await record())[0].start;
   upgrade=true;
   await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
   await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting);
   await p.click("#homeBtn");
   await p.click("#offlineEntry");
   await p.waitForFunction(()=>document.querySelector("#updateStatus")?.textContent.includes("held"));
   assert(!await p.isVisible("#updNow"));
   await p.keyboard.press("Escape");
   assert.equal((await record())[0].start,start);
   await p.click("#wSolo2");await p.click('[data-act="livestop"]');await p.click("#homeBtn");
   const saved=await record();assert.equal(saved.length,1);assert(saved[0].end);
   const other=await ctx.newPage();await other.goto(url+"?second");
   assert.equal(await other.evaluate(()=>document.documentElement.innerHTML.match(/const offlineShell="([^"]+)"/)[1]),before);
   await p.click("#offlineEntry");await p.click("#updLater");
   await p.click("#offlineEntry");await p.click("#updNow");
   await p.waitForFunction(()=>document.querySelector("#updateStatus")?.textContent.includes("other tabs"));
   await other.close();
   // A damaged candidate cannot replace the working shell even after an earlier successful check.
   await p.evaluate(async revision=>{
     const cache=await caches.open((await caches.keys()).find(k=>k.endsWith(revision)));
     window.originalIcon=await cache.match("icon-512.png");
     await cache.put("icon-512.png",new Response("partial"));
   },release.revision);
   await p.click("#updNow");
   await p.waitForFunction(()=>document.querySelector("#updateStatus")?.textContent.includes("Could not confirm"));
   assert.deepEqual(await record(),saved);
   await p.evaluate(async revision=>{
     const cache=await caches.open((await caches.keys()).find(k=>k.endsWith(revision)));
     await cache.put("icon-512.png",window.originalIcon);
   },release.revision);
   await p.click("#offlineRetry");await p.waitForSelector("#updNow");
   server.close();server.closeAllConnections();
   await p.click("#updNow");
   await p.waitForFunction(shell=>document.documentElement.innerHTML.includes('const offlineShell="'+shell+'"'),release.shell,{timeout:15000});
   assert.deepEqual(await record(),saved);
 }finally{await ctx.close();if(server.listening){server.close();server.closeAllConnections();}}
};
