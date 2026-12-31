const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async browser=>{
 const p=await T.device(browser,{url:T.FILE,phone:true});
 await T.solo(p,"Sample Speaker",["speaker"]);
 await p.click("[data-nav=report]");
 for(const view of ["summary","person:Sample Speaker"]){
   await p.selectOption("#recapView",view);
   await p.emulateMedia({media:"print"});
   assert(await p.isVisible("#report"));
   assert(!await p.isVisible("#repPick"));
   const copy=await p.innerText("#report");
   assert.match(copy,view==="summary"?/Meeting summary/:/Individual report.*Sample Speaker/);
   if(!T.IS_WEBKIT){
     const pdf=await p.pdf({format:"A4",preferCSSPageSize:true});
     assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
     assert(pdf.length>4000);
   }
   await p.emulateMedia({media:"screen"});
 }
 await p.click("#closeReport");
 await p.waitForSelector("#reportWrap",{state:"hidden"});
 await p.emulateMedia({media:"print"});
 assert(!await p.isVisible("#report"),"Print preview must not reopen a closed individual report");
 await p.emulateMedia({media:"screen"});
 await p.click("[data-nav=report]");
 assert.equal(await p.inputValue("#recapView"),"full");
 await p.keyboard.press("Escape");
 await p.waitForSelector("#reportWrap",{state:"hidden"});
 await p.emulateMedia({media:"print"});
 assert(!await p.isVisible("#report"));
 T.noErrors(p);
};
