/* Check shared meeting data only. Private notes and device preferences never
   enter the receipt. Receipts expire locally and are not copied into backups. */
var closeReceipts=new Map(),closeHash="",closeText="",closeBusy=false,closeSent=0;
var copyMode="",repairAfter=0,repairPeer="",differentSince=0;
function registerMeetingDevice(){
  if(!NET.room||!NET.synced||!crewId())return;
  var device=devId(),id="device|"+device;
  var entry=upsert(["crew"],id,{kind:"device",device});
  if(entry.person===crewId()&&entry.name===L.me)return false;
  entry.person=crewId();entry.name=L.me;tick(entry);
  return true;
}
function closeDevices(){
  var list=new Map();
  for(var x of S.crew)if(x.kind==="device"&&x.device)list.set(x.device,x.name||"Participant");
  for(var p of NET.peers)if(p.device&&(!p.me||p.person))list.set(p.device,p.name||"Participant");
  return list;
}
function closePayload(state=S){
  // Independent additions can arrive in either order. Compare by ID without
  // rewriting the roster order on either device.
  var list=state.members.list.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return stable({...state,names:state.names.slice().sort(),members:{...state.members,list}});
}
function checkDevices(live=false){
  if(!S.wrap.on&&!live)return [];
  var rows=[],local=devId(),t=performance.now();
  for(var [id,name] of closeDevices()){
    var receipt=closeReceipts.get(id),online=id===local||NET.peers.some(p=>p.device===id);
    var note=!online?"Disconnected":!receipt||receipt.mid!==S.mid||receipt.live!==live||receipt.at!==(live?0:S.wrap.at)||
      t-receipt.when>8000?"Waiting for confirmation":!receipt.saved?"Save failed":
      !closeHash||receipt.hash!==closeHash?(live?"Catching up":"Waiting for matching records"):"";
    rows.push({id,name,note});
  }
  return rows;
}
function liveCopiesHTML(){
  if(!NET.room||!NET.synced||S.wrap.on||!coordUnlocked())return "";
  var rows=checkDevices(true),pending=rows.filter(d=>d.note);
  if(rows.length<2)return "";
  return '<section class="note" id="liveCopies" role="status"><b>Meeting copies · '+
    (rows.length-pending.length)+' of '+rows.length+' saved and matching</b>'+
    (pending.length?'<ul>'+pending.map(d=>'<li>'+esc(d.name)+' · '+esc(d.id.slice(-4))+' · '+d.note+'</li>').join("")+
      '</ul>'+(pending.some(d=>d.note==="Save failed")?
        'Keep the affected device open. Save a backup and check its storage.':
        'Keep the meeting open. Connected devices retry automatically.'):'')+'</section>';
}
function refreshCopies(){
  if(NET.room&&(NET.room.wifi||coordUnlocked()))renderConnBtn();
  var el=document.getElementById("liveCopyPanel");
  if(!el||!el.closest(".modal.on"))return;
  var html=liveCopiesHTML();
  if(el.lastHTML!==html){el.innerHTML=html;el.lastHTML=html;}
}
function deviceStatusHTML(){
  var rows=checkDevices(),pending=rows.filter(d=>d.note);
  if(!rows.length)return "";
  return '<div class="note" id="deviceCheck" role="status"><b>'+ (rows.length-pending.length)+' of '+rows.length+
    ' devices saved the same meeting</b>'+
    (pending.length?'<ul>'+pending.map(d=>'<li>'+esc(d.name)+' · '+esc(d.id.slice(-4))+' · '+d.note+'</li>').join("")+
    '</ul>Keep the meeting open until everyone reconnects. You can still save a provisional backup.':
    '<div>All participating devices confirmed the current copy.</div>')+'</div>';
}
function resetChecks(){
  closeReceipts.clear();closeText="";closeHash="";closeSent=0;copyMode="";repairAfter=0;repairPeer="";
}
function receiveCheck(pid,m){
  var device=NET.info[pid]?.device;
  var live=!S.wrap.on;
  if(!device||device===devId()||device!==m.device||m.mid!==S.mid||(m.live===true)!==live||
     m.at!==(live?0:S.wrap.at)||typeof m.hash!=="string"||!m.hash||m.hash.length>64)return;
  closeReceipts.set(device,{mid:m.mid,at:m.at,live,hash:m.hash,saved:m.saved===true,when:performance.now()});
}
var lastCheckView="";
async function updateCloseChecks(){
  if(closeBusy)return;
  if(NET.room&&NET.synced&&L.setup&&crewId()&&registerMeetingDevice())commitQuiet();
  var live=!S.wrap.on,mode=S.mid+"|"+(live?"live":S.wrap.at);
  if(live&&(!NET.room||!NET.synced||!L.setup||!crewId()))return;
  if(mode!==copyMode){resetChecks();copyMode=mode;lastCheckView="";}
  closeBusy=true;
  try{
    var text=closePayload(),room=NET.room;
    if(text!==closeText||!closeHash){
      closeHash="";closeSent=0;
      var digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
      if(room!==NET.room||mode!==copyMode||live!==!S.wrap.on||text!==closePayload())return;
      closeHash=btoa(String.fromCharCode(...new Uint8Array(digest)));closeText=text;
    }
    var saved=!recoveryFailures.size&&lsGet(KEY)===JSON.stringify(S);
    var msg={t:"saved-copy",mid:S.mid,at:live?0:S.wrap.at,live,device:devId(),hash:closeHash,saved};
    var t=performance.now();
    if(NET.synced&&room&&(!closeSent||t-closeSent>=2500||saved!==closeReceipts.get(msg.device)?.saved)){
      closeSent=t;sendAll(msg);
    }
    closeReceipts.set(msg.device,{...msg,when:t});
    if(live){
      // A returning device must confirm again, even during the expiry window.
      var connected=new Set(NET.peers.map(p=>p.device));
      for(var id of closeReceipts.keys())if(id!==msg.device&&!connected.has(id))closeReceipts.delete(id);
      refreshCopies();
      // Ask only the current direct host. The normal two-way merge returns
      // independent local edits. Never replace a meeting from a receipt.
      var different="";
      if(NET.mode==="join"&&NET.status==="on"){
        for(var [pid,peer] of Object.entries(NET.info)){
          if(!peer.host||viaHost.has(pid))continue;
          var r=closeReceipts.get(peer.device);
          if(!r?.live||r.mid!==S.mid||t-r.when>8000||r.hash===closeHash)continue;
          different=pid;
          break;
        }
      }
      // Give ordinary edits time to arrive before transferring a full copy.
      if(repairPeer!==different){repairPeer=different;differentSince=t;}
      if(different&&t-differentSince>=2500&&t>=repairAfter){
        repairAfter=t+10000;
        sendTo(different,{t:"state-request",repairMid:S.mid});
      }
      return;
    }
    var view=deviceStatusHTML();
    if(view!==lastCheckView){
      lastCheckView=view;
      if(L.role==="coord"&&coordUnlocked())laterRender();
    }
  }catch(e){closeHash="";refreshCopies();}
  finally{closeBusy=false;}
}
setInterval(updateCloseChecks,1000);
function handoverRow(role){
  var live=runningList()[0],rows=role==="ah"?S.ahRows:S.gramRows;
  return (live&&formatRecord(role,baseName(live.r.name||""),live.sid))||
    rows.slice().sort((x,y)=>y.u-x.u)[0];
}
function resumeDuty(role){
  if(role==="timer"){
    var live=runningList()[0];
    if(live)L.tab=live.sid;
  }
  if(role==="ah"||role==="gram"){
    var row=handoverRow(role);
    if(row){L[role+"Sel"]=row.id;L[role+"Format"]=row.format||"other";}
  }
}
function dutySummary(role){
  var d=duty(role),person=crewPeople().find(x=>x.id===d.primary);
  var intro=roleName(role)+(person?" for "+person.name:"");
  if(role==="timer"){
    var live=runningList()[0];
    return intro+(live?" · "+displayName(live.r,live.i)+(live.r.paused?" (paused)":" (running)"):" · no clock running");
  }
  if(role==="ah"||role==="gram"){
    var row=handoverRow(role);
    return intro+(row?" · "+row.name+" · "+(role==="ah"?ahTotal(row)+" filler words":(row.w||0)+" uses of the word"):" · no entries yet");
  }
  return intro+" · "+(role==="coord"?pendingEdits(S).length+" edits to review":role==="ge"?S.geobs.length+" observations":"continue from Now");
}
