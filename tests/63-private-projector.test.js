const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.FILE});
 await p.click("#wSolo");await T.pickWho(p,"Private Member",["timer"]);
 const open=async()=>{await p.click("#moreBtn");await p.click("#privateTimerBtn");await p.waitForSelector("#proj.on .pj-clock");};
 const safe=async()=>{
   assert.doesNotMatch(await p.innerHTML("#proj"),/Private Member|Hidden Speaker|<img|<svg|pj-guest|pj-name|pj-wotd/i);
   assert(!await p.isVisible("#view"));
   assert(await p.evaluate(()=>{const el=document.querySelector("#proj");return el.scrollWidth<=el.clientWidth+1}));
 };
 await open();await safe();assert.match(await p.innerText("#proj"),/Waiting/i);
 await p.click("[data-pjclose]");await p.click("[data-pjstay]");await safe();
 const leave=async()=>{await p.click("[data-pjclose]");await p.click("[data-pjreturn]");await p.waitForSelector("#view");};
 await leave();
 await p.click("[data-tab=ps]");await p.fill('#view input[placeholder^="Speaker name"]',"Hidden Speaker");await p.click("#qstart");
 await open();await p.waitForFunction(()=>document.querySelector("#proj .pj-sig")?.textContent==="Speaking");
 const clock=await p.innerText("#proj .pj-clock");
 await T.eventually(async()=>clock!==await p.innerText("#proj .pj-clock"),"private timer advances");
 for(const width of [320,768,1280]){await p.setViewportSize({width,height:640});await safe()}
 await leave();await p.click("[data-act=livepause]");await open();await safe();
 assert.match(await p.innerText("#proj"),/Paused/i);await leave();
 await p.click("#moreBtn");await p.click("#projBtn");await p.waitForSelector("#proj .pj-name");
 assert.match(await p.innerText("#proj"),/Hidden Speaker/i);T.noErrors(p);
};
