const T=require("./lib");
module.exports=async browser=>{
 const p=await T.device(browser,{firstMeeting:true});
 await T.solo(p,"Local member",["timer"]);
 await p.click("[data-tab=ps]");await p.fill("#qname","Offline draft");
 await p.click("#homeBtn");
 const saved=await T.stored(p);
 const host=async()=>{
   if(!await p.isVisible("#wHost"))await p.click("#showHost");
   await p.click("#wHost");await p.waitForSelector("#rulesAccept");
   T.assert.equal(await p.isVisible("#wbox .code"),false);
 };
 await host();await p.click("#rulesDecline");
 await p.waitForSelector("#rulesAccept",{state:"detached"});
 T.assert.equal(await T.stored(p),saved);
 T.assert.equal(await p.evaluate(()=>localStorage.getItem("speakingClub.rules")),null);
 await p.click("#wSolo2");T.assert.equal(await p.inputValue("#qname"),"Offline draft");
 await p.click("#homeBtn");await host();await p.click("#rulesAccept");
 await p.waitForSelector("#wbox .code");
 T.assert.equal(await p.evaluate(()=>localStorage.getItem("speakingClub.rules")),"1");
 const code=(await p.innerText("#wbox .code")).trim();
 const guest=await T.device(browser,{firstMeeting:true,phone:true,url:T.URL+"#join="+code+"&guest=1"});
 await guest.waitForSelector("#rulesAccept");
 await guest.keyboard.press("Escape");
 await guest.waitForSelector("#wSolo");
 T.assert.equal(await guest.evaluate(()=>localStorage.getItem("speakingClub.rules")),null);
 T.noErrors(p,guest);
};
