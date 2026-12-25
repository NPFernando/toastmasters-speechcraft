const T = require("./lib");
module.exports = async browser => {
  const page = await T.device(browser);
  await T.solo(page,"Sample host",["coord"]);
  await T.setCoordPin(page);
  await T.addMembers(page,["Sample speaker"]);
  await page.click("#homeBtn");
  await page.waitForSelector("#prepareNext");
  const before = await T.stored(page);
  T.assert.ok(before.includes("Sample speaker"));
  for (const dismiss of ["escape","cancel"]) {
    await page.click("#prepareNext");
    await page.waitForSelector("dialog.decision[open]");
    T.assert.ok(await page.locator("[data-cancel]").evaluate(el=>el===document.activeElement));
    if (dismiss==="escape") await page.keyboard.press("Escape");
    else await page.click("[data-cancel]");
    await page.waitForSelector("dialog.decision",{state:"detached"});
    await T.eventually(()=>page.evaluate(()=>document.activeElement.id==="prepareNext"),"return to prepare");
    T.assert.strictEqual(await T.stored(page),before);
  }
  await page.click("#wSolo2");
  await page.waitForSelector("#welcome",{state:"hidden"});
  T.assert.equal(JSON.parse(await T.stored(page)).mid,JSON.parse(before).mid);
  T.noErrors(page);
};
