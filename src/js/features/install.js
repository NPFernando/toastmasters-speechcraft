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
    if(worker&&worker===reg.active&&worker.state==="activated"&&!reg.installing&&!reg.waiting){
      const response=await new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        const expiry=setTimeout(()=>{channel.port1.close();reject();},5000);
        channel.port1.onmessage=e=>{clearTimeout(expiry);channel.port1.close();resolve(e.data);};
        worker.postMessage({offline:repair?"repair":"check"},[channel.port2]);
      });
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
    welcomeDialog("Offline readiness","<p>App files are installed on this device. No browser download is needed.</p><p>Work offline on one device, or keep everyone on the same Wi-Fi for a nearby meeting. Online guests need internet.</p>",trigger);
    return;
  }
  const d=welcomeDialog("Offline readiness",'<p role="status" id="offlineStatus"></p><p>Repair needs internet and checks only app files. It leaves meetings and backups untouched. Nearby meetings require the Android app or laptop launcher.</p><div class="dialogActions"><button class="btn" id="offlineRetry">Check again</button><button class="btn" id="offlineRepair">Repair offline files</button></div>',trigger);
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
/* a newer version on the website: offer a one-tap update (never reload by itself, e.g. while someone is being timed) */
var updShown=false;
function checkForUpdate(){
  if(packagedPortal||wifiDesktop()||updShown||location.protocol==="file:"||!window.fetch) return;
  fetch("sw.js",{cache:"no-store"}).then(function(r){ return r.ok?r.text():""; }).then(function(t){
    var m=t&&t.match(/const RELEASE = \{"version":"([^"]+)"/); if(!m||m[1]===APP_VERSION) return;
    updShown=true; var el=document.createElement("div"); el.className="updbar"; el.setAttribute("role","status");
    el.innerHTML='🆕 A new version of the app is ready ('+esc(m[1].split(" ")[0])+'). <button class="btn sm" id="updNow">Update now</button><button class="linkbtn" id="updLater">Later</button>';
    document.body.appendChild(el);
    el.addEventListener("click",async function(e){ if(e.target.id==="updNow"){ if(anyRunning()&&!await askAction("Update now","Someone is being timed. The timer keeps running after the update, but update now?")) return; location.reload(); } else if(e.target.id==="updLater"){ el.remove(); } });
  }).catch(function(){});
}
setTimeout(checkForUpdate,20000); setInterval(checkForUpdate,300000);
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") checkForUpdate(); });
