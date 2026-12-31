// Finish meeting: each role confirms; the meeting record restores everything on a new device.
const fs = require("fs"), os = require("os"), path = require("path");
const T = require("./lib");
module.exports = async (b) => {
  const C = await T.device(b);
  const code = await T.host(C, "Naveen", ["coord"]);
  await T.setCoordPin(C); await T.addMembers(C, ["Misfar", "Afraa"]);
  await T.setRole(C, "timer", "Misfar"); await T.setRole(C, "ah", "Afraa");
  const M = await T.device(b); await T.join(M, code, "Misfar", ["timer"]);
  await T.coTab(C, "after"); await C.click("#finStart");
  await T.eventually(async () => /The Coordinator is finishing the meeting/.test(await M.innerText("#finSheet")), "Timer gets the finish prompt");
  T.assert.match(await M.innerText("#finSheet"), /No times recorded/, "simple check shown");
  await M.click("[data-findone=timer]"); await T.acceptDecision(M,"Send as done");
  await T.eventually(async () => /Timer\s+Misfar\s+✓ Complete/.test(await C.innerText("#endCard")), "Coordinator sees Timer complete");
  T.assert.match(await C.innerText("#endCard"), /Filler counter\s+Afraa\s+Waiting/);
  const [dl] = await Promise.all([C.waitForEvent("download"), C.click("#endSave").then(()=>T.acceptDecision(C,"Save provisional backup"))]);
  const file = path.join(os.tmpdir(), "sc-record-" + Date.now() + ".json"); await dl.saveAs(file);
  const exported = JSON.parse(fs.readFileSync(file,"utf8")).state;
  T.assert.ok(exported.mid && exported.pin?.hash, "download retained the meeting and coordinator PIN");
  // Use one stable HTTP storage origin when navigating to the new workspace.
  const fresh = await T.device(b, { url: T.SITE });
  await fresh.click("#wSolo"); await T.pickWho(fresh, "Naveen", ["coord"]);
  await fresh.setInputFiles("#restoreFile", file); await T.acceptDecision(fresh,"Save separate copy");
  await fresh.click("#openImported"); await fresh.waitForURL(/as=club/);
  const restored = await fresh.evaluate(({mid,hash})=>{
    const id = new URL(location.href).searchParams.get("as");
    const copy = JSON.parse(localStorage.getItem("speechcraftMeeting.v2."+id));
    return {sameMeeting:copy?.mid===mid, samePin:copy?.pin?.hash===hash};
  },{mid:exported.mid,hash:exported.pin.hash});
  T.assert.deepEqual(restored,{sameMeeting:true,samePin:true},"restored workspace retained the original PIN");
  await T.solo(fresh,"Naveen",["coord"]);
  await fresh.locator("#pinIn").waitFor({state:"visible"});
  await fresh.fill("#pinIn", "2468"); await fresh.click("#pinUnlock");
  await T.eventually(async () => (await fresh.inputValue("[data-rp=timer]")) === "Misfar", "record restores the role players");
  fs.unlinkSync(file);
  T.noErrors(C, M, fresh);
};
