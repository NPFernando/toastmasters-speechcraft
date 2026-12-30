const T=require("./lib");
module.exports=async browser=>{
  const p=await T.device(browser,{phone:true});
  await T.solo(p,"Sample Timer",["timer"]);
  await p.context().setOffline(true);
  const saved=await T.stored(p), detail="Private fixture 752933";
  const open=async()=>{await p.click('[data-nav="more"]');await p.click("#safetyReport");await p.waitForSelector("#safetyText");};
  const close=async()=>{await p.locator("dialog[open]").getByRole("button",{name:"Close",exact:true}).click();await p.waitForSelector("#safetyText",{state:"detached"});};
  await p.evaluate(()=>{
    window.copiedReports=[];
    window.open=()=>{throw Error("Unexpected external navigation");};
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
      writeText:async value=>{if(window.denyCopy)throw Error("Blocked");window.copiedReports.push(value);}
    }});
  });
  await open();await p.click("#safetyReview");
  T.assert.match(await p.innerText("#safetyStatus"),/Describe/);
  T.assert.equal(await p.inputValue("#safetyKind"),"content");
  await p.selectOption("#safetyKind","participant");
  await p.fill("#safetyText",detail);
  await close();await open();
  T.assert.equal(await p.inputValue("#safetyKind"),"participant");
  T.assert.equal(await p.inputValue("#safetyText"),detail);
  await p.click("#safetyReview");
  const body=await p.inputValue("#safetyBody");
  T.assert.ok(body.includes(detail)&&body.includes("organiser")&&!body.includes("Sample Timer"));
  T.assert.equal(await p.evaluate(()=>window.copiedReports.length),0);
  T.assert.ok(!(await p.getAttribute('#safetyPreview a',"href")).includes("body="));
  await p.evaluate(()=>window.denyCopy=true);
  await p.click("#safetyCopy");
  await p.waitForFunction(()=>document.querySelector("#safetyStatus").textContent.includes("manually"));
  await p.evaluate(()=>window.denyCopy=false);
  await p.click("#safetyCopy");
  await p.waitForFunction(()=>document.querySelector("#safetyStatus").textContent.includes("No email"));
  T.assert.deepEqual(await p.evaluate(()=>window.copiedReports),[body]);
  T.assert.equal(await p.evaluate(value=>[localStorage,sessionStorage].some(store=>Object.values(store).some(s=>s.includes(value))),detail),false);
  await p.click("#safetyDiscard");await close();await open();
  T.assert.equal(await p.inputValue("#safetyText"),"");
  T.assert.equal(await T.stored(p),saved);
  T.noErrors(p);
};
