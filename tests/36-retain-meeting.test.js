const T = require("./lib");
module.exports = async browser => {
  const p = await T.device(browser,{url:T.SITE});
  await T.solo(p,"Sample Coordinator",["coord"]);
  await T.setCoordPin(p);
  await T.addMembers(p,["Existing Person"]);
  await T.eventually(async()=>JSON.parse(await T.stored(p)).members.list.some(x=>x.name==="Existing Person"),"member persisted before reload");
  const before = JSON.parse(await T.stored(p));
  await p.reload();
  const reloaded = JSON.parse(await T.stored(p));
  T.assert.equal(reloaded.mid,before.mid,"same meeting after reload");
  T.assert.deepEqual(reloaded.members,before.members);
  await p.evaluate(()=>{
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==="speechcraftRecords") throw new DOMException("Full","QuotaExceededError");
      return write.call(this,k,v);
    };
  });
  await p.click("#homeBtn");
  const h = await T.device(browser,{url:T.SITE});
  const code = await T.host(h,"Second meeting",["timer"]);
  await p.fill("#wCode",code);
  await p.click("#wJoin");
  await T.eventually(()=>p._dialogs.some(x=>x.includes("Cannot save the current meeting")),"quota warning");
  const after = JSON.parse(await T.stored(p));
  T.assert.equal(after.mid,before.mid,"failed archive must prevent replacement");
  T.assert.deepEqual(after.members,before.members);
  T.noErrors(h,p);
};
