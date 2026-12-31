// Exercise the actual portal in three isolated contexts. Replace only Android's
// Wi-Fi socket adapter, so the test makes no LAN broadcasts and needs no internet.
const T = require("./lib");
const fs = require("node:fs");
const path = require("node:path");
const bundle = fs.readFileSync(path.join(T.ROOT,"index.html"));
module.exports = async (browser,{localOnly=false}={}) => {
  const pages = [], connected = new Set(), packets = [];
  let label = "";
  async function emit(page,data) {
    await page.evaluate(value=>window.postMessage("wifi:"+value,"*"),data);
  }
  async function device() {
    const context=await browser.newContext({viewport:{width:360,height:800}});
    await context.addInitScript(()=>{if(location.protocol!=="about:")localStorage.setItem("speakingClub.rules","2");});
    const page=await context.newPage();
    if(localOnly)await page.addInitScript(()=>{
      console.info("Native WebRTC availability",typeof RTCPeerConnection);
      Object.defineProperty(window,"RTCPeerConnection",{value:undefined,configurable:true});
    });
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
        if(msg==="portal:wifi-address")return "192.168.1.22";
        window.adapter(msg.slice("portal:wifi-".length),data);
        return "";
      };
    });
    await page.route("**/*",route=>route.request().isNavigationRequest()?
      route.fulfill({body:bundle,contentType:"text/html"}):route.abort());
    await require("./local-signal")(page);
    await page.goto("https://appassets.androidplatform.net/?relay=wss://signal.invalid/");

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
  await host.click("#connBtn");
  const qr=await host.locator("#connBox .localInvite svg").screenshot();
  const local=await device(),scanner=await device();
  const file={name:"invite.png",mimeType:"image/png",buffer:qr};
  await scanner.evaluate(()=>{Object.defineProperty(navigator,"mediaDevices",{value:undefined,configurable:true});});
  await scanner.click("#scanInvite");
  await scanner.waitForSelector("dialog:has-text('Camera unavailable')");
  await scanner.keyboard.press("Escape");
  await scanner.waitForSelector("dialog",{state:"hidden"});
  T.assert.ok(await scanner.isVisible("#scanInvite"));
  await scanner.click("#scanInvite");
  await scanner.setInputFiles('dialog input[type=file]',file);
  await host.waitForSelector("#wifiAccept");
  T.assert.equal(await scanner.innerText("#wbox .code"),await host.innerText("dialog .code"));
  T.assert.ok(!(await T.stored(scanner)).includes("Local-only venue"));
  await host.click("#wifiAccept");await T.pickWho(scanner,"QR guest",["member"]);
  if(!T.IS_WEBKIT){
    const camera=await device();
    await camera.evaluate(async encoded=>{
      const img=new Image();
      img.src="data:image/png;base64,"+encoded;
      await img.decode();
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=400;
      const paint=()=>canvas.getContext("2d").drawImage(img,0,0,400,400);
      paint();
      Object.defineProperty(navigator,"mediaDevices",{value:{getUserMedia:async()=>{
        window.framesForTest=canvas.captureStream(5);
        // Keep producing frames until the scanner releases the mock camera.
        const refresh=setInterval(()=>{
          if(window.framesForTest.getTracks()[0].readyState==="ended")clearInterval(refresh);
          else paint();
        },150);
        return window.framesForTest;
      }}});
    },qr.toString("base64"));
    await camera.click("#scanInvite");await host.waitForSelector("#wifiAccept");
    T.assert.equal(await camera.evaluate(()=>window.framesForTest.getTracks()[0].readyState),"ended");
    // Keep the mock device open until the decline has arrived and its alert is dismissed.
    const declined=camera.waitForEvent("dialog",{timeout:10000});
    await host.click("#wifiDeny");
    const notice=await declined;
    const message=notice.message();
    await notice.dismiss();
    T.assert.match(message,/host declined/i);
    connected.delete(pages.indexOf(camera));await camera.close();
  }
  await local.fill("#wCode",label.slice(1));await local.click("#wJoin");
  await host.click("#wifiAccept");await T.pickWho(local,"Local speaker",["speaker"]);
  await T.eventually(async()=>(await T.stored(local)).includes("Local-only venue"),"code found without a separate search");
  T.assert.ok(await scanner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(localOnly){
    T.assert.match(await host.innerText("#connBox"),/Online guests need a browser with WebRTC/);
    T.assert.equal(await host.locator("#hybridStart").count(),0);
    await host.click("#connClose");
    await host.fill("[data-ag=venue]","Local fallback");await host.press("[data-ag=venue]","Tab");
    for(const p of [local,scanner]){
      await T.eventually(async()=>(await T.stored(p)).includes("Local fallback"),"sharing continues without WebRTC");
    }
    T.noErrors(...pages);
    return;
  }
  host.on("dialog",d=>d.accept());
  await host.click("#hybridStart"); await T.acceptDecision(host,"Share online");
  const onlineCode=(await host.locator("#connBox section .code").innerText()).replace("-","");
  T.assert.notEqual(onlineCode,label.slice(1));
  const remote=await T.device(browser);
  try{
    const hybridQR=await host.locator("#connBox section .qr svg").screenshot();
    await remote.evaluate(()=>Object.defineProperty(navigator,"mediaDevices",{value:undefined,configurable:true})&&true);
    await remote.click("#scanInvite");
    await remote.setInputFiles("dialog input[type=file]",{...file,buffer:hybridQR});
    await remote.click("#confirmQR");
    await host.waitForSelector("[data-admit]");
    T.assert.ok(!(await T.stored(remote)).includes("Local-only venue"));
    const tag=(await host.innerText("#connBox section")).match(/Confirm (\d{6})/)[1];
    T.assert.ok((await remote.innerText("#wbox")).includes(tag));
    await host.click("[data-admit]");
    await remote.waitForSelector("#wGrid");
    await T.pickWho(remote,"Remote participant",["member"]);
  }catch(e){
    console.log("hybrid",await host.innerText("#connBox section"),await remote.innerText("#wbox"),host._errors,remote._errors);throw e;
  }
  await T.eventually(async()=>(await T.stored(remote)).includes("Local-only venue"),"online guest received LAN meeting",20000);
  await local.fill("[data-sp=title]","From Wi-Fi");await local.press("[data-sp=title]","Tab");
  await T.eventually(async()=>(await T.stored(remote)).includes("From Wi-Fi"),"LAN edit reached online guest",15000);
  await T.eventually(async()=>(await T.stored(local)).includes("Remote participant"),"online edit reached LAN guest",15000);
  await remote.context().setOffline(true);
  await T.eventually(async()=>/Reconnecting/.test(await remote.innerText("#connTxt")),"remote link dropped",15000);
  await local.fill("[data-sp=title]","While remote was away");await local.press("[data-sp=title]","Tab");
  await T.eventually(async()=>(await T.stored(scanner)).includes("While remote was away"),"LAN remained live");
  await remote.context().setOffline(false);
  await T.eventually(async()=>(await T.stored(remote)).includes("While remote was away"),"remote caught up after reconnect",30000);
  const records=await Promise.all([host,local,scanner,remote].map(async p=>JSON.parse(await T.stored(p))));
  T.assert.equal(new Set(records.map(s=>s.mid)).size,1);
  T.assert.ok(records.every(s=>s.speeches.filter(x=>x.title==="While remote was away").length===1));
  await host.click("#hybridStop");
  await host.click("#connClose");
  await host.fill("[data-ag=venue]","Local again");await host.press("[data-ag=venue]","Tab");
  await T.eventually(async()=>(await T.stored(local)).includes("Local again"),"local room continued");
  T.assert.ok(!(await T.stored(remote)).includes("Local again"));
  T.noErrors(...pages,remote);
};
