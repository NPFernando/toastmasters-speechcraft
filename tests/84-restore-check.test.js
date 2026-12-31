const T=require("./lib"),path=require("node:path"),assert=require("node:assert/strict");
module.exports=async browser=>{
 const ctx=await browser.newContext({viewport:{width:360,height:800}});
 try{
  const p=await ctx.newPage();
  const url="https://appassets.androidplatform.net/";
  await p.route(url,r=>r.fulfill({path:path.join(T.ROOT,"index.html"),contentType:"text/html; charset=utf-8"}));
  await p.goto(url);
  const source=await T.device(browser,{url:T.FILE});
  await T.solo(source,"Synthetic",["timer"]);
  const data=await source.evaluate(()=>({app:"speechcraft-meeting",version:2,state:JSON.parse(localStorage["speechcraftMeeting.v2"])}));
  async function restore(text){
    await p.setInputFiles("#restoreFile",{name:"backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await T.acceptDecision(p,"Save separate copy");
    await p.locator("dialog[open]").filter({hasText:text}).first().waitFor({timeout:4000});
    await p.evaluate(()=>document.querySelector("dialog[open]").close());
  }
  await restore("The app will check");
  const id=await p.evaluate(()=>{
    const id=JSON.parse(localStorage["speechcraft.clubs.v1"])[0].id;
    localStorage.removeItem("speechcraftMeeting.v2."+id);

    return id;
  });
  await p.reload();
  await p.waitForSelector("#restoreWarning",{timeout:4000});
  await restore("previous restore is incomplete");
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["speechcraft.clubs.v1"]).map(c=>c.id)),[id]);
  await p.evaluate(()=>localStorage.removeItem("speechcraft.clubs.v1"));
  await p.reload();
  await p.waitForSelector("#restoreWarning",{timeout:4000});
  await restore("The app will check");
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["speechcraft.clubs.v1"]).map(c=>c.id)),[id]);
  await p.reload();
  await restore("Already imported");
  assert.equal(await p.isVisible("#restoreWarning"),false);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage["speechcraft.clubs.v1"]).map(c=>c.id)),[id]);
 }finally{await ctx.close();}
};
