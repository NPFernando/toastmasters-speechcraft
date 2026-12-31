const T = require("./lib");
module.exports = async browser => {
  const roles=['timer','speaker','coord','keynote','president','saa','tmod','ge','ttm','rrm','ah','gram','seval','tteval','member'];
  const t=await T.device(browser,{phone:true,url:T.FILE+"?as=practice"});
  t.setDefaultTimeout(3100);
  for(let i=0;i<roles.length;i++){let r=roles[i];
  if(i===0)await t.click("#wSolo");
  else{await t.evaluate(()=>document.querySelector('#homeBtn').click());
  await t.click("#wChange")}await T.pickWho(t,'Sample visitor',[r]);
  let task=await t.locator('#roleTasks').innerText();
  T.assert.ok((await t.innerText('#roleTasks .taskNext')).length>15,r);
  await t.click('[data-steps]');
  T.assert.ok(task.length>0,r);
  T.assert.equal(await t.locator('.taskSteps li').count(),3,r);
  T.assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,r);
  await t.click('[data-tipsdone]')}T.noErrors(t)
};
