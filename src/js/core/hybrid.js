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
  if(!coordUnlocked()||!isMainCoord())return "";
  if(typeof RTCPeerConnection!=="function")return '<p role="status">Online guests need a browser with WebRTC. Local Wi-Fi stays open.</p>';
  return '<button id="hybridStart" class="btn">Invite online guests</button><p class="saved">Optional for hybrid meetings. Only this host and remote guests need internet.</p>';
}
function stopHybrid(){
  var h=NET.hybrid;
  if(!h)return;
  NET.hybrid=null;
  for(var pid of h.peers)delete NET.info[pid];
  try{h.room.leave();}catch(e){}
}
function startHybrid(){
  if(!NET.room?.wifi||NET.mode!=="host"||NET.hybrid||!coordUnlocked()||!isMainCoord())return;
  if(!confirm("Share this meeting online? Anyone with the separate online code can join and edit the shared meeting. Public signalling helps devices connect. Keep the code private."))return;
  var code=makeCode();
  while(code===NET.room.label.slice(1))code=makeCode();
  var cfg={appId:APP_ID,password:"dtc-speechcraft|"+code};
  var relay=new URLSearchParams(location.search).get("relay");
  if(relay)cfg.relayConfig={urls:[relay],redundancy:1};
  try{
    var room=Trystero.joinRoom(cfg,"meeting-"+code.toLowerCase());
    var h=NET.hybrid={room,code,mid:S.mid,act:room.makeAction("m"),peers:new Set()};
    room.onPeerJoin=pid=>{
      if(NET.hybrid!==h||h.mid!==S.mid)return;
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
    (h?.peers.has(target)?h.act:NET.act).send(m,{target});
  }else{
    NET.act.send(m);
    if(h&&m.t!=="wifi-pulse")h.act.send(m);
  }
}
function hybridMessage(pid,m){
  var h=NET.hybrid;
  if(m.t==="via"){
    if(!m.host||h||!NET.synced||m.mid!==S.mid||typeof m.from!=="string"||
       !NET.info[pid]?.host||m.from===Trystero.selfId||m.from===pid||
       !["who","ping","bye","saved-copy","timer-clock-request","timer-clock-response"].includes(m.packet?.t))return true;
    if(!Object.hasOwn(NET.info,m.from)||viaHost.has(m.from)){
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
  if(e.target.id==="hybridStop"){stopHybrid();refreshPeers();renderConnBox();}
});
