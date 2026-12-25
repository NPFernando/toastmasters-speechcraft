const T=require("./lib"),fs=require("fs"),assert=require("node:assert/strict");
module.exports=async b=>{
  const make=()=>T.device(b,{url:T.FILE}), source=await make(), target=await make();
  const key="speechcraftMeeting.v2",index="speechcraft.clubs.v1",pass="qa-only-Vault-7364";
  await T.solo(source,"Vault7364",["coord"]);await T.setCoordPin(source);await T.addMembers(source,["Test7364"]);
  await source.evaluate(()=>{
    const state=JSON.parse(localStorage["speechcraftMeeting.v2"]);
    localStorage.speechcraftRecords=JSON.stringify([{at:1,why:"QA",mid:state.mid,label:"Vault7364",data:JSON.stringify({app:"speechcraft-meeting",version:2,state})}]);
    localStorage.speechcraftFeedback='{"qa":{}}';localStorage.speechcraftProgress='{"qa":{}}';
  });
  const menu=async(p,id)=>{await p.evaluate(()=>document.querySelector("#privacyBtn").click());await p.click("#"+id)};
  const close=p=>p.evaluate(()=>document.querySelector("dialog[open]:last-of-type").close());
  const save=async id=>{
    const download=source.waitForEvent("download");
    await menu(source,id);
    if(id!=="plainBackup"){
      await source.fill("#filePass",pass);await source.fill("#fileRepeat",pass);
      await source.click("dialog[open] form [type=submit]");
    }
    const bytes=fs.readFileSync(await (await download).path());
    await source.waitForSelector("#verifyDownload");await close(source);return bytes;
  };
  const plain=await save("plainBackup"),transfer=await save("transferWorkspace");
  assert(!transfer.includes("Test7364"));assert(plain.includes("Test7364"));
  if(process.env.QA_TRANSFER_DIR)for(const [name,data] of Object.entries({plain,transfer}))fs.writeFileSync(require("path").join(process.env.QA_TRANSFER_DIR,name+".json"),data);
  const legacy=JSON.parse(plain);legacy.version=2;delete legacy.sha256;
  const original=await target.evaluate(k=>localStorage.getItem(k),key);
  const select=async(buf,pw,verify=false)=>{
    if(verify){const pick=target.waitForEvent("filechooser");await menu(target,"checkBackup");await pick;}
    await target.setInputFiles("#restoreFile",{name:"copy.json",mimeType:"application/json",buffer:buf});
    if(pw){await target.fill("#filePass",pw);await target.click("dialog[open] form [type=submit]");}
  };
  const status=async text=>{await target.locator("dialog[open]").filter({hasText:text}).first().waitFor({timeout:4000});await close(target);};
  const list=()=>target.evaluate(k=>JSON.parse(localStorage[k]||"[]"),index);
  await target.setViewportSize({width:320,height:600});
  await target.evaluate(()=>document.querySelector("#privacyBtn").click());
  assert(await target.locator(".fileCentre").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await close(target);
  await select(Buffer.from(JSON.stringify(legacy)),null,true);await status("Older file");
  await select(plain,null,true);await status("Integrity verified");
  await select(Buffer.from(plain.toString().replace("Test7364","Wrong")));await status("Integrity check failed");
  await select(transfer,"incorrect");await status("Incorrect password");
  await select(plain);await target.click("dialog[open] [data-cancel]");
  assert.deepEqual(await list(),[]);
  await target.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="speechcraft.clubs.v1"){Storage.prototype.setItem=set;throw new DOMException("Full","QuotaExceededError")}return set.call(this,k,v)}});
  await select(transfer,pass);await T.acceptDecision(target,"Save separate copy");await status("Not enough space");
  assert.equal(await target.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes(".club")&&k!=="speechcraft.clubs.v1").length),0);
  for(const msg of ["Copy saved and verified","Already imported"]){
    await select(transfer,pass);await T.acceptDecision(target,"Save separate copy");await status(msg);
    assert.equal((await list()).length,1);
  }
  const suffix="."+(await list())[0].id;
  const read=(p,k)=>p.evaluate(k=>localStorage.getItem(k),k);
  for(const k of ["speechcraftRecords","speechcraftFeedback","speechcraftProgress"])assert.equal(await read(target,k+suffix),await read(source,k));
  assert.equal(JSON.parse(await read(target,key+suffix)).mid,JSON.parse(plain).state.mid);
  assert.equal(await read(target,key),original);
  T.noErrors(source,target);
};
