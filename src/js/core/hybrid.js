/* One opt-in internet connection on the local host. Only the existing
   shared meeting crosses it. LAN keys, addresses and private drafts stay local. */
var viaHost=new Map();
function hybridPanel(){
  if(NET.mode!=="host"||!NET.synced)return "";
  if(NET.hybrid){
    return '<section class="card"><h3>Online guests</h3><p>Share this online code privately. Keep this host awake and connected to both networks.</p>'+
      '<div class="code">'+fmtCode(NET.hybrid.code)+'</div><div style="max-width:200px;margin:auto">'+qrSvg(SITE_URL+(PRACTICE?"?as=practice":"")+"#join="+fmtCode(NET.hybrid.code))+'</div>'+
      '<p role="status">'+NET.hybrid.peers.size+' connected online. Local Wi-Fi stays open.</p><button id="hybridStop" class="btn">Stop online sharing</button></section>';
  }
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
  try{h.room.leave();}catch(e){}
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
  d.innerHTML='<form><h2 id="approveTitle">Approve online sharing</h2><p>Ask the coordinator to enter their PIN on this device. Tell everyone before sharing. Code holders can see and edit earlier entries. Connection services may process internet addresses overseas.</p>'+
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
  if(!await askAction("Share online","Tell everyone first. Anyone with this separate code can join, copy and edit earlier meeting entries. Connection services may process internet addresses overseas. Share the code privately."))return;
  openHybrid();
}
function openHybrid(){
  if(!canShare(NET.room)||!onlineSupported())return;
  var code=makeCode();
  while(code===NET.room.label.slice(1))code=makeCode();
  var cfg={appId:APP_ID,password:"dtc-speechcraft|"+code};
  var relay=new URLSearchParams(location.search).get("relay");
  if(relay)cfg.relayConfig={urls:[relay],redundancy:1};
  try{
    var room=Trystero.joinRoom(cfg,"meeting-"+code.toLowerCase());
    var h=NET.hybrid={room,code,mid:S.mid,act:rtcMeetingAction(room),peers:new Set()};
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
    if(m.state&&!hostAllowsSnapshot(target))return;
    (h?.peers.has(target)?h.act:NET.act).send(m,{target});
  }else{
    // WebRTC can address a single allowed peer. LAN frames use a shared
    // key and are broadcast, so removal there requires cooperative clients.
    if(m.state&&hostBlockedDevices().length){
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
  if(e.target.id==="hybridStart")startHybrid();
  if(e.target.id==="hybridResume")reviewHybrid();
  if(e.target.id==="hybridStop"){stopHybrid();NET.room.hybridMid=null;sendAll({t:"wifi-pulse",sharing:false});refreshPeers();renderConnBox();}
});
