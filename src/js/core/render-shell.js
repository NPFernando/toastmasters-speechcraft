/* ---------- rendering: shell ---------- */
var pendingRender=false,pressedAction=null;
// A peer update must not remove a button between pointerdown and click.
document.addEventListener("pointerdown",function(e){
  // Native drag-and-drop can consume pointerup (especially in WebKit).
  if(e.target.closest("#view button, #live button")&&!e.target.closest('[draggable="true"]'))pressedAction=e.pointerId;
},true);
function releaseViewAction(e){
  if(pressedAction==null||e.pointerId!=null&&pressedAction!==e.pointerId)return;
  pressedAction=null;
  if(pendingRender)laterRender();
}
window.addEventListener("pointerup",releaseViewAction,true);
window.addEventListener("pointercancel",releaseViewAction,true);
window.addEventListener("blur",releaseViewAction);
window.addEventListener("dragstart",()=>releaseViewAction({}),true);
function editingInApp(){ var a=document.activeElement; return a && a.matches && a.matches("input,textarea,select") && a.type!=="file" && (document.getElementById("app").contains(a)); }
/* refresh without losing the person's place: re-focus the same field afterwards */
var composingField=null;
document.addEventListener("compositionstart",e=>{composingField=e.target;},true);
document.addEventListener("compositionend",()=>{composingField=null;lastTyped=Date.now();},true);
document.addEventListener("focusout",e=>{if(composingField===e.target)composingField=null;},true);
var lastTyped=0;
document.addEventListener("input",function(){ lastTyped=Date.now(); },true);
function focusKey(el){
  if(!el?.matches("input,textarea,select,button,a[href]")) return null;
  if(el.id) return "#"+el.id;
  var sel=el.tagName.toLowerCase(); Array.prototype.forEach.call(el.attributes,function(a){ if(/^data-/.test(a.name)) sel+='['+a.name+'="'+CSS.escape(a.value)+'"]'; });
  if(el.matches("button,a")&&sel===el.tagName.toLowerCase()){
    if(el.matches("a[href]")) sel+='[href="'+CSS.escape(el.getAttribute("href"))+'"]';
    else return null;
  }
  var host=el.closest("[data-id],[data-iid],[data-tid],[data-rqid]");
  if(host){ var an=["data-id","data-iid","data-tid","data-rqid"].find(function(n){return host.hasAttribute(n);}); sel='['+an+'="'+CSS.escape(host.getAttribute(an))+'"] '+sel; }
  return sel;
}
function renderKeepFocus(){
  var a=document.activeElement, key=focusKey(a), s=null, e=null;
  // Role names commit on change or Add. A delayed presence refresh must not
  // rebuild an unfinished field from the older shared assignment.
  if(a&&(a===composingField||a.matches("#view [data-sp=title],#view [data-sp=obj],#qname,#wName"))){
    pendingRender=true;
    refreshReadiness();
    return;
  }
  if(a?.matches("#view input[data-rp],#view input[data-rpadd-in]")&&a.value!==a.defaultValue){
    pendingRender=true;
    refreshReadiness();
    return;
  }
  try{ s=a.selectionStart; e=a.selectionEnd; }catch(x){}
  renderAll();
  if(key){ var n=document.querySelector("#app "+key)||document.querySelector(key); if(n){ n.focus(); try{ if(s!=null) n.setSelectionRange(s,e); }catch(x){} } }
}
setInterval(function(){ if(pendingRender && Date.now()-lastTyped>3000){ pendingRender=false; renderKeepFocus(); } },1000);
function laterRender(){ pendingRender=true; setTimeout(function(){ if(pendingRender && !editingInApp()){ pendingRender=false; renderAll(); } },300); }
function softRender(){ refreshOpenMeetingReport(); if(editingInApp()){ refreshReadiness(); pendingRender=true; renderLiveOnly(); return; } renderAll(); }
document.addEventListener("focusout",function(){ if(!pendingRender) return; setTimeout(function(){ if(pendingRender && !editingInApp()){ pendingRender=false; renderAll(); } },250); });

function renderAll(){
  if(pressedAction!=null){pendingRender=true;return;}
  refreshClub();
  var focused=document.activeElement;
  var focusArea=focused?.closest("#view,#roles,#live,#nowStrip,#companion");
  var controlKey=focusArea&&focused.matches("button,a[href]")?focusKey(focused):null;
  populateAgendaMembers();
  if(ensureAssignedPreparedRows()) commitQuiet();
  pendingRender=false; renderNav(); renderProj();
  renderMeta(); renderRoles(); renderRoster();
  renderLive(); renderNow();
  var v=document.getElementById("view");
  var openChecks=Array.from(v.querySelectorAll(".readiness details[open]"),el=>el.id);
  var crewOpen=v.querySelector("#crewPanel[open]");
  var openActions=new Set(Array.from(v.querySelectorAll(".live-move details[open]"),
    item=>item.closest("[data-live-item]")?.dataset.liveItem));
  var clubOpen=v.querySelector(".clubSetup[open]");
  var draftPanel=v.querySelector("#draftPin")?.closest("details");
  document.body.classList.toggle("focus",inFocus());
  if(curView()!=="role") v.innerHTML=curView()==="now"?dashHTML():agendaViewHTML();
  else if(inFocus()) v.innerHTML=focusHTML();
  else if(L.role==="coord"){ var cu=coordUnlocked(), won=cu&&S.wrap.on; var ct=coTab(); v.innerHTML=(won?endMeetingHTML():"")+coordHTML()+(cu&&ct==="after"?actionsHTML():"")+(cu?(ct==="setup"?accessPanel()+healthHTML()+availabilityHTML():ct==="people"?coorgHTML()+attendanceHTML()+feedbackPinsHTML():ct==="after"?(won?"":endMeetingHTML())+autoRecHTML()+progressHTML()+ideasHTML():""):""); }
  else if(L.role==="tmod") v.innerHTML=(S.vote.state!=="closed"?'<section class="card" style="margin-bottom:12px">'+voteControlHTML(false,true)+'</section>':'')+tmodHTML();
  else if(L.role==="ge") v.innerHTML=geHTML();
  else if(L.role==="seval"||L.role==="tteval") v.innerHTML=evalHTML();
  else if(L.role==="rrm") v.innerHTML=rrHTML();
  else if(L.role==="member") v.innerHTML=memberHTML();
  else if(L.role==="president") v.innerHTML=presidentHTML();
  else if(L.role==="saa") v.innerHTML=saaHTML();
  else if(L.role==="keynote") v.innerHTML=keynoteHTML();
  else if(L.role==="speaker") v.innerHTML=speakerHTML();
  else if(L.role==="timer") v.innerHTML=timerHTML();
  else if(L.role==="ttm") v.innerHTML=ttmHTML();
  else if(L.role==="ah") v.innerHTML=ahHTML();
  else v.innerHTML=gramHTML();
  for(var check of openChecks){
    var section=document.getElementById(check);
    if(section)section.open=true;
  }
  if(crewOpen&&v.querySelector("#crewPanel"))v.querySelector("#crewPanel").open=true;
  if(openActions.size)v.querySelectorAll(".live-move details").forEach(item=>{
    var id=item.closest("[data-live-item]")?.dataset.liveItem;
    if(id&&openActions.has(id))item.open=true;
  });
  if(clubOpen && v.querySelector(".clubSetup")) v.querySelector(".clubSetup").open=true;
  if(curView()==="now")refreshLiveDesk();
  if(curView()==="now" || (curView()==="role" && L.role==="speaker")) v.insertAdjacentHTML("beforeend",preparedRunHTML(false));
  if(curView()==="role"){
    if(!["gram","seval","tteval"].includes(L.role)) v.insertAdjacentHTML("beforeend",draftAccessHTML());
    var nextDraftPanel=v.querySelector("#draftPin")?.closest("details");
    if(draftPanel&&nextDraftPanel) nextDraftPanel.open=draftPanel.open;
    restoreDeviceForms();
  }
  if(curView()==="role"){
    var roleActions=(L.role==="ge"&&!inFocus()?"":liveReportQueueHTML(false))+liveRoleCueHTML();
    if(roleActions) v.insertAdjacentHTML("afterbegin",roleActions);
  }
  if(curView()!=="now" && (curView()!=="role" || L.role!=="gram" || inFocus()) && S.gram.wotd){
    v.insertAdjacentHTML("afterbegin",'<section class="card" id="publishedWord"><h2 class="sec" style="margin-top:0">📝 Word of the Day · '+esc(S.gram.wotd)+'</h2>'+wordOfDayDetailsHTML()+'</section>');
  }
  renderTasks();
  var db=dryBannerHTML(); if(db) v.insertAdjacentHTML("afterbegin",db);
  if(curView()==="role" && !inFocus() && L.role!=="coord" && !(S.run&&S.run.cur)){ var up=upcomingHTML(false); if(up) v.insertAdjacentHTML("afterbegin",up); }
  if(L.role==="speaker"||L.role==="member"){ try{ histCapture(L.role==="speaker"?myName():(L.cardName||"")); }catch(e){} }
  if(document.getElementById("stage").classList.contains("on")) renderStage();
  installRole36(v);
  renderIncomingFloor(); renderAgendaLine(); renderMemberList(); renderVoteBar(); renderFin(); maybeShowWinners(false); flushPending(); syncPrivateDrafts(); checkNewFeedback(); renderCompanion();
  if(document.getElementById("voteModal").classList.contains("on")) renderVoteModal();
  renderConnBtn();
  if(document.getElementById("welcome").classList.contains("on")&&W.step==="role"){ var ae=document.activeElement; if(W.pressing!=null) W.deferredRoles=true; else if(ae&&ae.id==="wName") wRefreshWho(); else renderWelcome(); }
  if(controlKey&&!focused.isConnected&&document.activeElement===document.body){
    var candidates=focusArea.querySelectorAll(controlKey);
    if(candidates.length===1) candidates[0].focus({preventScroll:true});
  }
}
function renderLiveOnly(){ renderIncomingFloor(); renderFin(); renderNow(); renderCompanion(); renderAgendaLine(); renderVoteBar(); maybeShowWinners(false); renderConnBtn(); renderRoles(); if(document.getElementById("voteModal").classList.contains("on")) renderVoteModal(); }
function renderMeta(){
  var w=document.getElementById("mWeek"), d=document.getElementById("mDate"), n=document.getElementById("myName");
  if(document.activeElement!==w) w.value=S.meta.week||"";
  if(document.activeElement!==d) d.value=S.meta.date||"";
  if(document.activeElement!==n) n.value=myName();
  var r=ROLES.find(function(x){return x.id===L.role;});
  document.getElementById("meetingSummary").textContent=[myName()||L.me,GROUP,meetingWeek(),d.value].filter(Boolean).join(" · ");
  document.getElementById("myNameLbl").textContent="Your name ("+r.name+")";
}
/* Identify phones rather than narrow windows: tablets retain the transfer shortcut. */
function isPhoneDevice(){
  var ua=navigator.userAgent||"";
  if(/ipad/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)) return false;
  if(navigator.userAgentData&&navigator.userAgentData.mobile===true) return true;
  if(/iphone|ipod|windows phone|iemobile|android.*mobile/i.test(ua)) return true;
  if(/android/i.test(ua)) return false; /* Android tablet UA omits Mobile. */
  var scr=window.screen;
  return !!(navigator.maxTouchPoints>0&&scr&&Math.min(scr.width,scr.height)<600&&window.matchMedia&&window.matchMedia("(pointer: coarse)").matches);
}
function renderRoles(){
  var r=ROLES.find(function(x){return x.id===L.role;});
  var team=ROLES.filter(function(x){return x.id!==L.role && S.people[x.id];}).map(function(x){return x.icon+" "+esc(S.people[x.id]);});
  var sub;
  if(NET.mode && NET.status==="on" && NET.peers.length){
    var ppl=onlinePeople(), online=ppl.map(function(p){ var rl=p.roles.map(roleObj).filter(Boolean); return '<span class="onl">'+rl.map(function(r){return r.icon;}).join("")+" "+esc(p.name||(rl[0]?rl[0].name:"Device"))+(p.host?' <i>(host)</i>':'')+(p.devices>1?' <i>· '+p.devices+' devices</i>':'')+'</span>'; });
    sub='<span class="dotg"></span><b>'+ppl.length+' online</b> · '+online.join(" · ");
  } else if(NET.mode){ sub='<span class="doty"></span>'+esc(NET.msg||"Connecting…"); }
  else sub=team.length?'Team: '+team.join(" · ")+' · <i>not connected</i>':'Your role on this device · not connected';
  var bar=document.getElementById("roles"),open=bar.querySelector("details.roleTools")?.open;
  var html=roleTabsHTML()+linkBarHTML()+
    '<details class="roleTools"><summary>Role options</summary><div class="row"><button class="btn sm" id="myChecklist" aria-haspopup="dialog">My checklist</button>'+
    (isPhoneDevice()?'':'<button class="btn sm" data-open-phone>Open on phone</button>')+
    (FOCUS_ROLES[L.role]?'<button class="btn sm" data-focus="on">Focus</button>':'')+
    '<button class="btn sm" data-change-role>Change role</button></div>'+roleRemovalHTML()+'<small>'+sub+'</small></details>';
  if(bar.roleHTML!==html){
    var focused=bar.contains(document.activeElement)?document.activeElement:null;
    bar.innerHTML=html;bar.roleHTML=html;
    if(open)bar.querySelector("details.roleTools").open=true;
    if(focused){
      var key=Array.from(focused.attributes).find(a=>a.name.startsWith("data-"));
      var next=Array.from(bar.querySelectorAll("button,summary")).find(el=>
        key?el.getAttribute(key.name)===key.value:el.tagName===focused.tagName&&el.textContent===focused.textContent);
      (next||bar.querySelector("[aria-pressed=true]"))?.focus({preventScroll:true});
    }
  }
}
/* the speaker's own live card: big clock and the Timer's signal colour on their device */
function myNameKeys(){ var a=[myName(),L.me]; Object.keys(L.myNames||{}).forEach(function(k){ a.push(L.myNames[k]); }); return uniq(a.filter(function(n){return n&&String(n).trim();}).map(nkey)); }
function limitsLine(sid,row){ var L2=limOf(sid,row); return sid==="rr"?"Bell at "+fmt(L2.b):"Green "+fmt(L2.g)+" · Amber "+fmt(L2.a)+" · Red "+fmt(L2.r); }
function meStatus(sid,sec,row){ var L2=limOf(sid,row);
  if(sid==="rr") return sec<=L2.b?"Keep going":"Time's up — finish now";
  if(sec<L2.g) return "Keep going"; if(sec<L2.a) return "✓ You've qualified"; if(sec<L2.r) return "Start wrapping up"; return "Finish now — over time"; }
function timerMissing(row){
  var id=row.clockOwner;
  if(!NET.room||!id||id===timerClockOwner()) return false;
  return !NET.info[id]||now()-NET.info[id].last>20000;
}
function timerOverride(){
  return myRoles().includes("coord")&&coordUnlocked();
}
function ownSpeech(row){
  if(row.speakerId)return row.speakerId===crewId();
  var name=nkey(baseName(row.name));
  return !!name && name===nkey(L.me||myName());
}
function recoveryButtons(x){
  var mine=ownSpeech(x.r), coordinator=timerOverride();
  if(!mine&&!coordinator)return "";
  var attrs=' data-start="'+Number(x.r.start)+'"';
  var offline=timerMissing(x.r);
  return '<div class="row" style="flex-wrap:wrap;gap:8px">'+
    (offline?'<span role="status">Timer disconnected. '+(x.r.paused?'Clock paused.':'Clock still running.')+'</span>':'')+
    (coordinator?'<button class="btn sm" data-recovery="'+(x.r.paused?'resume':'pause')+'"'+attrs+'>'+(x.r.paused?'Resume':'Pause')+' timing</button>':'')+
    '<button class="btn stop" data-recovery="stop"'+attrs+'>'+(mine?'Finish my speech':'Stop timing')+'</button></div>';
}
document.getElementById("nowStrip").addEventListener("click",function(e){
  var b=e.target.closest("[data-recovery]");
  if(!b)return;
  var card=b.closest(".nowitem"), sid=card.dataset.sid, id=card.dataset.id;
  var row=findRow(sid,id), action=b.dataset.recovery;
  if(!row||rowState(row)!=="running"||row.start!==Number(b.dataset.start))return;
  if(action==="stop"&&(ownSpeech(row)||timerOverride()))stopRow(sid,id);
  else if(timerOverride()){
    if(action==="pause"&&!row.paused)pauseRow(sid,id);
    if(action==="resume"&&row.paused)resumeRow(sid,id);
  }
});
function meCardHTML(x,sec,sg){
  return '<div class="mecard nowitem '+(sg||"sn")+'" data-sid="'+x.sid+'" data-id="'+x.r.id+'" data-me="1"><div class="mehead"><span>🎙 You are speaking · '+esc(x.s.name)+'</span><span class="row" style="gap:4px">'+(x.sid==="rr"?meBellBtn():'')+'<button class="btn sm" data-mefull title="Fill the screen, e.g. phone on the lectern">⛶ Full screen</button></span></div>'+
    '<div class="meclock" data-live="clock">'+fmt(sec)+'</div><div class="mesig" data-live="pill">'+sigLabel(sg,x.r)+'</div>'+
    '<div class="mestat" data-live="mestat">'+esc(meStatus(x.sid,sec,x.r))+' · '+esc(nextSignalText(x.sid,sec,x.r))+'</div><div class="melim">'+esc(limitsLine(x.sid,x.r))+'</div>'+recoveryButtons(x)+'</div>';
}
document.getElementById("nowStrip").addEventListener("click",function(e){ var b=e.target.closest("[data-mefull]"); if(!b) return; var c=b.closest(".mecard"); try{ if(document.fullscreenElement) document.exitFullscreen(); else if(c.requestFullscreen) c.requestFullscreen(); }catch(err){} });
/* who is speaking now (from the Timer) — shown on the other roles */
function nextAgendaTiming(){
  var live=curItem();
  if(!live.cur) return null;
  for(var i=live.i;i<live.its.length;i++){
    var item=live.its[i];
    if(isSkipped(item.id)) continue;
    var sid, row;
    if(agendaTimerSession(item)){ sid=agendaTimerSession(item); row=agendaTimerRow(item); }
    else if(item.role==="rrm"){ sid="rr"; row=firstQueued(sid); }
    else if(item.role==="ttm"){ sid="tt"; row=firstQueued(sid); }

    if(row&&rowState(row)==="idle"&&!timerAgendaSkipped(sid,row)) return {sid:sid,row:row};
  }
  return null;
}
function renderTimerHandoff(){
  var el=document.getElementById("timerHandoff"), html="";
  if(["tmod","ge","timer"].includes(L.role)){
    var active=runningList()[0], agendaNext=nextAgendaTiming();
    var sid=agendaNext?.sid||active?.sid||(L.role==="timer"?L.tab:S.timerTurn.sid);
    var session=sessionOf(sid), next=agendaNext?.row||(session&&firstQueued(sid));
    if(active||next||(L.role==="timer"&&timerConflictMessage)){
      html='<section class="card" aria-label="Timing now and next"><div><b>Now timing</b> · '+
        (active?esc(displayName(active.r,active.i))+' · '+esc(active.s.name)+(active.r.paused?' · Paused':''):'—')+
        '</div><div><b>'+(agendaNext?'Next timed on agenda':session?esc(session.name)+' queue':'Next timed speaker')+'</b> · '+(next?esc(displayName(next,S.rows[sid].indexOf(next)))+' · '+esc(session.name):'—')+'</div>'+
        (L.role==="timer"&&timerConflictMessage?'<p class="note" role="status">'+esc(timerConflictMessage)+'</p>':'')+'</section>';
    }
  }
  if(el.timerHandoffHTML!==html){ el.timerHandoffHTML=html; el.innerHTML=html; }
}
function renderNow(){
  renderTimerHandoff();
  renderTimerDemo();
  var el=document.getElementById("nowStrip");
  if(myRoles().indexOf("timer")>=0){ el.classList.remove("on"); el.innerHTML=""; return; }
  var run=runningList(), t=now(), h="";
  var fs=document.fullscreenElement; if(fs && el.contains(fs) && run.some(function(x){return x.r.id===fs.dataset.id;})) return;
  run.forEach(function(x){
    var sec=timerElapsed(x.sid,x.r,t), sg=signal(x.sid,sec,x.r);
    if(ownSpeech(x.r)){ h+=meCardHTML(x,sec,sg); return; }
    var add = (L.role==="ah"||L.role==="gram"||L.role==="seval"||L.role==="tteval") ? '<button class="btn sm" data-now-add="'+esc(displayName(x.r,x.i))+'">+ Add / select</button>' : '';
    h+='<div class="nowitem '+sg+'" data-sid="'+x.sid+'" data-id="'+x.r.id+'"><div class="clock" data-live="clock">'+fmt(sec)+'</div>'+
       '<div class="nm">🎙 '+esc(displayName(x.r,x.i))+'<span>Speaking now · '+x.s.name+'</span></div><span class="pill '+(sg||"sn")+'" data-live="pill">'+sigLabel(sg,x.r)+'</span>'+add+recoveryButtons(x)+'</div>';
  });
  el.innerHTML=h; el.classList.toggle("on",!!h);
}

