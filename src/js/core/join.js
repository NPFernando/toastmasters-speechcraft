/* A local QR carries an address and public room label only. The host still
   checks the approval number before any meeting record is transferred. */
function localJoinAvailable(){return wifiAvailable()&&(wifiDesktop()||packagedPortal);}
function joinPanel(){
  return '<div class="wcard joinCard"><div class="coastHero"><div><div class="eyebrow">Welcome</div>'+
    '<h3>Join a <em>meeting</em></h3><p class="saved">'+
    (localJoinAvailable()?'Enter a code or find a meeting on this Wi-Fi.':'Enter an online code or scan an invitation.')+
    '</p></div><span class="coastArt"></span></div>'+
    '<div class="row"><input class="t" id="wCode" placeholder="Meeting code" maxlength="9" autocomplete="off" autocapitalize="characters" aria-label="Meeting code" style="min-width:0;flex:1;font-weight:600;font-size:16px" value="'+esc(W.code?fmtCode(W.code):"")+'"><button class="btn primary" id="wJoin">Join</button></div>'+
    '<div class="joinActions"><button class="btn" id="scanInvite">Scan QR</button>'+
    (localJoinAvailable()?'<button class="btn" id="wifiFind">Find nearby meetings</button>':'')+'</div>'+
    '<div id="joinHint" class="saved" role="status" style="margin-top:6px"></div>'+
    '<div id="nearbyList" aria-live="polite"></div>'+wifiMenu()+'</div>';
}
function joinHint(text){
  var el=document.getElementById("joinHint");
  if(el)el.textContent=text;
}
function joinOnline(code){
  if(NET.room)return;
  pendingCode="";
  W.code=code;W.auto=false;W.advance=true;startJoin(code);renderWelcome();
}
var pendingCode="";
function lookupCode(raw){
  var code=cleanCode(raw);
  if(code.length!==6){joinHint("Enter the six letters and numbers from the host.");return;}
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
    return {code:cleanCode(code),practice:u.searchParams.get("as")==="practice"};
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
    if(confirm("Join online meeting "+fmtCode(invite.code)+"?"))joinOnline(invite.code);
  }
  return true;
}
async function startScan(){
  if(scanner||NET.room)return;
  var dialog=document.createElement("dialog");
  dialog.style.cssText="width:min(92vw,420px);max-height:90vh;overflow:auto;border:0;border-radius:16px;padding:18px";
  dialog.setAttribute("aria-labelledby","scanTitle");
  dialog.innerHTML='<h2 id="scanTitle">Scan meeting QR</h2><p role="status">Point your camera at the host’s code. Images stay on this device.</p>'+
    '<video muted playsinline style="width:100%;max-height:42vh" hidden></video><label class="f">Or choose a QR image<input style="max-width:100%" type="file" accept="image/png,image/jpeg,image/webp"></label><button class="btn" id="scanClose">Cancel</button>';
  var q=scanner={dialog,canvas:document.createElement("canvas"),status:dialog.querySelector("p")};
  var video=dialog.querySelector("video");
  dialog.querySelector("button").onclick=stopScan;
  dialog.oncancel=stopScan;
  dialog.querySelector("input").onclick=()=>{
    q.stream?.getTracks().forEach(t=>t.stop());
    q.stream=null;clearTimeout(q.timer);video.hidden=true;
    q.status.textContent="Choose a QR image. To use the camera again, cancel and reopen Scan QR.";
  };
  dialog.querySelector("input").onchange=async e=>{
    var file=e.target.files[0];if(!file)return;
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
      if(!scanFrame(q,img,img.naturalWidth,img.naturalHeight))q.status.textContent="No meeting QR found. Use a clearer image or enter the code.";
    }catch(err){q.status.textContent="Could not open the image. Try a PNG or JPEG.";}
  };
  document.body.appendChild(dialog);dialog.showModal();
  try{
    var stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
    if(scanner!==q){stream.getTracks().forEach(t=>t.stop());return;}
    q.stream=stream;video.muted=true;video.srcObject=stream;video.hidden=false;await video.play();
    function pollQR(){
      if(scanner!==q)return;
      if(video.readyState>=2&&scanFrame(q,video,video.videoWidth,video.videoHeight))return;
      q.timer=setTimeout(pollQR,300);
    }
    pollQR();
  }catch(err){
    q.stream?.getTracks().forEach(t=>t.stop());video.hidden=true;
    q.status.textContent="Camera unavailable. Choose a QR image, or cancel and enter the code.";
  }
}
window.addEventListener("pagehide",stopScan);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&scanner?.stream)stopScan();});
document.addEventListener("click",e=>{if(e.target.closest("#scanInvite"))startScan();});
document.addEventListener("input",e=>{if(e.target.id==="wCode"){pendingCode="";joinHint("");}});
