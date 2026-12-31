const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async browser=>{
 const p=await T.device(browser,{phone:true,url:T.SITE});
 p.setDefaultTimeout(6000);
 await p.setViewportSize({width:320,height:640});
 const saved=await T.stored(p);
 const paste=raw=>p.evaluate(raw=>{
   const event=new Event("paste",{bubbles:true,cancelable:true});
   Object.defineProperty(event,"clipboardData",{value:{getData:()=>raw}});
   document.querySelector("#wCode").dispatchEvent(event);
   return event.defaultPrevented;
 },raw);
 await p.fill("#wCode","BAD");
 await p.click("#wJoin");
 assert.equal(await p.getAttribute("#wCode","aria-invalid"),"true");
 const base="https://npfernando.github.io/toastmasters-speechcraft/";
 assert(await paste(base+"#join=ABC-123"));
 assert.equal(await p.inputValue("#wCode"),"ABC-123");
 assert.equal(await p.getAttribute("#wCode","aria-invalid"),null);
 for(const bad of ["https://example.org/#join=DEF-123",base+"?as=practice#join=DEF-123"]){
   assert(await paste(bad));
   assert.equal(await p.inputValue("#wCode"),"ABC-123");
 }
 await p.click("#showHost");
 await p.check("[name=startType][value=speechcraft]");
 await p.check("[name=startFormat][value=Hybrid]");
 assert.match(await p.innerText("#hostReview"),/Speaking course session \/ Hybrid/i);
 await p.click("#backJoin");
 assert.equal(await T.stored(p),saved);
 await p.click("#wSolo");await p.fill("#wName","Sample");
 await p.fill("#roleSearch","timer");
 await p.click("#guestRole");
 assert.equal(await p.getAttribute("[data-wrole=member]","aria-pressed"),"true");
 assert.equal(await p.evaluate(()=>document.activeElement.id),"wNext");
 await p.click("#wNext");
 await p.waitForSelector("#roleTasks .taskNext");
 assert.match(await p.innerText(".taskNext"),/attendance/i);
 T.noErrors(p);
};
