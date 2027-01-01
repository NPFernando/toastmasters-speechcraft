/* All controls here are local except the meeting access policy. */
async function rotateRoom36(dialog,mayManage){
  const room=NET.room,mid=S.mid;
  const safe=()=>mayManage()&&NET.room===room&&mid===S.mid&&NET.synced&&!anyRunning()&&!failedWrites.size&&!pendingHistory.size&&!recoveryFailures.size;
  const warn=text=>dialog.querySelector('[role=status]').textContent=text;
  if(!safe())return warn("Finish timing and resolve pending saves first.");
  const ip=room.wifi?(packagedPortal?wifiNative("address"):laptopAddress()):"";
  if(room.wifi?(!ip||!wifiAddress(ip)):!onlineSupported())return warn("Reconnect this device before changing rooms.");
  if(!await askAction("Change invitation","First confirm all edits have synced. Ask trusted guests to leave the old room. This device will keep its current meeting and start a new room. Old copies can still exchange changes with each other. Invite trusted devices again privately. Online sharing from Wi-Fi will need fresh approval."))return;
  if(!safe()||!dialog.open)return warn("Meeting changed. Review copies and timing again.");
  // Verify the active copy without evicting a record from the history ring.
  save();
  if(!safe()||localStorage.getItem(KEY)!==JSON.stringify(S))return warn("Cannot verify the current save. Export a backup before retrying.");
  const previousCode=NET.code;let code=makeCode();if(code===previousCode)code=(code[0]==="A"?"B":"A")+code.slice(1);const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
  dialog.close();
  stopNet(false);
  if(room.wifi)wifiStart(true,ip,key);
  else startHost(code);
  if(!NET.room)return showMeetingNotice("Meeting kept on this device","Hosting did not start. Check the network and host the saved meeting again.");
  document.getElementById("connBtn").click();
  showToastMsg("New room. Share only with trusted devices. Check admission settings before inviting.");
}
const preflight36={camera:"Not checked · only needed to scan",space:"Checking storage",started:0};
function measure36(){
  if(Date.now()-preflight36.started<30000)return;
  preflight36.started=Date.now();
  preflight36.space="Capacity unavailable";
  try{navigator.storage?.estimate?.().then(({quota,usage})=>{
    if(quota&&Number.isFinite(usage))preflight36.space=(quota-usage<16777216?"Low space · ":"")+Math.floor((quota-usage)/1048576)+" MB available";
  }).catch(()=>{});}catch(e){}
  try{navigator.permissions?.query({name:"camera"}).then(p=>{
    preflight36.camera=({granted:"Allowed",denied:"Blocked · join by code instead",prompt:"Ask when scanning"})[p.state]||"Unknown";
  }).catch(()=>{});}catch(e){}
}
function checks36(){
  measure36();
  const peers=Object.values(NET.info),other=peers.filter(p=>p.v&&p.v!==APP_VERSION).length,unknown=peers.filter(p=>!p.v).length;
  return [healthNetwork(),failedWrites.size||pendingHistory.size||recoveryFailures.size?"Pending saves · keep this device open":"No pending saves",
    preflight36.space,"Camera · "+preflight36.camera,
    !peers.length?"Version check waits for guests":other||unknown?other+" different versions · "+unknown+" unknown · check updates after the meeting":"Connected versions match",
    backupStamp?.mid===S.mid?"Backup checked this session · newer edits may exist":"No backup verified this session"];
}
function installRole36(v){
  if(curView()!=="role"||inFocus()||!L.role||!ROLE_GUIDE[L.role]||L.role==="coord"&&!coordUnlocked())return;
  const role=L.role;
  const bar=document.createElement("div");
  bar.className="tools36";
  let simple=L.simpleRoles?.[role]===true;
  bar.innerHTML='<button class="btn sm" data-simple36 aria-pressed="'+simple+'">'+(simple?"Show all tools":"Simplify view")+'</button><button class="btn sm" data-health36>Check &amp; recover</button>';
  const aside=document.createElement("details");
  aside.className="tools36Extras";
  aside.innerHTML='<summary>More tools · '+esc(ROLE_GUIDE[role].what)+'</summary><button class="btn sm" data-guide36>Role guide</button>';
  // Keep each control and its handlers intact when switching layouts.
  const candidates=[...v.querySelectorAll(".foot,.upcoming,.timerDemo")].filter(x=>
    !x.closest("details")&&!x.querySelector("input,textarea,select,[role=alert],.danger,#timerDemoEnd"));
  const drafts=v.querySelector("#draftPin")?.closest("details");
  if(drafts&&!drafts.open)candidates.push(drafts);
  const placements=candidates.map(x=>{
    const mark=document.createComment("role tool");x.before(mark);return {x,mark};
  });
  const guide=aside.querySelector("button"),button=bar.querySelector("[data-simple36]");
  function layout(){
    button.textContent=simple?"Show all tools":"Simplify view";
    button.setAttribute("aria-pressed",String(simple));
    if(simple){
      aside.append(guide);
      for(const {x} of placements)aside.append(x);
      v.append(aside);
      aside.open=!!L.openTools36?.[role];
    }else{
      for(const {x,mark} of placements)mark.after(x);
      bar.append(guide);aside.remove();
    }
  }
  aside.ontoggle=()=>{if(aside.isConnected)(L.openTools36??={})[role]=aside.open;};
  v.prepend(bar);layout();
  button.onclick=()=>{simple=!simple;(L.simpleRoles??={})[role]=simple;saveL();layout();};
  if(role==="coord"&&coTab()==="setup"){
    const panel=document.createElement("details");panel.className="preflight36 card";
    panel.innerHTML="<summary>Before the meeting · "+esc(healthNetwork())+"</summary><div></div>";
    const draw=()=>{panel.lastChild.innerHTML=checks36().map(x=>"<p>"+esc(x)+"</p>").join("")};
    draw();panel.ontoggle=()=>{if(panel.isConnected){preflight36.open=panel.open;if(panel.open)draw()}};
    panel.open=!!preflight36.open;bar.after(panel);
    setTimeout(()=>{if(panel.isConnected)draw()},600);
  }
}
document.addEventListener("click",e=>{
  if(e.target.closest("[data-health36]"))openHealth36(e.target);
  if(e.target.closest("[data-guide36]"))openGuides([L.role]);
});
