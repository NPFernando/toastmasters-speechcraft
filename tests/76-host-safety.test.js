const T=require("./lib");
module.exports=async browser=>{
  const host=await T.device(browser,{url:T.SITE}),timer=await T.device(browser,{url:T.SITE}),guest=await T.device(browser,{url:T.SITE});
  const code=await T.host(host,"Host",["coord"]);
  await T.setCoordPin(host);
  await T.join(timer,code,"Alex",["timer"]);
  await T.join(guest,code,"Alex",["speaker"]);
  const local=p=>p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.local"]));
  const state=async p=>JSON.parse(await T.stored(p));
  const open=async p=>{
    await p.click("#moreBtn");await p.click("#safetyHost");
    await p.waitForSelector("[data-host-list]");
  };
  await T.eventually(async()=>/3 online/.test(await host.innerText("#connTxt")),"all devices joined");
  await T.eventually(async()=>(await state(host)).crew.filter(x=>x.kind==="person").length===3,"crew saved");
  await open(timer);
  T.assert.equal(await timer.locator("[data-host-list] button").count(),0);
  await timer.keyboard.press("Escape");
  const id=(await local(guest)).devId,mid=(await state(host)).mid;
  await T.eventually(async()=>(await local(guest)).safetyOrigin?.host===(await local(host)).devId,"guest recognises hosting device");
  await open(host);
  const remove=host.locator("[data-host-list] .card").filter({hasText:id.slice(-6).toUpperCase()}).locator("button");
  await remove.click();await host.click("dialog.decision [data-cancel]");
  T.assert.equal((await local(host)).hostSafety,undefined);
  await remove.click();await T.acceptDecision(host,"Remove device");
  const notice=guest.getByRole("heading",{name:"Device removed"});
  const removed=async phase=>{
    await T.eventually(async()=>(await local(guest)).conn===null,phase+" must disconnect the removed device",20000);
    await notice.waitFor();
    await T.eventually(async()=>/2 online/.test(await timer.innerText("#connTxt")),phase+" must also leave the Timer peer",20000);
  };
  await removed("Initial removal");
  T.assert.equal((await local(guest)).conn,null);
  T.assert.deepEqual((await local(host)).hostSafety,{mid,blocked:[id]});
  T.assert.equal((await state(guest)).mid,mid);
  T.assert.equal((await state(host)).crew.filter(x=>x.kind==="person").length,3);
  T.assert.ok(!(await T.stored(host)).includes('"hostSafety"'));
  T.assert.equal((await local(timer)).conn.mode,"join");
  // Re-opening the invitation gives a new transport ID but the same local identity.
  const rejoin=async()=>{
    await guest.locator("dialog[open]").getByRole("button",{name:"Close",exact:true}).click();
    await notice.waitFor({state:"detached"});
    await guest.goto("about:blank");
    await guest.goto(T.SITE+"#join="+code);
    T.assert.equal((await local(guest)).devId,id,"Device identity persists across invite navigation");
    T.assert.equal((await local(guest)).safetyOrigin?.mid,mid,"Saved host association persists");
  };
  await rejoin();
  await removed("Rejoining while blocked");
  T.assert.equal((await local(guest)).conn,null);
  await host.locator("[data-host-list] button").filter({hasText:"Allow again"}).click();
  await T.acceptDecision(host,"Allow again");
  await rejoin();
  await T.eventually(async()=>/3 online/.test(await host.innerText("#connTxt")),"allowed device rejoins",20000);
  T.assert.equal((await local(guest)).devId,id);
  T.assert.equal((await state(host)).crew.filter(x=>x.kind==="person").length,3);
  T.noErrors(host,timer,guest);
};
