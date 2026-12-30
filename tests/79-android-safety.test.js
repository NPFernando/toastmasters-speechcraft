const T=require("./lib"),path=require("node:path");
module.exports=async browser=>{
 const ctx=await browser.newContext({viewport:{width:360,height:800}});
 try{
   const p=await ctx.newPage();
   await p.route("https://appassets.androidplatform.net/",r=>r.fulfill({path:path.join(T.ROOT,"index.html"),contentType:"text/html; charset=utf-8"}));
   await p.addInitScript(()=>{
     window.drafts=[];window.prompt=(msg,data)=>{
       if(msg==="portal:safety-email"){drafts.push(data);return drafts.length===1?"unavailable":"opened";}
       return "";
     };
   });
   await p.goto("https://appassets.androidplatform.net/");
   await T.solo(p,"Solo",["timer"]);
   await p.click('[data-nav="more"]');await p.click("#safetyReport");
   await p.fill("#safetyText","Synthetic review only");await p.click("#safetyReview");
   T.assert.deepEqual(await p.evaluate(()=>window.drafts),[]);
   await p.click("#safetyEmail");T.assert.match(await p.innerText("#safetyStatus"),/manually/);
   await p.click("#safetyEmail");T.assert.match(await p.innerText("#safetyStatus"),/cannot confirm/);
   const text=await p.inputValue("#safetyBody");
   T.assert.deepEqual(await p.evaluate(()=>window.drafts),[text,text]);
   T.assert.ok(!text.includes("Solo"));
 }finally{await ctx.close();}
};
