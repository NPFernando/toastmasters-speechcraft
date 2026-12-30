const T=require("./lib"),http=require("node:http"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
module.exports=async browser=>{
 let broken=true,mismatch=false,release;
 const held=new Promise(resolve=>release=resolve);
 const files=["index.html","sw.js","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
 const server=http.createServer(async(req,res)=>{
   const file=req.url==="/preview.html"?"index.html":req.url.split("?")[0].slice(1)||"index.html";
   if(!files.includes(file)){res.writeHead(404);return res.end();}
   res.setHeader("Content-Type",file==="sw.js"?"text/javascript":file==="index.html"?"text/html; charset=utf-8":file.endsWith("png")?"image/png":"application/manifest+json");
   res.setHeader("Cache-Control","no-store");
   if(broken&&file==="icon-512.png"){await held;return res.end("partial");}
   let data=fs.readFileSync(path.join(T.ROOT,file));
   if(mismatch&&file==="index.html")data=data.toString().replace(/const offlineShell="[a-f0-9]+"/,'const offlineShell="different"');
   res.end(data);
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const ctx=await browser.newContext({viewport:{width:320,height:700}});
 try{
   const p=await ctx.newPage(),url="http://127.0.0.1:"+server.address().port+"/";
   const wait=state=>p.waitForSelector('#offlineEntry[data-state="'+state+'"]',{timeout:25000});
   await p.goto(url);await wait("checking");
   await p.evaluate(()=>localStorage.fixture="keep");
   await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.installing);
   assert.equal(await p.locator("#offlineEntry").getAttribute("data-state"),"checking");
   release();await wait("missing");
   assert(await p.locator("#offlineEntry").evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight));
   await p.click("#offlineEntry");await p.waitForSelector("#offlineStatus");
   await p.waitForFunction(()=>!document.querySelector("#offlineRepair").disabled);
   broken=false;await p.click("#offlineRepair");await wait("ready");
   assert.match(await p.innerText("#offlineStatus"),/Ready to use offline/);
   await p.keyboard.press("Escape");await p.waitForSelector("#offlineStatus",{state:"detached"});
   assert.equal(await p.evaluate(()=>document.activeElement.id),"offlineEntry");
   assert(await p.evaluate(()=>document.querySelector("#welcome").scrollWidth<=innerWidth));
   mismatch=true;await p.reload();await wait("ready");
   await p.goto(url+"preview.html");await wait("stale");
   mismatch=false;await p.reload();await wait("ready");
   // Stop the origin entirely. Some WebKit ports bypass workers for setOffline.
   server.close();server.closeAllConnections();
   await p.goto(url+"index.html");await wait("ready");
   assert.equal(await p.evaluate(()=>localStorage.fixture),"keep");
   await T.solo(p,"Offline tester",["timer"]);
   await p.fill("#qname","Existing draft");
   const saved=await T.stored(p);
   await p.click("[data-nav=more]");await p.click("#offlineBtn");
   await p.waitForFunction(()=>document.querySelector("#offlineStatus")?.textContent.includes("Ready to use offline"));
   await p.keyboard.press("Escape");await p.waitForSelector("#offlineStatus",{state:"detached"});
   assert.equal(await T.stored(p),saved);assert.equal(await p.inputValue("#qname"),"Existing draft");
 }finally{release();await ctx.close();if(server.listening){server.close();server.closeAllConnections();}}
};
