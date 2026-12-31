const T=require("./lib");
module.exports=async b=>{
  const p=await T.device(b,{url:T.SITE});
  await T.solo(p,"Health",["coord"]);await T.setCoordPin(p);
  const open=async()=>{await p.click("#moreBtn");await p.click("#meetingHealth");return p.innerText("#healthSummary");};
  const before=await open();
  T.assert.equal(await p.getAttribute("#healthSummary","role"),"status");
  T.assert.match(before,/Last local save checked/);
  T.assert.match(before,/No backup verified/);
  await p.keyboard.press("Escape");
  async function downloadForCheck(){
    await p.evaluate(()=>document.querySelector("#privacyBtn").click());
    const download=p.waitForEvent("download");
    await p.click("#plainBackup");
    const path=await (await download).path();
    await p.click("#verifyDownload");
    return path;
  }
  await downloadForCheck();
  await p.setInputFiles("#restoreFile",{name:"wrong.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await p.getByText(/This file differs/).waitFor();
  await p.keyboard.press("Escape");
  T.assert.match(await open(),/No backup verified/);
  await p.keyboard.press("Escape");
  const path=await downloadForCheck();
  await p.setInputFiles("#restoreFile",path);
  await p.getByText("Integrity verified",{exact:true}).waitFor();
  await p.keyboard.press("Escape");
  T.assert.match(await open(),/Backup verified at/);
  T.assert.ok(!(await T.stored(p)).includes("backupStamp"));
  await p.keyboard.press("Escape");
  await p.reload();
  T.assert.match(await open(),/No backup verified/);
  T.noErrors(p);
};
