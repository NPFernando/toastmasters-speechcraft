const T=require("./lib"),assert=require("node:assert/strict");
module.exports=b=>require("./38-host-replacement.test")(b,false,async({host,timer,speaker,device,ips,pages,ads,mid,isolate,heal,edges})=>{
 for(let i=3;i<5;i++){
   const p=await device(i);
   await p.click("#wifiFind");await p.click("[data-nearby]");
   await host.waitForSelector("#wifiAccept");
   assert.equal(await p.innerText("#wbox .code"),await host.innerText("dialog .code"));
   await host.click("#wifiAccept");await p.waitForSelector("#wGrid");
   await T.pickWho(p,"Guest"+i,["member"]);
 }
 await host.click("#connBtn");
 const matching=async()=>/5 of 5 saved and matching/.test(await host.innerText("#connBox"));
 await T.eventually(matching,"initial five copies",30000);
 await timer.click("[data-tab=tt]");await timer.fill("#qname","Taylor");await timer.click("#qstart");
 await T.eventually(async()=>JSON.parse(await T.stored(host)).rows.tt.length===1,"timer shared");
 isolate();
 await T.eventually(()=>[...ads.keys()].filter(i=>i!==0).length===1,"backup elected",18000);
 await T.eventually(async()=>/Partly connected/.test(await speaker.innerText("#connTxt")),"no false synced label",16000);
 const title="First 65 Rapid input";
 const field=speaker.locator("[data-sp=title]");
 await field.pressSequentially(title,{delay:10});
 assert.equal(await field.inputValue(),title);
 await field.press("Tab");
 await timer.click("[data-act=livestop]");
 for(const i of [3,4]){
   await pages[i].evaluate(()=>window.newAddress="");
   await T.eventually(()=>!edges[i].size,"routes detached",5000);
 }
 await T.sleep(18000);
 heal();
 for(const i of [4,3])await pages[i].evaluate(x=>window.newAddress=x,ips[i]);
 await T.eventually(async()=>ads.size===1&&await matching(),"one advertiser and five confirmed copies",45000);
 for(const p of pages){
   const s=JSON.parse(await T.stored(p));
   assert.equal(s.mid,mid);
   assert.equal(s.rows.tt.length,1);assert(s.rows.tt[0].end);
   assert.equal(s.speeches.filter(x=>x.title===title).length,1);
   assert.equal(s.crew.filter(x=>x.kind==="person").length,5);
 }
 T.noErrors(...pages);
},{five:true});
