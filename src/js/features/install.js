/* ---------- install as an app ---------- */
var installEvt=null;
function isStandalone(){ try{ return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true; }catch(e){ return false; } }
function isIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1); }
function updateInstallBtn(){ var b=document.getElementById("installBtn"); if(!b) return; var web=window.isSecureContext && location.protocol!=="file:"; b.hidden=!web || isStandalone() || !(installEvt||isIOS()); }
function offlineWeb(){return !packagedPortal&&!wifiDesktop()&&location.protocol!=="file:";}
const offlineShell="%%OFFLINE_SHELL%%";
var offlineState="checking", offlineFlight=null;
const offlineLabels={
  checking:"Checking offline files…",repairing:"Repairing offline files…",
  ready:"Ready to use offline",missing:"Offline files incomplete",stale:"Offline update pending",
  unavailable:"Offline setup unavailable",unverified:"Offline setup not verified"
};
function offlineEntryHTML(){
  if(!offlineWeb())return "";
  return '<button id="offlineEntry" class="offlineEntry" type="button" aria-haspopup="dialog" data-state="'+offlineState+'">'+
    '<span role="status">'+offlineLabels[offlineState]+'</span><span aria-hidden="true">›</span></button>';
}
function offlineDisplay(state,message){
  offlineState=state;
  const entry=document.getElementById("offlineEntry");
  if(entry){entry.dataset.state=state;entry.querySelector("span").textContent=offlineLabels[state];}
  updateUI();
  const status=document.getElementById("offlineStatus");
  if(status)status.textContent=message||offlineLabels[state];
  for(const id of ["offlineRetry","offlineRepair"]){
    const button=document.getElementById(id);
    if(button)button.disabled=state==="checking"||state==="repairing";
  }
}
async function offlineProbe(repair){
  if(!window.isSecureContext||!("serviceWorker" in navigator))return "unavailable";
  let reg=await navigator.serviceWorker.getRegistration();
  if(reg&&reg.scope!==new URL("./",location.href).href)reg=null;
  if(!reg||repair)reg=await navigator.serviceWorker.register("sw.js",{updateViaCache:"none"});
  if(repair)await reg.update().catch(()=>{});
  // A cache name can exist before even the first response is verified.
  // Wait for this tab to be controlled, including first-time activation.
  for(let i=0;i<120;i++){
    const worker=navigator.serviceWorker.controller;
    if(worker&&worker===reg.active&&worker.state==="activated"){
      const response=await updateMessage(worker,{offline:repair?"repair":"check"});
      await inspectUpdate(reg);
      if(worker!==navigator.serviceWorker.controller)continue;
      if(response.shell!==offlineShell||response.version!==APP_VERSION)return "stale";
      return response.ok?"ready":"missing";
    }
    if(i>3&&!reg.installing&&!reg.waiting&&!reg.active)return "missing";
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  return "unverified";
}
function checkOfflineFiles(repair=false){
  if(offlineFlight)return offlineFlight;
  offlineDisplay(repair?"repairing":"checking");
  const details={
    ready:"Ready to use offline · "+APP_VERSION.split(" ")[0]+". All app files verified on this browser.",
    missing:"Offline files are missing or incomplete. Connect to the internet and repair before going offline.",
    stale:"This page and the offline copy differ. Reopen online when your meeting is finished, then check again.",
    unavailable:"Offline storage is unavailable. Use a secure browser with site storage enabled.",
    unverified:"Offline setup could not be verified. Stay online and check again before disconnecting."
  };
  let expiry;
  offlineFlight=Promise.race([offlineProbe(repair),new Promise(resolve=>{
    expiry=setTimeout(()=>resolve("unverified"),20000);
  })]).catch(()=>"unverified").then(state=>offlineDisplay(state,details[state]))
    .finally(()=>{clearTimeout(expiry);offlineFlight=null;});
  return offlineFlight;
}
if(offlineWeb()||packagedPortal){
  const menu=document.getElementById("offlineBtn");
  menu.hidden=false;
  menu.onclick=()=>{
    if(document.getElementById("moreMenu").classList.contains("on"))openMoreMenu();
    const b=document.getElementById("moreBtn");
    showOfflineCheck(b.getClientRects().length?b:document.querySelector("[data-nav=more]"));
  };
}
if(offlineWeb()){
  document.addEventListener("click",e=>{
    const button=e.target.closest("#offlineEntry");
    if(button)showOfflineCheck(button);
  });
  window.addEventListener("load",()=>checkOfflineFiles());
  navigator.serviceWorker?.addEventListener("controllerchange",()=>checkOfflineFiles());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkOfflineFiles();});
  window.addEventListener("offline",()=>checkOfflineFiles());
  window.addEventListener("online",()=>{if(offlineState!=="ready")checkOfflineFiles();});
}
function showOfflineCheck(trigger){
  if(packagedPortal){
    welcomeDialog("Offline readiness","<p>App files are installed on this device. No browser download is needed. Finish the meeting and confirm your work is saved before installing an Android update.</p><p>Work offline on one device, or keep everyone on the same Wi-Fi for a nearby meeting. Online guests need internet.</p>",trigger);
    return;
  }
  const d=welcomeDialog("Offline readiness",'<p role="status" id="offlineStatus"></p><p id="updateStatus" role="status"></p><div id="updateActions" hidden><div class="dialogActions"><button class="btn primary" id="updNow">Update now</button><button class="btn" id="updLater">Later</button></div></div><p>On reopening, this browser can recover damaged app files from a verified spare copy. Manual repair needs internet. It leaves meetings and backups untouched. Nearby meetings require the Android app or laptop launcher.</p><div class="dialogActions"><button class="btn" id="offlineRetry">Check again</button><button class="btn" id="offlineRepair">Repair offline files</button></div>',trigger);
  d.querySelector("#updNow").onclick=()=>applyUpdate(d);
  d.querySelector("#updLater").onclick=()=>{deferredShell=updateCandidate?.shell;d.close();updateUI();};
  d.querySelector("#offlineRetry").onclick=()=>checkOfflineFiles();
  d.querySelector("#offlineRepair").onclick=()=>checkOfflineFiles(true);
  offlineDisplay(offlineState);
  checkOfflineFiles();
}
window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); installEvt=e; updateInstallBtn(); });
window.addEventListener("appinstalled",function(){ installEvt=null; updateInstallBtn(); showToastMsg("📲 Installed — open Speaking Club Companion from your home screen"); });
document.getElementById("installBtn").addEventListener("click",function(){
  if(installEvt){ installEvt.prompt(); installEvt.userChoice.then(function(){ installEvt=null; updateInstallBtn(); }); return; }
  if(isIOS()) alert("To install on iPhone or iPad:\n\n1. Tap the Share button (square with an arrow) in Safari\n2. Choose \u201cAdd to Home Screen\u201d\n3. Tap Add");
});
updateInstallBtn();
// Keep the controlled page on its working release until the user chooses to switch.
let updateCandidate=null, deferredShell="", applying=false;
function safeUpdateHome(){
  return !!document.querySelector("#welcome.on #joinPanel:not([hidden])")&&W.step==="connect"&&
    !document.querySelector("#wCode")?.value&&!NET.mode&&!anyRunning()&&!S.run?.cur&&
    !failedWrites.size&&!recoveryFailures.size&&!resetting&&!document.body.classList.contains("privateTimer")&&
    !Array.from(document.querySelectorAll("dialog[open]")).some(d=>!d.querySelector("#offlineStatus"));
}
function updateMessage(worker,data){
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const expiry=setTimeout(()=>{channel.port1.close();reject();},8000);
    channel.port1.onmessage=e=>{clearTimeout(expiry);channel.port1.close();resolve(e.data);};
    worker.postMessage(data,[channel.port2]);
  });
}
function updateUI(){
  const c=updateCandidate, safe=c&&safeUpdateHome();
  const label=document.querySelector("#offlineEntry span");
  if(label)label.textContent=safe&&offlineState==="ready"&&c.shell!==deferredShell?"Verified update available":offlineLabels[offlineState];
  const note=document.querySelector("#updateStatus");
  if(!note||applying)return;
  note.textContent=!c?"":safe?"A verified update is ready. Updating will reopen the app.":"Update held. Finish timing, save your work and return Home after disconnecting.";
  document.querySelector("#updateActions").hidden=!safe;
}
async function inspectUpdate(reg){
  const worker=reg.waiting;
  if(!worker){updateCandidate=null;updateUI();return;}
  const result=await updateMessage(worker,{offline:"check"}).catch(()=>null);
  if(worker!==reg.waiting)return;
  updateCandidate=result?.ok&&result.shell&&result.shell!==offlineShell?{reg,worker,shell:result.shell}:null;
  updateUI();
}
async function applyUpdate(d){
  const c=updateCandidate;
  if(applying||!c||!safeUpdateHome()||c.worker!==c.reg.waiting){updateUI();return;}
  if(offlineFlight)await offlineFlight;
  if(applying||!d.open||!safeUpdateHome()||c.worker!==c.reg.waiting||c.shell!==updateCandidate?.shell){updateUI();return;}
  applying=true;
  const note=d.querySelector("#updateStatus"),button=d.querySelector("#updNow");
  button.disabled=true;note.textContent="Checking the update…";
  try{
    const reply=await updateMessage(c.worker,{offline:"apply",shell:c.shell});
    if(reply.busy){note.textContent="Save your work and close other tabs for this app, then try again.";return;}
    if(!reply.ok){
      updateCandidate=null;
      d.querySelector("#updateActions").hidden=true;
      const label=document.querySelector("#offlineEntry span");
      if(label)label.textContent=offlineLabels[offlineState];
      throw Error();
    }
    for(let i=0;i<80;i++){
      if(navigator.serviceWorker.controller===c.worker&&c.worker.state==="activated"){
        if(d.open&&safeUpdateHome())location.reload();
        return;
      }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error();
  }catch{note.textContent="Could not confirm the update. Keep this page open and check again online.";}
  finally{applying=false;button.disabled=false;}
}
if(offlineWeb()&&navigator.serviceWorker){
  navigator.serviceWorker.ready.then(reg=>{
    if(reg.scope!==new URL("./",location.href).href)return;
    const watch=()=>{
      const worker=reg.installing;
      if(worker)worker.addEventListener("statechange",()=>inspectUpdate(reg));
      inspectUpdate(reg);
    };
    reg.addEventListener("updatefound",watch);watch();
    const check=()=>{if(!document.hidden&&navigator.onLine)reg.update().catch(()=>{});};
    setInterval(check,300000);
    window.addEventListener("online",check);
    document.addEventListener("visibilitychange",check);
    document.addEventListener("input",e=>{if(e.target.id==="wCode")updateUI();});
  });
}
