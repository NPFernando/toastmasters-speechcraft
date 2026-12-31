const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const pages=await Promise.all([0,1,2].map(i=>T.device(b,{url:T.SITE,phone:i>0})));
 const [c,a,z]=pages,code=await T.host(c,"Coordinator",["coord"]);
 await T.setCoordPin(c);
 const read=async p=>JSON.parse(await T.stored(p));
 for(const p of [a,z])await T.join(p,code,"Alex",["speaker"]);
 await a.fill("[data-sp=title]","Oranges");await a.press("[data-sp=title]","Tab");
 await z.fill("[data-sp=title]","Lemons");await z.press("[data-sp=title]","Tab");
 await T.eventually(async()=> (await Promise.all(pages.map(read))).every(s=>s.speeches.length===2&&new Set(s.speeches.map(x=>x.nameId)).size===2&&s.speeches.every(x=>x.nameId&&x.title)),"two independent speech records");
 const state=await read(c);
 assert.deepEqual(state.speeches.map(s=>s.title).sort(),["Lemons","Oranges"]);
 await z.fill("[data-sp=title]","Limes");await z.press("[data-sp=title]","Tab");
 await T.eventually(async()=> (await read(c)).speeches.some(s=>s.title==="Limes"),"title update");
 assert.equal(await a.inputValue("[data-sp=title]"),"Oranges");
 // A second speaker can edit their display name to exactly match the first.
 await z.locator("#meetingDetails").evaluate(d=>d.open=true);
 await z.fill("#myName","Alex");await z.press("#myName","Tab");
 await z.fill("[data-sp=title]","A different talk");await z.press("[data-sp=title]","Tab");
 await T.eventually(async()=> (await read(c)).speeches.some(s=>s.title==="A different talk"),"renamed speaker");
 const final=await read(c);
 assert.equal(final.speeches.length,2);
 assert.equal(final.speeches.find(s=>s.title==="Oranges").nameId,state.speeches.find(s=>s.title==="Oranges").nameId);
 assert.equal(final.mid,state.mid);
 T.noErrors(...pages);
};
