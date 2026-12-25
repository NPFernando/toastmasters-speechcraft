const T=require("./lib"),assert=require("node:assert/strict");
module.exports=async b=>{
 const p=await T.device(b,{url:T.FILE,phone:true});
 const fits=async label=>{const result=await p.evaluate(()=>{const width=innerWidth;return {overflow:document.documentElement.scrollWidth-width,offscreen:Array.from(document.querySelectorAll('button,input,select')).filter(x=>x.getBoundingClientRect().right>width+2&&x.offsetWidth&&x.closest('#welcome.on,dialog[open],#view')).map(x=>x.id||x.className).slice(0,6)}});assert(result.overflow<=1&&result.offscreen.length===0,label+JSON.stringify(result));};
 await p.setViewportSize({width:320,height:700});
 const menu=()=>p.locator(".familyBar button").first().click();
 await menu();await p.selectOption("dialog[open] [data-text-size]","extra");
 await p.click('dialog[open] [data-theme-set="dark"]');
 assert(await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>20));
 await fits("menu ");await p.keyboard.press("Escape");
 for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:700});await fits("home "+width);
 }
 await p.setViewportSize({width:320,height:700});await p.reload();await p.waitForSelector("#wSolo");
 assert(await p.evaluate(()=>document.documentElement.classList.contains("extraText")));
 await p.click("#wSolo");await fits("roles ");await T.pickWho(p,"New Guest",["member"]);
 await fits("participant ");assert(!await p.isVisible("#noteText"));
 await p.click("#participantFeedback summary");await p.waitForSelector("#noteText");await fits("feedback ");
 await p.click("#followMeeting");await p.waitForSelector(".dash-hero");await fits("now ");
 const fs=require("fs"),vm=require("vm"),path=require("path"),ctx={};
 const code=fs.readFileSync(path.join(T.ROOT,"src/js/core/timer-logic.js"),"utf8");
 vm.runInNewContext(code.match(/function signalName[^\n]+/)[0],ctx);
 assert.match(ctx.signalName("sg"),/●.*Minimum/);assert.match(ctx.signalName("sa"),/▲.*Wrap/);assert.match(ctx.signalName("sr"),/■.*Finish/);
 T.noErrors(p);
};
