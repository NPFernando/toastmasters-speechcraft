const T=require("./lib"),path=require("path");
module.exports=async browser=>{
  const p=await browser.newPage({viewport:{width:390,height:850}});
  const url="https://appassets.androidplatform.net/";
  await p.route(url,r=>r.fulfill({path:path.join(T.ROOT,"index.html"),contentType:"text/html; charset=utf-8"}));
  await p.goto(url);await T.solo(p,"Test speaker",["speaker"]);
  await p.fill("[data-sp=title]","Keep my draft");await p.press("[data-sp=title]","Tab");
  const key="speechcraftMeeting.v2";
  const original=await p.evaluate(k=>localStorage[k],key);
  await p.click("#meetingDetails summary");await p.selectOption("#mWeek","Session 3 of 6");
  const saved=async()=>p.evaluate(k=>JSON.parse(localStorage[k]),key);
  const chosen=await saved();
  T.assert.equal(chosen.meta.week,"Session 3 of 6");
  await T.eventually(()=>p.evaluate(k=>new Promise(resolve=>{
    const db=indexedDB.open("scc-session-choice");
    db.onsuccess=()=>{
      const read=db.result.transaction("choices").objectStore("choices").get(k);
      read.onsuccess=()=>{db.result.close();resolve(read.result?.week==="Session 3 of 6");};
    };
  }),key),"session receipt committed");
  async function restart(state){
    await p.evaluate(([k,v])=>{localStorage[k]=JSON.stringify(v);},[key,state]);
    await p.reload();await p.waitForSelector("#meetingSummary",{state:"attached"});
  }
  await restart(JSON.parse(original));
  await T.eventually(async()=>(await saved()).meta.week==="Session 3 of 6","restore lost choice");
  T.assert.equal((await saved()).mid,chosen.mid);
  T.assert.equal((await saved()).speeches.filter(x=>x.title==="Keep my draft").length,1);
  const newer=JSON.parse(original);newer.meta.u=chosen.meta.u+1;newer.meta.week="Session 4 of 6";
  await restart(newer);await p.waitForSelector("#meetingSummary");
  T.assert.equal((await saved()).meta.week,"Session 4 of 6");
  const other=JSON.parse(original);other.mid="different-meeting";
  await restart(other);await p.waitForSelector("#meetingSummary");
  T.assert.equal((await saved()).meta.week,"");
  await p.close();
};
