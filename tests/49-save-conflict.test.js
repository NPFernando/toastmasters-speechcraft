const T=require("./lib");
module.exports=async browser=>{
  const p=await T.device(browser,{phone:true,url:T.SITE});
  await T.solo(p,"Lead",["coord"]);await T.setCoordPin(p);
  const key="speechcraftMeeting.v2";
  const edit=async value=>{
    await p.fill("[data-ag=venue]",value);await p.press("[data-ag=venue]","Tab");
  };
  const venue=async()=>JSON.parse(await T.stored(p)).agenda.venue;
  const before=await venue();
  await p.evaluate(k=>{
    const write=Storage.prototype.setItem;
    window.silent=true;
    Storage.prototype.setItem=function(name,value){
      if(window.silent&&name===k)return;
      return write.call(this,name,value);
    };
  },key);
  await edit("Silent failure");
  await p.waitForSelector("#storageAlarm");
  T.assert.equal(await venue(),before);
  await p.evaluate(()=>window.silent=false);
  await T.eventually(async()=>await venue()==="Silent failure","silent failure recovered",12000);
  await p.evaluate(()=>window.silent=true);
  await edit("Still in memory");
  await p.waitForSelector("#storageAlarm");
  // A second tab in the same isolated browser profile saves independently.
  const other=await p.context().newPage();
  await other.goto(T.SITE);
  await other.evaluate(k=>{
    const state=JSON.parse(localStorage.getItem(k));
    state.agenda.venue="Other tab";
    localStorage.setItem(k,JSON.stringify(state));
  },key);
  // The retry must not run until the independent write is visible to this tab.
  await T.eventually(async()=>await venue()==="Other tab","other tab saved to this origin");
  await p.evaluate(()=>window.silent=false);
  await T.eventually(async()=>/changed elsewhere/.test(await p.evaluate(()=>document.querySelector("#storageAlarm")?.textContent||"")),"other copy protected",12000);
  await p.click("#storageAlarm button:last-child");
  T.assert.equal(await venue(),"Other tab");
  T.assert.equal(await p.inputValue("[data-ag=venue]"),"Still in memory");
  T.noErrors(p);
};
