const T = require("./lib");
const fs = require("node:fs"), path = require("node:path");

module.exports = async browser => {
  const context = await browser.newContext();
    await context.addInitScript(()=>{if(location.protocol!=="about:")localStorage.setItem("speakingClub.rules","2");});
  try {
    const p = await context.newPage();
    const html = fs.readFileSync(path.join(T.ROOT,"index.html"),"utf8")
      .replace("<head>",'<head><meta name="speechcraft-wifi" content="192.168.1.152">');
    await p.route("**/*",r=>r.request().isNavigationRequest()?
      r.fulfill({body:html,contentType:"text/html"}):r.abort());
    const controls=[];
    let closed=false;
    await p.routeWebSocket("ws://127.0.0.1:47603/local-room",ws=>{
      ws.onMessage(m=>controls.push(m));
      ws.onClose(()=>{closed=true;});
      ws.send("ready");
    });
    await p.goto("http://127.0.0.1:47603/");
    T.assert.equal(controls.length,0);
    await p.click("#showHost");
    await p.click("#wifiHost");
    await T.eventually(()=>controls.some(m=>/^advertise:M[A-Z0-9]{6}$/.test(m)),"room advertised");
    T.assert.match(await p.innerText("#connTxt"),/Hosting/);
    await p.click("#wLeave");
    await T.eventually(()=>closed,"listener released");
  } finally { await context.close(); }
};
