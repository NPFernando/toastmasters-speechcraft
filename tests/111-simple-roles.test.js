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
   await p.click("[data-simple36]");
   for(const width of [320,768]){
     await p.setViewportSize({width,height:820});
     if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector("[data-simple36]")?.getAttribute("aria-pressed")==="true"&&document.querySelector(".tools36Extras")))issues.push([r,width]);
   }
   await p.click("[data-simple36]");
   assert.equal(await p.locator(".tools36Extras").count(),0);
 }

 await p.click(".preflight36 summary");
 assert.match(await p.innerText(".preflight36"),/Camera/);
 assert.deepEqual(issues,[]);
};
