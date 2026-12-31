const T=require("./lib");
module.exports=b=>require("./38-host-replacement.test")(b,false,async({host,timer,speaker,mid,isolate})=>{
  const local=p=>p.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.local"]));
  const id=(await local(speaker)).devId;
  await T.eventually(async()=> (await local(timer)).safetyOrigin?.host===(await local(host)).devId,"accepted host");
  await host.click("#moreBtn");await host.click("#safetyHost");
  await host.locator("[data-host-list] .card").filter({hasText:id.slice(-6).toUpperCase()}).locator("button").click();
  await T.acceptDecision(host,"Remove device");
  await T.eventually(async()=>!(await local(speaker)).conn,"removed");
  await T.sleep(1800);
  T.assert.ok(!(await local(timer)).hostSafety);
  isolate();
  await T.eventually(async()=> (await local(timer)).hostSafety?.blocked.includes(id),"removal inherited",18000);
  T.assert.equal((await local(timer)).hostSafety.mid,mid);
  T.assert.ok(!(await T.stored(timer)).includes("hostSafety"));
  T.noErrors(host,timer,speaker);
});
