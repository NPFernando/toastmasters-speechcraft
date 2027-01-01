const T = require("./lib");
const fs = require("node:fs"), path = require("node:path");
const bundle = fs.readFileSync(path.join(T.ROOT,"index.html"));

// Only the native sockets are simulated. All meeting, approval and election logic
// runs in the same built portal as the APK.
module.exports = async (browser,hybrid=false,scenario=null,options={}) => {
  const ips=["192.168.1.22","192.168.1.70","192.168.1.152"];
  if(options.five)ips.push('192.168.1.153','192.168.1.154');
  const pages=[], listeners=new Set(), edges=ips.map(()=>new Set()), ads=new Map();
  let partition=false;
  const faults={};
  async function emit(i,event){
    await pages[i].evaluate(e=>window.postMessage("wifi:"+e,"*"),event);
  }
  async function device(i){
    const context=await browser.newContext();
    await context.addInitScript(()=>{if(location.protocol!=="about:")localStorage.setItem("speakingClub.rules","2");});
    const page=pages[i]=await context.newPage();
    page._errors=[];
    page.on("pageerror",e=>page._errors.push(e.message));
    await page.exposeFunction("adapter",async(op,data)=>{
      if(op==="host") {listeners.add(i);await emit(i,"ready");}
      if(op==="advertise"){if(data)ads.set(i,data);else ads.delete(i);}
      if(op==="search") {
        for(const [j,label] of ads)await emit(i,"found:"+ips[j]+" "+label);
        await emit(i,"found:done");
      }
      if(op==="dial"){
        const j=ips.indexOf(data), ok=listeners.has(j)&&!(partition&&(!i||!j));
        if(ok)edges[i].add(j);
        await emit(i,"peer:"+data+":"+(ok?"ready":"lost"));
      }
      if(op==="leave"){listeners.delete(i);ads.delete(i);edges[i].clear();}
      if(op==="cast"||op==="send") {
        // Force the outbound copy to reach the host before the inbound
        // copy, even once the two Android devices have reciprocal links.
        if(i===1&&op==="cast"&&edges[0].has(1))await T.sleep(60);
        for(let j=0;j<pages.length;j++){
          if(i===j||(partition&&(!i||!j))) continue;
          if(faults.offline===i||faults.offline===j)continue;
          if(data.length>1200&&(faults.dropFrom===i||faults.dropTo===j)){
            faults.dropped++;continue;
          }
          if(op==="cast"&&edges[i].has(j))await emit(j,"data:"+data);
          if(op==="send"&&edges[j].has(i))await emit(j,"peer:"+ips[i]+":data:"+data);
        }
      }
    });
    await page.addInitScript(address=>{
      window.prompt=(msg,data)=>{
        if(msg==="portal:wifi-address")return window.newAddress??address;
        if(msg==="portal:wifi-mesh")return "yes";
        window.adapter(msg.slice("portal:wifi-".length),data);return "";
      };
    },i===2?"":ips[i]);
    await page.route("**/*",r=>r.request().isNavigationRequest()?
      r.fulfill({body:bundle,contentType:"text/html"}):r.abort());
    if(hybrid)await require("./local-signal")(page);
    await page.goto("https://appassets.androidplatform.net/"+(hybrid?"?relay=wss://signal.invalid/":""));
    return page;
  }
  const host=await device(0), timer=await device(1), speaker=await device(2);
  await host.click("#showHost");
  await host.click("#wifiHost");
  await T.eventually(()=>ads.has(0),"host advertised");
  // Refreshes before the press are valid. Track the actual pointer-down target.
  await host.locator("#wNextWho").hover();
  await host.evaluate(()=>document.addEventListener("pointerdown",e=>{
    window.pressedControl=e.target.closest("#wNextWho");
  },{once:true,capture:true}));
  await host.mouse.down();
  try{
    await emit(0,"ready");
    await host.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
    T.assert.ok(await host.evaluate(()=>window.pressedControl?.isConnected),"Next stayed mounted during Wi-Fi readiness");
  }finally{await host.mouse.up();}
  await T.pickWho(host,"Original",["coord"]);await T.setCoordPin(host);
  if(options.beforeJoin)await options.beforeJoin(host,timer);
  const label=ads.get(0), mid=JSON.parse(await T.stored(host)).mid;
  for(const [p,name,role] of [[timer,"Backup","timer"],[speaker,"Taylor","speaker"]]){
    if(p===speaker)await T.eventually(()=>edges[0].has(1),"reciprocal host link");
    if(p===speaker&&options.joinHybrid)await options.joinHybrid(host,p,label);
    else {await p.click("#wifiFind");await p.click("[data-nearby]");}
    await host.waitForSelector("#wifiAccept");
    T.assert.equal(await p.innerText("#wbox .code"),await host.innerText("dialog .code"));
    await host.click("#wifiAccept");
    await T.eventually(()=>p.isVisible("#wGrid"),role+" reached role selection after approval",30000);
    await T.pickWho(p,name,options.extraRoles?.[role]||[role]);
  }
  await T.eventually(()=>edges[2].has(1),"second link ready");
  if(scenario)return scenario({ads,device,ips,edges,heal:()=>{partition=false;},host,timer,speaker,pages,mid,faults,isolate:()=>{partition=true;}});
  await host.click("#crewPanel summary");
  const deputy=host.locator('[data-cover="coord"]');
  await T.eventually(async()=>/Taylor/.test(await deputy.textContent()),"backup available");
  const value=await deputy.evaluate(el=>Array.from(el.options).find(x=>x.text.includes("Taylor")).value);
  await deputy.selectOption(value);
  await T.eventually(async()=>JSON.parse(await T.stored(speaker)).crew.some(x=>x.id==="duty|coord"&&x.device===value),"delegation saved");
  T.assert.equal(await speaker.locator("[data-rtab=coord]").count(),0);
  await timer.click("[data-tab=tt]");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Taylor");
  await timer.click("#qstart");
  await T.eventually(async()=>/You are speaking/.test(await speaker.innerText("#nowStrip")),"live");
  let guest,oldCode;
  if(hybrid){
    host.on("dialog",d=>d.accept());
    await host.click("#connBtn");
    const closeButton=await host.waitForSelector("#connClose");
    await host.click("#hybridStart"); await T.acceptDecision(host,"Share online");
    oldCode=await host.innerText("#connBox section .code");
    T.assert.ok(await closeButton.evaluate(button=>button.isConnected),"sharing update keeps Close mounted");
    await host.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async t=>window.copiedLink=t}}));
    await host.click("#hybridCopy");
    const link=await host.evaluate(()=>window.copiedLink);
    T.assert.ok(link.includes("#join="+oldCode+"&near="+label));
    T.assert.ok(!link.includes(ips[0]));
    guest=await T.device(browser);
    await guest.fill("#wCode",oldCode.replace("-",""));await guest.click("#wJoin");
    await host.waitForSelector("[data-admit]");
    T.assert.notEqual(JSON.parse(await T.stored(guest)).mid,mid);
    await host.click("[data-admit]");
    await host.click("#connClose");
    await guest.waitForSelector("#wGrid",{timeout:20000});
    await T.pickWho(guest,"Online guest",["speaker"]);
    await T.eventually(async()=>(await T.stored(timer)).includes("Online guest"),"online guest known");
  }
  partition=true;
  await speaker.fill("[data-sp=title]","During election");
  await speaker.press("[data-sp=title]","Tab");
  await T.eventually(async()=> (await T.stored(timer)).includes("During election"),"continued sharing");
  await T.eventually(()=>ads.get(1)===label,"backup promoted",12000);
  await speaker.waitForSelector("[data-rtab=coord]",{timeout:12000});
  T.assert.ok(await timer.isVisible("[data-act=livestop]"));
  // The live strip is outside #view. A peer edit must not replace the
  // pressed button before the user's pointer comes up.
  // Refreshes before the press are valid. Track the actual pointer-down target.
  await timer.locator("[data-act=livestop]").hover();
  await timer.evaluate(()=>document.addEventListener("pointerdown",e=>{
    window.pressedControl=e.target.closest("[data-act=livestop]");
  },{once:true,capture:true}));
  await timer.mouse.down();
  try{
    await speaker.fill("[data-sp=title]","During election · updated");
    await speaker.press("[data-sp=title]","Tab");
    await T.eventually(async()=>(await T.stored(timer)).includes("During election · updated"),"edit during press");
    T.assert.ok(await timer.evaluate(()=>window.pressedControl?.isConnected),"Stop stayed mounted during sync");
  }finally{await timer.mouse.up();}
  await T.eventually(async()=>JSON.parse(await T.stored(timer)).rows.tt[0]?.end,"Timer saved stop locally");
  await T.eventually(async()=>JSON.parse(await T.stored(speaker)).rows.tt[0]?.end,"speaker received stop");
  await host.fill("[data-ag=venue]","Offline venue");await host.press("[data-ag=venue]","Tab");
  if(hybrid){
    await host.waitForSelector("#hybridStop",{state:"detached",timeout:12000});
    T.assert.ok(!(await host.innerText("#connBox")).includes(oldCode),"Old invitation cleared while hidden");
    await host.click("#connBtn");
    await host.waitForSelector("#connModal.on");
    T.assert.equal(await host.locator("#hybridStop").count(),0);
    await host.click("#connClose");
    await guest.fill("[data-sp=title]","Offline guest edit");
    await guest.press("[data-sp=title]","Tab");
    T.assert.ok(!(await T.stored(guest)).includes("During election"));
    await timer.setViewportSize({width:375,height:740});
    await timer.click("#connBtn");await timer.click("#hybridResume");
    const input=timer.locator("dialog input");
    await input.fill("9999");await input.press("Enter");
    await timer.waitForSelector("dialog [role=alert]:not(:empty)");
    T.assert.equal(await timer.locator("#hybridStop").count(),0);
    T.assert.ok(await timer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await timer.keyboard.press("Escape");
    await timer.waitForSelector("#approveTitle",{state:"detached"});
    await T.eventually(()=>timer.evaluate(()=>document.activeElement.id==="hybridResume"),"focus returned after cancelling approval");
    await timer.keyboard.press("Enter");
    await timer.waitForSelector("#approveTitle");
    await input.fill("2468");await input.press("Enter");
    const fresh=await timer.innerText("#connBox section .code");
    T.assert.notEqual(fresh,oldCode);
    T.assert.ok(!await timer.evaluate(()=>JSON.parse(localStorage["speechcraftMeeting.local"]).coordOK));
    await guest.click("#connBtn");await guest.click("#leaveBtn"); await T.acceptDecision(guest,"Leave meeting");await guest.click("#joinBtn");
    await guest.fill("#wCode",fresh.replace("-",""));await guest.click("#wJoin");
    await timer.click("[data-admit]");await timer.click("#connClose");
    await T.eventually(async()=>(await T.stored(guest)).includes("During election"),"guest caught up",20000);
  }
  partition=false;
  await T.eventually(async()=>ads.size===1&&ads.get(1)===label&&
    (await Promise.all(pages.map(T.stored))).every(text=>{
      const s=JSON.parse(text);
      return s.mid===mid&&s.agenda.venue==="Offline venue"&&text.includes("During election")&&s.rows.tt.length===1&&s.rows.tt[0].end;
    }),"reconciled without duplicate timer rows",25000);
  await T.eventually(async()=>!(await speaker.isVisible("[data-rtab=coord]")),"deputy access ends");
  if(hybrid){
    await T.eventually(async()=>{
      const s=JSON.parse(await T.stored(guest));
      return s.mid===mid&&s.agenda.venue==="Offline venue"&&s.rows.tt.length===1&&s.rows.tt[0].end;
    },"guest received reconciled record",20000);
    await T.eventually(async()=>(await Promise.all([...pages,guest].map(T.stored))).every(text=>{
      const s=JSON.parse(text);
      return ["During election · updated","Offline guest edit"].every(title=>s.speeches.filter(x=>x.title===title).length===1);
    }),"both offline speeches retained once",20000);
    await host.click("#connBtn");
    T.assert.equal(await host.locator("#hybridStop").count(),0);
    T.noErrors(...pages,guest);
    return;
  }
  // Router restart: all saved addresses become unreachable at the same time.
  const before=ips.slice();
  edges.forEach(e=>e.clear());ads.clear();listeners.clear();
  ips.splice(0,3,"192.168.2.50","192.168.2.51","192.168.2.52");
  await Promise.all(pages.map(async(p,i)=>{
    await p.evaluate(ip=>{window.newAddress=ip;},ips[i]);
    for(const ip of before)await emit(i,"peer:"+ip+":lost");
  }));
  await host.fill("[data-ag=venue]","New subnet");
  await host.press("[data-ag=venue]","Tab");
  await speaker.fill("[data-sp=title]","Kept after router restart");
  await speaker.press("[data-sp=title]","Tab");
  await T.eventually(async()=>ads.size===1&&[...ads.values()][0]===label&&
    (await Promise.all(pages.map(T.stored))).every(text=>{
      const s=JSON.parse(text);
      return s.mid===mid&&s.agenda.venue==="New subnet"&&text.includes("Kept after router restart")&&
        s.rows.tt.length===1&&s.rows.tt[0].end;
    }),"rediscovery after every address changes",40000);
  T.noErrors(...pages);
};
