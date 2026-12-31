const T = require("./lib");
module.exports = async browser => {
  const p = await T.device(browser, { firstMeeting:true, phone:true });
  const sockets = [];
  p.on("websocket",socket => sockets.push(socket.url()));
  await p.evaluate(() => localStorage.setItem("speakingClub.rules","1"));
  await p.goto(T.URL+"#join=ABCDEF&guest=1");
  await p.waitForSelector("#rulesDecline");
  const rules = p.locator("dialog[open]").last();
  const copy = await rules.innerText();
  for (const text of ["as you type","overseas","offline"]) T.assert.ok(copy.includes(text));
  T.assert.equal(await rules.locator("a").getAttribute("href"),"https://npfernando.github.io/toastmasters-speechcraft/privacy.html");
  await p.click("#rulesDecline");
  await p.waitForSelector("#wSolo");
  T.assert.equal(await p.evaluate(() => localStorage.getItem("speakingClub.rules")),"1");
  T.assert.deepEqual(sockets,[]);
  T.assert.equal(await p.evaluate(() => !!JSON.parse(localStorage.getItem("speechcraftMeeting.local") || "{}").conn),false);
  await T.solo(p,"Alex",["timer"]);
  await p.click("[data-tab=ps]");
  await p.fill("#qname","Sam, Jules");
  await p.click("#qplan");
  await p.locator("#qname").blur();
  for (const width of [320,360,390,412,540,640]) {
    await p.setViewportSize({width,height:640});
    await p.waitForFunction(width => innerWidth===width, width);
    const visible = await p.evaluate(() => {
      const buttons = [...document.querySelectorAll('.log td.act button,[data-nav="more"]')].filter(b => b.offsetWidth);
      return buttons.length >= 4 && document.documentElement.scrollWidth<=innerWidth &&
        buttons.every(b => {const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width>=43.9&&r.height>=43.9;});
    });
    T.assert.ok(visible,"Timer and navigation must fit at "+width);
  }
  await p.setViewportSize({width:360,height:640});
  T.assert.ok(!/toastmasters?|speechcraft|table topics/i.test(await p.innerText("body")));
  await p.click('[data-nav="more"]');
  await p.click("#safetyReport");
  await p.waitForSelector("#safetyText");
  T.noErrors(p);
};
