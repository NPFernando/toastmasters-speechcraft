/* Versioned consent belongs to this installation, never to shared meeting records. */
var rulesVersion="1", rulesSession=false;
function rulesAgreed(){
  try{return rulesSession||localStorage.getItem("speakingClub.rules")===rulesVersion;}catch{return rulesSession;}
}
function rulesText(){return (
    '<p>Meeting information is copied to other devices. Share only material you have permission to share. Ask before including personal information.</p>'+
    '<p>Give constructive feedback. No bullying, threats, hate, harassment, sexual exploitation, impersonation, spam or illegal material. Never share someone else’s private feedback without permission.</p>'+
    '<p>Use More to block feedback or report a participant or content privately. Hosts can remove devices. Support can review reports. Copies already shared may remain on other devices.</p>'+
    "");
}
function participationRules(resume,trigger){
  if(document.getElementById("rulesAccept"))return;
  const d=welcomeDialog("Shared meeting rules",rulesText()+
    '<p>By choosing “I agree”, you accept these rules for shared meetings on this device.</p>'+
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
