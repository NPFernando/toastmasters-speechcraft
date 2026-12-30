const T=require("./lib");
module.exports=async browser=>{
 for(const [width,height] of [[320,620],[412,745],[844,390],[820,1000]]){
  const p=await T.device(browser,{url:T.FILE,phone:true});
  await p.setViewportSize({width,height});
  await p.click("#showHost");
  await p.locator("#hostSolo").scrollIntoViewIfNeeded();
  const scroll=()=>p.locator("#welcome").evaluate(el=>el.scrollTop);
  if(height<800)T.assert.ok(await scroll()>0);
  await p.click("#hostSolo");
  await p.waitForSelector("#wName");
  T.assert.equal(await scroll(),0,"Role selection must start at the top at "+width);
  T.assert.ok(await p.locator("#wName").evaluate(n=>n.getBoundingClientRect().top<innerHeight));
  await p.fill("#wName","Test speaker");
  const role=p.locator("[data-wrole=ttm]");
  await role.evaluate(n=>n.scrollIntoView({block:"center"}));
  await role.click();
  T.assert.ok(await scroll()>0,"Selecting another role must not return to the top");
  T.assert.equal(await p.inputValue("#wName"),"Test speaker");
  T.noErrors(p);await p.context().close();
 }
};
