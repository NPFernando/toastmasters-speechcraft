/* A local QR carries an address and public room label only. The host still
   checks the approval number before any meeting record is transferred. */
function localJoinAvailable(){return wifiAvailable()&&(wifiDesktop()||packagedPortal);}
function joinPanel(){
  return '<div class="wcard joinCard"><div class="coastHero"><div><div class="eyebrow">Welcome</div>'+
    '<h3>Join a <em>meeting</em></h3><p class="saved">'+
    (localJoinAvailable()?'Enter a code, paste an invite or find a meeting on this Wi-Fi.':'Enter a code, paste an invite or scan a QR.')+
    '</p></div><span class="coastArt"></span></div>'+
    '<div class="codeField"><input class="t" id="wCode" aria-describedby="joinHint" enterkeyhint="go" spellcheck="false" placeholder="Meeting code" maxlength="9" autocomplete="off" autocapitalize="characters" aria-label="Meeting code" style="min-width:0;flex:1;font-weight:600;font-size:16px" value="'+esc(W.code?fmtCode(W.code):"")+'"><button class="btn primary" id="wJoin">Join '+welcomeIcon("right")+'</button></div>'+
    '<div class="joinActions"><button class="btn" id="scanInvite">'+welcomeIcon("qr")+' Scan QR</button>'+
    (localJoinAvailable()?'<button class="btn" id="wifiFind" aria-label="Find nearby meetings">'+welcomeIcon("wifi")+' Find nearby</button>':'')+'</div>'+
    '<div id="joinHint" class="saved" role="status" style="margin-top:6px"></div>'+
    '<div id="nearbyList" aria-live="polite"></div>'+wifiMenu()+'</div>';
}
function joinHint(text){
  var el=document.getElementById("joinHint");
  if(el)el.textContent=text;
}
function joinOnline(code){
  if(NET.room||!onlineSupported())return;
  pendingCode="";
  W.code=code;W.auto=false;W.advance=true;startJoin(code);renderWelcome();
}
var pendingCode="";
function lookupCode(raw){
  var code=cleanCode(raw);
  if(code.length!==6){
    var field=document.getElementById("wCode");
    joinHint("Enter the six letters and numbers from the host.");
    field.setAttribute("aria-invalid","true");field.focus();return;
  }
  if(pastedRoute?.code===code){routeHybrid(pastedRoute);return;}
  if(!localJoinAvailable()){joinOnline(code);return;}
  pendingCode=code;
  joinHint("Checking nearby meetings first…");
  if(!nearbyBusy)findNearby();
}
function finishLookup(){
  var code=pendingCode;pendingCode="";
  var input=document.getElementById("wCode");
  if(!code||!input||cleanCode(input.value)!==code||NET.room)return;
  var matches=Array.from(nearbyRooms).filter(([ip,label])=>label.slice(1)===code);
  var manual=document.getElementById("manualConnection");if(manual&&matches.length!==1)manual.hidden=false;
  if(matches.length===1){askNearby(...matches[0]);return;}
  if(matches.length){joinHint("Several meetings use this code. Check the host address and choose below.");return;}
  joinHint("No nearby match. Check the host’s Wi-Fi or use the online code.");
  var online=document.createElement("button");
  online.className="btn";online.id="joinOnline";online.textContent="Join online · "+fmtCode(code);
  online.onclick=()=>{if(cleanCode(input.value)===code)joinOnline(code);};
  document.getElementById("joinHint").append(document.createElement("br"),online);
}
function readInvitation(raw){
  var match=/^speechcraft:wifi:([MP][A-Z0-9]{6}):([0-9.]{7,15})$/.exec(raw);
  if(match&&wifiAddress(match[2]))return {label:match[1],ip:match[2]};
  try{
    var u=new URL(raw),publicSite=new URL(SITE_URL);
    if(u.origin!==publicSite.origin||u.pathname!==publicSite.pathname||u.username||u.password)return null;
    var params=new URLSearchParams(u.hash.slice(1)),code=params.get("join")||"";
    if(!/^[A-Z0-9]{3}-?[A-Z0-9]{3}$/i.test(code))return null;
    return {code:cleanCode(code),route:readRoute(params,cleanCode(code)),practice:u.searchParams.get("as")==="practice"};
  }catch(e){return null;}
}
var scanner=null;
function stopScan(){
  var q=scanner;if(!q)return;
  scanner=null;clearTimeout(q.timer);
  q.stream?.getTracks().forEach(t=>t.stop());
  q.dialog.close();q.dialog.remove();
  document.getElementById("scanInvite")?.focus();
}
function scanFrame(q,source,w,h){
  if(!w||!h||scanner!==q)return false;
  var scale=Math.min(1,850/Math.max(w,h)),canvas=q.canvas;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  var ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  var result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  if(!result)return false;
  var invite=readInvitation(result.data);
  if(!invite){q.status.textContent="This isn’t a valid meeting QR. Try another image.";return false;}
  stopScan();
  if(invite.ip){
    if(!localJoinAvailable()){joinHint("This is a local invitation. Use the Android app or laptop Wi-Fi launcher.");return true;}
    askNearby(invite.ip,invite.label);
  }else if(invite.practice!==PRACTICE)joinHint("Switch between practice and real meetings before scanning this code.");
  else {
    document.getElementById("wCode").value=fmtCode(invite.code);
    var d=welcomeDialog(invite.route?"Join by Wi-Fi or online?":"Join online?",'<p>Check the meeting code with your host before joining.</p>'+
      '<div class="code">'+esc(fmtCode(invite.code))+'</div><div class="dialogActions"><button class="btn primary" id="confirmQR">Join meeting</button><button class="btn" id="cancelQR">Cancel</button></div>',document.getElementById("scanInvite"));
    d.querySelector("#cancelQR").onclick=()=>d.close();
    d.querySelector("#confirmQR").onclick=()=>{d.close();if(invite.route)routeHybrid(invite.route);else joinOnline(invite.code);};
  }
  return true;
}
async function startScan(){
  if(scanner||NET.room)return;
  var dialog=document.createElement("dialog");
  dialog.className="mcDialog scanner";
  dialog.setAttribute("aria-labelledby","scanTitle");
  dialog.setAttribute("aria-describedby","scanMessage");
  dialog.innerHTML='<div class="dialogHead"><h2 id="scanTitle">Scan meeting QR</h2>'+
    '<button class="iconBtn" id="scanClose" aria-label="Close scanner">'+welcomeIcon("close")+'</button></div>'+
    '<p id="scanMessage" role="status"></p><video muted playsinline hidden></video>'+
    '<input type="file" accept="image/png,image/jpeg,image/webp" aria-label="QR image" hidden>'+
    '<div class="dialogActions"><button class="btn primary" id="pickQR">'+welcomeIcon("image")+' Choose QR image</button>'+
    '<button class="btn" id="scanCode">Enter meeting code</button>'+
    '<button class="linkbtn" id="retryQR" hidden>Try camera again</button></div>'+
    '<small>Images stay on this device.</small>';
  var q=scanner={dialog,canvas:document.createElement("canvas"),status:dialog.querySelector("p"),attempt:0};
  var video=dialog.querySelector("video"),fileInput=dialog.querySelector("input"),retry=dialog.querySelector("#retryQR");
  dialog.querySelector("#scanClose").onclick=stopScan;
  dialog.querySelector("#scanCode").onclick=()=>{stopScan();document.getElementById("wCode")?.focus();};
  dialog.oncancel=stopScan;
  dialog.querySelector("#pickQR").onclick=()=>fileInput.click();
  retry.onclick=tryCamera;
  function releasePreview(){
    q.attempt++;clearTimeout(q.timer);
    q.stream?.getTracks().forEach(t=>t.stop());
    q.stream=null;video.srcObject=null;video.hidden=true;retry.hidden=false;
  }
  fileInput.onclick=()=>{
    releasePreview();
    q.status.textContent="Choose an image of the host’s QR code, or try the camera again.";
  };
  dialog.querySelector("input").onchange=async e=>{
    var file=e.target.files[0];if(!file)return;
    releasePreview();var attempt=q.attempt;
    e.target.value="";
    if(file.size>10000000){q.status.textContent="Choose a QR image under 10 MB.";return;}
    var img=new Image();
    try{
      // WebKit can fail to decode a blob URL after the file input is reset.
      img.src=await new Promise((resolve,reject)=>{
        var reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reader.onabort=()=>reject(reader.error);
        reader.readAsDataURL(file);
      });
      if(scanner!==q)return;
      await img.decode();
      if(q.attempt!==attempt||scanner!==q)return;
      if(!scanFrame(q,img,img.naturalWidth,img.naturalHeight))q.status.textContent="No meeting QR found. Use a clearer image or enter the code.";
    }catch(err){if(q.attempt===attempt)q.status.textContent="Could not open the image. Try a PNG or JPEG.";}
  };
  document.body.appendChild(dialog);dialog.showModal();
  async function tryCamera(){
    releasePreview();retry.hidden=true;
    var attempt=q.attempt;
    q.status.textContent="Allow camera access to scan the host’s QR code.";
    try{
      var stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
      if(scanner!==q||q.attempt!==attempt||document.hidden){stream.getTracks().forEach(t=>t.stop());return;}
      q.stream=stream;video.muted=true;video.srcObject=stream;video.hidden=false;await video.play();
      if(scanner!==q||q.attempt!==attempt)return;
      q.status.textContent="Point your camera at the host’s QR code.";
      function pollQR(){
        if(scanner!==q||q.attempt!==attempt)return;
        if(video.readyState>=2&&scanFrame(q,video,video.videoWidth,video.videoHeight))return;
        q.timer=setTimeout(pollQR,300);
      }
      pollQR();
    }catch(err){
      if(scanner!==q||q.attempt!==attempt)return;
      releasePreview();
      q.status.textContent="Camera unavailable. Choose a saved QR image or enter the meeting code.";
    }
  }
  tryCamera();
}
window.addEventListener("pagehide",stopScan);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&scanner?.stream)stopScan();});
document.addEventListener("click",e=>{if(e.target.closest("#scanInvite"))startScan();});


// Read the full clipboard value before maxlength can truncate an invitation.
document.addEventListener("paste",function(e){
  if(e.target.id!=="wCode"||!e.clipboardData)return;
  var raw=e.clipboardData.getData("text/plain").trim();
  if(/^[a-z0-9 -]{0,9}$/i.test(raw))return;
  e.preventDefault();
  var invite=readInvitation(raw);
  if(!invite?.code||invite.practice!==PRACTICE){
    joinHint(invite?.ip?"Scan the local QR or use Find nearby on the same Wi-Fi.":
      invite?.code?"This invitation is for a different mode. Check practice or live meeting.":
      "Paste a Speaking Club Companion invitation or enter the six-character code.");
    return;
  }
  e.target.value=fmtCode(invite.code);
  e.target.dispatchEvent(new Event("input",{bubbles:true}));
  pastedRoute=invite.route;
  joinHint(invite.route?"Wi-Fi first, then online with host approval.":"Check the code with the host, then choose Join.");
});
document.addEventListener("input",function(e){
  if(e.target.id!=="wCode")return;
  pendingCode="";pastedRoute=null;
  e.target.removeAttribute("aria-invalid");joinHint("");
});

// Route hints are scoped to this invitation. Never send LAN keys to the relay.
var hybridRoute=null,pastedRoute=null;
function clearHybridRoute(){hybridRoute=null;pastedRoute=null;}
function readRoute(params,code){
  var label=params.get("near")||"";
  return /^0[A-Z2-9]{5}$/.test(code)&&/^[MP][A-Z2-9]{6}$/.test(label)&&label[0]===(PRACTICE?"P":"M")?{label,code}:null;
}
function routeHybrid(route){
  if(NET.room)return;
  if(!rulesAgreed())return participationRules(()=>routeHybrid(route));
  pendingCode="";pastedRoute=null;
  hybridRoute=route;
  W.code=route.code;
  if(!localJoinAvailable()||!document.getElementById("nearbyList")){joinOnline(route.code);return;}
  route.searching=true;
  if(!nearbyBusy)findNearby();
}
function finishHybridLookup(){
  var route=hybridRoute;
  if(!route?.searching||NET.room)return false;
  route.searching=false;
  var matches=Array.from(nearbyRooms).filter(pair=>pair[1]===route.label);
  if(matches.length===1){
    askNearby(matches[0][0],route.label);
  }else joinOnline(route.code);
  return true;
}
function restoreHybridWifi(route){
  var c=route.local;
  route.switched=now();
  route.lost=0;
  L.conn=c;
  wifiStart(false,c.ip,c.key,c.label);
}
function hybridFallback(){
  var route=hybridRoute,room=NET.room;
  if(!route||!room||NET.hybrid)return;
  if(NET.mode!=="join"&&!(room.wifi&&room.isolated&&route.local))return;
  if(NET.synced){
    if(route.mid&&route.mid!==S.mid){clearHybridRoute();return;}
    route.mid=S.mid;
  }
  if(room.wifi){
    if(room.label!==route.label)return;
    if(NET.synced&&L.conn?.wifi&&L.conn.mid===S.mid&&NET.mode==="join")route.local={...L.conn};
    if(room.connected&&!room.isolated){route.lost=0;return;}
    if(navigator.onLine===false||typeof RTCPeerConnection!=="function")return;
  }else{
    if(NET.code!==route.code||!localJoinAvailable())return;
    if(Object.values(NET.info).some(p=>p.host&&now()-p.last<12000)){
      route.lost=0;return;
    }
    if(room.waiting&&route.local&&navigator.onLine&&now()-route.switched<45000)return;
  }
  route.lost=route.lost||now();
  if(now()-route.lost<8000||now()-(route.switched||0)<18000)return;
  route.lost=0;
  route.switched=now();
  if(room.wifi){
    showToastMsg("Wi-Fi lost. Requesting online access.");
    startJoin(route.code);
  }else if(route.local&&route.local.mid===S.mid){
    restoreHybridWifi(route);
  }else{
    searchHybridWifi(route,room);
  }
}
async function searchHybridWifi(route,room){
  if(route.search||nearbyBusy)return;
  var ips=new Set();
  route.search=line=>{
    var [ip,label]=line.split(" ");
    if(label===route.label&&wifiAddress(ip))ips.add(ip);
    if(line!=="done")return;
    route.search=null;
    if(hybridRoute!==route||NET.room!==room||ips.size!==1||
       Object.values(NET.info).some(p=>p.host&&now()-p.last<12000))return;
    wifiStart(false,Array.from(ips)[0],"",route.label);
  };
  var done=route.search;
  setTimeout(()=>{if(route.search===done)route.search=null;},6000);
  if(packagedPortal)wifiNative("search");
  else try{
    (await (await fetch("/nearby",{headers:{"X-Speechcraft":"nearby"},cache:"no-store"})).json()).forEach(done);
    done("done");
  }catch(e){route.search=null;}
}
setInterval(hybridFallback,1500);
