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
    return null;
  }
  document.getElementById("bnav").addEventListener("click",function(e){
    var next=e.target.closest("[data-nav]")?.dataset.nav;
    if(next==="role")historyViews=[];
    else if((next==="agenda"||next==="now")&&next!==curView())
      historyViews=curView()==="role"?[]:[curView()];
  },true);
  function refresh(){
    queued=false;
    var needed=!!action();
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
  window.addEventListener("portal-back",function(){
    if(!enabled)return;
    var dismiss=action();
    if(dismiss)dismiss();
    schedule();
  });
})();
