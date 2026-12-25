/* ---------- timer logic ---------- */
function sessionOf(id){ for(var i=0;i<SESSIONS.length;i++) if(SESSIONS[i].id===id) return SESSIONS[i]; }
var timerClockOffsets=new Map();
function timerClockOwner(){ return typeof Trystero==="undefined"?"":Trystero.selfId||""; }
function timerClockTime(row,t){ return t+(timerClockOffsets.get(row.clockOwner)||0); }
function recordTimerClockOffset(peer,sent,remote,received){
  if(!Number.isFinite(remote)||received<sent||received-sent>5000) return;
  timerClockOffsets.set(peer,remote-(sent+received)/2);
}
function elapsed(row,t,round){ if(row.manual!=null) return row.manual; if(row.start==null) return null; var e=(row.end!=null?row.end:row.paused||timerClockTime(row,t)); return Math.max(0,(round||Math.round)((e-row.start-(row.pz||0)-(row.paused?Math.max(0,e-row.paused):0))/1000)); }
function timerElapsed(sid,row,t){ return elapsed(row,t,sid==="rr"?Math.floor:Math.round); }
function pauseRow(sid,id){ if(S.access?.restricted&&!requireControl("timer"))return; var r=findRow(sid,id); if(!r||rowState(r)!=="running"||r.paused) return; r.paused=timerClockTime(r,now()); tick(r); commit(); }
function resumeRow(sid,id){ if(S.access?.restricted&&!requireControl("timer"))return; var r=findRow(sid,id); if(!r||!r.paused) return; var local=now(), clock=timerClockTime(r,local);
  if(!r.clockOwner||r.clockOwner===timerClockOwner()||timerClockOffsets.has(r.clockOwner)){
    r.start+=local-clock; r.clockOwner=timerClockOwner();
  }
  r.pz=(r.pz||0)+Math.max(0,clock-r.paused); r.paused=null; tick(r); commit(); }
/* Round Robin has a single bell, not green/amber/red */
function isRR(r){ return !!(r&&S.rows.rr&&S.rows.rr.some(function(x){return x.id===r.id;})); }
function sigLabel(sg,r){ if(r&&r.paused) return "⏸ Paused"; if(isRR(r)&&sg) return sg==="sr"?"🔔 BELL · time’s up":"● Within time"; return signalName(sg); }
function pauseNote(r){ return r&&r.pz>=1000?' (paused '+fmt(Math.round(r.pz/1000))+')':''; }
function rowState(row){ if(row.start!=null&&row.end==null&&row.manual==null) return "running"; if(row.manual!=null||row.end!=null) return "done"; return "idle"; }
function limOf(sid,row){ return (row&&(row.timedLim||row.lim))||S.limits[sid]; }
function signal(sid,sec,row){ if(sec==null) return ""; var L2=limOf(sid,row); if(sid==="rr") return sec<L2.b?"sg":"sr"; if(sec>=L2.r) return "sr"; if(sec>=L2.a) return "sa"; if(sec>=L2.g) return "sg"; return ""; }
/* each signal has its own shape as well as its colour (● green, ▲ amber, ■ red), so it reads without colour */
function signalName(c){ return c==="sg"?"● Green · Minimum reached":c==="sa"?"▲ Amber · Wrap up":c==="sr"?"■ Red · Finish":"No signal yet"; }
function status(sid,row,t){
  var st=rowState(row), sec=elapsed(row,t);
  if(st==="idle") return {text:"",cls:""};
  if(st==="running") return {text:(row.paused?"⏸ Paused at ":"⏱ Running ")+fmt(sec),cls:"st-run"};
  var L2=limOf(sid,row);
  if(sid==="rr") return sec<=L2.b?{text:"Within time",cls:"st-q",ok:true}:{text:"Overtime (+"+fmt(sec-L2.b)+")",cls:"st-o"};
  if(sec<L2.g) return {text:"Under time (−"+fmt(L2.g-sec)+")",cls:"st-u"};
  if(sec<=L2.r) return {text:"Qualified",cls:"st-q",ok:true};
  return {text:"Overtime (+"+fmt(sec-L2.r)+")",cls:"st-o"};
}
function displayName(row,i){ var person=row.nameId&&row.nameLabel===row.name&&S.crew.find(x=>x.id===row.nameId);
  return person?.name||(row.name&&row.name.trim()?row.name.trim():"Speaker "+(i+1)); }
function findRow(sid,id){ return S.rows[sid].find(function(x){return x.id===id;}); }
function newRow(sid,name){ var r={id:uid(),name:name||"",start:null,end:null,manual:null,ord:maxOrd(S.rows[sid])+1,u:now()}; if(sid==="rr"&&S.rrcur&&S.rrcur.id) r.qid=S.rrcur.id; return r; }
function runningList(){ var out=[]; SESSIONS.forEach(function(s){ S.rows[s.id].forEach(function(r,i){ if(rowState(r)==="running") out.push({sid:s.id,s:s,r:r,i:i}); }); }); return out; }
function anyRunning(){ return runningList().length>0; }
function timerRows(sid){
  var rows=S.rows[sid];
  if(["ps","rep","ev"].includes(sid)) return orderAgendaTimerRows(sid,rows);
  if(sid!=="rr") return rows;
  var seen=new Set(rows.filter(function(row){return row.qid&&rowState(row)!=="idle";}).map(roundRobinTurnKey));
  return rows.filter(function(row){
    if(!row.qid||rowState(row)!=="idle") return true;
    if(row.qid!==S.rrcur.id) return false;
    var key=roundRobinTurnKey(row);
    if(seen.has(key)) return false;
    seen.add(key); return true;
  });
}
function roundRobinTurnKey(row){ return JSON.stringify([row.qid,nkey(row.name)]); }
function firstQueued(sid){ return timerRows(sid).find(function(r){return rowState(r)==="idle"&&!timerAgendaSkipped(sid,r);}); }
var timerConflictMessage="";
function reconcileTimerTurns(state){
  var running=SESSIONS.flatMap(function(session){
    return state.rows[session.id].filter(function(row){return rowState(row)==="running";})
      .map(function(row){return {sid:session.id,row:row};});
  });
  if(!running.length) return;
  var turn=state.timerTurn;
  var winner=running.find(function(x){return x.sid===turn.sid&&x.row.id===turn.id;});
  if(!winner&&!turn.id){
    if(running.length<2) return;
    running.sort(function(a,b){return b.row.start-a.row.start||a.row.id.localeCompare(b.row.id);});
    winner=running[0];
  }
  var rejected=false;
  running.forEach(function(x){
    if(x===winner) return;
    rejected=true; delete x.row.clockOwner;
    x.row.start=null; x.row.end=null; x.row.paused=null; x.row.pz=0; delete x.row.timedLim;
    x.row.u=Math.max(x.row.u||0,turn.u||0)+1;
  });
  if(rejected&&state===S) timerConflictMessage=winner
    ?"Two speakers were started at once. Timing "+displayName(winner.row,0)+". The other turn is back in the queue."
    :"A delayed timer start was returned to the queue.";
}
function startRow(sid,id){ if(S.access?.restricted&&!requireControl("timer"))return;
  var r=findRow(sid,id);
  if(!r||rowState(r)!=="idle"||timerAgendaSkipped(sid,r)||(sid==="rr"&&!timerRows(sid).includes(r))) return;
  if(S.timerDemo.until){ S.timerDemo.until=0; tick(S.timerDemo); }
  r.timedLim=clone(limOf(sid,r));
  var matches=crewByName(baseName(r.name));
  if(matches.length===1)r.speakerId=matches[0].id;else delete r.speakerId;
  delete r.stopHistory; delete r.stopChoice;
  r.start=now(); r.clockOwner=timerClockOwner(); r.end=null; r.manual=null; r.pz=0; r.paused=null;
  S.timerTurn.sid=sid; S.timerTurn.id=id; tick(S.timerTurn);
  timerConflictMessage="";
  tick(r); commit(); wake();
}
function endTiming(r,at){
  r.end=timerClockTime(r,at);
  if(r.paused){ r.pz=(r.pz||0)+Math.max(0,r.end-r.paused); r.paused=null; }
  tick(r);
}
function stopRow(sid,id){ var r=findRow(sid,id); if(r&&S.access?.restricted&&!ownSpeech(r)&&!requireControl("timer"))return; if(!r||r.start==null||r.end!=null) return; endTiming(r,now()); commit(); wake(); }
async function okToStart(stillValid){
  var run=runningList(); if(!run.length) return true;
  var who=run.map(function(x){return displayName(x.r,x.i)+" ("+x.s.name+", "+fmt(elapsed(x.r,now()))+")";}).join(", ");
  if(!await askAction("Stop and start next",who+" is still being timed.\n\nCancel keeps their timer running.")) return false;
  var current=runningList();
  if((stillValid&&!stillValid())||current.length!==run.length||current.some((x,i)=>x.r!==run[i].r))return false;
  var t=now(); run.forEach(function(x){ endTiming(x.r,t); });
  return true;
}
function nextSignalText(sid,sec,row){ var L2=limOf(sid,row);
  if(sid==="rr") return sec<L2.b?"bell in "+fmt(L2.b-sec):sec===L2.b?"bell · time’s up":"over by "+fmt(sec-L2.b);
  if(sec<L2.g) return "green in "+fmt(L2.g-sec); if(sec<L2.a) return "amber in "+fmt(L2.a-sec); if(sec<L2.r) return "red in "+fmt(L2.r-sec); return "over by "+fmt(sec-L2.r); }
function bannerText(sid,sg){ if(sid==="rr") return sg==="sr"?"🔔 TIME UP":""; return sg==="sg"?"● SHOW GREEN":sg==="sa"?"▲ SHOW AMBER":sg==="sr"?"■ SHOW RED":""; }

/* generic remove with undo (works for every list, synced via tombstones) */
var undoTimer=null, lastRemoved=null;
function removeItem(path,id,label){
  var arr=getColl(S,path), i=arr.findIndex(function(x){return x.id===id;}); if(i<0) return;
  var item=arr[i]; arr.splice(i,1); S.dead[id]=Math.max(now(),(item.u||0)+1);
  lastRemoved={path:path,item:item}; orgUndo=null; anyUndo=null;
  commit(); wake();
  document.getElementById("toastMsg").textContent=label+" removed";
  var t=document.getElementById("toast"); t.classList.add("on");
  clearTimeout(undoTimer); undoTimer=setTimeout(function(){ t.classList.remove("on"); lastRemoved=null; },7000);
}
var orgUndo=null, anyUndo=null;
/* any role: offer ↩ Undo for a few seconds after removing something; fn puts it back */
function offerUndo(label,fn){
  anyUndo=fn; orgUndo=null; lastRemoved=null;
  var t=document.getElementById("toast"); document.getElementById("toastMsg").textContent=label; document.getElementById("toastUndo").style.display=""; t.classList.add("on");
  clearTimeout(undoTimer); undoTimer=setTimeout(function(){ t.classList.remove("on"); anyUndo=null; },8000);
}
function orgSnap(){ var a=clone(S.agenda); delete a.fu; delete a.u; var m=clone(S.members); delete m.fu; delete m.u; return {a:a,m:m,k:stable({a:a,m:m})}; }
function orgUndoOffer(snap,label){
  orgUndo=snap; lastRemoved=null; anyUndo=null;
  var t=document.getElementById("toast"); document.getElementById("toastMsg").textContent=label; document.getElementById("toastUndo").style.display=""; t.classList.add("on");
  clearTimeout(undoTimer); undoTimer=setTimeout(function(){ t.classList.remove("on"); orgUndo=null; },8000);
}
function orgUndoApply(){
  var u=orgUndo; orgUndo=null; if(!u) return;
  Object.keys(u.a).forEach(function(k){ S.agenda[k]=clone(u.a[k]); }); Object.keys(S.agenda).forEach(function(k){ if(k!=="fu"&&k!=="u"&&!(k in u.a)) delete S.agenda[k]; });
  S.members.list=clone(u.m.list); S.members.tmAwards=u.m.tmAwards;
  tick(S.agenda); tick(S.members); applyAgenda(); clearTimeout(undoTimer); document.getElementById("toast").classList.remove("on"); commit(); showToastMsg("Undone");
}
(function(){
  var V=document.getElementById("view"), pend=null;
  function before(e){
    if(L.role!=="coord"||!coordUnlocked()) return; var t=e.target;
    if(e.type==="change"&&(t.dataset.it==="text"||t.tagName==="TEXTAREA")) return;
    if(e.type==="click"&&!t.closest("button")) return;
    if(t.closest("#toastUndo")) return;
    pend=orgSnap(); setTimeout(function(){ var p=pend; pend=null; if(!p) return; if(stable({a:orgSnapA(),m:orgSnapM()})!==p.k) orgUndoOffer(p,"Change saved"); },0);
  }
  V.addEventListener("click",before,true); V.addEventListener("change",before,true);
})();
function orgSnapA(){ var a=clone(S.agenda); delete a.fu; delete a.u; return a; }
function orgSnapM(){ var m=clone(S.members); delete m.fu; delete m.u; return m; }
function undoRemove(){
  if(anyUndo){ var f=anyUndo; anyUndo=null; clearTimeout(undoTimer); document.getElementById("toast").classList.remove("on"); if(f()===false){ showToastMsg("The running order has changed. Undo is no longer available."); return; } commit(); showToastMsg("Undone"); return; }
  if(orgUndo){ orgUndoApply(); return; }
  if(!lastRemoved) return; var x=lastRemoved; lastRemoved=null;
  delete S.dead[x.item.id]; tick(x.item);
  var arr=getColl(S,x.path); arr.push(x.item); arr.sort(function(p,q){return p.ord-q.ord;});
  clearTimeout(undoTimer); document.getElementById("toast").classList.remove("on");
  commit(); wake();
}
function moveItem(path,id,dir){
  var arr=getColl(S,path), i=arr.findIndex(function(x){return x.id===id;}), j=i+dir;
  if(i<0||j<0||j>=arr.length) return;
  var a=arr[i], b=arr[j], o=a.ord; a.ord=b.ord; b.ord=o; if(a.ord===b.ord){ a.ord+=dir*0.5; }
  tick(a); tick(b); arr.sort(function(p,q){return p.ord-q.ord;}); commit();
}

/* keep screen awake while timing */
var lock=null;
function wake(){ try{
  if(anyRunning()){ if(!lock&&navigator.wakeLock){ navigator.wakeLock.request("screen").then(function(l){lock=l;l.addEventListener("release",function(){lock=null;});}).catch(function(){}); } }
  else if(lock){ lock.release(); lock=null; }
}catch(e){} }
document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") wake(); });



/* The next rendered button can sit under a second click from the same gesture. */
var lastLiveAction={};
function allowLiveAction(action){
  var at=now(), key=S.mid+"|"+action;
  if(at-(lastLiveAction[key]||0)<500) return false;
  lastLiveAction[key]=at;
  return true;
}
