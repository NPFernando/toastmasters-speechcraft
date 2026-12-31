/* The live view reads the existing agenda, handovers and device receipts.
   It never advances a turn, sends a request or stops a speech on a deadline. */
function liveQueueHTML(c){
  if(!c.next||(!c.cur&&S.run.endAt))return "";
  const rows=[];
  for(let i=c.i+1;i<c.its.length;i++){
    const it=c.its[i];
    if(isSkipped(it.id)||(it.report&&liveReportState(it.report)==="presented"))continue;
    const label=whoForItem(it)||arole(it.role).n;
    rows.push('<li><b>'+esc(fmtHM(rt(it))||"—")+'</b><span>'+esc(label)+
      (itemIsMine(it)?' <strong>· Your turn</strong>':'')+
      '<small>'+esc(it.text||arole(it.role).n)+'</small></span></li>');
  }
  if(!rows.length)return "";
  return '<details class="liveQueue" id="liveQueue"'+(document.getElementById("liveQueue")?.open?" open":"")+
    '><summary>Upcoming agenda · '+rows.length+'</summary><ol>'+rows.join("")+'</ol></details>';
}
function liveFloorNote(){
  const records=S.handovers.filter(r=>r.state==="pending"||r.state==="accepted")
    .sort((a,b)=>b.at-a.at);
  const pending=records.filter(r=>r.state==="pending");
  if(pending.length){
    return pending.map(r=>{
      const target=r.toName||roleName(r.toRole);
      const delay=Number.isFinite(r.at)?Math.floor((now()-r.at)/60000):0;
      const moved=(r.itemId||"")!==(S.run.cur||"");
      return (r.by||roleName(r.fromRole))+" → "+target+" · "+(moved?"Agenda moved on. Check this request.":delay>=2?"Waiting "+delay+" min. Check the recipient is ready.":"Waiting for acceptance");
    }).join("\n");
  }
  const last=records.find(r=>r.state==="accepted"&&(r.itemId||"")===(S.run.cur||""));
  return last?(last.acceptedBy||last.toName||roleName(last.toRole))+" accepted the floor.":"";
}
function liveDeskText(devices){
  if(!myRoles().includes("coord")||!coordUnlocked())return "";
  const behind=devices.filter(d=>d.note);
  const sync=devices.length?(devices.length-behind.length)+" of "+devices.length+" saved and matching"+
    (behind.length?" · "+behind.map(d=>d.name+" ("+d.note+")").join(", "):""):
    NET.room?"Waiting for device checks":"Working on this device";
  return sync+"\n"+(admissionClosed()?"Nearby requests paused":"Nearby requests need approval");
}
// Use shared submission metadata only. Local drafts and ballot choices stay out of the desk.
function deskReviews(){
  const pending=[];
  let total=0,submitted=0,queued=0;
  const evaluations=new Map(S.evals.map(e=>[e.id,e]));
  for(const kind of ["ps","tt"]){
    const targets=kind==="ps"?agendaPreparedSpeakers():ttTargets();
    for(const key of targets){
      const by=anyEvaluatorOf(kind,key);
      const record=by&&evaluations.get(evId(kind,key,by));
      total++;
      if(record?.done&&record.state!=="writing"){
        if(record.state==="queued")queued++;
        else submitted++;
        continue;
      }
      const turn=kind==="tt"?ttTurn(key):null;
      const name=turn?turn.speaker:key;
      pending.push((kind==="tt"?"Impromptu":"Prepared")+" / "+name+" - "+(by||"No evaluator assigned"));
    }
  }
  return {total,submitted,queued,pending};
}
function refreshDeskTimers(t){
  const node=document.getElementById("deskTimers");
  if(!node)return;
  const text=runningList().map(({sid,r,i})=>displayName(r,i)+" / "+fmt(timerElapsed(sid,r,t))+
    (r.paused?" paused":" running")).join("\n")||"No active timers";
  if(node.textContent!==text)node.textContent=text;
}
function updateControlCentre(c,update,devices){
  const put=(id,text)=>update(document.getElementById(id),text);
  const ready=document.getElementById("readyTitle");
  if(ready)ready.textContent=S.wrap.on||S.run.endAt?"Final readiness checks":c.cur?"Live role and connection checks":"Meeting readiness";
  const started=c.cur&&S.run.started[c.cur.id];
  const plan=c.cur&&rt(c.cur);
  put("deskTiming",c.cur?(plan?"Scheduled "+fmtHM(plan):"Unscheduled")+
    (Number.isFinite(started)?" / Started "+clock(started):" / Start not recorded"):
    S.run.endAt?"Agenda ended":"Agenda not started");
  refreshDeskTimers(now());
  const upcoming=[];
  if(c.cur||!S.run.endAt)for(const it of c.its.slice(c.i+1)){
    if((!it.rowId&&it.role!=="keynote")||isSkipped(it.id))continue;
    const row=it.rowId?findRow("ps",it.rowId):presentationRow(it.id);
    if(row&&(row.start!=null||row.manual!=null))continue;
    upcoming.push((rt(it)?fmtHM(rt(it))+" / ":"")+(whoForItem(it)||"Presenter needed"));
  }
  put("deskSpeakers",upcoming.slice(0,3).join("\n")+(upcoming.length>3?"\n+"+(upcoming.length-3)+" more":"")||"No upcoming prepared talks");
  const reviews=deskReviews();
  put("deskReviews",reviews.total?reviews.submitted+" of "+reviews.total+" submitted"+
    (reviews.queued?" / "+reviews.queued+" waiting for speaker PIN":"")+
    (reviews.pending.length?"\n"+reviews.pending.join("\n"):""):"No speeches to evaluate yet");
  put("deskVoting",voteStateText()+(S.vote.state==="closed"?"":"\n"+votersCount()+" voted this round"));
  const checks=[];
  if(devices.some(d=>d.note))checks.push("Check device copies before closing");
  if(NET.room&&!NET.synced)checks.push("Wait for meeting sync");
  put("deskDelay",anyRunning()&&((NET.room&&!NET.synced)||devices.some(d=>d.note==="Disconnected")||runningList().some(x=>timerMissing(x.r)))?
    "A device is offline. Confirm the stop time after reconnection.":"");
  if(anyRunning())checks.push("Check active timers");
  if(reviews.pending.length||reviews.queued)checks.push("Review outstanding evaluations");
  if(S.vote.state==="open")checks.push("Close voting");
  if(S.vote.state==="done")checks.push("Reveal results");
  if(pendingEdits(S).length)checks.push("Review offline edits");
  if(SESSIONS.some(s=>S.rows[s.id].some(r=>r.stopHistory?.length>1&&!validStopChoice(r,r.stopChoice)&&r.manual==null)))checks.push("Resolve disputed times");
  if(recoveryFailures.size)checks.push("Check unsaved work");
  if(S.wrap.on){
    const pending=finExpected().filter(x=>finRec(x.r,x.name)?.state!=="done");
    checks.push(pending.length?"Awaiting confirmation / "+pending.map(x=>(x.name?x.name+" - ":"")+finRoleName(x.r)).join(", "):"All expected roles confirmed");
  }else checks.push("Start role confirmations in Finish and reports when ready");
  put("deskClosing",checks.join("\n"));
}
function refreshLiveDesk(){
  const el=document.getElementById("turnNotice");
  if(!el)return;
  const c=curItem(),due=liveTurnDeadline(c);
  const mins=due==null?0:Math.floor((now()-due)/60000);
  const delayed=mins>=2;
  const note=delayed?arole(c.cur.role).n+" · "+mins+" min over its allotted time. "+(canRun()?"Choose Next when ready.":"Wait for the meeting leader."):"";
  const update=(node,value)=>{
    if(node&&node.textContent!==value)node.textContent=value;
  };
  update(el,note);
  update(document.getElementById("floorNote"),liveFloorNote());
  const estimate=document.getElementById("liveNextTime");
  if(estimate&&c.next){
    const time=nextLiveEstimate(c);
    update(estimate,time==null?fmtHM(rt(c.next)):"Est. "+fmtHM(min2hm(time)));
  }
  const status=document.getElementById("livePace");
  if(status){
    const pace=scheduleStatus();
    status.className=pace?.cls||"";
    update(status,delayed?"":pace?.txt||"");
  }
  const desk=document.getElementById("deskSummary");
  if(desk){
    if(!myRoles().includes("coord")||!coordUnlocked()){desk.closest(".meetingDesk").remove();return;}
    const devices=NET.room&&NET.synced?checkDevices(!S.wrap.on):[];
    update(desk,liveDeskText(devices));
    refreshReadiness();
    updateControlCentre(c,update,devices);
  }
}
function coordinatorDeskHTML(){
  if(!myRoles().includes("coord")||!coordUnlocked())return "";
  return '<section class="card meetingDesk" aria-labelledby="deskTitle"><h2 class="sec" id="deskTitle">Live meeting control centre</h2>'+
    readinessHTML()+
    '<div class="deskGrid"><div><h3>Timing</h3><p id="deskTiming"></p><p id="deskTimers"></p><strong id="deskDelay" role="status"></strong></div>'+
    '<div><h3>Upcoming speakers</h3><p id="deskSpeakers"></p></div>'+
    '<div><h3>Evaluations</h3><p id="deskReviews"></p></div>'+
    '<div><h3>Voting</h3><p id="deskVoting"></p></div>'+
    '<div><h3>Closing checks</h3><p id="deskClosing"></p></div></div>'+
    '<p id="deskSummary"></p><div class="row"><button class="btn" data-desk="setup">Setup</button>'+
    '<button class="btn" data-desk="people">People</button><button class="btn" data-desk="after">Finish and reports</button>'+
    '<button class="btn" data-desk="connection">Device checks</button></div></section>';
}
document.getElementById("view").addEventListener("click",e=>{
  const b=e.target.closest("[data-desk]");
  if(!b||!myRoles().includes("coord")||!coordUnlocked())return;
  if(b.dataset.desk==="connection"){document.getElementById("connBtn").click();return;}
  L.coTab=b.dataset.desk;
  if(L.role!=="coord")switchRole("coord");
  setView("role");
});
setInterval(refreshLiveDesk,10000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshLiveDesk();});
