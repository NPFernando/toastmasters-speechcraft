const T=require("./lib");
module.exports=async browser=>{
  const host=await T.device(browser),code=await T.host(host,"Coordinator",["coord"]);
  await T.setCoordPin(host);await T.addMembers(host,["Speaker","Reviewer"]);
  for(const [role,name] of [["speakers","Speaker"],["sevals","Reviewer"]]){
    await host.fill("[data-rpadd-in="+role+"]",name);
    await host.click("[data-rpadd="+role+"]");
  }
  await host.selectOption('[data-assign="Speaker"]',"Reviewer");
  const speaker=await T.device(browser,{phone:true}),reviewer=await T.device(browser);
  await T.join(speaker,code,"Speaker",["speaker"]);
  await speaker.fill("#fbPin1","753159");await speaker.fill("#fbPin2","753159");
  await speaker.click("#fbCreate");await speaker.waitForSelector("#cardOpen");
  await T.join(reviewer,code,"Reviewer",["seval"]);
  await reviewer.click('[data-evsel="Speaker"]');
  await reviewer.fill("[data-evf=c1]","Synthetic opening");
  await reviewer.click("#evSubmit");
  const count=n=>T.eventually(async()=>(await speaker.innerText("#view")).includes(n+" submitted evaluation"),"visible evaluations "+n);
  await count(1);
  const read=async()=>JSON.parse(await T.stored(speaker));
  const before=await read();
  T.assert.equal(before.evals[0].authorId,before.crew.find(p=>p.kind==="person"&&p.name==="Reviewer").id);
  async function change(label){
    await speaker.click('[data-nav="more"]');await speaker.click("#safetyBlock");
    await speaker.getByRole("button",{name:new RegExp("^"+label+" Reviewer")}).click();
    await speaker.keyboard.press("Escape");
    await speaker.waitForSelector("#blockList",{state:"detached"});
  }
  await change("Block");await count(0);
  T.assert.deepEqual((await read()).evals,before.evals);
  T.assert.ok(!(await T.stored(speaker)).includes("feedbackBlocks"));
  await change("Unblock");await count(1);
  await speaker.click("#cardOpen");
  await T.eventually(async()=>(await speaker.innerText("#report")).includes("Synthetic opening"),"unblocked feedback survives");
  T.noErrors(host,speaker,reviewer);
};
