/* ---------- projector / screen-share view ---------- */
// Keep this renderer independent of the public view. Only clock and signal
// values belong here, even while results, guest invitations or slides change.
function privateTimerHTML(){
  var x=runningList()[0], demo=x?null:currentTimerDemo(), sec=0, sg="", label="Waiting for the timer";
  if(x){
    sec=timerElapsed(x.sid,x.r,now());
    sg=signal(x.sid,sec,x.r);
    label=x.r.paused?"Paused":sg?sigLabel(sg,x.r):"Speaking";
  }else if(demo){
    sec=demo.step.sec;
    sg=demo.step.signal;
    label="Demo · "+demo.step.name;
  }
  return '<div class="pj-lbl">Timer only · Privacy on</div>'+
    '<div class="pj-main '+(sg||"sn")+'"><div class="pj-clock">'+fmt(sec)+'</div>'+
    '<div class="pj-sig">'+esc(label)+'</div></div>'+
    (!privateTimerSaved?'<p role="alert">Privacy is on for this screen. Storage is unavailable. Stop sharing before restarting.</p>':'')+
    (projLeaving?'<p role="alert">Stop sharing first. The meeting screen can show names and club details.</p>'+
    '<div class="pj-ctl"><button class="btn" data-pjstay>Stay private</button><button class="btn" data-pjreturn>Return to meeting</button></div>':
    '<div class="pj-ctl"><button class="btn" data-pjfull>Full screen</button><button class="btn" data-pjclose>Exit timer view</button></div>');
}
var projLeaving=false, privateTimerSaved=true;
function rememberPrivateTimer(active){
  var key="speechcraft.privateTimer.v1";
  function writePrivacyFlag(storage){
    if(active) storage.setItem(key,"on");
    else storage.removeItem(key);
    return storage.getItem(key)===(active?"on":null);
  }
  try{writePrivacyFlag(sessionStorage);}catch(e){}
  try{privateTimerSaved=writePrivacyFlag(localStorage);}catch(e){privateTimerSaved=false;}
}
function recoverPrivateTimer(){
  if(!document.body.classList.contains("privateTimer")) return;
  rememberPrivateTimer(true);
  projLeaving=false;
  document.getElementById("proj").classList.add("on");
  renderProj();
}
function openPrivateTimer(){
  projLeaving=false;
  document.body.classList.add("privateTimer");
  rememberPrivateTimer(true);
  openProj();
}
function projHTML(){
  if(document.body.classList.contains("privateTimer")) return privateTimerHTML();
  var t=now(), run=runningList(), ss=scheduleStatus(), tm=document.querySelector(".logo img").src, co=clubLogo(), main="", cls="";
  if(run.length){ var x=run[0], sec=timerElapsed(x.sid,x.r,t), sg=signal(x.sid,sec,x.r); cls=sg||"sn";
    main='<div class="pj-lbl">'+esc(x.s.name)+'</div><div class="pj-name">'+esc(displayName(x.r,x.i))+'</div><div class="pj-clock">'+fmt(sec)+'</div><div class="pj-sig">'+(x.r.paused?"⏸ Paused":sg?sigLabel(sg,x.r):"&nbsp;")+'</div><div class="pj-sub">'+esc(limitsLine(x.sid,x.r))+'</div>';
  } else if(currentTimerDemo()){
    var demo=currentTimerDemo(), step=demo.step;
    cls=step.signal||"sn";
    main='<div class="pj-lbl">Timer demo</div><div class="pj-name">'+esc(demo.session.name)+'</div>'+
      '<div class="pj-clock">'+fmt(step.sec)+'</div><div class="pj-sig">'+esc(step.name)+'</div>'+
      '<div class="pj-sub">'+esc(limitsLine(demo.session.id))+'</div>';
  } else if(S.vote.state==="shown"){
    main='<div class="pj-lbl">🏆 Award winners</div>'+VCATS.map(function(c){ var w=tally(c.k).winners; return w.length?'<div class="pj-win"><span>'+esc(c.n)+'</span><b>'+esc(w.map(function(z){return z.name;}).join(" & "))+'</b></div>':''; }).join("");
  } else if(S.cur&&S.cur.id&&topicById(S.cur.id)&&!topicById(S.cur.id).used){ var tp=topicById(S.cur.id);
    main='<div class="pj-lbl">Impromptu topic</div><div class="pj-topic">'+esc(tp.text)+'</div>';
  } else if(ss){ var c=ss.c, who=whoForItem(c.cur);
    main='<div class="pj-lbl">Now</div><div class="pj-name">'+esc(arole(c.cur.role).n)+'</div>'+(who?'<div class="pj-who">'+esc(who)+'</div>':'')+'<div class="pj-sub">'+esc(String(c.cur.text||"").split(" — ")[0])+'</div>'+(c.next?'<div class="pj-next">Next · '+esc(fmtHM(rt(c.next)))+' '+esc(arole(c.next.role).n)+(whoForItem(c.next)?' · '+esc(whoForItem(c.next)):'')+'</div>':'');
  } else {
    main='<div class="pj-lbl">Welcome to</div><div class="pj-name">'+esc(S.agenda.title||GROUP)+'</div><div class="pj-who">'+esc(meetingLabel())+(meetingWeek()?' · '+esc(meetingWeek()):'')+'</div><div class="pj-sub">'+esc(fmtDate(S.meta.date)||"")+'</div>'+
      (S.agenda.theme?'<div class="pj-who">'+esc(S.agenda.theme)+'</div>':'')+(guestLink()?'<div class="pj-guest">'+qrSvg(guestLink())+'<div>👋 Guests: scan to check in</div></div>':'');
  }
  var foot=S.gram.wotd?'<div class="pj-wotd"><span>Word of the Day</span><b>'+esc(S.gram.wotd)+'</b>'+wordOfDayDetailsHTML()+'</div>':'';
  return '<div class="pj-head"><img src="'+tm+'" alt=""><div>'+esc(GROUP)+(meetingWeek()?' · '+esc(meetingWeek()):'')+'</div><img class="r" src="'+co+'" alt=""></div><div class="pj-main '+cls+'">'+main+'</div>'+foot+
    '<div class="pj-ctl"><button class="btn" data-pjfull>⛶ Full screen</button><button class="btn" data-pjclose>✕ Exit projector</button></div>';
}
var projSig="";
function renderProj(){ var el=document.getElementById("proj"); if(!el.classList.contains("on")) return; var h=projHTML(); if(h!==projSig){
  var active=document.activeElement;
  var control=el.contains(active)?focusKey(active):null;
  el.innerHTML=h; projSig=h;
  if(control) el.querySelector(control)?.focus({preventScroll:true});
} }
function openProj(){ projSig=""; var el=document.getElementById("proj"); el.classList.add("on"); renderProj(); try{ if(el.requestFullscreen) el.requestFullscreen().catch(function(){}); }catch(e){} }
function closeProj(){
  if(document.body.classList.contains("privateTimer")){
    projLeaving=!projLeaving;
    renderProj();
    document.querySelector(projLeaving?"[data-pjstay]":"[data-pjclose]").focus();
    return;
  }
  var el=document.getElementById("proj");
  el.classList.remove("on");
  el.replaceChildren(); try{ if(document.fullscreenElement) document.exitFullscreen(); }catch(e){} }
document.getElementById("proj").addEventListener("click",function(e){
  if(e.target.closest("[data-pjreturn]")){
    rememberPrivateTimer(false);
    document.body.classList.remove("privateTimer");
    closeProj();
  }else if(e.target.closest("[data-pjclose],[data-pjstay]")) closeProj();
  else if(e.target.closest("[data-pjfull]")){ var el=document.getElementById("proj"); try{ if(document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen(); }catch(err){} }
});
document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&document.getElementById("proj").classList.contains("on")&&!document.fullscreenElement) closeProj(); });
document.getElementById("view").addEventListener("click",function(e){ if(e.target.closest("#projOpen")) openProj(); else if(e.target.closest("#privateTimerOpen")) openPrivateTimer(); });
document.getElementById("privateTimerBtn").addEventListener("click",openPrivateTimer);
setInterval(renderProj,1000);
document.getElementById("projBtn").addEventListener("click",openProj);
