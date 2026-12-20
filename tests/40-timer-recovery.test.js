const T = require("./lib");
module.exports = async browser => {
  const coord = await T.device(browser);
  const code = await T.host(coord,"Casey",["coord"]);
  await T.setCoordPin(coord);
  const timer = await T.device(browser), speaker = await T.device(browser,{phone:true});
  await T.join(timer,code,"Taylor",["timer"]);
  await T.join(speaker,code,"Sam",["speaker"]);
  await timer.click("[data-tab=tt]");
  async function start(name){
    await timer.fill('#view input[placeholder^="Speaker name"]',name);
    await timer.click("#qstart");
    await coord.waitForSelector('[data-recovery=pause]');
    await speaker.waitForSelector("#nowStrip .nowitem");
  }
  await start("Sam");
  T.assert.equal(await speaker.locator("[data-recovery=pause]").count(),0);
  T.assert.ok(await speaker.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await coord.click("[data-recovery=pause]");
  await T.eventually(async()=>/Paused/i.test(await speaker.innerText("#nowStrip")),"pause");
  await coord.click("[data-recovery=resume]");
  await T.eventually(async()=>!/Paused/i.test(await speaker.innerText("#nowStrip")),"resume");
  await speaker.getByRole("button",{name:"Finish my speech"}).click();
  await T.eventually(async()=>JSON.parse(await T.stored(timer)).rows.tt[0]?.end,"speaker finish");
  await start("Alex");
  await T.eventually(async()=>/Alex/.test(await speaker.innerText("#nowStrip")),"other speaker");
  T.assert.equal(await speaker.locator("[data-recovery]").count(),0);
  await coord.click("[data-recovery=stop]");
  await T.eventually(async()=>JSON.parse(await T.stored(timer)).rows.tt[1]?.end,"override");
  await speaker.click("[data-radd]");
  await speaker.click("[data-wrole=timer]");
  await speaker.click("#wNext");
  await T.eventually(async()=>/3 online/.test(await coord.innerText("#connTxt")),"distinct names");
  for(const p of [coord,timer,speaker]){
    const state=JSON.parse(await T.stored(p));
    T.assert.equal(state.people.timer,"Taylor");
    T.assert.equal(state.rows.tt.length,2);
    T.assert.ok(state.rows.tt.every(r=>r.end));
  }
  T.noErrors(coord,timer,speaker);
};
