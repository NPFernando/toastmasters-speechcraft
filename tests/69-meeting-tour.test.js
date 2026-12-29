const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.FILE,phone:true});
 await T.solo(p,"Demo",["timer","speaker"]);
 await p.waitForSelector("#tourStart");
 await p.fill("#qname","Not submitted");
 const initial=await T.stored(p);
 const close=()=>p.waitForSelector("#meetingTour",{state:"detached"});
 await p.click("#tourStart");
 await p.waitForSelector("#meetingTour[open]");
 assert.match(await p.innerText("#tourContent"),/Timer/);
 await p.click("#tourNext");
 assert.match(await p.innerText("#tourContent"),/2 of 3/);
 await p.click("#tourBack");
 await p.selectOption("#tourRole","speaker");
 assert.match(await p.innerText("#tourContent"),/Prepare your speech/);
 await p.keyboard.press("Escape");await close();
 assert(await p.isVisible("#tourStart"));
 await p.click("#tourSkip");assert(!await p.isVisible("#tourOffer"));
 await p.reload();await p.waitForSelector("#qname");
 assert(!await p.isVisible("#tourStart"));
 assert.equal(await p.inputValue("#qname"),"Not submitted");
 await p.click("[data-nav=more]");await p.click("#tourReplay");
 await p.waitForSelector("#meetingTour[open]");
 for(const [width,height] of [[320,568],[844,390],[820,1024],[1280,800]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(270);
   assert(await p.locator("#meetingTour").evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.offsetHeight<=innerHeight+1),String(width));
 }
 await p.click("#tourNext");await p.click("#tourNext");await p.click("#tourNext");await close();
 assert.equal(await p.inputValue("#qname"),"Not submitted");
 assert.equal(await T.stored(p),initial);
 T.noErrors(p);
 const q=await T.device(b,{url:T.FILE});
 await q.click("#wSolo");await q.fill("#wName","Tour tester");
 const roles=await q.locator("[data-wrole]").evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.wrole))]);
 assert.equal(roles.length,15);
 await T.pickWho(q,null,roles);
 await q.click("#tourStart");
 const preview=q.locator("#tourRole");
 assert.equal(await preview.locator("option").count(),roles.length);
 for(const role of roles){
   await preview.selectOption(role);
   for(let i=1;i<=3;i++){
     const content=await q.innerText("#tourContent");
     assert(content.includes(i+" of 3")&&!/undefined|null/.test(content),role+" step "+i);
     if(i<3)await q.click("#tourNext");
   }
 }
 await q.click("#tourLeave");await q.waitForSelector("#meetingTour",{state:"detached"});
 assert(!await q.isVisible("#tourOffer"));
 T.noErrors(q);
};
