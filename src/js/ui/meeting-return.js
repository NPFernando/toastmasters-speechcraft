/* Keep one local bookmark per workspace. Never write scroll events to meeting
   state or capture form values, passwords, invites or dialog content here. */
var meetingReturn=(function(){
  var key=LKEY+".place", timer, pending, frame;
  function placeStorage(){return packagedPortal?localStorage:sessionStorage;}
  function scope(){return JSON.stringify([S.mid,L.role,crewId(),L.me||""]);}
  function section(){
    if(curView()!=="role")return curView();
    return [L.role,inFocus(),L.role==="coord"?coTab():L.role==="timer"?L.tab:""].join("/");
  }
  function allowed(){
    return L.setup&&!resetting&&!document.body.classList.contains("privateTimer")&&
      !document.querySelector("#welcome.on,#proj.on,#stage.on");
  }
  function read(){
    try{
      var p=JSON.parse(placeStorage().getItem(key));
      if(p&&p.scope===scope()&&["now","role","agenda"].includes(p.view)&&
        Number.isFinite(p.y)&&p.y>=0&&Number.isFinite(p.at)&&p.at<=Date.now()&&Date.now()-p.at<12*3600000)return p;
    }catch(e){}
    return null;
  }
  function recordPlace(){
    clearTimeout(timer);
    if(!allowed()||frame)return;
    var p={scope:scope(),section:section(),view:curView(),y:Math.round(Math.max(0,scrollY)),at:Date.now()};
    try{placeStorage().setItem(key,JSON.stringify(p));}catch(e){}
  }
  function restore(){
    var p=read();
    if(!allowed()||!p||p.view!==curView()||p.section!==section())return false;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(function(){
      frame=0;
      if(!allowed()||p.scope!==scope()||p.section!==section())return;
      window.scrollTo({top:p.y,behavior:"instant"});
    });
    return true;
  }
  function cancelReturn(){cancelAnimationFrame(frame);frame=0;}
  ["pointerdown","keydown","wheel","touchstart"].forEach(function(type){
    window.addEventListener(type,cancelReturn,{capture:true,passive:true});
  });
  function pause(){if(!pending)recordPlace();pending=true;}
  function resume(){if(pending){pending=false;restore();}}
  window.addEventListener("scroll",function(){
    clearTimeout(timer);
    if(!document.hidden&&allowed())timer=setTimeout(recordPlace,220);
  },{passive:true});
  document.addEventListener("visibilitychange",function(){if(document.hidden)pause();else resume();});
  window.addEventListener("pagehide",pause);
  window.addEventListener("pageshow",resume);
  return {remember:recordPlace,restore,savedView:function(){return read()?.view||"role";},clear:function(){
    cancelReturn();clearTimeout(timer);pending=false;
    try{placeStorage().removeItem(key);}catch(e){}
  }};
})();
