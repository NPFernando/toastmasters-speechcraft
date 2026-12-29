const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
module.exports=async browser=>{
  let status=200,partial=false;
  const server=http.createServer((req,res)=>{
    const file=req.url.split("?")[0].slice(5)||"index.html";
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Type",file==="sw.js"?"application/javascript":file==="index.html"?"text/html":file.endsWith(".png")?"image/png":"application/manifest+json");
    if(file==="seed")return res.end("Before upgrade");
    if(status!==200||!["sw.js","index.html","manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png"].includes(file)){
      res.writeHead(status===200?404:status);return res.end("Error");
    }
    if(partial&&file==="index.html")return res.end("<html>interrupted");
    res.end(fs.readFileSync(path.join(__dirname,"..",file)));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const ctx=await browser.newContext({viewport:{width:320,height:720}});
  try{
    const p=await ctx.newPage(),url="http://127.0.0.1:"+server.address().port+"/app/";
    await p.addInitScript(()=>{if(!localStorage.fixture)localStorage.fixture="original"});
    await p.goto(url+"seed");
    await p.evaluate(async()=>{
      await caches.open("other-app");
      const old=await caches.open("speechcraft-v39");
      await old.put("./?v=old",new Response("old"));
    });
    await p.goto(url);
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000});
    const key=await p.evaluate(async()=>(await caches.keys()).find(k=>k.startsWith("speechcraft-v40-")));
    assert(key);
    await p.waitForFunction(async()=>!(await caches.keys()).includes("speechcraft-v39"));
    assert((await p.evaluate(()=>caches.keys())).includes("other-app"));
    const size=()=>p.evaluate(async k=>(await (await caches.open(k)).keys()).length,key);
    assert.equal(await size(),6);
    await p.evaluate(async()=>{
      for(let i=0;i<12;i++)await (await fetch("./?v="+i,{cache:"no-store"})).text();
      await fetch("sw.js",{cache:"no-store"});
    });
    assert.equal(await size(),6);
    await p.locator(".familyBar button").first().click();
    await p.locator("dialog button").filter({hasText:"Offline readiness"}).click();
    const check=text=>p.waitForFunction(s=>document.querySelector("#offlineStatus")?.textContent.includes(s),text,{timeout:12000});
    await check("Ready to use offline");
    assert(await p.evaluate(()=>document.querySelector("dialog[open]").scrollWidth<=innerWidth));
    await p.evaluate(async k=>(await caches.open(k)).delete("icon-192.png"),key);
    await p.click("#offlineRetry");await check("missing");
    partial=true;
    await p.click("#offlineRepair");await check("missing");assert.equal(await size(),5);
    const nav=await ctx.newPage();
    await nav.goto(url+"?as=other");await nav.waitForSelector("#wSolo",{state:"attached",timeout:6000});await nav.close();
    partial=false;
    await p.click("#offlineRepair");await check("Ready to use offline");assert.equal(await size(),6);
    assert.equal(await p.evaluate(()=>localStorage.fixture),"original");
    await p.keyboard.press("Escape");
    await p.click("#wSolo");
    await require("./lib").pickWho(p,"Test Timer",["timer"]);
    await p.click("[data-tab=ps]");await p.fill('#view input[placeholder^="Speaker name"]',"QA Speaker");await p.click("#qstart");
    await p.waitForSelector("#live .clock");
    const before=await p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.v2"]).rows.ps[0].start);
    await p.click("[data-nav=more]");await p.click("#offlineBtn");
    await check("Ready to use offline");
    await p.click("#offlineRepair");await check("Ready to use offline");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#offlineStatus",{state:"detached"});
    assert(await p.isVisible("#live .clock"));
    await p.evaluate(async()=>{await fetch("sw.js",{cache:"no-store"});await navigator.serviceWorker.getRegistration().then(r=>r.update())});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.v2"]).rows.ps[0].start),before);
    status=503;await p.goto(url+"?as=practice");await p.waitForSelector("#wSolo",{state:"attached"});
    assert.equal(await p.evaluate(async()=>(await fetch("missing.png")).status),503);
    assert(!await p.evaluate(async()=>!!await caches.match("missing.png")));
    status=404;assert.equal((await p.goto(url)).status(),404);
    server.close();server.closeAllConnections();
    await p.goto(url+"index.html");await p.waitForSelector("#live .clock",{state:"attached",timeout:8000});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.v2"]).rows.ps[0].start),before);
    assert.equal(await p.evaluate(()=>localStorage.fixture),"original");
  }finally{await ctx.close();if(server.listening)server.close();}
};
