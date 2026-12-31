const T=require("./lib");
module.exports=async browser=>{
  const p=await T.device(browser,{firstMeeting:true,phone:true});
  await T.solo(p,"Guide",["timer"]);
  for(const [width,height] of [[320,640],[820,1024]]){
    await p.setViewportSize({width,height});
    await p.click('[data-nav="more"]');
    await p.click("#howBtn");
    await p.waitForSelector("#howModal",{timeout:4000});
    const text=await p.innerText("#howModal");
    for(const name of ["Scan QR","Find nearby","Host on local Wi-Fi","Start with an online code",
        "Save with a password","Save separate copy","My meetings"]){
      T.assert.ok(text.includes(name),name);
    }
    for(const id of ["privacyBtn","backupBtn","restoreBtn","newMeeting"]){
      const label=await p.locator("#"+id).evaluate(b=>b.firstChild.textContent.replace(/^[^A-Za-z]+/,"").trim());
      T.assert.ok(label && text.includes(label),id);
    }
    T.assert.ok(!text.includes("Host meeting & get code")&&!text.includes("Save meeting record"));
    const row=p.locator("#howModal tr").filter({hasText:"Backups and the next meeting"});
    await row.scrollIntoViewIfNeeded();
    T.assert.ok(await row.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
    await p.click("#howClose");
    await p.waitForSelector("#howModal",{state:"hidden",timeout:4000});
  }
  T.noErrors(p);
};
