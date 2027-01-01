/* One opt-in internet connection on the local host. Only the existing
   shared meeting crosses it. LAN keys, addresses and private drafts stay local. */
var viaHost=new Map();
function hybridPanel(){
  if(NET.mode!=="host"||!NET.synced)return "";
  if(NET.hybrid)return hybridCard(NET.hybrid);
  if(NET.room.isolated||!NET.room.connected)return '<p role="status">Online sharing is paused until Wi-Fi reconnects.</p>';
  var recovery=NET.room.hybridMid===S.mid;
  if(!isMainCoord()&&(!recovery||!S.pin.hash))return "";
  if(typeof RTCPeerConnection!=="function")return '<p role="status">Online guests need a browser with WebRTC. Local Wi-Fi stays open.</p>';
  if(recovery)return '<section class="card"><h3>Online sharing paused</h3><p>This device is hosting on Wi-Fi. The coordinator can approve a new code here. Send it privately to returning guests.</p><button class="btn" id="hybridResume">Review online sharing</button></section>';
  return '<button id="hybridStart" class="btn">Invite online guests</button><p class="saved">Optional for hybrid meetings. Only this host and remote guests need internet.</p>';
}
function stopHybrid(){
  var h=NET.hybrid;
  if(!h)return;
  NET.hybrid=null;
  // Drop the previous invite and QR immediately, even while this panel is hidden.
  var panel=document.querySelector("#connBox [data-wifi-sharing]");
  if(panel){panel.textContent="";panel.lastHTML=null;}
  for(var pid of h.peers)delete NET.info[pid];
  try{h.lobby?.leave();h.room.leave();}catch(e){}
}
function canShare(room){
  return room===NET.room&&room?.wifi&&room.connected&&!room.isolated&&NET.synced&&
    NET.mode==="host"&&!NET.hybrid&&typeof RTCPeerConnection==="function";
}
function reviewHybrid(){
  var room=NET.room,mid=S.mid,hash=S.pin.hash;
  if(!canShare(room)||room.hybridMid!==mid||room.hybridApproval||!hash)return;
  if(isMainCoord()){startHybrid();return;}
  // Approval applies only to this invitation. Never unlock coordinator tools here.
  var d=room.hybridApproval=document.createElement("dialog");
  d.className="mcDialog";
  d.setAttribute("aria-labelledby","approveTitle");
  d.innerHTML='<form><h2 id="approveTitle">Approve online sharing</h2><p>Ask the coordinator to enter their PIN on this device. Tell everyone before sharing. Approved guests can see and edit earlier entries. Connection services may process internet addresses overseas.</p>'+
    '<label class="f">Coordinator PIN<input type="password" inputmode="numeric" autocomplete="off" required></label><p role="alert"></p>'+
    '<div class="dialogActions"><button type="submit" class="btn primary">Create online code</button><button type="button" class="btn">Cancel</button></div></form>';
  var input=d.querySelector("input"),error=d.querySelector("[role=alert]");
  d.querySelector("[type=button]").onclick=()=>d.close();
  d.onkeydown=e=>{
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();d.close();}
  };
  d.onclose=()=>{input.value="";room.hybridApproval=null;d.remove();document.getElementById("hybridResume")?.focus();};
  d.querySelector("form").onsubmit=async e=>{
    e.preventDefault();
    var check=sha("pin|"+S.pin.salt+"|"+input.value.trim());
    input.value="";
    var result=await check.catch(()=>null);
    if(!d.open)return;
    if(!canShare(room)||mid!==S.mid||hash!==S.pin.hash||room.hybridMid!==mid){d.close();return;}
    if(result!==hash){error.textContent="PIN not accepted. Online sharing is still paused.";input.focus();return;}
    d.close();openHybrid();
  };
  document.body.appendChild(d);d.showModal();
}
async function startHybrid(){
  if(!canShare(NET.room)||!coordUnlocked()||!isMainCoord())return;
  if(!await askAction("Share online","Tell everyone first. Guests you approve can join, copy and edit earlier meeting entries. Connection services may process internet addresses overseas. Share the code privately."))return;
  openHybrid();
}
function openHybrid(){
  if(!canShare(NET.room)||!onlineSupported())return;
  // Zero is excluded from normal makeCode() results.
  var code="0"+makeCode().slice(1);
  try{
    var session=Array.from({length:5},makeCode).join("");
    var room=hybridTransport(session);
    var h=NET.hybrid={room,code,session,label:NET.room.label,mid:S.mid,act:rtcMeetingAction(room),peers:new Set(),recent:new Map()};
    admissionLobby(h);
    NET.room.hybridMid=S.mid;
    sendAll({t:"wifi-pulse",sharing:true});
    room.onPeerJoin=pid=>{
      if(NET.hybrid!==h||h.mid!==S.mid)return;
      // A returning guest used to be reachable only through the previous host.
      viaHost.delete(pid);
      h.peers.add(pid);sendHello(pid);renderConnBox();
    };
    room.onPeerLeave=pid=>{
      if(NET.hybrid!==h)return;
      h.peers.delete(pid);delete NET.info[pid];refreshPeers();
    };
    h.act.onMessage=(m,ctx)=>{
      var id=ctx?.peerId;
      if(NET.hybrid!==h||h.mid!==S.mid||!id||!m||typeof m!=="object"||!!m.pr!==PRACTICE)return;
      if(m.state&&m.state.mid!==S.mid)return;
      viaHost.delete(id);
      h.peers.add(id);
      onMsg(id,{...m,host:false});
    };
    renderConnBox();
  }catch(e){stopHybrid();alert("Online sharing unavailable. Local Wi-Fi is still open.");}
}
function meetingSend(m,target){
  if(!NET.act)return;
  if(NET.hybrid&&NET.hybrid.mid!==S.mid)stopHybrid();
  var h=NET.hybrid;
  flags(m);
  if(target){
    var via=viaHost.get(target);
    if(via){
      if(m.t==="timer-clock-request"||m.t==="timer-clock-response")
        NET.act.send(flags({t:"clock-via",to:target,packet:m}),{target:via});
      return;
    }
    if(onlineGate()&&!onlineKnown(target)&&!["entry-paused","identify"].includes(m.t))return;
    if(m.state&&!hostAllowsSnapshot(target))return;
    (h?.peers.has(target)?h.act:NET.act).send(m,{target});
  }else{
    // WebRTC can address a single allowed peer. LAN frames use a shared
    // key and are broadcast, so removal there requires cooperative clients.
    if(onlineGate()||(m.state&&hostBlockedDevices().length)){
      if(NET.room.wifi)NET.act.send(m);
      for(const pid of Object.keys(NET.info)){
        if(!hostAllowsSnapshot(pid)||viaHost.has(pid))continue;
        if(h?.peers.has(pid))h.act.send(m,{target:pid});
        else if(!NET.room.wifi)NET.act.send(m,{target:pid});
      }
    }else{
      NET.act.send(m);
      if(h&&m.t!=="wifi-pulse")h.act.send(m);
    }
  }
}
function hybridMessage(pid,m){
  var h=NET.hybrid;
  if(m.t==="via"){
    if(!m.host||h||!NET.synced||m.mid!==S.mid||typeof m.from!=="string"||
       !NET.info[pid]?.host||m.from===Trystero.selfId||m.from===pid||
       !["who","ping","bye","saved-copy","timer-clock-request","timer-clock-response"].includes(m.packet?.t))return true;
    if(!Object.prototype.hasOwnProperty.call(NET.info,m.from)||viaHost.has(m.from)){
      viaHost.set(m.from,pid);
      onMsg(m.from,{...m.packet,state:null,host:false},true);
      if(m.packet.t==="bye")viaHost.delete(m.from);
    }
    return true;
  }
  if(!h)return false;
  var online=h.peers.has(pid),other=online?NET.act:h.act;
  if(m.t==="clock-via"){
    if(typeof m.to==="string"&&online!==h.peers.has(m.to)&&
       ["timer-clock-request","timer-clock-response"].includes(m.packet?.t))
      other.send(flags({t:"via",from:pid,mid:S.mid,packet:m.packet}),{target:m.to});
    return true;
  }
  if(["who","ping","bye","saved-copy"].includes(m.t)){
    other.send(flags({t:"via",from:pid,mid:S.mid,packet:{...m,state:null}}));
  }
  return false;
}
document.getElementById("connBox").addEventListener("click",e=>{
  var h=NET.hybrid,d=e.target.dataset;
  if(h&&(d.admit||d.decline)){
    var id=d.admit||d.decline;
    if(h.pending.has(id))admitHybrid(h,id,!!d.admit);
  }
  if(h&&["hybridShare","hybridCopy"].includes(e.target.id))shareHybrid(h,e.target.id==="hybridCopy");
  if(e.target.id==="hybridStart")startHybrid();
  if(e.target.id==="hybridResume")reviewHybrid();
  if(e.target.id==="hybridStop"){stopHybrid();NET.room.hybridMid=null;sendAll({t:"wifi-pulse",sharing:false});refreshPeers();renderConnBox();}
});

// Only admission packets cross the public lobby. Meeting traffic uses a
// separate, randomly named session. Its address never enters links or storage.
function hybridLink(h){
  return SITE_URL+(PRACTICE?"?as=practice":"")+"#join="+fmtCode(h.code)+"&near="+h.label;
}
function hybridTransport(id){
  var cfg={appId:APP_ID,password:"dtc-speechcraft|"+id};
  var relay=new URLSearchParams(location.search).get("relay");
  if(relay)cfg.relayConfig={urls:[relay],redundancy:1};
  return Trystero.joinRoom(cfg,"meeting-"+id.toLowerCase());
}
function admissionLobby(h){
  var lobby=h.lobby=hybridTransport(h.code),gate=h.gate=lobby.makeAction("admit");
  h.pending=new Map();
  lobby.onPeerLeave=id=>{
    if(h.pending.delete(id)&&NET.hybrid===h){renderConnBtn();renderConnBox();}
  };
  gate.onMessage=(m,ctx)=>{
    var id=ctx?.peerId;
    if(NET.hybrid!==h||S.mid!==h.mid||!id||m?.t!=="ask"||m.practice!==PRACTICE||
       typeof m.tag!=="string"||!/^\d{6}$/.test(m.tag))return;
    if(admissionClosed()||S.access?.onlinePaused){
      gate.send({t:"deny",tag:m.tag},{target:id}).catch(()=>{});return;
    }
    if(h.pending.has(id)||h.pending.size>=32)return;
    h.pending.set(id,m.tag);renderConnBtn();
    renderConnBox();
    showToastMsg("Online guest waiting. Open Connections to check "+m.tag+".");
  };
}
function admitHybrid(h,id,allow){
  if(h!==NET.hybrid||S.mid!==h.mid||NET.room.isolated||!NET.room.connected)return;
  var tag=h.pending.get(id);
  h.pending.delete(id);renderConnBtn();
  if(allow&&(admissionClosed()||S.access?.onlinePaused))allow=false;
  h.gate.send({t:allow?"allow":"deny",tag,room:allow?h.session:null},{target:id}).catch(()=>{});
  renderConnBox();
}
function waitHybrid(code){
  var room,gate;
  try{room=NET.room=hybridTransport(code);gate=room.makeAction("admit");}
  catch(e){stopNet(false);showToastMsg("Unable to request online access. Check your connection.");return;}
  var tag=String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000);
  NET.mode="join"; NET.code=code; NET.awaitingSnapshot=true;
  room.waiting=true;
  room.approvalTag=tag;
  setStatus("wait","Waiting for host approval. Confirm "+tag+" with the host.");
  room.onPeerJoin=id=>{
    if(NET.room===room)gate.send({t:"ask",tag,practice:PRACTICE},{target:id}).catch(()=>{});
  };
  gate.onMessage=m=>{
    if(NET.room!==room||m?.tag!==tag)return;
    if(m.t==="deny"){
      var local=hybridRoute?.local;
      if(local&&local.mid===S.mid){
        clearHybridRoute();L.conn=local;wifiStart(false,local.ip,local.key,local.label);
      }else stopNet(false);
      showToastMsg("The host declined this request.");return;
    }
    if(m.t==="allow"&&typeof m.room==="string"&&/^[A-Z2-9]{30}$/.test(m.room)){
      startMeeting(code,false,m.room);
    }
  };
}
function hybridPeople(){
  var h=NET.hybrid;
  if(!h)return "";
  var rows=[];
  for(var [id,p] of Object.entries(NET.info)){
    if(viaHost.has(id))continue;
    var route=h.peers.has(id)?"Online":"In room";
    h.recent.set(id,{name:p.name||"Participant",route,last:p.last});
  }
  for(var [id,p] of h.recent){
    if(now()-p.last>90000){h.recent.delete(id);continue;}
    rows.push('<li>'+esc(p.name)+' · '+(!NET.info[id]||now()-p.last>20000?"Reconnecting":p.route)+'</li>');
  }
  return '<ul class="devlist"><li>Host · In room</li>'+rows.join("")+'</ul>';
}
function hybridCard(h){
  var requests=Array.from(h.pending,([id,tag])=>'<div class="card"><b>Confirm '+tag+' with the guest</b><div class="row"><button class="btn primary" data-admit="'+esc(id)+'">Approve</button><button class="btn" data-decline="'+esc(id)+'">Decline</button></div></div>').join("");
  return '<section class="card"><h3>Hybrid invitation</h3><p>Scan in the app for Wi-Fi first, or open the link online. Keep this host awake.</p>'+
    '<div class="code">'+fmtCode(h.code)+'</div><div style="max-width:220px;margin:auto">'+qrSvg(hybridLink(h))+'</div>'+
    '<p class="saved">This invitation opens the meeting record. Share your video call link separately for audio and video.</p><div class="row"><button class="btn primary" id="hybridShare">Share invitation</button><button class="btn" id="hybridCopy">Copy meeting record link</button></div>'+
    '<div aria-live="polite">'+requests+'</div>'+hybridPeople()+
    '<button class="btn" id="hybridStop">Stop online sharing</button></section>';
}
async function shareHybrid(h,copy){
  var url=hybridLink(h);
  if(!copy&&packagedPortal){
    try{if(window.prompt("portal:share-invite",url)==="opened")return;}catch(e){}
  }
  if(!copy&&navigator.share){
    try{await navigator.share({title:"Speaking Club Companion",text:"Join our meeting",url});return;}
    catch(e){if(e.name==="AbortError")return;}
  }
  if(NET.hybrid===h)copyText(url);
}
