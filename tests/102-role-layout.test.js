const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.SITE,phone:true});
 p.setDefaultTimeout(6500);
 const roles=["timer","ah","gram","president","saa","tmod","ttm","rrm","speaker","keynote","member","ge","seval","tteval","coord"];
 await T.solo(p,"Taylor",roles);
 const issues=[];
 for(const r of roles){
   await p.click("[data-rtab="+r+"]");
   if(r==="coord"&&await p.isVisible("#pin1"))await T.setCoordPin(p);
   if(r==="timer"){
     await p.click("[data-tab=ev]");
     await p.click("#qstart");
     await p.waitForSelector(".liveitem");
   }
   for(const width of [320,407,768,1280]){
     await p.setViewportSize({width,height:820});
     const bad=await p.evaluate(timer=>{
       const rect=s=>document.querySelector(s).getBoundingClientRect();
       const errors=[];
       if(document.documentElement.scrollWidth>innerWidth+1)errors.push("page overflow");
       if(!document.querySelector("#view").innerText.trim())errors.push("empty role");
       if(timer){
         const signals=[...document.querySelectorAll(".signals .lim")].map(x=>x.getBoundingClientRect());
         if(signals.length!==3||signals.some(x=>x.top!==signals[0].top||Math.abs(x.width-signals[0].width)>1))errors.push("signals");
         for(const [left,right] of [["#qplan","#qadd"],["[data-act=livepause]","[data-act=livestop]"],[".log [data-act=pause]",".log [data-act=stop]"]]){
           const a=rect(left),b=rect(right);
           if(innerWidth<=640&&(Math.abs(a.top-b.top)>1||a.right>b.left||Math.abs(a.width-b.width)>1))errors.push(left);
         }
       }
       return errors;
     },r==="timer");
     if(bad.length)issues.push([r,width,bad]);
     if(r==="timer"&&width===407&&process.env.SCC_CAPTURE)await p.screenshot({path:"../timer60.png",fullPage:true});
   }
   if(r==="timer")await p.click("[data-act=livestop]");
   await p.setViewportSize({width:390,height:820});
 }
 assert.deepEqual(issues,[]);
};
