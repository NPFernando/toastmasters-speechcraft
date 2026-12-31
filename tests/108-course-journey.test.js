const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const c=await T.device(b,{url:T.FILE,phone:true});
 const read=async()=>JSON.parse(await T.stored(c));
 await c.click("#showHost");
 await c.check("[name=startType][value=speechcraft]");
 await c.selectOption("#courseSize","4");await c.click("#hostSolo");
 await T.pickWho(c,"Lead",["coord"]);await T.setCoordPin(c);
 await T.addMembers(c,["Lee","TM Casey"]);
 const first=await read(),mentor=first.members.list.find(m=>m.name==="TM Casey").id;
 const box=c.locator("fieldset[data-plan]").filter({hasText:"Lee"}).first();
 for(let i=1;i<=4;i++){
   await T.coTab(c,"people");
   if(i===1){
     await box.locator("select").selectOption(mentor);
     await box.locator("[data-plan-field=goal]").fill("Confident openings");
     await box.locator("[data-plan-field=done]").check();
   }
   const details=box.locator("details");
   if(!await details.evaluate(n=>n.open))await details.locator("summary").click();
   const activity=n=>box.locator("[data-activity='"+n+"']");
   if(i>1)assert(await activity(i-1).isChecked());
   if(i<4)assert(await activity(i+1).isDisabled());
   await activity(i).check();
   assert.match(await box.innerText(),new RegExp(i+" of 4 completed"));
   if(i===4)assert.match(await box.innerText(),/Ready for graduation review/);
   await T.coTab(c,"after");
   await c.click("[data-close-guide=next]");await T.acceptDecision(c,"Prepare next meeting");
   await T.eventually(async()=>(await read()).meta.week===(i===4?"Graduation":"Session "+(i+1)+" of 4"),"course advancement");
 }
 await T.coTab(c,"people");
 assert.match(await box.innerText(),/Ready for graduation review/);
 await box.locator("[data-plan-field=goal]").fill("New goal");
 assert.match(await box.innerText(),/confirm the goal/);
 assert.notEqual((await read()).mid,first.mid);
 T.noErrors(c);
};