const T=require("./lib"),assert=require("node:assert/strict");
const mesh=require("./38-host-replacement.test");
module.exports=async browser=>{
 const p=await T.device(browser,{phone:true,url:T.FILE});
 await p.setViewportSize({width:320,height:650});
 await T.solo(p,"Lead",["coord"]);
 assert.equal(await p.locator(".readiness").count(),0);
 await T.setCoordPin(p);
 const state=await T.stored(p);
 for(const group of ["roles","speeches","people"])await p.click("#ready-"+group+" summary");
 assert.equal(await p.innerText("#ready-people b"),"Unknown");
 assert.equal(await T.stored(p),state);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.click("[data-ready-field=timer]");
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.rp),"timer");
 await T.setRole(p,"timer","Sample");
 await T.eventually(async()=>!await p.locator("[data-ready-field=timer]").count(),"timer assigned");
 await p.click("[data-ready-field=ktopic]");
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.keynote),"ktopic");
 await p.fill("[data-keynote=ktopic]","A test topic");
 await p.press("[data-keynote=ktopic]","Tab");
 await T.eventually(async()=>!await p.locator("[data-ready-field=ktopic]").count(),"topic filled");
 T.noErrors(p);
 await mesh(browser,false,async({host,timer,speaker,faults,pages,mid})=>{
   assert.equal(await speaker.locator(".readiness").count(),0);
   await host.click("#ready-people summary");
   await host.click("#ready-speeches summary");
   const count=()=>host.innerText("#ready-people b");
   await T.eventually(async()=>await count()==="0"&&(await host.innerText("#ready-speeches")).includes("Taylor"),"connected speaker needs title",25000);
   await speaker.fill("[data-sp=title]","My first talk");
   await speaker.press("[data-sp=title]","Tab");
   await T.eventually(async()=>!(await host.innerText("#ready-speeches")).includes("Taylor"),"title synced",25000);
   const draft=host.locator("[data-rp=gram]");
   await draft.fill("Unsaved guest");
   faults.offline=1;
   await T.eventually(async()=>await count()==="1"&&(await host.innerText("#ready-people")).includes("Backup"),"one participant disconnected",50000);
   assert.equal(await host.locator("[data-ready-field=timer]").count(),0);
   delete faults.offline;
   await T.eventually(async()=>await count()==="0","participant reconnected",35000);
   assert.equal(await draft.inputValue(),"Unsaved guest");
   assert(await draft.evaluate(el=>el===document.activeElement));
   assert.notEqual(JSON.parse(await T.stored(host)).agenda.assign.gram,"Unsaved guest");
   await draft.press("Tab");
   await T.eventually(async()=>(await Promise.all(pages.map(T.stored))).every(raw=>
     JSON.parse(raw).agenda.assign.gram==="Unsaved guest"),"assignment committed once after reconnect",25000);
   for(const page of pages){
     const s=JSON.parse(await T.stored(page));
     assert.equal(s.mid,mid);
     assert.equal(s.crew.filter(x=>x.kind==="person").length,3);
     assert.equal(s.speeches.filter(x=>x.title==="My first talk").length,1);
   }
   T.noErrors(host,timer,speaker);
 });
};
