const T=require("./lib");
module.exports=async browser=>{
 const p=await T.device(browser,{url:T.SITE,phone:true,firstMeeting:true});
 await p.waitForSelector("#scanInvite");
 const initial=await T.stored(p);
 await p.evaluate(()=>{
   window.syntheticRequests=[];
   Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:async options=>{
     window.syntheticRequests.push(options);
     throw new DOMException("Synthetic permission denied","NotAllowedError");
   }}});
 });
 await p.click("#scanInvite");
 const d=p.locator("dialog[open]");
 await d.getByText(/Camera unavailable/).waitFor();
 T.assert.ok(await d.locator('input[type=file]').count());
 T.assert.ok(await d.locator('video').evaluate(v=>v.hidden&&!v.srcObject));
 await d.getByRole("button",{name:"Close scanner",exact:true}).click();
 await p.fill("#wCode","ABCDEF");
 T.assert.equal(await p.inputValue("#wCode"),"ABCDEF");
 const calls=await p.evaluate(()=>window.syntheticRequests);
 T.assert.equal(calls.length,1);T.assert.equal(calls[0].audio,false);
 T.assert.equal(await T.stored(p),initial);
 T.assert.ok(!JSON.parse(await p.evaluate(()=>localStorage.getItem("speechcraftMeeting.local")||"{}")).conn);
 T.noErrors(p);
};
