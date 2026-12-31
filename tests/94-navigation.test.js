const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.SITE,phone:true});
 await p.click("#entryMenu");await p.selectOption("dialog [data-text-size]","extra");
 await p.keyboard.press("Escape");await p.waitForSelector("dialog",{state:"detached"});
 await T.solo(p,"Sam",["timer","gram","keynote"]);
 const current=()=>p.locator("#roles [aria-pressed=true]").getAttribute("data-rtab");
 assert.equal(await current(),"timer");
 await p.click(".roleTools summary");
 for(const [width,height] of [[320,600],[375,667],[390,844],[540,720],[768,1024],[844,390],[1024,768],[1280,720],[1440,900],[1920,1080]]){
   await p.setViewportSize({width,height});
   const bad=await p.evaluate(()=>[...document.querySelectorAll(".rtabs button,[data-rdrop],#bnav button")].filter(n=>{
     const r=n.getBoundingClientRect();
     return r.width&&(r.width<43.9||r.height<43.9||r.left< -1||r.right>innerWidth+1);
   }).map(n=>[n.outerHTML.slice(0,60),n.offsetWidth,n.offsetHeight]));
   assert.deepEqual(bad,[],String(width)+JSON.stringify(bad));
 }
 await p.setViewportSize({width:375,height:700});
 await p.focus("[data-rtab=timer]");await p.keyboard.press("ArrowRight");
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.rtab),"gram");
 assert.equal(await current(),"timer");
 await p.keyboard.press("Enter");
 assert.equal(await current(),"gram");
 assert.equal(await p.evaluate(()=>document.activeElement.id),"view");
 if(!await p.isVisible("[data-rdrop=timer]"))await p.click(".roleTools summary");
 const remove=p.locator("button[data-rdrop=timer]");
 await remove.press("Enter");await p.click("dialog [data-cancel]");
 await p.waitForSelector("dialog",{state:"detached"});
 assert.equal(await remove.count(),1);
 await remove.press("Enter");await p.click("dialog [data-accept]");
 await p.waitForSelector("[data-rtab=timer]",{state:"detached"});
 assert.equal(await current(),"gram");
 await p.focus("#bnav button:visible");await p.keyboard.press("End");
 assert(await p.evaluate(()=>[...document.querySelectorAll("#bnav button:enabled")].filter(x=>x.offsetWidth).pop()===document.activeElement));
};
