/* The system owns Back at the root and while the keyboard is open.
   Register only while the activity has a local layer to dismiss. */
if(packagedPortal) (function(){
  var enabled=false, last=null, queued=false, historyViews=[];
  function currentOverlay(){
    return document.querySelector('body > [role="dialog"].on:not([inert])');
  }
  function action(){
    var dialogs=document.querySelectorAll("dialog[open]"), top=dialogs[dialogs.length-1];
    if(top)return function(){
      if(top.querySelector("#scanClose")){stopScan();return;}
      // Back cancels a decision, never the primary action or a join approval.
      if(typeof top.requestClose==="function") top.requestClose();
      else if(top.dispatchEvent(new Event("cancel",{cancelable:true}))&&top.open) top.close();
    };
    var overlay=currentOverlay();
    if(overlay){
      if(overlay.id==="proj")return closeProj;
      if(overlay.id==="stage")return closeStage;
      if(overlay.id==="welcome"){
        if(overlay.querySelector("#hostPanel:not([hidden])"))return ()=>showHost(false);
        var button=overlay.querySelector("#wCancel,#wToJoin2");
        if(button)return ()=>button.click();
        var expanded=overlay.querySelector("details[open]");
        if(expanded)return ()=>{expanded.open=false;};
        if(PRACTICE)return confirmPracticeExit;
        if(L.setup&&!W.fresh&&(!NET.mode||NET.synced))return ()=>closeWelcome(true);
        return null;
      }
      return function(){
        var close=overlay.querySelector("#closeReport,#connClose,#voteClose,#winClose,#aboutClose,#qrClose,#ccClose,#fbClose,#howClose");
        if(close)close.click();else overlay.classList.remove("on");
      };
    }
    if(document.getElementById("moreMenu").classList.contains("on"))return window.openMoreMenu;
    if(curView()!=="role")return function(){
      var prev=historyViews.pop()||"role";
      setView(prev);
      document.querySelector('#bnav [aria-current]')?.focus({preventScroll:true});
    };
    return PRACTICE?confirmPracticeExit:null;
  }
  document.getElementById("bnav").addEventListener("click",function(e){
    var next=e.target.closest("[data-nav]")?.dataset.nav;
    if(next==="role")historyViews=[];
    else if((next==="agenda"||next==="now")&&next!==curView())
      historyViews=curView()==="role"?[]:[curView()];
  },true);
  // Preview the current layer only. A peer update may replace it mid-swipe.
  var gesture=null;
  function backTarget(){
    var dialogs=document.querySelectorAll("dialog[open]"), overlay=currentOverlay();
    if(dialogs.length)return dialogs[dialogs.length-1];
    if(overlay?.id==="welcome")return overlay.querySelector("#hostPanel:not([hidden]),#wCancel,#wToJoin2,details[open]")||overlay;
    return overlay||document.querySelector("#moreMenu.on")||curView();
  }
  function sameBackTarget(){
    return gesture&&gesture.target===backTarget()&&gesture.mid===S.mid&&gesture.role===L.role&&
      gesture.view===curView()&&gesture.private===document.body.classList.contains("privateTimer");
  }
  function clearBackHint(){
    gesture?.hint.remove();
    gesture=null;
  }
  window.addEventListener("portal-back-start",function(){
    clearBackHint();
    if(!enabled||!action())return;
    var target=backTarget(),hint=document.createElement("div");
    var next=historyViews[historyViews.length-1]||"role";
    hint.className="backHint";hint.setAttribute("aria-hidden","true");
    hint.textContent=action()===confirmPracticeExit?"Exit practice?":typeof target==="string"?"Back to "+({role:"My role",now:"Now",agenda:"Agenda"})[next]:
      target.matches("dialog.decision")?"Cancel":target.id==="proj"?"Back":"Close";
    gesture={target,mid:S.mid,role:L.role,view:curView(),hint,private:document.body.classList.contains("privateTimer")};
    if(!gesture.private)(typeof target!=="string"&&target.matches("dialog")?target:document.body).appendChild(hint);
  });
  window.addEventListener("portal-back-progress",function(e){
    if(!sameBackTarget()){clearBackHint();return;}
    gesture.hint.style.setProperty("--back-step",String(Math.min(10,Math.max(0,Number(e.detail)||0))));
  });
  window.addEventListener("portal-back-cancel",clearBackHint);
  window.addEventListener("pagehide",clearBackHint);
  document.addEventListener("visibilitychange",function(){if(document.hidden)clearBackHint();});
  window.addEventListener("portal-back-commit",function(){
    var valid=sameBackTarget();
    clearBackHint();
    if(valid)commitBack();
  });
  function refresh(){
    queued=false;
    var needed=!!action();
    if(gesture&&(!needed||!sameBackTarget()))clearBackHint();
    if(needed!==last){last=needed;window.prompt("portal:back-state",needed?"1":"0");}
  }
  function schedule(){
    if(enabled&&!queued){queued=true;queueMicrotask(refresh);}
  }
  window.addEventListener("portal-back-ready",function(){
    if(!enabled){
      enabled=true;
      new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,
        attributeFilter:["open","class","inert","hidden","aria-current"]});
    }
    last=null;schedule();
  });
  function commitBack(){
    clearBackHint();
    if(!enabled)return;
    var dismiss=action();
    if(dismiss)dismiss();
    schedule();
  }
  window.addEventListener("portal-back",commitBack);
})();
