const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.FILE,phone:true});
 await p.setViewportSize({width:320,height:700});
 await p.click("#entryMenu");await p.selectOption("dialog [data-text-size]","extra");
 await p.keyboard.press("Escape");await p.waitForSelector("dialog",{state:"detached"});
 const targets=async selector=>{
   const bad=await p.locator(selector).evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length&&(n.offsetWidth<44||n.offsetHeight<44)).map(n=>n.id||n.className));
   assert.deepEqual(bad,[]);
 };
 await targets("#wCode,#wJoin,#scanInvite,#wifiFind");
 await T.solo(p,"Keyboard tester",["timer"]);
 const jump=async(id,destination)=>{
   await p.focus(id);await p.keyboard.press("Enter");
   await p.waitForFunction(id=>document.activeElement.id===id,destination,{timeout:2200});
 };
 assert(!await p.isVisible("#jumpTimer"));
 await jump("#jumpView","view");
 assert(await p.getByRole("main",{name:/My role.*Timer/}).isVisible());
 assert(await p.getByRole("navigation",{name:"Timing categories"}).isVisible());
 await p.click("[data-tab=ps]");
 assert.equal(await p.getAttribute("[data-tab=ps]","aria-pressed"),"true");
 await p.fill("#qname","Sample speaker");await p.click("#qstart");
 await p.waitForSelector("[data-act=livepause]");
 await jump("#jumpTimer","live");
 const clock=p.getByRole("timer",{name:"Elapsed time"});
 assert(await clock.isVisible());
 assert.equal(await clock.getAttribute("aria-live"),"off");
 await p.keyboard.press("Tab");
 assert(await p.evaluate(()=>document.activeElement.matches(".livename")));
 await p.keyboard.press("Tab");await p.keyboard.press("Enter");
 await p.waitForSelector('[data-act=livepause]:has-text("Resume")');
 await jump("[data-nav=now]","view");
 assert(await p.getByRole("main",{name:"Now",exact:true}).isVisible());
 for(const [width,height] of [[320,700],[390,844],[844,390],[768,1024],[1280,800]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(200);
   const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth,parseFloat(getComputedStyle(document.querySelector("#bnav button")).fontSize)]);
   assert(sizes[0]<=width+1&&sizes[1]>=14,width+" "+sizes);
   await targets("#bnav button,#handoverTarget,#handoverRecipient,#live button,.livename");
 }
 await jump("[data-nav=agenda]","view");
 assert(await p.getByRole("main",{name:"Agenda",exact:true}).isVisible());
 assert.equal(await p.inputValue(".livename"),"Sample speaker");
 T.noErrors(p);
};
