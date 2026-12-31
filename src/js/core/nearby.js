/* A discovery response is an invitation to ask, never a credential. */
var nearbyRooms=new Map(), nearbyBusy=false;
function wifiDesktop(){return location.origin==="http://127.0.0.1:47603";}
function laptopAddress(){
  return wifiDesktop()?document.querySelector('meta[name="speechcraft-wifi"]')?.content||"":"";
}
function wifiMenu(){
  if(!wifiAvailable())return "";
  return '<div id="manualConnection" hidden>'+
    '<details><summary style="cursor:pointer;padding:10px 0">Connect by local address</summary>'+
    '<label class="f">Host address<input class="t" id="wifiIP" placeholder="192.168.1.20" autocomplete="off" maxlength="15"></label>'+
    '<button class="btn" id="wifiJoin">Ask to join</button></details></div>';
}
function askNearby(ip,label){
  if(NET.room||!wifiAddress(ip))return;
  if(label&&label[0]!== (PRACTICE?"P":"M")){
    alert(PRACTICE?"Leave practice to join this meeting.":"Switch to practice before joining this sample room.");return;
  }
  W.advance=true;W.auto=false;
  wifiStart(false,ip,"",label||"");renderWelcome();
}
function nearbyResult(line){
  if(hybridRoute?.search){hybridRoute.search(line);return;}
  var list=document.getElementById("nearbyList");
  if(!list||NET.mode){nearbyBusy=false;pendingCode="";return;}
  if(line==="done"){
    nearbyBusy=false;clearTimeout(nearbyTimeout);
    if(!nearbyRooms.size){
      var manual=document.getElementById("manualConnection");if(manual)manual.hidden=false;
    }
    if(!nearbyRooms.size)list.textContent="No meetings found. Check that everyone is on the same Wi-Fi and the host is open.";
    if(!finishHybridLookup())finishLookup();return;
  }
  var [ip,label]=line.split(" ");
  if(!wifiAddress(ip)||!(/^[MP][A-Z0-9]{6}$/).test(label)||nearbyRooms.size>=32)return;
  nearbyRooms.set(ip,label);
  list.innerHTML=Array.from(nearbyRooms,function(pair){
    return '<button class="btn primary" style="margin:6px 0;width:100%" data-nearby="'+pair[0]+'">'+
      (pair[1][0]==="P"?"Practice":"Meeting")+' · '+fmtCode(pair[1].slice(1))+' · '+pair[0]+' · Ask to join</button>';
  }).join("");
}
var nearbyTimeout;
async function findNearby(){
  var list=document.getElementById("nearbyList");
  if(!list||nearbyBusy||NET.mode)return;
  nearbyBusy=true;nearbyRooms.clear();list.textContent="Looking on this Wi-Fi…";
  nearbyTimeout=setTimeout(function(){if(nearbyBusy)nearbyResult("done");nearbyBusy=false;},5500);
  if(packagedPortal)wifiNative("search");
  else if(wifiDesktop()){
    try{
      var response=await fetch("/nearby",{headers:{"X-Speechcraft":"nearby"},cache:"no-store"});
      (await response.json()).forEach(nearbyResult);
    }catch(e){joinHint("Wi-Fi discovery unavailable. Check the launcher.");}finally{nearbyResult("done");}
  }
}
window.addEventListener("message",function(e){
  if(packagedPortal&&typeof e.data==="string"&&e.data.startsWith("wifi:found:"))nearbyResult(e.data.slice(11));
});
document.getElementById("wbox").addEventListener("click",function(e){
  if(e.target.closest("#wifiFind"))findNearby();
  var ip=e.target.dataset.nearby;
  if(ip&&nearbyRooms.has(ip))askNearby(ip,nearbyRooms.get(ip));
});
function wifiBytes(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0));}
function wifiB64(buf){return btoa(String.fromCharCode(...new Uint8Array(buf)));}
async function wifiTag(publicBytes){
  var hash=await crypto.subtle.digest("SHA-256",publicBytes);
  return String(new DataView(hash).getUint32(0)%1000000).padStart(6,"0");
}
async function wifiRequest(){
  var pair=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["encrypt","decrypt"]);
  var pub=await crypto.subtle.exportKey("spki",pair.publicKey);
  return {privateKey:pair.privateKey,tag:await wifiTag(pub),pub:wifiB64(pub)};
}
async function wifiAskHost(frame,room,wire,raw,label){
  if(frame.length>600)return;
  var parts=frame.split(":");
  if(parts[1]!==label&&parts[1]!==label[0])return;
  if(!room.requests)room.requests=new Map();
  if(room.requests.size>=12||room.requests.has(frame)||room.prompting===frame)return;
  room.requests.set(frame,Date.now());
  if(room.prompting)return;
  while(NET.room===room&&room.requests.size){
    var [next,at]=room.requests.entries().next().value;
    room.requests.delete(next);
    if(Date.now()-at>43000)continue;
    room.prompting=next;
    try{await wifiReviewRequest(next.split(":")[2],room,wire,raw,label,at);}
    catch(e){ /* Ignore malformed requests and continue serving the queue. */ }
    finally{room.prompting=null;}
  }
}
async function wifiReviewRequest(encoded,room,wire,raw,label,at){
  try{
    var pub=wifiBytes(encoded),tag=await wifiTag(pub);
    var key=await crypto.subtle.importKey("spki",pub,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
    if(NET.room!==room||key.algorithm.modulusLength!==2048)return;
    var dialog=document.createElement("dialog");
    if(admissionClosed()){wire("deny:"+tag);return;}
    dialog.className="mcDialog";
    dialog.setAttribute("aria-labelledby","requestTitle");
    dialog.innerHTML='<h2 id="requestTitle">Join request</h2><p>Only allow this device if both screens show the same number.</p>'+
      '<div class="code">'+tag+'</div><div class="dialogActions"><button class="btn" id="wifiDeny">Decline</button><button class="btn primary" id="wifiAccept">Allow</button></div>';
    document.body.appendChild(dialog);room.dialog=dialog;dialog.showModal();
    var allow=await new Promise(function(resolve){
      dialog.onclose=()=>resolve(dialog.returnValue==="yes");
      dialog.querySelector("#wifiDeny").onclick=()=>dialog.close("no");
      dialog.querySelector("#wifiAccept").onclick=()=>dialog.close("yes");
      setTimeout(()=>{if(dialog.open)dialog.close("no");},Math.max(0,45000-(Date.now()-at)));
    });
    dialog.remove();room.dialog=null;
    if(!allow||admissionClosed()){wire("deny:"+tag);return;}
    var wrapped=await crypto.subtle.encrypt({name:"RSA-OAEP"},key,raw);
    if(NET.room===room&&!admissionClosed())wire("accept:"+tag+":"+label+":"+wifiB64(wrapped));
  }finally{if(room.dialog){room.dialog.remove();room.dialog=null;}}
}
