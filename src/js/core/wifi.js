/* Local rooms run only inside the APK or the laptop's downloaded HTML.
   Synced Android and laptop listeners forward encrypted changes and elect one advertiser. */
function wifiAvailable(){
  return (packagedPortal||wifiDesktop()||location.protocol==="file:") && !!window.crypto?.subtle && typeof Trystero!=="undefined";
}
function wifiAddress(ip){
  if(!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
  var n=ip.split(".").map(Number);
  return n.join(".")===ip && n.every(x=>x<=255) &&
    (n[0]===10 || (n[0]===192&&n[1]===168) || (n[0]===172&&n[1]>=16&&n[1]<=31));
}
function wifiInvite(){
  var c=NET.room;
  return '<div class="wcard"><b>Local Wi-Fi · '+(PRACTICE?"Practice":"Meeting")+'</b>'+
    (NET.mode==="host"&&NET.hybrid?"":NET.mode==="host"?'<div class="code">'+fmtCode(c.label.slice(1))+'</div><div class="localInvite" style="max-width:220px;margin:auto">'+qrSvg("speechcraft:wifi:"+c.label+":"+c.ip)+'</div><p>Scan this QR in Speaking Club Companion or choose Find nearby meetings on the other device. '+(c.standby?'Backup host ready.':'Keep this host open until a backup joins.')+'</p><small>Local address '+esc(c.ip)+'</small>':
    c.tag?'<p>Show this number to the host</p><div class="code">'+esc(c.tag)+'</div>':'')+
    '<div role="status">'+esc(NET.msg||syncStatusLabel())+' · '+onlinePeople().length+' online</div>'+reconnectAdvice()+'</div>';
}
function wifiNative(op,data){return window.prompt("portal:wifi-"+op,data||"");}
// One authenticated packet can reach a listener through several sockets.
// Keep separate inbound and outbound entries: only inbound copies fan out.
// Bound both item count and retained text. Sequence checks remain authoritative.
function wifiDuplicateFilter(){
  var recent=new Map(),chars=0;
  return function(frame,inbound){
    if(frame.length>262144)return false;
    var bit=inbound?1:2, mask=recent.get(frame)||0;
    if(mask&bit)return true;
    if(!mask)chars+=frame.length;
    recent.set(frame,mask|bit);
    while(recent.size>256||chars>1048576){
      var first=recent.keys().next().value;
      chars-=first.length;recent.delete(first);
    }
    return false;
  };
}
function wifiDecodeFrame(frame){
  if(typeof Uint8Array.fromBase64==="function")return Uint8Array.fromBase64(frame);
  var text=atob(frame),bytes=new Uint8Array(text.length);
  for(var i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  return bytes;
}
// Keep the arrival order even when WebView finishes later work first.
// Bound parallel work by frame count and size, including one oversized frame.
function wifiOrderedReceiver(prepare,apply,finished,active){
  var pending=[],busy=false;
  const compact=!!globalThis.navigator?.deviceMemory&&navigator.deviceMemory<=4;
  const parallel=compact?3:8, byteLimit=compact?131072:524288;
  async function drain(){
    busy=true;
    try{
      while(pending.length&&active()){
        var count=1,size=pending[0].frame.length;
        while(count<parallel&&count<pending.length&&size+pending[count].frame.length<=byteLimit){
          size+=pending[count++].frame.length;
        }
        var batch=pending.splice(0,count);
        var packets=await Promise.all(batch.map(async item=>{
          try{return await prepare(item.frame);}catch(e){return null;}
        }));
        for(var i=0;i<count;i++){
          if(!active())return;
          try{if(packets[i])apply(packets[i],batch[i].frame,batch[i].inbound);}
          catch(e){ /* A malformed packet must not block the next edit. */ }
          finally{finished();}
        }
      }
    }finally{busy=false;if(!active())pending.length=0;}
  }
  return function(frame,inbound){
    pending.push({frame:frame,inbound:inbound});
    if(!busy)drain();
  };
}
function wifiStart(host,ip,key,label){
  if(!rulesAgreed())return participationRules(()=>{wifiStart(host,ip,key,label);if(document.querySelector("#welcome.on"))renderWelcome();else renderConnBox();});
  var duplicateFrame=wifiDuplicateFilter();
  if(!wifiAvailable() || (host&&!packagedPortal&&!wifiDesktop()) || !wifiAddress(ip)||((host||key)&&!/^[0-9A-F]{32}$/.test(key))){
    alert("Check your Wi-Fi connection and host address."); return;
  }
  stopNet(true);
  label=label||((PRACTICE?"P":"M")+(host?makeCode():""));
  var request=null;
  var room={wifi:true,label:label,ip:ip}, id=Trystero.selfId, watchdog, last=0;
  var prior=key&&L.conn?.wifi&&L.conn.key===key&&L.conn.label===label?L.conn:null;
  var resumed=!!prior&&prior.mid===S.mid;
  var election=wifiElection(ip,prior?.term,resumed&&(host||prior.checking));
  var receiverReady=wifiElectionGuard(Date.now()),receivedFrames=0,processedFrames=0;
  var links=wifiLinks(ip,host,room,{ready:ready,receive:receive,changed:linkChanged});
  if(election.checking())host=false;
  var heard=new Map(),lastRecord="",lastPulse=0,lastPeer=Date.now(),lastDiscoveryHost="";
  var established=false,lastRepair=0,peak=0;
  var sent=0, seen=new Map(), forwarded=new Map(), incoming=wifiOrderedReceiver(preparePacket,applyPacket,()=>processedFrames++,active), outgoing=Promise.resolve();
  var raw=key?Uint8Array.from(key.match(/../g),x=>parseInt(x,16)):null;
  var secret=raw?crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]):null;
  var context=new TextEncoder().encode("Speechcraft LAN v1 "+(PRACTICE?"practice":"meeting"));
  var instance=uid();
  function active(){return NET.room===room;}
  function wire(frame){if(active()&&room.connected)links.broadcast(frame);}
  function record(){
    if(!key||!active())return;
    var state={wifi:true,mode:NET.mode,checking:election.checking(),ip:room.ip,key:key,label:label,term:election.current().term,
      mid:NET.synced?S.mid:"",peers:links.addresses()};
    var signature=JSON.stringify(state);
    if(signature===lastRecord)return;
    lastRecord=signature;L.conn=state;saveL();
  }
  // Keep the elected host's last direct policy in this room only.
  // Never trust relayed snapshots, names or role assignments for removals.
  let standbyPolicy=null;
  function rememberPolicy(p){
    const ids=p.removed;
    if(host||!p.m.host||p.node!==room.ip||!NET.synced||p.policyMid!==S.mid||
       L.safetyOrigin?.mid!==S.mid||L.safetyOrigin.host!==p.m.device||
       !Array.isArray(ids)||ids.length>512||
       ids.some(x=>typeof x!=="string"||!x||x.length>80||x===devId()))return;
    standbyPolicy={mid:S.mid,blocked:[...new Set(ids)]};
  }
  function elect(mayPromote=false){
    var addr=NET.synced?links.address():"";
    var result=election.poll(addr,Date.now(),mayPromote);
    var was=host,old=room.ip;
    if(addr&&result.ip!==addr&&result.ip!==old)links.dial(result.ip,true);
    room.ip=result.ip;
    if(result.checking)host=false;
    else if(addr)host=addr===result.ip;
    if(host&&!was&&standbyPolicy?.mid===S.mid){
      L.hostSafety=standbyPolicy;saveL();standbyPolicy=null;
    }
    NET.mode=host?"host":"join";
    if(was!==host||old!==room.ip){
      room.hybridApproval?.close();
      if(!host&&NET.hybrid)stopHybrid();
    }
    room.standby=election.standby();
    links.advertise(host);
    record();
    if(was!==host||old!==room.ip){
      for(var p of Object.keys(NET.info))NET.info[p].host=false;
      NET.hello();
      if(NET.synced)sendAll({t:"state",state:S});
      refreshPeers();
    }
  }
  function send(m,opts){
    if(!room.connected||!secret)return;
    const policy=host&&m.host&&(m.t==="wifi-pulse"||m.state)?
      {policyMid:S.mid,removed:hostBlockedDevices()}:null;
    var packet=JSON.stringify({...policy,node:NET.synced?links.address():"",term:election.current().term,from:id,session:instance,seq:++sent,to:opts?.target||"",m:m});
    outgoing=outgoing.then(async function(){
      var iv=crypto.getRandomValues(new Uint8Array(12));
      var data=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:iv,additionalData:context},await secret,new TextEncoder().encode(packet)));
      var encoded=String.fromCharCode(...iv);
      for(var i=0;i<data.length;i+=8192)encoded+=String.fromCharCode(...data.subarray(i,i+8192));
      if(encoded.length>3*1024*1024){setStatus("err","Meeting too large for local Wi-Fi. Export a backup.");return;}
      wire(btoa(encoded));
    }).catch(function(){if(active())setStatus("err","Could not send the local update.");});
  }
  // Different routes can deliver a heartbeat before an earlier snapshot.
  // Track receipt and forwarding independently. Only same-meeting snapshots
  // may fill a gap. Delayed control messages cannot change the election.
  function acceptSequence(history,sender,p){
    var entry=history.get(sender);
    if(!entry){
      if(history.size>=256)history.delete(history.keys().next().value);
      history.set(sender,entry={high:0,received:[]});
    }
    var late=p.seq<=entry.high;
    if(p.seq<1||p.seq<=entry.high-64||entry.received[p.seq%64]===p.seq)return 0;
    if(late&&(!NET.synced||p.m.t!=="state"||p.m.state?.mid!==S.mid))return 0;
    entry.received[p.seq%64]=p.seq;
    entry.high=Math.max(p.seq,entry.high);
    return late?2:1;
  }
  function receive(frame,inbound){
    if(!room.connected||frame.length>4194304)return;
    if(host&&inbound&&frame.startsWith("ask:")){
      wifiAskHost(frame,room,wire,raw,label).catch(()=>{});return;
    }
    if(!secret){
      if(!request||frame.length>600)return;
      var parts=frame.split(":");
      if(parts[1]!==request.tag)return;
      if(parts[0]==="deny"){stopNet(false);alert("The host declined this request.");return;}
      if(parts[0]!=="accept"||!(/^[MP][A-Z0-9]{6}$/).test(parts[2])||!parts[2].startsWith(label))return;
      crypto.subtle.decrypt({name:"RSA-OAEP"},request.privateKey,wifiBytes(parts[3])).then(function(bytes){
        if(!active()||secret||bytes.byteLength!==16)return;
        var k=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
        wifiStart(false,ip,k,parts[2]);
      }).catch(()=>{});
      return;
    }
    if(duplicateFrame(frame,inbound))return;
    receivedFrames++;
    incoming(frame,inbound);
  }
  async function preparePacket(frame){
      var buf=wifiDecodeFrame(frame);
      var clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:buf.slice(0,12),additionalData:context},await secret,buf.slice(12));
      return JSON.parse(new TextDecoder().decode(clear));
  }
  function applyPacket(p,frame,inbound){
      if(!active()||!room.connected||p.from===id||typeof p.from!=="string"||!p.m||!Number.isSafeInteger(p.seq))return;
      var sender=p.from+"|"+p.session;
      // An outbound copy may arrive first. Still fan out the first inbound
      // copy to clients that have not yet discovered the other listener.
      if(inbound&&acceptSequence(forwarded,sender,p))links.forward(frame);
      var order=acceptSequence(seen,sender,p);
      if(!order)return;
      if(order===2){
        if(!p.to||p.to===id)onMsg(p.from,{...p.m,host:false},false,true);
        return;
      }
      var nowMs=Date.now();
      if(room.isolated){room.isolated=false;refreshPeers();}
      heard.set(p.from,nowMs);lastPeer=nowMs;
      if(wifiAddress(p.node)&&p.m.synced){
        election.observe(p.node,p.m.host,p.term,nowMs);
        // In larger rooms keep a warm route to the next elected listener.
        // Avoid adding a new connection on every peer announcement.
        if(p.node!==links.address()&&p.node!==room.ip&&heard.size<4)links.dial(p.node);
        elect();
        if(p.m.host&&p.node!==room.ip)p.m.host=false;
      }
      if(p.to&&p.to!==id)return;
      if(p.m.t==="wifi-pulse"){
        rememberPolicy(p);
        if(!host&&p.m.host&&p.node===room.ip){
          room.hybridMid=p.m.sharing?S.mid:null;
          if(p.m.sharing===false&&hybridRoute?.label===label)clearHybridRoute();
        }
        if(NET.info[p.from])NET.info[p.from].last=nowMs;
        else if(host&&heard.size<5)sendHello(p.from);
        return;
      }
      // A replacement listener may still hold the immediately preceding meeting.
      if(p.m.state&&p.m.state.mid!==S.mid&&!p.m.host&&
         p.m.state.previousMid!==S.mid&&p.m.state.mid!==S.previousMid)return;
      onMsg(p.from,p.m);
      if(p.m.state)rememberPolicy(p);
      record();
  }
  function linkChanged(){
    if(!active())return;
    if(!room.connected){
      if(established&&!election.checking()){election.recheck();elect();}
      room.hybridApproval?.close();
      if(NET.hybrid)stopHybrid();
      NET.reconnecting=NET.synced; NET.awaitingSnapshot=!host;
      setStatus("wait","Reconnecting on local Wi-Fi…");
    }
  }
  function ready(){
    if(!active())return;
    last=Date.now();
    elect();refreshPeers();
    if(!secret){
      wifiRequest().then(function(req){
        if(!active()||!room.connected)return;
        request=req;room.tag=req.tag;
        setStatus("wait","Waiting for host approval...");
        wire("ask:"+label+":"+req.pub);
      }).catch(function(){setStatus("err","Could not request access. Try again.");});
      return;
    }
    NET.hello();
    if(!host&&(!NET.synced||NET.awaitingSnapshot))sendAll({t:"state-request"});
    if(NET.synced)NET.push();
  }
  room.leave=function(){
    room.hybridApproval?.close();
    clearInterval(watchdog);clearTimeout(room.mergeReply);
    if(room.dialog?.open)room.dialog.close("no");
    links.close();
  };
  NET.mode=host?"host":"join"; NET.code="WIFI00"; NET.room=room;NET.act={send:send};
  NET.synced=host||resumed;NET.awaitingSnapshot=!host;NET.lastSync=0;NET.reconnecting=false;
  setStatus("wait","Connecting on local Wi-Fi…");
  links.tick(NET.synced);
  if(!host&&!election.checking())links.dial(ip);
  if(resumed)for(var peer of prior.peers||[])links.dial(peer);
  record();
  watchdog=setInterval(function(){
    if(!active())return;
    var tickAt=Date.now();
    var responsive=receiverReady(tickAt,receivedFrames,processedFrames);
    links.tick(NET.synced);
    if(!secret){if(last&&Date.now()-last>50000){stopNet(false);alert("Request expired. Please try again.");}return;}
    if(!NET.synced)return;
    var changed=false;
    if(responsive)for(var [pid,t] of heard)if(Date.now()-t>5000){
      heard.delete(pid);delete NET.info[pid];changed=true;
    }
    if(changed)refreshPeers();
    elect(responsive);
    var backup=election.backup();
    if(backup&&backup!==links.address()&&backup!==lastDiscoveryHost){
      links.dial(backup,true);
      lastDiscoveryHost=backup;
    }
    if(heard.size)established=true;
    peak=Math.max(peak,heard.size);
    room.partial=heard.size<peak;
    room.recover=!!(resumed||established||!host);
    // A group can still hear neighbours while every path to the advertiser
    // is down. Discover the elected listener even when the room is busy.
    var needLeader=!host&&election.leaderMissing(Date.now());
    if(room.recover&&(host||room.partial||needLeader||!heard.size||NET.awaitingSnapshot)){
      links.rediscover(needLeader||!heard.size||NET.awaitingSnapshot);
    }
    if(responsive&&!heard.size&&room.recover&&Date.now()-lastPeer>7500&&Date.now()-lastRepair>18000){
      lastRepair=Date.now();links.retrySilent();
    }
    if(!heard.size&&room.recover&&!room.isolated&&Date.now()-lastPeer>5500){
      room.isolated=true;
      room.hybridApproval?.close();
      if(NET.hybrid)stopHybrid();
      setStatus("wait","No peers reachable. Changes stay on this device while it looks for the meeting.");
    }
    if(Date.now()-lastPulse>=1000){
      lastPulse=Date.now();
      sendAll({t:"wifi-pulse",sharing:host&&!!NET.hybrid});
      if(NET.awaitingSnapshot)sendAll({t:"state-request"});
    }
  },550);
}
document.getElementById("wbox").addEventListener("click",function(e){
  var host=e.target.id==="wifiHost";
  if(!host&&e.target.id!=="wifiJoin")return;
  if(NET.room||!wifiAvailable()||(host&&!packagedPortal&&!wifiDesktop()))return;
  var ip=host?(packagedPortal?wifiNative("address"):laptopAddress()):document.getElementById("wifiIP").value.trim();
  if(host&&!ip){alert("Connect to private Wi-Fi and reopen the launcher.");return;}
  if(!host){askNearby(ip);return;}
  var key=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
  W.advance=false; W.auto=false; wifiStart(true,ip,key); renderWelcome();
});
