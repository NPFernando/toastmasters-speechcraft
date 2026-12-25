const T=require("./lib"), assert=require("node:assert/strict");
module.exports=async browser=>{
 const ctx=await browser.newContext({offline:browser.browserType().name()!=='webkit'});
 const url="https://projector.invalid/";
 await ctx.route("**/*",r=>r.request().isNavigationRequest()?r.fulfill({path:require("path").join(T.ROOT,"index.html"),contentType:"text/html"}):r.abort());
 const p=await ctx.newPage();
 const key="speechcraft.privateTimer.v1";
 await p.goto(url);await p.click("#wSolo");await T.pickWho(p,"Hidden Host",["timer"]);
 await p.click("[data-tab=ps]");await p.fill('#view input[placeholder^="Speaker name"]',"Hidden Speaker");await p.click("#qstart");
 await p.click("#moreBtn");await p.click("#privateTimerBtn");
 await p.waitForSelector("#proj.on .pj-clock");
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),"on");
 await ctx.addInitScript(()=>{
   window.exposed=false;
   new MutationObserver(()=>{
     if(document.getElementById("view")&&!document.body.classList.contains("privateTimer"))window.exposed=true;
   }).observe(document,{childList:true,subtree:true});
 });
 async function protectedView(page){
   await page.waitForSelector("#proj.on .pj-clock",{timeout:6000});
   assert.equal(await page.evaluate(()=>window.exposed),false);
   assert(!await page.isVisible("#view"));
   assert.doesNotMatch(await page.innerHTML("#proj"),/Hidden|<img|<svg|data-pjreturn/);
   assert.match(await page.innerText("#proj"),/Speaking/i);
 }
 await p.click("[data-pjclose]");await p.reload();await protectedView(p);
 await p.close();
 const q=await ctx.newPage();await q.goto(url);await protectedView(q);
 await q.keyboard.press("Escape");await q.click("[data-pjstay]");await protectedView(q);
 await q.click("[data-pjclose]");await q.click("[data-pjreturn]");await q.reload();await q.waitForSelector("#view");
 assert.equal(await q.evaluate(k=>localStorage.getItem(k),key),null);
 assert(!await q.isVisible("#proj"));
 await q.evaluate(()=>{Storage.prototype.setItem=function(){throw Error("unavailable")}});
 await q.click("#moreBtn");await q.click("#privateTimerBtn");
 await q.waitForSelector("#proj [role=alert]");
 assert.match(await q.innerText("#proj"),/storage is unavailable/i);
 await ctx.close();
};
