const T = require("./lib");

module.exports = async browser => {
  const page = await T.device(browser,{phone:true});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>{
    window.requests = 0;
    Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{
      getUserMedia(){window.requests++;return Promise.reject(new DOMException("Denied","NotAllowedError"));}
    }});
  });
  await page.fill("#wCode","AA1-BB2");
  const saved = await T.stored(page);
  const widths = [[280,640],[320,568],[375,812],[740,340],[768,960],[1440,900]];
  async function fits() {
    const overflow=await page.evaluate(()=>{
      const el=document.querySelector("dialog[open]")||document.getElementById("welcome");
      return el.scrollWidth>el.clientWidth+1 || el.getBoundingClientRect().right>innerWidth+1;
    });
    T.assert.equal(overflow,false,JSON.stringify(page.viewportSize()));
  }
  for(const [width,height] of widths){
    await page.setViewportSize({width,height});
    await fits();
    await page.click("#scanInvite");
    await page.waitForSelector("dialog:has-text('Camera unavailable')");
    await fits();
    const actions=await page.locator("dialog .btn").evaluateAll(nodes=>nodes.map(n=>[n.offsetLeft,n.offsetWidth,n.offsetHeight]));
    T.assert.equal(actions.length,2);
    T.assert.deepEqual(actions[0],actions[1]);
    T.assert.ok(actions[0][2]>=44);
    await page.click("#scanCode");
    T.assert.equal(await page.evaluate(()=>document.activeElement.id),"wCode");
    T.assert.equal(await page.inputValue("#wCode"),"AA1-BB2");
    await page.click("#showHost");
    await fits();
    await page.keyboard.press("Escape");
    T.assert.ok(await page.isVisible("#showHost"));
  }
  await page.click("#entryGuide");
  await page.click("#guideNext");await page.click("#guidePrev");
  await page.click("#guideNext");await page.click("#guideNext");await page.click("#guideNext");
  await page.waitForSelector("dialog",{state:"detached"});
  T.assert.equal(await page.evaluate(()=>document.activeElement.id),"entryGuide");
  await page.click("#scanInvite");
  await page.click("#retryQR");
  T.assert.equal(await page.evaluate(()=>window.requests),widths.length+2);
  await page.setInputFiles("dialog input[type=file]",{name:"bad.png",mimeType:"image/png",buffer:Buffer.from("damaged")});
  await page.waitForSelector("dialog:has-text('Could not open')");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#scanClose",{state:"detached"});
  T.assert.equal(await page.evaluate(()=>document.activeElement.id),"scanInvite");
  await page.click("#showHost");
  await page.click("#hostPanel fieldset details summary");
  for(const type of ["general","club","speechcraft","workshop"]){
    await page.check('[name=startType][value="'+type+'"]');
    for(const format of ["Online","Hybrid","In person"]){
      await page.check('[name=startFormat][value="'+format+'"]');
      T.assert.ok(await page.isVisible("#wHost"));
      T.assert.equal(await page.locator("[name=startType]:checked").inputValue(),type);
      await fits();
    }
  }
  await page.click("#backJoin");
  T.assert.equal(await T.stored(page),saved);
  await T.solo(page,"Sample",["speaker"]);
  await page.click("#openReport");
  await page.waitForSelector("#report:has-text('No results yet')");
  T.assert.equal(await page.locator("#repPick input:disabled").count(),0);
  T.noErrors(page);
};
