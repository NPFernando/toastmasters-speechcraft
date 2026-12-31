const T=require("./lib");
// Five isolated browser contexts share 15 duties. Keep the two Alex identities separate.
module.exports=async browser=>{
  const slots=[
    ["Lead",["coord","president","saa"]],
    ["Riley",["tmod","ttm","rrm"]],
    ["Alex",["timer","ah","gram"]],
    ["Alex",["speaker","keynote","member"]],
    ["Sam",["ge","seval","tteval"]]
  ];
  const pages=[];
  let code;
  for(const [name,roles] of slots){
    const page=await T.device(browser,{url:T.SITE,phone:pages.length%2===1});
    pages.push(page);
    if(code)await T.join(page,code,name,roles);
    else {code=await T.host(page,name,roles);await T.setCoordPin(page);}
  }
  const [host,,timer,speaker]=pages;
  await host.click("[data-nav=now]");
  const read=async p=>JSON.parse(await T.stored(p));
  const mid=(await read(host)).mid;
  const allRoles=async()=>{
    for(const p of pages){
      const s=await read(p);
      if(s.mid!==mid||s.crew.filter(x=>x.kind==="person").length!==5)return false;
      const chosen=s.roleChoices.filter(x=>x.on);
      if(chosen.length!==15||new Set(chosen.map(x=>x.role)).size!==15)return false;
      for(const [name,roles] of slots){
        if(!s.crew.some(person=>person.kind==='person'&&(name==='Alex'&&roles.includes('speaker')?person.name.startsWith('Alex #'):person.name===name)&&roles.every(role=>chosen.some(x=>x.role===role&&x.person===person.id))))return false;
      }
    }
    return true;
  };
  await T.eventually(allRoles,"15 assignments with two distinct Alex records",30000);
  await speaker.fill("[data-sp=title]","Five perspectives");
  await speaker.press("[data-sp=title]","Tab");
  await timer.click("[data-tab=tt]");
  await timer.fill('#view input[placeholder^="Speaker name"]',"Riley");
  await timer.click("#qstart");
  await T.eventually(async()=>!!(await read(host)).rows.tt[0]?.start,"live timing");
  await T.eventually(async()=>/Riley.*running/.test(await host.innerText("#deskTimers")),"coordinator sees running timer");
  T.assert.match(await host.innerText("#deskClosing"),/Check active timers/);
  await T.eventually(async()=>/Stop only when/.test(await timer.innerText("#roleTasks .taskNext")),"live timer instruction");
  await timer.click("[data-act=livestop]");
  await T.eventually(async()=>(await Promise.all(pages.map(read))).every(s=>
    s.rows.tt.length===1&&s.rows.tt[0].end&&s.speeches.filter(x=>x.title==="Five perspectives").length===1
  ),"one timed turn and one speech on every copy",30000);
  await T.eventually(allRoles,"all assignments retained");
  await T.eventually(async()=>/No active timers/.test(await host.innerText("#deskTimers")),"timer cleared");
  await host.click("[data-desk=after]");
  await host.click("#finStart");
  await host.click("[data-nav=now]");
  await T.eventually(async()=>/Awaiting confirmation/.test(await host.innerText("#deskClosing")),"pending closing roles");
  T.noErrors(...pages);
};
