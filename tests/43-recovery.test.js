const T=require("./lib");
const fs=require("node:fs"),path=require("node:path");
module.exports=async browser=>{
  const p=await T.device(browser,{phone:true});
  await T.solo(p,"Lead",["coord"]);
  await T.setCoordPin(p);
  const before=JSON.parse(await T.stored(p));
  await p.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==="speechcraftMeeting.v2")throw new DOMException("Full","QuotaExceededError");
      return write.call(this,k,v);
    };
    window.allowSave=()=>Storage.prototype.setItem=write;
  });
  await p.fill("[data-ag=venue]","Unsaved hall");
  await p.press("[data-ag=venue]","Tab");
  await p.waitForSelector("#storageAlarm");
  T.assert.equal(JSON.parse(await T.stored(p)).agenda.venue,before.agenda.venue);
  const wait=p.waitForEvent("download");
  await p.click("#storageAlarm button:first-of-type");
  const copy=JSON.parse(fs.readFileSync(await (await wait).path(),"utf8"));
  T.assert.equal(copy.state.agenda.venue,"Unsaved hall");
  T.assert.ok(!copy.state.privKeys);
  const picker=p.waitForEvent("filechooser");
  await p.click("#verifyDownload");
  await (await picker).setFiles({name:"qa.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(copy))});
  await p.locator("dialog[open]").filter({hasText:"Integrity verified"}).locator(".iconBtn").click();
  await p.evaluate(()=>window.allowSave());
  await p.click("#storageAlarm button:last-child");
  T.assert.equal(JSON.parse(await T.stored(p)).agenda.venue,"Unsaved hall");
  T.assert.equal(await p.locator("#storageAlarm").count(),0);
  T.noErrors(p);
  // Exercise the real receive handler in a throwaway page, including replay
  // from the previous meeting after a different host wins an election.
  const page=await browser.newPage();
  const html=fs.readFileSync(path.join(T.ROOT,"index.html"),"utf8")
    .replace("function onMsg(","window.receiveTest=onMsg;function onMsg(")
    .replace("function recoveryHTML(){","window.phaseCheck=()=>({NET,S,L,progPeople,summarise,histMeetings,mergeInto,shadowSync,commit,newMeetingCore,recordTimerClockOffset,timerClockTime});function recoveryHTML(){");
  await page.route("**/*",r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await page.goto("https://test.invalid/");
  page.on("dialog",d=>d.accept());
  const result=await page.evaluate(()=>{
    const a=phaseCheck(),s=a.S;
    a.L.devId="a";a.L.role="coord";a.L.roles=["coord"];
    s.agenda.venue="One";a.commit();
    const stale=structuredClone(s);
    const h=stale.versions["f.venue"][0];
    h.author="db";h.seen={db:1};h.id="other";h.value='"Two"';
    stale.agenda.venue="Two";
    a.mergeInto(s,stale);
    const history=a.summarise(s);
    const first={...history,roles:{Robin:["timer"]},identities:{robin:"person|1"}};
    const second={...history,roles:{Robin:["speaker"]},identities:{robin:"person|2"}};
    a.L.progAll=true;
    const separate=a.progPeople([first,second]).filter(x=>x.name==="Robin").length;
    localStorage.speechcraftFeedback=JSON.stringify({robin:{meetings:{old:{date:"2025"}}}});
    const legacy=a.histMeetings("Robin").length;
    const variants=s.versions["f.venue"].length;
    a.recordTimerClockOffset("remote",1000,9100,1200);
    const adjusted=a.timerClockTime({clockOwner:"remote"},2000);
    a.newMeetingCore(false,true);
    const next=phaseCheck().S.mid;
    a.NET.mode="host";a.NET.synced=true;
    stale.rows.tt.push({id:"late",name:"Late",start:10,end:45000,ord:1,u:2});
    for(let i=0;i<2;i++)receiveTest("return",{t:"state",host:true,synced:true,state:stale});
    const copies=JSON.parse(localStorage.speechcraftRecords).filter(r=>r.why.startsWith("Late changes"));
    return [separate,legacy,variants,adjusted,phaseCheck().S.mid===next,phaseCheck().S.rows.tt.length,copies.length,JSON.parse(copies[0].data).state.rows.tt.length];
  });
  T.assert.deepEqual(result,[2,1,2,10000,true,0,1,1]);
};