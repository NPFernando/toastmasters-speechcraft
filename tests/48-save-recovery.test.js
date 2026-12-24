const T=require("./lib");
module.exports=browser=>require("./38-host-replacement.test")(browser,false,async({host,timer,speaker,pages,mid,faults})=>{
  const status=()=>host.innerText("#liveCopies",{timeout:1000});
  const matched=()=>T.eventually(async()=>/3 of 3 saved and matching/.test(await status()),"all three confirmed",30000);
  const title=async text=>{
    await speaker.fill("[data-sp=title]",text);
    await speaker.press("[data-sp=title]","Tab");
  };
  await host.click("#connBtn");await matched();
  await timer.click("[data-tab=tt]");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Taylor");
  await timer.click("#qstart");
  await T.eventually(async()=>JSON.parse(await T.stored(speaker)).rows.tt.length===1,"running speech");
  await matched();
  faults.offline=2;
  await speaker.setViewportSize({width:375,height:765});
  await speaker.evaluate(()=>{
    const write=Storage.prototype.setItem;
    window.failing=true;window.attempts=0;
    Storage.prototype.setItem=function(k,v){
      if(window.failing&&k==="speechcraftMeeting.v2"){
        window.attempts++;
        throw new DOMException("Storage full","QuotaExceededError");
      }
      return write.call(this,k,v);
    };
  });
  await title("First draft");
  await title("Final offline title");
  await speaker.waitForSelector("#storageAlarm");
  T.assert.match(await speaker.innerText("#storageAlarm"),/retry automatically/);
  T.assert.ok(await speaker.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await timer.click("[data-act=livestop]");
  await T.eventually(async()=>/Taylor.*Disconnected/.test(await status()),"speaker disconnected",18000);
  faults.offline=null;
  await T.eventually(async()=>/Taylor.*Save failed/.test(await status())&&
    (await T.stored(host)).includes("Final offline title"),"edits synced but not saved locally",30000);
  T.assert.ok(!(await T.stored(speaker)).includes("Final offline title"));
  const attempts=await speaker.evaluate(()=>{window.failing=false;return window.attempts;});
  // No edits, manual retry or navigation to trigger the write.
  await speaker.waitForSelector("#storageAlarm",{state:"detached",timeout:40000});
  T.assert.ok(attempts>=2);
  await matched();
  const records=await Promise.all(pages.map(async p=>JSON.parse(await T.stored(p))));
  for(const s of records){
    T.assert.equal(s.mid,mid);
    T.assert.equal(s.speeches.filter(x=>x.title==="Final offline title").length,1);
    T.assert.equal(s.rows.tt.length,1);
    T.assert.ok(s.rows.tt[0].end);
    T.assert.deepEqual(s.rows.tt,records[0].rows.tt);
  }
  T.noErrors(...pages);
});
