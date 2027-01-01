const T=require("./lib");
module.exports=browser=>require("./38-host-replacement.test")(browser,false,async({host,timer,speaker})=>{
  const state=async p=>JSON.parse(await T.stored(p));
  await T.eventually(async()=> (await state(host)).crew.filter(x=>x.kind==="device").length>=3,"three registered devices");
  const settings=async()=>{await host.click("#meetingAccess");await host.check("#requireGrant");await host.check("#privateRound");};
  await settings();await host.click("#applyAccess");
  await T.eventually(async()=> (await state(timer)).access.restricted&&(await state(speaker)).access.restricted,"approval required");
  await timer.click("[data-tab=tt]");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Taylor");
  await timer.click("#qstart");
  await timer.waitForSelector("#toastMsg:has-text('approve')");
  T.assert.equal((await state(timer)).rows.tt.length,0);
  await speaker.click('[data-vote-set=open]');
  T.assert.equal((await state(speaker)).vote.state,"closed");
  await settings();
  await host.locator("#accessList fieldset").nth(0).locator("label").filter({hasText:"Backup"}).locator("input").check();
  await host.locator("#accessList fieldset").nth(1).locator("label").filter({hasText:"Taylor"}).locator("input").check();
  await host.click("#applyAccess");
  await T.eventually(async()=> (await state(timer)).access.grants.length===2&&(await state(speaker)).access.grants.length===2,"two grants");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Taylor");
  await timer.click("#qstart");await timer.click("[data-act=livestop]");
  await speaker.click('[data-vote-set=open]');
  await timer.click("#voteBar");
  T.assert.equal(await timer.locator("#voterIdentity").count(),0);
  await timer.locator("#voteBox [data-vcat]").first().click();
  await T.eventually(async()=> (await state(host)).votes.length===1,"ballot reached coordinator");
  T.assert.equal(await timer.locator("#voteBox [data-vcat].active").count(),0);
  await timer.click("#shield36");
  T.assert.equal(await timer.locator("#voteBox [data-vcat].active").count(),1);
  await timer.click("#voteClose");await timer.click("#voteBar");
  T.assert.equal(await timer.locator("#voteBox [data-vcat].active").count(),0);
  const v=(await state(host)).votes[0];
  T.assert.match(v.participantId,/^rnd-[a-f0-9]{32}$/);
  T.assert(!JSON.stringify(v).includes("Backup"));
  await timer.locator("#voteBox [data-vcat]").first().click();
  await T.eventually(async()=>!(await state(host)).votes[0].choice,"vote withdrawn");
  T.assert.equal((await state(host)).votes.length,1);
  T.noErrors(host,timer,speaker);
},{
  extraRoles:{speaker:["ge"]},
  beforeJoin:async(host,timer)=>{
    await host.click("#meetingAccess");await host.check("#pauseEntry");await host.click("#applyAccess");
    const alert=timer.waitForEvent("dialog");
    await timer.click("#wifiFind");await timer.click("[data-nearby]");
    const message=await alert;T.assert.match(message.message(),/declined/);await message.accept();
    T.assert.equal(await host.locator("#wifiAccept").count(),0);
    await host.click("#meetingAccess");await host.uncheck("#pauseEntry");await host.click("#applyAccess");
  }
});
