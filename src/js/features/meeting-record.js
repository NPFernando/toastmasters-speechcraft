/* ---------- new meeting, backup, restore ---------- */
function addDaysISO(iso,d){ var m=String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return ""; var x=new Date(+m[1],+m[2]-1,+m[3]+d); return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); }
function nextWeek(w){
  const m=/^(Week|Session) (\d+) of (\d+)$/.exec(w);
  if(!m||+m[2]<1||+m[2]>+m[3])return "";
  return +m[2]===+m[3]?"Graduation":m[1]+" "+(+m[2]+1)+" of "+m[3];
}
function bumpNum(t){ var m=String(t).match(/^(.*?)(\d+)(\D*)$/); if(!m) return t; var n=String(+m[2]+1); while(n.length<m[2].length) n="0"+n; return m[1]+n+m[3]; }
async function confirmCrewClose(){
  var outstanding=crewCloseWarnings();
  if(outstanding.length&&!await askAction("Continue despite warnings",outstanding.join("\n")+"\nStart another meeting anyway? Offline changes may be missing."))return false;
  return true;
}
async function newMeetingCore(carry,checked){
  if(!checked&&!await confirmCrewClose())return;
  if(!PRACTICE&&!autoSaveRecord("Before new meeting",true)){ alert("Could not back up this meeting. Start cancelled."); return; }
  if(!rememberCourseSession()){
    alert("Could not save course progress. The current meeting is still open. Check local storage and try again.");return;
  }
  var keep={people:S.people,peopleU:S.peopleU,limits:S.limits,fill:S.fill,members:S.members,pin:S.pin,agenda:S.agenda};
  var n=blank(); n.previousMid=S.mid; n.people=keep.people; n.peopleU=keep.peopleU; n.limits=keep.limits; n.fill=keep.fill; n.members=keep.members; n.pin=keep.pin; n.attend=S.attend; n.keys=S.keys; n.coorg=S.coorg; n.ideas=S.ideas; n.tpls=S.tpls; n.actions=clone(S.actions); n.voterPeople=clone(S.voterPeople);
  n.agenda=clone(keep.agenda); n.agenda.theme=""; n.agenda.ktopic=""; n.agenda.korg=""; ["kobjective","kintro","kmaterials","kminutes"].forEach(function(k){delete n.agenda[k];}); n.agenda.u=now();
  if(!carry||meetingKind()!=="speechcraft"||!nextWeek(meetingWeek()||"")){
    for(const field of Object.keys(n.agenda))if(field.startsWith("plan_")||field.startsWith("courseLog"))delete n.agenda[field];
  }
  if(carry){
    n.assigns=clone(S.assigns||[]);
    var nd=S.agenda.next||(S.meta.date?addDaysISO(S.meta.date,7):""); if(nd) n.meta.date=nd;
    n.meta.week=nextWeek(meetingWeek()||""); n.agenda.no=bumpNum(S.agenda.no||""); n.agenda.next=nd?addDaysISO(nd,7):""; n.meta.u=now();
  } else { n.agenda.assign={}; n.agenda.no=""; n.agenda.next=""; }
  S=n;
  if(L.me&&L.setup){
    crewJoin(L.me);
    L.rolesMid=n.mid;
    saveRoleChoices((L.roles||[L.role]).filter(r=>r!==L.coverView),true);
  }
  L.workflowDraft={mid:n.mid,fields:{}}; L.ahSel=null; L.gramSel=null; saveL(); lastSig={}; commit(); wake(); return true;
}
async function prepareNextMeeting(){
  var wasHome=document.getElementById("welcome").classList.contains("on");
  if(anyRunning()){await showMeetingNotice("Timing in progress","Finish the current speech before preparing the next meeting.");return;}
  if(S.pin.hash&&!coordUnlocked()){
    await showMeetingNotice("Coordinator access","Resume the meeting and unlock Coordinator before preparing the next one.");return;
  }
  var nextDate=S.agenda.next||addDaysISO(S.meta.date,7);
  const session=nextWeek(meetingWeek()||"");
  const currentId=S.mid;
  const review=()=>JSON.stringify([S.meta.date,meetingWeek(),S.agenda.next,S.agenda.no,S.agenda.assign,S.assigns,Object.keys(S.agenda).filter(k=>k.startsWith("plan_")||k.startsWith("courseLog")).map(k=>[k,S.agenda[k]])]);
  const reviewed=review();
  const recap=summarise(S);
  var action=await askAction("Prepare next meeting",
    (S.agenda.title||GROUP)+" · "+S.meta.date+"\n"+
    (PRACTICE?"Practice data will be replaced.":"A local backup must be saved before replacing this meeting.")+
    " Timings, notes and votes start fresh. Members, settings and agenda layout stay."+
    (NET.mode?" This also replaces the current meeting on connected devices.":""),
    {choices:'<ol class="nextSteps"><li><b>Check this meeting</b><p>'+esc(recap?recap.present.length+" present / "+recap.speeches.length+" timed speeches / "+recap.submitted+" submitted evaluations":"Review your report before continuing.")+'</p>'+
      (!PRACTICE&&meetingKind()==="speechcraft"&&meetingWeek()?'<p>A session summary stays in Member progress on this device.</p>':'')+'</li>'+
      '<li><fieldset><legend>Role assignments</legend>'+
      '<label><input type="radio" name="carry" value="keep" checked> Carry over roles and speech pairs'+(nextDate?' / '+esc(nextDate):'')+(session?' / '+esc(session):'')+'</label>'+
      '<label><input type="radio" name="carry" value="clear"> Clear assignments and start with today’s date</label></fieldset></li><li><b>After preparing</b><p>Check the date, confirm role holders and add the new speech titles before sharing.</p></li></ol>'});
  if(!action||!await confirmCrewClose())return;
  if(currentId!==S.mid||reviewed!==review()||anyRunning()||(S.pin.hash&&!coordUnlocked())){setSaved("Meeting changed. Review the latest details before continuing.");return;}
  if(await newMeetingCore(action==="keep",true)){
    if(wasHome)openWelcome("connect");
    setSaved("Next meeting prepared");
  }
}
document.getElementById("newMeeting").addEventListener("click",prepareNextMeeting);
