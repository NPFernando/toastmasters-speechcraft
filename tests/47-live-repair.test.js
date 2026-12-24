const T=require("./lib");
module.exports=browser=>require("./38-host-replacement.test")(browser,false,async ({host,timer,speaker,pages,mid,faults})=>{
  const status=async()=>host.innerText("#liveCopies",{timeout:1000});
  const matched=()=>T.eventually(async()=>/3 of 3 saved and matching/.test(await status()),"all three saved",30000);
  const copies=()=>Promise.all(pages.map(async p=>JSON.parse(await T.stored(p))));
  try{
    await host.setViewportSize({width:375,height:765});
    await host.click("#connBtn");
    await matched();
    await timer.click("[data-tab=tt]");
    await timer.fill('#view input[placeholder^="Speaker name"]',"Taylor");
    await timer.click("#qstart");
    await T.eventually(async()=>(await copies()).every(s=>s.rows.tt.length===1),"timer started");
    await matched();
    // Drop snapshots in both directions, leaving small receipts and pulses intact.
    Object.assign(faults,{dropFrom:2,dropTo:2,dropped:0});
    await speaker.fill("[data-sp=title]","Missing edit");await speaker.press("[data-sp=title]","Tab");
    await timer.click("[data-act=livestop]");
    await T.eventually(async()=>/Taylor.*Catching up/.test(await status()),"coordinator sees silent loss",17000);
    T.assert.ok(faults.dropped>0);
    T.assert.ok(!(await T.stored(host)).includes("Missing edit"));
    T.assert.ok(!(await copies())[2].rows.tt[0].end);
    T.assert.ok(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    faults.dropFrom=faults.dropTo=null;
    // No new edit, refresh or reconnect to provoke repair.
    await matched();
    const saved=await copies();
    const row=saved[0].rows.tt[0];
    T.assert.ok(row.end);
    for(const s of saved){
      T.assert.equal(s.speeches.filter(x=>x.title==="Missing edit").length,1);
      T.assert.deepEqual(s.rows.tt,[row]);
    }
    // A failed read-back must never count as saved, even if memory matches.
    await speaker.evaluate(()=>{
      const read=Storage.prototype.getItem;
      window.restoreStorage=()=>{Storage.prototype.getItem=read;};
      Storage.prototype.getItem=function(key){return key==="speechcraftMeeting.v2"?null:read.call(this,key);};
    });
    await T.eventually(async()=>/Taylor.*Save failed/.test(await status()),"failed read-back visible",12000);
    await speaker.evaluate(()=>window.restoreStorage());
    await matched();
    faults.offline=2;
    await T.eventually(async()=>/Taylor.*Disconnected/.test(await status()),"speaker disconnected",16000);
    await speaker.fill("[data-sp=title]","Late edit");await speaker.press("[data-sp=title]","Tab");
    faults.offline=null;
    await matched();
    for(const s of await copies()){
      T.assert.equal(s.mid,mid);
      T.assert.equal(s.speeches.filter(x=>x.title==="Late edit").length,1);
      T.assert.deepEqual(s.rows.tt,[row]);
    }
    T.noErrors(...pages);
  }catch(e){console.log(await status().catch(()=>"no live panel"),faults,pages.map(p=>p._errors));throw e;}
});
