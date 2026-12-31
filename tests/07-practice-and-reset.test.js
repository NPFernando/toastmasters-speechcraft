// Practice meeting is separate from the real one; Reset device clears everything.
const T = require("./lib");
module.exports = async (b) => {
  const p = await T.device(b, { url: T.FILE });
  await p.click("#wSolo"); await T.pickWho(p, "Naveen", ["coord"]);
  await T.setCoordPin(p, "9999"); await T.addMembers(p, ["Real Person"]);
  const realURL=p.url(), real=JSON.parse(await T.stored(p));
  const roster=state=>state.members.list.map(m=>[m.id,m.name]);
  T.assert.ok(roster(real).some(([,name])=>name==="Real Person"));
  await p.click("#moreBtn"); await p.click("#practiceBtn"); await p.waitForURL(/as=practice/);
  T.assert.ok(p.url().includes("as=practice"));
  await p.click("#wSolo"); await T.pickWho(p, "Janani Kumar", ["coord"]);
  await T.eventually(() => p.isVisible("[data-ag=venue]"), "practice Coordinator unlocked (PIN 1234)");
  await T.coTab(p, "people"); T.assert.strictEqual((await p.$$("[data-mdel]")).length, 10, "ten sample members");
  T.assert.ok(!(await p.innerText("#view")).includes("Real Person"), "real data not visible in practice");
  // Both pages have a People tab. Wait for the original workspace before using it.
  await Promise.all([
    p.waitForURL(url=>url.href===realURL,{waitUntil:"commit"}),
    p.click("#prLeave")
  ]);
  await p.waitForSelector(".cotabs [data-cotab=people]");
  const restored=JSON.parse(await T.stored(p));
  T.assert.strictEqual(restored.mid,real.mid,"same meeting after practice");
  T.assert.deepStrictEqual(roster(restored),roster(real),"unchanged roster after practice");
  await T.coTab(p, "people");
  await p.getByRole("button",{name:"Real Person",exact:true}).waitFor();
  T.assert.ok((await p.innerText("#view")).includes("Real Person"), "real data back after leaving practice");
  await p.click("#moreBtn"); await p.click("#aboutBtn"); await p.click("#cleanDevice"); await T.acceptDecision(p,"Review device reset"); await T.acceptDecision(p,"Reset this device",{reload:true}); await p.waitForLoadState("load");
  await p.click("#wSolo"); await T.pickWho(p, "", ["coord"]);
  T.assert.ok(await p.isVisible("#pin1"), "after reset the PIN is gone");
  T.noErrors(p);
};
