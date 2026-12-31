const T=require("./lib");
module.exports=async browser=>{
  const c=await T.device(browser,{url:T.SITE}),src=await T.device(browser,{url:T.SITE});
  await T.solo(c,"Lead",["coord"]);await T.setCoordPin(c);
  await T.solo(src,"Course tutor",["coord"]);await T.setCoordPin(src);
  await T.addMembers(src,["SC Ada"]);await T.setRole(src,"timer","SC Ada");
  const key="speechcraftProgress",pass="Synthetic-only-051";
  await src.evaluate(()=>document.querySelector("#privacyBtn").click());
  const dl=src.waitForEvent("download");await src.click("#protectedBackup");
  await src.fill("#filePass",pass);await src.fill("#fileRepeat",pass);
  await src.click("dialog[open] form [type=submit]");
  const path=await (await dl).path();
  await T.coTab(c,"after");await c.click("#progCard summary");
  const original=await T.stored(c);
  const read=()=>c.evaluate(k=>localStorage.getItem(k),key);
  for(const pw of ["wrong-password",null,"cancel-button",pass]){
    await c.setInputFiles("#progFile",path);
    await c.waitForSelector("#filePass");
    if(!pw)await c.keyboard.press("Escape");
    else if(pw==="cancel-button")await c.click('dialog[open] [data-dismiss]');
    else {await c.fill("#filePass",pw);await c.click("dialog[open] form [type=submit]");}
    try{await c.waitForSelector("#progFile:not([disabled])",{state:"attached"});}
    catch(e){throw Error("Import step "+(pw===pass?"valid":pw?"incorrect":"cancel")+", password dialog visible "+await c.isVisible("#filePass")+", input count "+await c.locator("#progFile").count()+", errors "+c._errors.join());}
    if(pw!==pass)T.assert.equal(await read(),null);
  }
  const history=JSON.parse(await read());
  T.assert.equal(Object.keys(history).length,1);
  T.assert.deepEqual(Object.values(history)[0].roles["SC Ada"],["timer"]);
  T.assert.ok(!(await read()).includes(pass));
  T.assert.equal(await T.stored(c),original);
  T.noErrors(src,c);
};
