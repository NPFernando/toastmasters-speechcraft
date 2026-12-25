const T = require("./lib");
module.exports = async browser => {
  const page = await T.device(browser);
  await T.solo(page,"Keeper",["timer"]);
  await page.click("[data-tab=ps]");
  const rows = async () => JSON.parse(await T.stored(page)).rows.ps;
  async function enter(name,button="#qstart"){
    // Test separate turns outside the intentional 500 ms double-tap guard.
    if(button==="#qstart")await T.sleep(550);
    await page.fill("#qname",name);
    await page.click(button);
  }
  await enter("Jordan, Morgan", "#qplan");
  const queued = await rows();
  await enter("  morgan ");
  const live = await rows();
  T.assert.equal(live.length,2);
  T.assert.equal(live[1].id,queued[1].id);
  T.assert.ok(live[1].start && !live[0].start);
  await enter("Morgan");
  T.assert.deepEqual(await rows(),live);
  await page.click("[data-act=livestop]");
  await enter("Morgan");
  T.assert.equal((await rows()).length,3,"another completed turn stays separate");
  await page.click("[data-act=livestop]");
  await enter("Jordan","#qplan");
  const ambiguous = await rows();
  await enter("Jordan");
  await page.waitForSelector("dialog[open]");
  T.assert.deepEqual(await rows(),ambiguous);
  await page.keyboard.press("Escape");
  await enter("");
  T.assert.ok((await rows())[0].start);
  T.noErrors(page);
};
