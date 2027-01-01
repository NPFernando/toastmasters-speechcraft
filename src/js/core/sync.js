/* ---------- live sync between devices ----------
   Devices find each other through public Nostr relays (several at once, for redundancy) using Trystero,
   then talk directly over WebRTC data channels, which are always encrypted. The meeting code is used
   as the room password, so even the connection set-up messages on the relays are encrypted with it. */
var APP_ID="dijitalteam-speechcraft-v2";
var NET={room:null,act:null,mode:null,code:"",status:"off",msg:"",info:{},peers:[],synced:false,decided:false,pushT:null,relayT:null,
  push:function(){ if(!NET.room||!NET.synced) return; clearTimeout(NET.pushT); NET.pushT=setTimeout(function(){ sendAll({t:"state",state:S}); },120); },
  hello:function(){ if(!NET.room) return; sendAll({t:"who",role:L.role,roles:myRoles(),person:crewId(),device:devId(),name:L.me||myName(),v:APP_VERSION}); refreshPeers(); }
};
function flags(m){ m.host=NET.mode==="host"; m.synced=NET.synced||NET.mode==="host"; m.device=devId(); if(PRACTICE) m.pr=1; return m; }
// WebRTC can close after send() starts. Do not replay transient controls or a
// captured snapshot. Retry the latest shared state once, in the same room only.
function rtcMeetingAction(room){
  const action=room.makeAction("m");
  let retry=null;
  const resends=new WeakSet();
  const active=()=>NET.room===room||NET.hybrid?.room===room;
  return {
    set onMessage(fn){action.onMessage=fn;},
    send(message,options){
      const mid=S.mid;
      return action.send(message,options).catch(error=>{
        if(!active()||S.mid!==mid)return;
        if(!/RTCDataChannel|data channel|connection closed|peer disconnected/i.test(String(error))){
          setStatus("err","Send failed. Check meeting copies before closing.");return;
        }
        // New peers get a snapshot during hello. Do not turn a direct reply into a broadcast.
        if(message.t!=="state"||options?.target||resends.has(message)||retry!==null||!NET.synced)return;
        retry=setTimeout(()=>{
          retry=null;
          if(!active()||S.mid!==mid||!NET.synced)return;
          const current={t:"state",state:S};
          resends.add(current);
          sendAll(current);
        },750);
      });
    }
  };
}
function sendAll(m){ try{ meetingSend(m); }catch(e){} }
function sendTo(pid,m){ try{ meetingSend(m,pid); }catch(e){} }
var timerClockProbe=null;
function probeTimerClock(){
  var active=runningList()[0], peer=active?.r.clockOwner, t=now();
  // Obtain a baseline before the first speech, while the Timer is reachable.
  if(!active)peer=Object.keys(NET.info).find(id=>NET.info[id].roles?.includes("timer"));
  if(!NET.synced||!peer||peer===timerClockOwner()||!NET.info[peer]) return;
  if(timerClockProbe?.peer===peer&&t-timerClockProbe.sent<3000) return;
  timerClockProbe={peer:peer,sent:t};
  sendTo(peer,{t:"timer-clock-request",sent:t});
}
function onlineGate(){
  return !!(NET.synced&&NET.room&&!NET.room.wifi&&!NET.room.hybridSession&&S.access?.onlinePaused);
}
function onlineKnown(pid,device){
  const allowed=S.access?.admitted;
  const id=NET.info[pid]?.device||device;
  return !!id&&(!device||id===device)&&Array.isArray(allowed)&&allowed.includes(id);
}
function makeCode(){ var A="ABCDEFGHJKMNPQRSTUVWXYZ23456789", s="", r=new Uint8Array(6); (window.crypto||window.msCrypto).getRandomValues(r); for(var i=0;i<6;i++) s+=A[r[i]%A.length]; return s; }
function fmtCode(c){ return c.slice(0,3)+"-"+c.slice(3); }
function cleanCode(s){ return String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,""); }
function setStatus(st,msg){
  var changed=st!==NET.status;
  NET.status=st;
  if(changed)refreshReadiness();
  if(NET.room?.waiting&&st==="wait")msg="Waiting for host approval. Confirm "+NET.room.approvalTag+" with the host.";
  NET.msg=msg||""; refreshDashboardOnline(); renderConnBtn(); renderRoles(); if(document.getElementById("connModal").classList.contains("on")) renderConnBox(); refreshWelcome(); }
/* the same person on several devices (e.g. laptop + phone) counts once */
function onlinePeople(){
  var out=[], by={};
  (NET.peers||[]).forEach(function(p){
    var rl=Array.isArray(p.roles)&&p.roles.length?p.roles.slice():[p.role];
    var k=p.person|| (String(p.name||"").trim()?"n|"+nkey(p.name):"r|"+rl.slice().sort().join(","));
    var g=by[k]; if(!g){ g=by[k]={name:p.name||"",roles:[],host:false,me:false,devices:0}; out.push(g); }
    rl.forEach(function(r){ if(g.roles.indexOf(r)<0) g.roles.push(r); });
    g.host=g.host||!!p.host; g.me=g.me||!!p.me; g.devices++;
  });
  return out;
}
function devTag(g){ return g.devices>1?' <span class="saved">· '+g.devices+' devices</span>':''; }
function peopleRoleNames(g){ return g.roles.map(roleName).join(" + "); }
function refreshPeers(){
  if(NET.room?.waiting)return;
  var t=now(), list=[{role:L.role,roles:myRoles(),person:crewId(),device:devId(),name:L.me||myName(),host:NET.mode==="host",me:true}];
  Object.keys(NET.info).forEach(function(id){ var p=NET.info[id]; if(t-p.last<20000) list.push(p); });
  NET.peers=list; refreshHealth(); crewRefresh();
  var offline=runningList().some(x=>timerMissing(x.r));
  if(offline!==!!NET.timerMissing){ NET.timerMissing=offline; renderNow(); }
  /* who's connected changed: refresh the Coordinator's role-player dots */
  var osig=list.map(function(p){return nkey(p.name||"");}).sort().join("|");
  if(osig!==NET.onSig){ NET.onSig=osig; if((curView()==="role"&&(L.role==="rrm"||(L.role==="coord"&&coTab()==="setup")))||(curView()==="now"&&canEditLiveAgenda())) laterRender(); }
  if(NET.room){
    if(NET.mode==="join"&&NET.synced&&list.length===1) NET.awaitingSnapshot=true;
    if(NET.room.wifi&&NET.room.isolated){setStatus("wait","No peers reachable. Changes stay on this device while it looks for the meeting.");return;}
    if(NET.room.wifi&&!NET.room.connected){ setStatus("wait","Reconnecting on local Wi-Fi…"); return; }
    if(NET.mode==="host" || (list.length>1 && NET.synced&&!NET.awaitingSnapshot)) setStatus("on");
    else if(list.length>1) setStatus("wait","Connected to a device. Waiting for the shared meeting data…");
    else if(NET.status!=="wait") setStatus("wait", NET.synced?"Waiting for the others to reconnect…":"Looking for meeting "+fmtCode(NET.code)+"…");
    else { refreshDashboardOnline(); renderConnBtn(); renderRoles(); refreshWelcome(); }
  }
}
function relayCount(){ try{ var m=Trystero.getRelaySockets(); return Object.keys(m).filter(function(k){ return m[k]&&m[k].readyState===1; }).length; }catch(e){ return -1; } }
function onlineSupported(){
  if(typeof RTCPeerConnection==="function")return true;
  alert("Online meeting codes need a browser with WebRTC. Try a different browser or work offline on this device.");
  return false;
}
function startMeeting(code,asHost,session){
  if(!rulesAgreed())return participationRules(()=>{startMeeting(code,asHost);if(document.querySelector("#welcome.on"))renderWelcome();else renderConnBox();});
  if(!onlineSupported())return;
  stopNet(true);
  if(typeof Trystero==="undefined"){ setStatus("err","The connection library didn't load."); return; }
  if(!asHost&&/^0[A-Z2-9]{5}$/.test(code)&&!session){waitHybrid(code);return;}
  NET.mode=asHost?"host":"join"; NET.code=code; NET.info={}; NET.peers=[]; L.lastCode=code; L.lastHost=!!asHost; NET.synced=!!asHost; NET.awaitingSnapshot=!asHost; NET.lastSync=0; NET.decided=!!asHost;
  L.conn={mode:NET.mode,code:code}; saveL();
  var cfg={appId:APP_ID,password:"dtc-speechcraft|"+code};
  try{ var q=new URLSearchParams(location.search).get("relay"); if(q) cfg.relayConfig={urls:[q],redundancy:1}; }catch(e){}
  try{ NET.room=session?hybridTransport(session):Trystero.joinRoom(cfg,"meeting-"+code.toLowerCase()); }
  catch(e){ setStatus("err","Couldn't start the connection: "+(e&&e.message||e)); return; }
  var room=NET.room;
  if(session)room.hybridSession=session;
  NET.act=rtcMeetingAction(room);
  NET.act.onMessage=function(data,ctx){ if(NET.room===room) onMsg(ctx&&ctx.peerId,data); };
  room.onPeerJoin=function(pid){
    if(NET.room!==room) return;
    sendHello(pid);
    if(NET.awaitingSnapshot) sendTo(pid,{t:"state-request"});
  };
  room.onPeerLeave=function(pid){ if(NET.room===room){ delete NET.info[pid]; refreshPeers(); } };
  setStatus(asHost?"on":"wait", asHost?"":"Looking for meeting "+fmtCode(code)+"…");
  refreshPeers();
  clearTimeout(NET.relayT);
  NET.relayT=setTimeout(function check(){
    if(!NET.room) return;
    var n=relayCount();
    if(n===0 && NET.peers.length<2) setStatus("wait","Can't reach the matchmaking network yet – check this device's internet connection…");
    else if(NET.mode==="join" && NET.peers.length<2) setStatus("wait","Looking for meeting "+fmtCode(code)+"… make sure the code is right and the host's page is open.");
    NET.relayT=setTimeout(check,8000);
  },8000);
}
function startHost(code){ startMeeting(code,true); }
function startJoin(code){ startMeeting(code,false); }
function stopNet(keep){
  NET.entryHold=null;NET.resumeHybrid=null;
  if(!keep)clearHybridRoute();
  stopHybrid();viaHost.clear();
  resetChecks();
  if(!keep) NET.reconnecting=false;
  clearTimeout(NET.relayT); clearTimeout(NET.pushT);
  if(NET.room){ try{ sendAll({t:"bye"}); }catch(e){} var r=NET.room; NET.room=null; NET.act=null; try{ r.leave(); }catch(e){} }
  NET.info={}; NET.peers=[]; NET.synced=false; timerClockProbe=null;
  if(!keep){ NET.mode=null; NET.code=""; L.conn=null; saveL(); setStatus("off"); renderAll(); }
}
function sendHello(pid){
  if(onlineGate()&&!onlineKnown(pid)){sendTo(pid,{t:"identify"});return;}
  var message={t:"hello",role:L.role,roles:myRoles(),person:crewId(),device:devId(),name:L.me||myName(),v:APP_VERSION};
  if(NET.synced&&(!NET.room?.wifi||NET.mode==="host")&&hostAllowsSnapshot(pid)) message.state=S;
  sendTo(pid,message);
}
var prSwitching=false;
// When many guests detect the same missing edit, send the latest copy once.
// Do not pool initial joins, hybrid traffic or requests for other meetings.
function scheduleWifiRepair(room){
  if(room.repairReply)return;
  var mid=S.mid;
  room.repairReply=setTimeout(function(){
    room.repairReply=null;
    if(NET.room===room&&NET.synced&&NET.mode==="host"&&S.mid===mid)
      NET.act.send(flags({t:"state",state:S}));
  },150);
}
function onMsg(pid,m,relayed,lateSnapshot){
  if(!pid||!m||typeof m!=="object") return;
  /* never mix the practice meeting with real data: a real device that joins a practice code moves into practice mode; a practice device ignores a real meeting */
  if(!!m.pr!==PRACTICE){
    /* only a joining device reacts, and only to the host; the host just ignores the wrong kind of device */
    if(NET.mode==="host"||!m.host) return;
    if(m.pr&&!PRACTICE){ if(!prSwitching&&NET.code){ prSwitching=true; var code=NET.code; try{ stopNet(true); }catch(e){} showToastMsg("That’s a practice meeting — opening it in practice mode"); setTimeout(function(){ location.href=practiceUrl(true)+"#join="+fmtCode(code); },600); } }
    else if(!m.pr&&PRACTICE){ if(!prSwitching){ prSwitching=true; try{ stopNet(true); }catch(e){} alert("That code is a real meeting, not the practice meeting.\n\nTap “Exit practice” first, then join with the code."); prSwitching=false; } }
    return;
  }
  if(m.t==="entry-paused"){
    if(!NET.synced&&NET.mode==="join"){
      NET.entryHold=NET.room;
      setStatus("wait","Online entry paused. Ask the host to reopen, then retry.");
    }
    return;
  }
  if(onlineGate()&&!onlineKnown(pid,m.device)){
    if(m.t!=="bye")sendTo(pid,{t:"entry-paused"});
    return;
  }
  if(hostSafetyMessage(pid,m,relayed))return;
  if(m.t==="identify"&&onlineGate()&&onlineKnown(pid,m.device)&&!NET.info[pid]){
    NET.info[pid]={device:m.device,last:now(),roles:[],name:""};
  }
  if(m.t==="identify"){
    if(!NET.synced)sendTo(pid,{t:"hello",v:APP_VERSION});
    else if(!onlineGate()||onlineKnown(pid))sendHello(pid);
    return;
  }
  if(!relayed&&hybridMessage(pid,m))return;
  var known=NET.info[pid];
  if(m.t==="bye"){ delete NET.info[pid]; refreshPeers(); return; }
  if(lateSnapshot){
    if(!NET.synced||m.t!=="state"||m.state?.mid!==S.mid)return;
  } else if(m.t==="hello"||m.t==="who"||m.t==="ping"||!known){
    NET.info[pid]={person:String(m.person??known?.person??"").slice(0,80),device:String(m.device??known?.device??"").slice(0,80),roles:Array.isArray(m.roles)?m.roles.slice(0,12).map(String):(known&&known.roles)||null,role:String(m.role||(known&&known.role)||"").slice(0,10),name:String(m.name!=null?m.name:(known&&known.name)||"").slice(0,60),host:!!m.host,v:String(m.v||(known&&known.v)||"").slice(0,40),last:now()};
    if(!known && m.t!=="hello" && (!NET.room?.wifi||NET.mode==="host"||NET.peers.length<5)) sendHello(pid);
    if(!known&&m.t==="hello"&&(onlineGate()||hostBlockedDevices().length)&&hostAllowsSnapshot(pid))sendTo(pid,{t:"state",state:S});
    refreshPeers();
  } else { known.last=now(); known.host=!!m.host; if(Array.isArray(m.roles)) known.roles=m.roles.slice(0,12).map(String); }
  if(m.t==="saved-copy"){receiveCheck(pid,m);return;}
  if(m.t==="timer-clock-request"){ sendTo(pid,{t:"timer-clock-response",sent:m.sent,clock:now()}); return; }
  if(m.t==="timer-clock-response"){
    if(timerClockProbe?.peer===pid&&timerClockProbe.sent===m.sent) recordTimerClockOffset(pid,m.sent,m.clock,now());
    return;
  }
  if(m.t==="pingrt"){ sendTo(pid,{t:"pongrt",ts:m.ts}); return; }
  if(m.t==="pongrt"){ CC.rtt[pid]=Math.max(0,now()-(+m.ts||now())); renderCC(); return; }
  if(m.t==="state-request"){
    if(m.repairMid!==undefined&&(m.repairMid!==S.mid||NET.mode!=="host"))return;
    if(m.repairMid&&NET.synced&&NET.room?.wifi&&!NET.hybrid&&!relayed&&NET.peers.length>=5){
      scheduleWifiRepair(NET.room);return;
    }
    if(NET.synced&&(!NET.room?.wifi||NET.mode==="host"||NET.peers.length<5))sendTo(pid,{t:"state",state:S});
    return;
  }
  if(m.t==="late-copy"){receiveLate(m.copy);return;}
  if(!m.state||typeof m.state.mid!=="string"||!m.state.mid||!(m.host||m.synced)) return;
  var remote; try{ remote=normalize(clone(m.state)); }catch(e){ return; }
  if(hybridRoute?.mid&&hybridRoute.mid!==remote.mid&&remote.previousMid!==hybridRoute.mid)return;
  var changed=false;
  var newMeeting=remote.mid!==S.mid;
  if(newMeeting){
    // Never roll back the room when a returning device wins the LAN election.
    if(NET.synced&&remote.mid===S.previousMid){
      receiveLate(remote);
      if(m.t==="hello"||NET.mode==="host"||myRoles().includes("coord"))sendTo(pid,{t:"state",state:S});
      return;
    }
    var successor=NET.synced&&remote.previousMid===S.mid&&m.synced&&
      NET.info[pid]?.roles?.includes("coord")&&crewRoles(NET.info[pid].person).includes("coord");
    if(NET.synced&&!successor&&(NET.mode==="host"||!m.host))return;
    if(!PRACTICE && !autoSaveRecord("Before joining "+fmtCode(NET.code),true)){
      stopNet(false); alert("Cannot save the current meeting. Export a backup and free up space before joining."); return;
    }
    if(!PRACTICE&&(m.host||successor)&&remote.previousMid===S.mid&&L.syncedMid===S.mid)sendTo(pid,{t:"late-copy",copy:S});
    S=remote;
    if(successor&&NET.mode==="host")NET.push();
    timerConflictMessage="";
    reconcileTimerTurns(S);
    selectRolesForNewMeeting();
    shadowSync();
    changed=true;
  } else {
    var prior=JSON.stringify(S.versions)!==JSON.stringify(remote.versions)&&!PRACTICE?clone(S):null;
    changed=mergeInto(S,remote);
    if(prior&&pendingEdits(S).some(k=>!disputed(prior.versions[k]||[])))
      storageStatus("Recovery copy",autoSaveRecord("Before competing edits",true,prior));
  }
  var first=!NET.synced||NET.awaitingSnapshot;
  NET.synced=true; NET.awaitingSnapshot=false; NET.reconnecting=false; NET.lastSync=now();
  if(m.host&&!relayed&&NET.mode==="join"&&NET.info[pid]?.device){
    const host=NET.info[pid].device;
    if(L.safetyOrigin?.mid!==S.mid||L.safetyOrigin.host!==host){
      L.safetyOrigin={mid:S.mid,host}; saveL();
    }
  }
  if(L.syncedMid!==S.mid){ L.syncedMid=S.mid; saveL(); }
  probeTimerClock();
  if(changed&&NET.hybrid)NET.push();
  if(changed){ save(); softRender(); crewHint(); wake(); }
  if(first||newMeeting){ refreshPeers(); NET.hello(); }
  W.inviteRole=null;
  if(closePayload()!==closePayload(remote)){
    var room=NET.room;
    if(!room?.wifi||NET.hybrid||relayed)sendTo(pid,{t:"state",state:S});
    else if(!room.mergeReply){
      // A burst of simultaneous edits would otherwise trigger a full snapshot
      // for every sender on every device. Share the latest merged copy once.
      var mid=S.mid;
      room.mergeReply=setTimeout(function(){
        room.mergeReply=null;
        if(NET.room===room&&NET.synced&&S.mid===mid)NET.act.send(flags({t:"state",state:S}));
      },NET.mode==="host"?250:850);
    }
  }
}
/* Retry the initial snapshot separately from transport liveness. */
setInterval(function(){
  if(!NET.room) return;
  sendAll({t:"ping",role:L.role,roles:myRoles(),person:crewId(),device:devId(),name:L.me||myName()});
  if(NET.awaitingSnapshot) sendAll({t:"state-request"});
  probeTimerClock();
  refreshPeers();
},5000);
window.addEventListener("offline",function(){
  if(NET.mode!=="join"||!NET.room||NET.room.wifi) return;
  NET.reconnecting=NET.synced;
  var session=NET.room.hybridSession;
  stopNet(true);
  if(session)NET.resumeHybrid={code:NET.code,session,mid:S.mid};
  if(hybridRoute?.local?.mid===S.mid){
    restoreHybridWifi(hybridRoute);
    return;
  }
  setStatus("wait","Network disconnected. Reconnecting when you’re back online…");
});
window.addEventListener("online",function(){
  if(NET.mode==="join"&&!NET.room&&NET.code){
    var saved=NET.resumeHybrid;
    if(saved?.code===NET.code&&saved.mid===S.mid)startMeeting(NET.code,false,saved.session);
    else startJoin(NET.code);
  }
});
function sayBye(){ if(NET.room) sendAll({t:"bye"}); }
function describeMeeting(st){
  var parts=[], sp=0; SESSIONS.forEach(function(s){ sp+=st.rows[s.id].length; });
  if(sp) parts.push(sp+" timer speaker"+(sp>1?"s":"")); if(st.topics.length) parts.push(st.topics.length+" topic"+(st.topics.length>1?"s":""));
  if(st.ahRows.length) parts.push(st.ahRows.length+" Filler counter speaker"+(st.ahRows.length>1?"s":"")); if(st.gramRows.length||st.gram.wotd) parts.push("Grammarian notes");
  return "Data from "+(st.meta.week||"another meeting")+" ("+parts.join(", ")+")";
}
function roleName(id){ var r=ROLES.find(function(x){return x.id===id;}); return r?r.icon+" "+r.name:"Device"; }
function syncStatusLabel(){
  if(!NET.mode) return "Not connected";
  if(NET.status==="err") return "Connection problem";
  if(NET.status==="on"&&NET.synced&&!S.wrap.on&&(coordUnlocked()||NET.room?.wifi)){
    var checks=checkDevices(true);
    if(checks.some(d=>d.note==="Save failed"))return "Save failed";
    if(NET.room?.wifi&&checks.some(d=>d.note==="Disconnected"))return "Partly connected";
    if(checks.some(d=>d.note==="Catching up"))return "Catching up";
    if(NET.room?.wifi&&checks.length>1&&checks.some(d=>d.note))return "Checking copies";
  }
  if(NET.status==="on") return NET.mode==="host"&&NET.peers.length<2?"Hosting":"Synced";
  if(NET.synced||NET.reconnecting) return "Reconnecting";
  return NET.peers.length>1?"Waiting for meeting data":"Connecting";
}
function renderConnBtn(){
  var b=document.getElementById("connBtn"), tx=document.getElementById("connTxt");
  const status=syncStatusLabel();
  b.className="conn"+(NET.status==="on"&&["Partly connected","Checking copies","Catching up","Save failed"].includes(status)?" wait":NET.status==="on"?" on":NET.status==="wait"?" wait":NET.status==="err"?" err":"");
  var label=status+(NET.room?.wifi?" · Wi-Fi":NET.mode?" · "+fmtCode(NET.code):"")+(NET.status==="on"&&NET.peers.length>1?" · "+onlinePeople().length+" online":"");
  if(NET.hybrid?.pending?.size)label="Guests waiting · "+NET.hybrid.pending.size;
  if(NET.room?.waiting)label="Approval · "+NET.room.approvalTag;
  // Replacing text during a press can interrupt the connection button tap.
  if(tx.textContent!==label){
    // Copy confirmations can arrive mid-tap even when the peer count is stable.
    if(tx.childNodes.length===1 && tx.firstChild.nodeType===3)tx.firstChild.data=label;
    else tx.textContent=label;
  }
  b.title=NET.lastSync?"Last meeting data received at "+new Date(NET.lastSync).toLocaleTimeString():syncStatusLabel();
}
function reconnectAdvice(){
  if(!NET.mode||NET.status==="on"||!NET.synced)return "";
  const step=NET.room?.wifi?"Stay on the same Wi-Fi, even if Android says there is no internet. Keep the app open while devices reconnect.":"Restore internet access and keep this meeting open. Ask the host to check the online invitation.";
  return '<div class="note reconnectAdvice"><b>Keep this meeting open</b><p>'+step+'</p><p>Check the save indicator before leaving. Wait for matching copies before starting another meeting.</p></div>';
}
function renderConnBox(){
  var h="", box=document.getElementById("connBox"), title=NET.mode+":"+NET.code+":"+NET.synced;
  if(NET.room?.wifi){
    // Peer updates must not detach focused buttons or interrupt a tap.
    if(!box.querySelector("[data-wifi-invite]")){
      box.connectionTitle=null;
      box.innerHTML='<div data-wifi-invite style="display:contents"></div><div data-wifi-sharing style="display:contents"></div><div id="liveCopyPanel"></div>'+
        '<div class="row"><button class="btn danger" id="leaveBtn">Leave meeting</button><button class="btn" id="connClose">Close</button></div>';
    }
    function updatePanel(selector,html){
      var panel=box.querySelector(selector);
      if(panel.lastHTML!==html){panel.innerHTML=html;panel.lastHTML=html;}
    }
    updatePanel("[data-wifi-invite]",wifiInvite());
    updatePanel("[data-wifi-sharing]",hybridPanel());
    updatePanel("#liveCopyPanel",liveCopiesHTML());
    return;
  }
  if(!NET.mode){
    h+='<h3>Connect devices</h3><p class="muted" style="margin-top:0">Link the Timer, Impromptu host, Filler counter and Grammarian so everyone sees the same speakers, topics and results live.</p>'+
       '<div class="card" style="margin-bottom:10px"><b>Host this meeting</b><div class="saved" style="margin:4px 0 8px">Usually the Coordinator or Timer. You get a code and QR for the others.</div><button class="btn primary" id="hostBtn">Host meeting &amp; get code</button></div>'+
       '<div class="card"><b>Join a meeting</b><p>Use a code, scan a QR or find a nearby meeting.</p><button class="btn" id="joinBtn">Join a meeting</button></div>';
  } else {
    h+='<h3>'+(NET.mode==="host"?"You're hosting this meeting":(NET.synced?"Connected to meeting":"Joining meeting"))+'</h3>';
    var live='<div role="status"><b>'+syncStatusLabel()+'</b>'+
      (NET.lastSync?' <span class="saved">· Last meeting data received at '+esc(new Date(NET.lastSync).toLocaleTimeString())+'</span>':'')+'</div>';
    if(NET.status!=="on") live+='<div class="'+(NET.status==="err"?"connerr":"saved")+'">'+esc(NET.msg||"Connecting…")+'</div>'+reconnectAdvice();
    if(NET.peers.length){ var ppl=onlinePeople(); live+='<b>Online: '+ppl.length+' '+(ppl.length===1?'person':'people')+' on '+NET.peers.length+' device'+(NET.peers.length===1?'':'s')+'</b><ul class="devlist">'+ppl.map(function(p){ return '<li>'+peopleRoleNames(p)+(p.name?' — '+esc(p.name):'')+devTag(p)+(p.me?' <span class="saved">(you)</span>':'')+(p.host?' <span class="saved">(started the meeting)</span>':'')+'</li>'; }).join("")+'</ul>'; }
    var devices=box.querySelector(".conn-devices");
    live+='<div id="liveCopyPanel">'+liveCopiesHTML()+'</div>';
    if(box.connectionTitle===title&&devices){
      if(devices.liveHTML!==live){ devices.innerHTML=live; devices.liveHTML=live; }
      return;
    }
    var link=inviteLink(NET.code), qr=qrSvg(link);
    h+='<section class="conn-share card'+(qr?'':' no-qr')+'" aria-label="Share this meeting"><div class="conn-invite">'+
      '<h4>Invite others</h4><div class="saved">Share this code or copy the invite link.</div>'+
      '<div class="code">'+fmtCode(NET.code)+'</div>'+
      '<div class="row"><button class="btn" id="copyCode">Copy code</button><button class="btn primary" id="copyLink">Copy meeting record link</button></div></div>'+
      (qr?'<figure class="conn-qr"><figcaption>Scan to join</figcaption>'+qr+'</figure>':'')+
      '<div id="connCopyStatus" class="saved" role="status"></div></section>';
    h+='<section class="conn-devices" aria-label="Connected devices">'+live+'</section>';
  }
  h+='<details class="note conn-help"><summary>How devices connect</summary><p>Devices need internet access and exchange meeting data directly over encrypted WebRTC. Public Nostr relays help devices find each other. If an office network blocks the connection, try a phone hotspot. You can close this page while others stay connected.</p></details>'+
     '<div class="row conn-footer">'+(NET.mode?'<button class="btn danger" id="leaveBtn">Leave meeting</button>':'')+'<button class="btn" id="connClose">Close</button></div>';
  box.connectionTitle=title;
  box.innerHTML=h;
  if(NET.mode) box.querySelector(".conn-devices").liveHTML=live;
}
document.getElementById("connBtn").addEventListener("click",function(){ renderConnBox(); document.getElementById("connModal").classList.add("on"); document.getElementById("joinBtn")?.focus(); });
document.getElementById("connBox").addEventListener("click",async function(e){
  var t=e.target;
  if(t.closest("#hostBtn")){ startHost(makeCode()); renderConnBox(); }
  else if(t.closest("#joinBtn")){document.getElementById("connModal").classList.remove("on");W.code="";openWelcome("connect");document.getElementById("wCode")?.focus();}
  else if(t.closest("#leaveBtn")){ if(await askAction("Leave meeting",NET.room?.wifi?"Leave this local meeting? Your data stays on this device. A synced backup device can take over.":"Leave this meeting on this device? The others stay connected, and you keep your data.")){ stopNet(false); renderConnBox(); } }
  else if(t.closest("#copyCode,#copyLink")){
    var copyingCode=!!t.closest("#copyCode"), status=document.getElementById("connCopyStatus");
    Promise.resolve().then(function(){ return navigator.clipboard.writeText(copyingCode?fmtCode(NET.code):inviteLink(NET.code)); }).then(function(){
      status.textContent=copyingCode?"Meeting code copied.":"Invite link copied.";
    },function(){ status.textContent="Couldn’t copy. Share the meeting code shown above."; });
  }
  else if(t.closest("#connClose")) document.getElementById("connModal").classList.remove("on");
});
