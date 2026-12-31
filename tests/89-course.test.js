const T=require("./lib");
module.exports=async browser=>{
  const c=await T.device(browser,{url:T.SITE}), code=await T.host(c,"Lead",["coord"]);
  await T.setCoordPin(c);
  await c.click(".clubSetup summary:visible");
  await c.selectOption('[data-ag="meetingType"]',"speechcraft");
  const p=await T.device(browser,{phone:true,url:T.SITE});
  await T.join(p,code,"Learner",["speaker"]);
  await c.click("#meetingDetails summary");
  for(const length of [4,6,8]){
    const label="Session "+length+" of "+length;
    await c.selectOption("#mWeek",label);
    await T.eventually(async()=>JSON.parse(await T.stored(p)).meta.week===label,"session shared");
  }
  await p.fill("[data-sp=title]","A fresh start");await p.press("[data-sp=title]","Tab");
  await T.eventually(async()=>(await T.stored(c)).includes("A fresh start"),"learner edit");
  await c.evaluate(()=>document.querySelector("#guidesBtn").click());
  const guides=c.locator("#report .guideHandover");
  T.assert.equal(await guides.count(),15);
  for(const text of ["Ballot counter","Online facilitator","Education officer","Course participant","Topicsmaster","Ah-Counter"])
    T.assert.ok((await c.innerText("#report")).includes(text),text);
  const q=await T.device(browser,{url:T.SITE});
  await T.solo(q,"Planner",["coord"]);await T.setCoordPin(q);
  await q.click("#meetingDetails summary");
  for(const [a,b] of [["Session 3 of 4","Session 4 of 4"],["Session 6 of 6","Graduation"],["Session 1 of 8","Session 2 of 8"]]){
    await q.selectOption("#mWeek",a);
    await q.evaluate(()=>document.getElementById("newMeeting").click());
    await T.acceptDecision(q,"Prepare next meeting");
    await T.eventually(async()=>await q.inputValue("#mWeek")===b,b);
  }
  T.noErrors(c,p,q);
};
