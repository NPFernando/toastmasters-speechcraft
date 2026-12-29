const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.FILE});
 const size=(width,height)=>p.setViewportSize({width,height});
 const drag=async(sel,dy)=>{
   await p.waitForTimeout(260);
   const r=await p.locator(sel).boundingBox();
   const x=r.x+r.width/2,y=r.y+12;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:8});await p.mouse.up();
 };
 await size(390,844);
 await p.evaluate(()=>Object.defineProperty(navigator,"mediaDevices",{value:{getUserMedia:async()=>{throw Error("denied")}}}));
 await p.click("#scanInvite");await p.waitForSelector("#scanClose");
 await drag("dialog[open] .dialogHead",28);assert(await p.isVisible("#scanClose"));
 await drag("dialog[open] .dialogHead",100);await p.waitForSelector("#scanClose",{state:"hidden",timeout:1800});
 await p.click("#wSolo");await T.pickWho(p,"Amara",["timer"]);
 await p.click("[data-tab=ps]");await p.fill('#view input[placeholder^="Speaker name"]',"Test Speaker");await p.click("#qstart");
 await p.waitForSelector("[data-act=livepause]");
 // Text must retain its contrast even on the first animated frame.
 await p.emulateMedia({reducedMotion:"no-preference"});
 const opacity=await p.evaluate(()=>{
   document.querySelector("[data-nav=agenda]").click();
   return document.querySelector("#view").getAnimations().flatMap(a=>a.effect.getKeyframes().map(k=>Number(k.opacity??1)));
 });
 assert(opacity.every(o=>o===1),"No fading meeting text");
 await p.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await p.click("[data-nav=now]");
 assert.equal(await p.evaluate(()=>document.querySelector("#view").getAnimations().length),0);
 for(const [width,height,mode] of [[320,568,0],[390,844,0],[540,720,0],[568,320,1],[640,360,1],[768,1024,1],[810,1080,1],[844,390,1],[1024,768,1],[1100,720,2],[1280,800,2],[1440,900,2]]){
   await size(width,height);
   const bounds=await p.evaluate(()=>{
     const nav=bnav.getBoundingClientRect(),v=document.querySelector("#view").getBoundingClientRect();
     return [document.documentElement.scrollWidth,[...bnav.children].filter(c=>c.offsetWidth).length,nav.bottom,nav.right,v.left,nav.top];
   });
   const [scroll,n,bottom,right,left,top]=bounds;
   assert(scroll<=width&&n===(mode===2?3:5)&&bottom<=height+1&&top>=0&&
     (mode===1?right<=left:mode===2||bottom>=height-1),width+" nav "+bounds);
   const trigger=mode===2?"#moreBtn":"[data-nav=more]";
   await p.click(trigger);await p.waitForSelector("#moreMenu.on");
   const r=await p.locator("#moreMenu").boundingBox();
   assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1,width+" menu "+JSON.stringify(r));
   if(width===390)await drag("#moreMenu .morehead",100);else await p.keyboard.press("Escape");
   await p.waitForSelector("#moreMenu",{state:"hidden",timeout:1800});
   assert(await p.locator(trigger).evaluate(el=>el===document.activeElement),"focus "+width);
 }
 await p.click("[data-nav=role]");await p.waitForSelector("[data-act=livepause]");
 assert((await p.innerText("body")).includes("Test Speaker"));await p.close();
};
