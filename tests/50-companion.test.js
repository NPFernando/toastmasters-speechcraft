const T = require("./lib");

module.exports = async browser => {
  const host = await T.device(browser,{url:T.SITE});
  await host.emulateMedia({ reducedMotion:"reduce" });
  const record = async p => JSON.parse(await T.stored(p));
  const sizes = [[280,640],[320,568],[375,812],[600,900],[768,1024],[800,360],[1024,768],[1440,900],[2560,1440]];
  const layout = () => host.evaluate(() => {
    const root = document.querySelector("#welcome.on") || document.documentElement;
    return [root.scrollWidth-root.clientWidth, ...Array.from(root.querySelectorAll("button,select,input"),e=>{
      const r=e.getBoundingClientRect();
      return [r.x,r.y,r.width,r.height];
    })];
  });
  const check = async () => {
    for (const [width,height] of sizes) {
      await host.setViewportSize({width,height});
      await host.click("#entryMenu");
      await host.click('dialog [data-theme-set="light"]');
      await host.keyboard.press("Escape");
      await host.waitForSelector("dialog",{state:"detached"});
      const before=await layout();
      T.assert.equal(before[0],0,"Horizontal overflow at "+width);
      await host.click("#entryMenu");
      await host.click('dialog [data-theme-set="dark"]');
      await host.keyboard.press("Escape");
      await host.waitForSelector("dialog",{state:"detached"});
      T.assert.deepEqual(await layout(),before,"Theme shifted controls at "+width);
    }
  };
  await host.fill("#wCode","K7Q-M4P");
  await check();
  T.assert.equal(await host.inputValue("#wCode"),"K7Q-M4P");
  await host.click("#showHost");
  if(!await host.evaluate(()=>typeof RTCPeerConnection==="function")){
    await host.click("#wHost");
    T.assert.match(host._dialogs.pop(),/WebRTC/);
    T.assert.ok(await host.isVisible("#hostSolo"));
  }
  await host.check('[name=startType][value=speechcraft]');
  await host.check('[name=startFormat][value=Hybrid]');
  await host.click("#hostSolo");
  await check();
  await host.setViewportSize({width:1024,height:768});
  await T.pickWho(host,"Lead",["coord"]);
  await T.setCoordPin(host);
  await host.click("#meetingDetails summary");
  await host.selectOption("#mWeek","Week 4 of 10");
  const saved=await record(host);
  T.assert.equal(saved.agenda.format,"Hybrid");
  T.assert.equal(saved.agenda.meetingType,"speechcraft");
  await host.click(".clubSetup summary:visible");
  for (const type of ["workshop","club","speechcraft"]) {
    await host.selectOption('[data-ag="meetingType"]',type);
    T.assert.equal(await host.isVisible("#mWeek"),type==="speechcraft");
    const updated=await record(host);
    T.assert.equal(updated.meta.week,saved.meta.week);
    T.assert.equal(updated.mid,saved.mid);
    T.assert.equal(updated.agenda.meetingType,type);
    T.assert.deepEqual(updated.rows,saved.rows);
    T.assert.equal(await host.isVisible("#openReport"),false);
    await host.click('[data-nav="report"]');
    await host.waitForSelector("#reportWrap.on");
    const report=await host.innerText("#report");
    T.assert.equal(report.includes("Week 4 of 10"),type==="speechcraft");
    T.assert.ok(report.includes("Hybrid"));
    await host.keyboard.press("Escape");
  }
  // Simulate a record written before the optional type existed, in this isolated browser only.
  await host.evaluate(()=>{
    const key="speechcraftMeeting.v2", data=JSON.parse(localStorage.getItem(key));
    delete data.agenda.meetingType;
    delete data.agenda.fu["f.meetingType"];
    data.agenda.title="Legacy meeting";
    localStorage.setItem(key,JSON.stringify(data));
  });
  await host.reload();
  const legacy=await record(host);
  T.assert.equal(legacy.mid,saved.mid);
  T.assert.equal(legacy.agenda.title,"Legacy meeting");
  T.assert.equal(legacy.agenda.meetingType,undefined);
  T.assert.equal(legacy.meta.week,"Week 4 of 10");
  T.noErrors(host);
};