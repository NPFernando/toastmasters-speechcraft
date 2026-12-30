const T=require("./lib");
module.exports=async b=>{
  const c=await T.device(b,{url:T.SITE}), timer=await T.device(b,{url:T.SITE}), backup=await T.device(b,{phone:true,url:T.SITE});
  const code=await T.host(c,"Lead",["coord"]);await T.setCoordPin(c);
  await T.join(timer,code,"Taylor",["timer"]);
  await T.join(backup,code,"Alex",["member"]);
  const read=async p=>JSON.parse(await T.stored(p));
  await T.eventually(async()=>(await read(c)).crew.filter(x=>x.kind==="device").length===3,"device registrations");
  await c.click("#crewPanel summary");
  const cover=c.locator('[data-cover="timer"]');
  await T.eventually(async()=>/Alex/.test(await cover.textContent()),"backup available");
  await cover.selectOption(await cover.evaluate(el=>[...el.options].find(x=>x.text.includes("Alex")).value));
  await timer.click("[data-tab=tt]");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Test speaker");await timer.click("#qstart");
  await T.eventually(async()=>(await read(backup)).rows.tt[0]?.start,"shared clock");
  const start=(await read(timer)).rows.tt[0].start;
  await timer.close();
  await backup.waitForSelector("[data-rtab=timer].on");
  T.assert.equal((await read(backup)).rows.tt[0].start,start);
  await backup.click("[data-act=livestop]");
  await T.eventually(async()=>(await read(c)).rows.tt[0]?.end,"backup finished");
  await T.coTab(c,"after");await c.click("#finStart");
  try{
    await T.eventually(async()=>/2 of 3 devices saved/.test(await c.innerText("#deviceCheck")),"missing Timer",16000);
  }catch(e){
    console.log(await c.innerText("#endCard"));
    for(const k of Object.keys(await read(c)))if(JSON.stringify((await read(c))[k])!==JSON.stringify((await read(backup))[k]))console.log("diff",k);
    throw e;
  }
  T.assert.match(await c.innerText("#deviceCheck"),/Taylor.*Disconnected/);
  await backup.click("[data-findone=timer]");
  await T.eventually(async()=>/Covered by Alex/.test(await c.innerText("#endCard")),"identified backup");
  T.assert.equal((await read(c)).fin.filter(x=>x.role==="timer").length,1);
  const restored=await timer.context().newPage();
  restored.on("dialog",d=>d.accept());
  await restored.goto(T.SITE);
  await T.eventually(async()=>/3 online/.test(await c.innerText("#connTxt")),"Timer reconnects to the meeting",20000);
  try{
    await T.eventually(async()=>/3 of 3 devices saved/.test(await c.innerText("#deviceCheck")),"rejoined Timer confirms identical records",22000);
  }catch(e){
    console.log(await c.innerText("#deviceCheck"));
    const lead=await read(c),returned=await read(restored);
    console.log("Differences",Object.keys(lead).filter(k=>JSON.stringify(lead[k])!==JSON.stringify(returned[k])));
    throw e;
  }
  T.assert.equal((await read(restored)).rows.tt.length,1);
  T.assert.equal((await read(restored)).rows.tt[0].start,start);
  await T.eventually(async()=>!(await backup.isVisible("[data-rtab=timer]")),"cover ended");
  T.noErrors(c,backup);
};