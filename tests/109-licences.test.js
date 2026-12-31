const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async browser=>{
  const p=await T.device(browser,{url:T.FILE,phone:true});
  await p.setViewportSize({width:320,height:680});
  await p.context().setOffline(true);
  await p.click("#entryMenu");await p.click("#entryLegal");
  const info=p.locator("dialog[open] .legalInfo");
  await info.waitFor();
  const texts=await info.locator("pre").allTextContents();
  assert.equal(texts.length,5);
  assert.match(texts[0],/advertising/);
  assert.match(texts[0],/Sell, rent/);
  assert.match(texts[3],/NPFernando and contributors/);
  for(const term of ["Dan Motzenbecker","Kazuhiko Arase","Paul Miller","Apache License","Nathan Rajlich","QOS.ch"])assert(texts[4].includes(term),term);
  for(const toggle of await info.locator("summary").all()){
    await toggle.click();
    assert(await info.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  await p.keyboard.press("Escape");await p.waitForSelector("dialog[open]",{state:"detached"});
  await T.solo(p,"Casey",["speaker"]);
  await p.fill("[data-sp=title]","An evening walk");await p.press("[data-sp=title]","Tab");
  const before=JSON.parse(await T.stored(p));
  await p.click("[data-nav=more]");await p.click("#aboutBtn");
  await p.click("#aboutBox > details > summary");
  assert.deepEqual(await p.locator("#aboutBox pre").allTextContents(),texts);
  await p.click("#aboutClose");
  const after=JSON.parse(await T.stored(p));
  assert.equal(before.mid,after.mid);assert.deepEqual(before.speeches,after.speeches);
  assert.equal(after.speeches[0].title,"An evening walk");
  T.noErrors(p);
};
