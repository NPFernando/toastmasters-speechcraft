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
function liveDeskText(){
  if(!myRoles().includes("coord")||!coordUnlocked())return "";
  const devices=NET.room&&NET.synced?checkDevices(!S.wrap.on):[];
  const behind=devices.filter(d=>d.note);
  const sync=devices.length?(devices.length-behind.length)+" of "+devices.length+" saved and matching"+
    (behind.length?" · "+behind.map(d=>d.name+" ("+d.note+")").join(", "):""):
    NET.room?"Waiting for device checks":"Working on this device";
  const count=runningList().length;
  const lines=[sync,(count===1?"1 timer running":count+" timers running")+" · "+voteStateText(),
    admissionClosed()?"Nearby requests paused":"Nearby requests need approval"];
  if(S.wrap.on){
    const pending=finExpected().filter(x=>finRec(x.r,x.name)?.state!=="done");
    lines.push(pending.length?"Still to confirm · "+pending.map(x=>x.name||roleName(x.r)).join(", "):"All expected roles confirmed");
  }
  return lines.join("\n");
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
  if(desk)update(desk,liveDeskText());
}
function coordinatorDeskHTML(){
  if(!myRoles().includes("coord")||!coordUnlocked())return "";
  return '<section class="card meetingDesk"><h2 class="sec">Coordinator overview</h2>'+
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
