/* ---------- install as an app ---------- */
var installEvt=null;
function isStandalone(){ try{ return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true; }catch(e){ return false; } }
function isIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1); }
function updateInstallBtn(){ var b=document.getElementById("installBtn"); if(!b) return; var web=window.isSecureContext && location.protocol!=="file:"; b.hidden=!web || isStandalone() || !(installEvt||isIOS()); }
function offlineWeb(){return !packagedPortal&&!wifiDesktop()&&location.protocol!=="file:";}
var offlineRegistration;
function registerOffline(){
  if(!window.isSecureContext||!("serviceWorker" in navigator))return Promise.resolve(null);
  return navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>null);
}
if(offlineWeb()){
  document.getElementById("offlineBtn").hidden=false;
  window.addEventListener("load",()=>{offlineRegistration=registerOffline();});
}
async function offlineProbe(repair){
  let registration=await (offlineRegistration||registerOffline());
  if(repair&&!registration)registration=await (offlineRegistration=registerOffline());
  if(!registration)return "Offline storage is unavailable. Check browser settings and try again online.";
  if(repair)await registration.update().catch(()=>{});
  await navigator.serviceWorker.ready;
  const worker=navigator.serviceWorker.controller;
  if(!worker)return "Offline setup is finishing. Reopen the app when the meeting ends to check again.";
  const response=await new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const expiry=setTimeout(()=>{channel.port1.close();reject();},19000);
    channel.port1.onmessage=e=>{clearTimeout(expiry);channel.port1.close();resolve(e.data);};
    worker.postMessage({offline:repair?"repair":"check"},[channel.port2]);
  });
  if(response.version!==APP_VERSION)return "The saved version differs. Reopen online after the meeting to update.";
  return response.ok?"Ready to use offline · "+APP_VERSION.split(" ")[0]:"Offline files are missing or incomplete. Connect to the internet and repair.";
}
function showOfflineCheck(trigger){
  const d=welcomeDialog("Offline readiness",'<p role="status" id="offlineStatus"></p><p>Checks app files on this browser. Repair needs internet and leaves meetings and backups untouched. Nearby meetings require the Android app or laptop launcher.</p><div class="dialogActions"><button class="btn" id="offlineRetry">Check again</button><button class="btn" id="offlineRepair">Repair offline files</button></div>',trigger);
  const status=d.querySelector("#offlineStatus"),buttons=d.querySelectorAll(".dialogActions button");
  async function run(repair){
    buttons.forEach(b=>b.disabled=true);
    status.textContent=repair?"Repairing offline files…":"Checking saved files…";
    let timer;
    try{
      status.textContent=await Promise.race([offlineProbe(repair),new Promise((_,reject)=>{timer=setTimeout(reject,20000);})]);
    }catch{status.textContent="Could not verify offline files. Try again online after the meeting.";}
    finally{clearTimeout(timer);buttons.forEach(b=>b.disabled=false);}
  }
  d.querySelector("#offlineRetry").onclick=()=>run(false);
  d.querySelector("#offlineRepair").onclick=()=>run(true);
  run(false);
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
