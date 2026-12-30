// Exercise the actual portal in three isolated contexts. Replace only Android's
// Wi-Fi socket adapter, so the test makes no LAN broadcasts and needs no internet.
const T = require("./lib");
const fs = require("node:fs");
const path = require("node:path");
const bundle = fs.readFileSync(path.join(T.ROOT,"index.html"));
module.exports = async browser => {
  const pages = [], connected = new Set(), packets = [];
  let label = "";
  async function emit(page,data) {
    await page.evaluate(value=>window.postMessage("wifi:"+value,"*"),data);
  }
  async function device() {
    const context=await browser.newContext({viewport:{width:375,height:812}});
    await context.addInitScript(()=>{if(location.protocol!=="about:")localStorage.setItem("speakingClub.rules","1");});
    const page=await context.newPage();
    const index=pages.push(page)-1;
    page._errors=[];
    page.on("pageerror",e=>page._errors.push(e.message));
    await page.exposeFunction("adapter",async(op,data)=>{
      if(op==="search"){
        await emit(page,"found:192.168.1.22 "+label);
        await emit(page,"found:done");
      } else if(op==="host"||op==="join"){
        if(op==="host")label=data.split(" ")[1];
        connected.add(index);
        await emit(page,"ready");
      } else if(op==="leave") connected.delete(index);
      else if(op==="send"&&connected.has(index)){
        packets.push(data);
        for(const to of connected) if(index===0?to!==0:to===0) await emit(pages[to],"data:"+data);
      }
    });
    await page.addInitScript(()=>{
      window.prompt=(msg,data)=>{
        if(msg==="portal:back-state"){window.backLayer=data;return "";}
        if(msg==="portal:wifi-address")return "192.168.1.22";
        window.adapter(msg.slice("portal:wifi-".length),data);
        return "";
      };
    });
    await page.route("**/*",route=>route.request().isNavigationRequest()?
      route.fulfill({body:bundle,contentType:"text/html"}):route.abort());
    await page.goto("https://appassets.androidplatform.net/");
    return page;
  }
  const host=await device();
  await host.click("#showHost");
  await host.click("#wifiHost");
  await host.click("#wNextWho");
  await T.pickWho(host,"Demo host",["coord"]);
  await T.setCoordPin(host);
  await host.fill("[data-ag=venue]","Local-only venue");
  await host.press("[data-ag=venue]","Tab");
  const timer=await device(),speaker=await device();
  for(const [page,name,role] of [[timer,"Demo timer","timer"],[speaker,"Demo speaker","speaker"]]){
    await page.click("#wifiFind");
    await page.click("[data-nearby]");
    await host.waitForSelector("#wifiAccept");
    T.assert.equal(await page.innerText("#wbox .code"),await host.innerText("dialog .code"));
    T.assert.ok(!(await T.stored(page)).includes("Local-only venue"));
    await host.click("#wifiAccept");
    await T.pickWho(page,name,[role]);
    T.assert.equal(JSON.parse(await T.stored(page)).agenda.venue,"Local-only venue");
  }
  const online=async()=> (await Promise.all(pages.map(p=>p.innerText("#connTxt")))).every(s=>s.includes("3 online"));
  await T.eventually(online,"three devices synced",20000);
  // A cancelled Android Back must never approve a destructive action.
  const backEvent=async type=>timer.evaluate(t=>window.dispatchEvent(new Event(t)),type);
  await backEvent("portal-back-ready");
  // A redraw must not replace unchanged connection text between press and release.
  const connectionText=await timer.evaluateHandle(()=>document.getElementById("connTxt").firstChild);
  await timer.click("[data-nav=now]");
  await timer.click("[data-nav=role]");
  T.assert.ok(await timer.evaluate(node=>node===document.getElementById("connTxt").firstChild,connectionText),"stable connection target");
  await timer.click("#connBtn");
  await timer.waitForSelector("#connModal.on");
  await timer.click("#leaveBtn");
  await timer.waitForSelector("dialog.decision[open]");
  T.assert.equal(await timer.evaluate(()=>window.backLayer),"1");
  await backEvent("portal-back");
  await timer.waitForSelector("dialog.decision",{state:"detached"});
  T.assert.ok(await timer.isVisible("#leaveBtn"));
  await backEvent("portal-back");
  await timer.waitForSelector("#connModal",{state:"hidden"});
  T.assert.equal(await timer.evaluate(()=>window.backLayer),"0");
  T.assert.ok(connected.has(1)&&await online());
  await timer.fill("#qname","Unsaved timer entry");
  await timer.click("[data-nav=agenda]");
  connected.delete(2);
  await emit(speaker,"lost");
  await speaker.fill("[data-sp=title]","Saved while disconnected");
  await speaker.press("[data-sp=title]","Tab");
  await host.fill("[data-ag=venue]","Changed by host");
  await host.press("[data-ag=venue]","Tab");
  await T.eventually(async()=> (await Promise.all(pages.map(T.stored))).every(text=>
    text.includes("Saved while disconnected")&&text.includes("Changed by host")),"both independent edits converge",25000);
  T.assert.ok(packets.every(data=>!data.includes("Saved while disconnected")&&!data.includes("Local-only venue")));
  T.assert.ok(await timer.isVisible("[data-nav=agenda][aria-current]"));
  await timer.click("[data-nav=role]");
  T.assert.equal(await timer.inputValue("#qname"),"Unsaved timer entry");
  T.assert.ok(!(await T.stored(host)).includes("Unsaved timer entry"));
  T.noErrors(...pages);
};
