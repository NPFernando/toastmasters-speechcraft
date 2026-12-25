const T = require("./lib");
module.exports = browser => require("./38-host-replacement.test")(browser,false,async ({host,timer,speaker,mid})=>{
  for(const p of [host,timer,speaker]) await p.click("#meetingDetails summary");
  const record = async p => JSON.parse(await T.stored(p));
  await host.click(".clubSetup summary:visible");
  await host.selectOption('[data-ag="format"]',"Hybrid");
  for(const type of ["workshop","club","speechcraft"]){
    await host.selectOption('[data-ag="meetingType"]',type);
    for(const page of [host,timer,speaker]){
      await T.eventually(async()=>{
        const {agenda}=await record(page);
        return agenda.meetingType===type && agenda.format==="Hybrid";
      },"shared "+type,20000);
      T.assert.equal((await record(page)).mid,mid);
      await T.eventually(async()=>await page.isVisible("#mWeek")===(type==="speechcraft"),"week visibility");
    }
  }
  T.noErrors(host,timer,speaker);
});
