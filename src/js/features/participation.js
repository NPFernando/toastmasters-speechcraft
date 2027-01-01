/* Versioned consent belongs to this installation, never to shared meeting records. */
var rulesVersion="2", rulesSession=false;
function rulesAgreed(){
  try{return rulesSession||localStorage.getItem("speakingClub.rules")===rulesVersion;}catch{return rulesSession;}
}
function rulesText(){return (
    '<p><b>Before you share</b> · Anyone with the code can join and edit. Votes are not secret. Names, timings, votes, reports and notes can copy to other devices as you type or reconnect. Use an alias and ask before adding someone else’s details.</p>'+
    '<p>Online connections can expose internet addresses and connection details to other participants or services overseas. Keep the code private. Choose Stay offline for solo use. <a href="https://npfernando.github.io/toastmasters-speechcraft/privacy.html" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>'+
    '<p>Give constructive feedback. No bullying, threats, hate, harassment, sexual exploitation, impersonation, spam or illegal material. Keep private feedback confidential.</p>'+
    '<p>Use More to block feedback or report abuse privately. Hosts can remove devices. Local replacements can inherit removed device IDs. Shared copies may remain elsewhere.</p>'+
    "");
}
function participationRules(resume,trigger){
  if(document.getElementById("rulesAccept"))return;
  const d=welcomeDialog("Shared meeting rules",rulesText()+
    '<p>“I agree” accepts the meeting rules on this device.</p>'+
    '<div class="dialogActions"><button class="btn primary" id="rulesAccept">I agree</button><button class="btn" id="rulesDecline">Stay offline</button></div>',
    trigger||document.activeElement||document.body);
  let agreed=false;
  d.querySelector("#rulesAccept").onclick=()=>{
    agreed=true;rulesSession=true;
    try{localStorage.setItem("speakingClub.rules",rulesVersion);}catch{}
    d.close();
  };
  d.querySelector("#rulesDecline").onclick=()=>d.close();
  d.addEventListener("close",()=>{
    if(agreed)resume();
    else if(!NET.mode){
      W.advance=false;W.auto=false;
      if(!L.setup||document.querySelector("#welcome.on"))openWelcome("connect");
    }
  },{once:true});
}
function safetyMenu(id,show){
  document.getElementById(id).onclick=()=>{
    if(document.querySelector("#moreMenu.on"))openMoreMenu();
    const b=document.getElementById("moreBtn");
    show(b.getClientRects().length?b:document.querySelector('[data-nav="more"]'));
  };
}
safetyMenu("safetyReport",openSafetyReport);
safetyMenu("safetyBlock",openSafetyBlock);
safetyMenu("safetyHost",openHostSafety);
safetyMenu("safetyRules",trigger=>{
  welcomeDialog("Shared meeting rules",rulesText(),trigger);
});

// Session evidence only. Never export local status or add it to shared records.
var meetingSaveStamp,backupStamp;
function healthNetwork(){
  if(!NET.room)return "Working on this device";
  if(NET.room.wifi){
    if(!NET.room.connected||NET.room.isolated)return "Local Wi-Fi reconnecting";
    return NET.hybrid?"Local Wi-Fi and online":"Local Wi-Fi";
  }
  return relayStatus().open?"Online connection available":"Waiting for online connection";
}
safetyMenu("meetingHealth",openHealth36);
function openHealth36(trigger){
  const d=welcomeDialog("Meeting health",'<div id="healthSummary" role="status"></div><p>Times are for this session. A verified file can predate later edits. Keep the original backup.</p>',trigger);
  const box=d.querySelector("#healthSummary"),mid=S.mid;
  d.insertAdjacentHTML("beforeend",'<div class="tools36"><button class="btn" id="repair36">Retry saves &amp; sync</button><button class="btn" id="network36">Connections</button><button class="btn" id="backup36">Privacy &amp; backups</button><button class="btn" id="details36">Connection check</button></div><p role="status" id="recovery36"></p>');
  d.querySelector("#repair36").onclick=()=>{
    if(mid!==S.mid)return d.close();
    retrySaves();
    if(NET.room&&NET.synced){NET.push();sendAll({t:"state-request",repairMid:mid});}
    d.querySelector("#recovery36").textContent=NET.room&&NET.synced?"Retry requested. Wait for matching copies.":"Local saves retried. Open Connections to join or host.";
    drawMeetingHealth();
  };
  d.querySelector("#network36").onclick=()=>{d.close();document.getElementById("connBtn").click()};
  d.querySelector("#backup36").onclick=()=>{d.close();meetingFiles.centre(trigger)};
  d.querySelector("#details36").onclick=()=>{d.close();openCC()};
  function drawMeetingHealth(){
    const time=x=>x?.mid===S.mid?new Date(x.at).toLocaleTimeString():"";
    const pending=failedWrites.size||pendingHistory.size||recoveryFailures.size;
    const rows=[
      pending?"Save needs attention. Keep this app open and export a backup.":time(meetingSaveStamp)?"Last local save checked at "+time(meetingSaveStamp):"No local save checked this session",
      time(backupStamp)?"Backup verified at "+time(backupStamp):"No backup verified this session",
      healthNetwork(),...checks36().slice(2,5)
    ];
    if(NET.room){
      const checks=checkDevices(!S.wrap.on);
      const waiting=checks.filter(x=>x.note);
      rows.push(NET.peers.filter(p=>!p.me).length+" other devices connected");
      if(!NET.synced||NET.awaitingSnapshot||!checks.length)rows.push("Waiting for meeting data");
      else {
        rows.push((checks.length-waiting.length)+" of "+checks.length+" copies confirmed");
        for(const note of new Set(waiting.map(x=>x.note)))rows.push(note+" · "+waiting.filter(x=>x.note===note).length);
      }
    }
    const html=rows.map(x=>"<p>"+esc(x)+"</p>").join("");
    if(box.innerHTML!==html)box.innerHTML=html;
  }
  drawMeetingHealth();
  const timer=setInterval(drawMeetingHealth,1500);
  d.addEventListener("close",()=>clearInterval(timer),{once:true});
}
