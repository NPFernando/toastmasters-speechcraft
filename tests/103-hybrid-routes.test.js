const T=require("./lib");
module.exports=async browser=>{
  let link;
  async function joinHybrid(host,p,label){
    await host.click("#connBtn");
    await host.click("#hybridStart");await T.acceptDecision(host,"Share online");
    await host.evaluate(()=>Object.defineProperty(navigator,"share",{value:async item=>window.shared=item.url}));
    await host.click("#hybridShare");
    link=await host.evaluate(()=>window.shared);
    T.assert.ok(link.endsWith("&near="+label));
    T.assert.equal(await host.locator("#connBox .qr").count(),1);
    await host.click("#connClose");
    await p.locator("#wCode").evaluate((el,url)=>{
      const data=new DataTransfer();data.setData("text/plain",url);
      el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));
    },link);
    await p.click("#wJoin");
  }
  await require("./38-host-replacement.test")(browser,true,async({host,timer,speaker,mid,faults})=>{
    await host.click("#connBtn");
    const remote=await T.device(browser);
    await remote.goto(T.SITE+new URL(link).hash);
    await host.waitForSelector("[data-decline]",{timeout:15000});
    T.assert.match(await host.innerText("#connTxt"),/Guests waiting/);
    T.assert.notEqual(JSON.parse(await T.stored(remote)).mid,mid);
    await host.click("[data-decline]");
    await remote.waitForSelector("#wCode");
    T.assert.notEqual(JSON.parse(await T.stored(remote)).mid,mid);
    await remote.goto(T.SITE+new URL(link).hash);
    await host.click("[data-admit]",{timeout:15000});
    await remote.waitForSelector("#wGrid");
    await T.pickWho(remote,"Remote",["gram"]);
    await T.eventually(async()=>/Remote · Online/.test(await host.innerText("#connBox"))&&/Taylor · In room/.test(await host.innerText("#connBox")),"transport labels");
    faults.offline=2;
    await T.sleep(2000);
    await speaker.fill("[data-sp=title]","Travel edit");
    await speaker.press("[data-sp=title]","Tab");
    await host.waitForSelector("[data-admit]",{timeout:30000});
    T.assert.match(await host.innerText("#connBox"),/Taylor · Reconnecting/);
    T.assert.ok(!(await T.stored(remote)).includes("Travel edit"));
    await host.click("[data-admit]");
    const all=[host,timer,speaker,remote];
    await T.eventually(async()=>(await Promise.all(all.map(T.stored))).every(text=>JSON.parse(text).mid===mid&&text.includes("Travel edit")),"online fallback merged",25000);
    faults.offline=null;
    await host.click("#hybridStop");
    await T.eventually(async()=>/Taylor · In room/.test(await host.innerText("#connBox"))||await speaker.evaluate(()=>!!JSON.parse(localStorage["speechcraftMeeting.local"]).conn?.wifi),"returned to Wi-Fi",35000);
    await speaker.fill("[data-sp=title]","Back in room");
    await speaker.press("[data-sp=title]","Tab");
    await T.eventually(async()=>(await Promise.all([host,speaker,timer].map(T.stored))).every(text=>JSON.parse(text).mid===mid&&text.includes("Back in room")),"local rejoin merged",18000);
    T.noErrors(...all);
  },{joinHybrid});
};
