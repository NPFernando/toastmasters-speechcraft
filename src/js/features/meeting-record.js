/* ---------- new meeting, backup, restore ---------- */
function addDaysISO(iso,d){ var m=String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return ""; var x=new Date(+m[1],+m[2]-1,+m[3]+d); return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); }
function nextWeek(w){ var m=String(w).match(/^Week (\d+) of (\d+)$/); if(!m) return ""; return +m[1]<+m[2]?"Week "+(+m[1]+1)+" of "+m[2]:"Graduation"; }
function bumpNum(t){ var m=String(t).match(/^(.*?)(\d+)(\D*)$/); if(!m) return t; var n=String(+m[2]+1); while(n.length<m[2].length) n="0"+n; return m[1]+n+m[3]; }
async function confirmCrewClose(){
  var outstanding=crewCloseWarnings();
  if(outstanding.length&&!await askAction("Continue despite warnings",outstanding.join("\n")+"\nStart another meeting anyway? Offline changes may be missing."))return false;
  return true;
}
async function newMeetingCore(carry,checked){
  if(!checked&&!await confirmCrewClose())return;
  if(!PRACTICE&&!autoSaveRecord("Before new meeting",true)){ alert("Could not back up this meeting. Start cancelled."); return; }
  var keep={people:S.people,peopleU:S.peopleU,limits:S.limits,fill:S.fill,members:S.members,pin:S.pin,agenda:S.agenda};
  var n=blank(); n.previousMid=S.mid; n.people=keep.people; n.peopleU=keep.peopleU; n.limits=keep.limits; n.fill=keep.fill; n.members=keep.members; n.pin=keep.pin; n.attend=S.attend; n.keys=S.keys; n.coorg=S.coorg; n.ideas=S.ideas; n.tpls=S.tpls; n.actions=clone(S.actions); n.voterPeople=clone(S.voterPeople);
  n.agenda=clone(keep.agenda); n.agenda.theme=""; n.agenda.ktopic=""; n.agenda.korg=""; ["kobjective","kintro","kmaterials","kminutes"].forEach(function(k){delete n.agenda[k];}); n.agenda.u=now();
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
  var action=await askAction("Prepare next meeting",
    (S.agenda.title||GROUP)+" · "+S.meta.date+"\n"+
    (PRACTICE?"Practice data will be replaced.":"A local backup must be saved before replacing this meeting.")+
    " Timings, notes and votes start fresh. Members, settings and agenda layout stay."+
    (NET.mode?" This also replaces the current meeting on connected devices.":""),
    {choices:'<fieldset><legend>Role assignments</legend>'+
      '<label><input type="radio" name="carry" value="keep" checked> Carry over roles and speech pairs'+(nextDate?' · '+esc(nextDate):'')+'</label>'+
      '<label><input type="radio" name="carry" value="clear"> Clear assignments and start with today’s date</label></fieldset>'});
  if(!action||!await confirmCrewClose())return;
  if(anyRunning()||(S.pin.hash&&!coordUnlocked())){setSaved("Meeting changed. Check timing and coordinator access.");return;}
  if(await newMeetingCore(action==="keep",true)){
    if(wasHome)openWelcome("connect");
    setSaved("Next meeting prepared");
  }
}
document.getElementById("newMeeting").addEventListener("click",prepareNextMeeting);
