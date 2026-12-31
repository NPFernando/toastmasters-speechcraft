const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
  const p=await T.device(b,{url:T.FILE,phone:true});
  await p.setViewportSize({width:320,height:640});
  const fits=async()=>assert(await p.locator("dialog[open]").evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().right<=innerWidth+1));
  await p.click("#showHost");
  await p.click("#hostPanel fieldset details summary");
  for(const [kind,format,term,mode] of [["speechcraft","Hybrid","mentor","remote connection"],["club","In person","meeting host","Wi-Fi"],["workshop","Online","activity","online invitation"]]){
    await p.locator('[name=startType][value="'+kind+'"]').check();
    await p.locator('[name=startFormat][value="'+format+'"]').check();
    await p.click("#beforeHost");await fits();
    const info=await p.innerText("dialog[open]");
    assert(info.includes(term)&&info.includes(mode),info);
    await p.click("#returnHost");
  }
  await p.click("#backJoin");
  await p.click("#entryGuide");await p.click("#guideNext");await p.click("#guideNext");await fits();
  await p.click('[data-path=wSolo]');await p.fill("#wName","Preparation QA");
  await p.click("#rolePreview");
  const ids=await p.locator("#previewRole option").evaluateAll(a=>a.map(x=>x.value));
  assert(ids.length>=15);
  for(const id of ids){
    await p.selectOption("#previewRole",id);await fits();
    assert((await p.innerText("#previewAdvice")).length>30,id);
  }
  await p.selectOption("#previewRole","timer");await p.click("#choosePreview");
  await p.click("[data-wrole=ah]");await p.click("#wNext");
  await p.waitForSelector("#welcome",{state:"hidden"});
  const open=async()=>{if(!await p.isVisible("#myChecklist"))await p.click(".roleTools summary");await p.click("#myChecklist");await fits();};
  await open();
  const prior=await T.stored(p);
  assert.equal(await p.inputValue("#planRole"),"timer");
  assert.equal(await p.locator("#planChecks fieldset").count(),3);
  await p.locator("#planChecks input").first().check();
  await p.selectOption("#planRole","ah");assert.equal(await p.locator("#planChecks input:checked").count(),0);
  await p.selectOption("#planRole","timer");assert.equal(await p.locator("#planChecks input:checked").count(),1);
  await p.keyboard.press("Escape");
  assert.equal(await T.stored(p),prior);
  await p.reload();if(await p.isVisible("#wSolo2"))await p.click("#wSolo2");await open();
  assert.equal(await p.locator("#planChecks input:checked").count(),1);
  T.noErrors(p);
};
