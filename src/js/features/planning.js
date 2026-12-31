/* Suggestions live in a dialog, never in the meeting until reviewed. */
var clubRoleTerms={
  tmod:"Toastmaster of the Day · TMOD",ttm:"Topicsmaster · Table Topics Master",
  ah:"Ah-Counter",timer:"Timekeeper",ge:"GE",gram:"Grammarian",
  seval:"Individual evaluator · Speech evaluator",tteval:"Table Topics evaluator",
  saa:"SAA",rrm:"Round Robin Master",member:"Table Topics speaker · Guest",
  speaker:"Prepared speaker",coord:"Course coordinator"
};
function planningActions(){
  return '<div class="row planningActions"><button class="btn" data-plan-open="agenda">Plan agenda</button>'+
    '<button class="btn" data-plan-open="rotation">Suggest role rotation</button></div>';
}
function meetingUnderway(){
  return !!(S.run.cur||S.run.endAt||Object.keys(S.run.started||{}).length||S.wrap.on||anyRunning());
}
function planSnapshot(){
  return JSON.stringify([S.mid,S.meta,S.agenda,S.members,S.rsvp,S.attend,S.people,S.assigns,S.roleChoices,S.crew,S.speeches]);
}
function confirmPlanChange(d,stamp,why){
  const note=d.querySelector("[role=status]");
  if(L.role!=="coord"||!coordUnlocked()||meetingUnderway()||stamp!==planSnapshot()){
    note.textContent="Meeting changed or already running. Close and review the current plan.";
    return false;
  }
  if(!PRACTICE&&!autoSaveRecord(why,true)){
    note.textContent="Could not save a recovery copy. No changes made.";
    return false;
  }
  return true;
}
function makeAgendaSuggestion(start,minutes,count,turns){
  const course=meetingKind()==="speechcraft", format=S.agenda.format||"In person";
  const rows=clubTemplate("draft","Draft",format).items;
  if(course){
    rows[2].text="Introduce the learning activity and invite mentors to share an example.";
    rows[6].text="Evaluations, feedback and next learning goals.";
    rows[7].text=meetingWeek()==="Graduation"?"Recognise learners and close.":"Confirm next assignments with mentors and close.";
  }
  const fixed=course?[3,3,10,4]:[3,3,4,4];
  const speaking=turns*(course?6:8),reviews=5+turns*3;
  const spare=minutes-fixed.reduce((sum,n)=>sum+n,0)-speaking-reviews-5;
  if(spare<0)return null;
  const topics=Math.min(spare,Math.max(4,(count-turns)*2));
  const lengths=[...fixed,speaking,topics,reviews+Math.floor((spare-topics)/2),5+Math.ceil((spare-topics)/2)];
  let offset=start;
  return rows.map((row,i)=>{
    const duration=lengths[i],time=min2hm(offset);
    offset+=duration;
    if(i===4)row.text+=" · "+turns+" prepared "+(turns===1?"speech":"speeches");
    if(i===5)row.text+=" · up to "+Math.floor(duration/2)+" two-minute turns";
    return {...row,time,duration};
  }).filter(r=>r.duration);
}
function agendaPlanner(trigger){
  const stamp=planSnapshot(), start=itemsSorted()[0]?.time||"18:00";
  const count=Math.max(1,S.members.list.filter(m=>rsvpOf(m.name)?.status!=="no").length,crewPeople().length);
  const speeches=Math.max(asList("speakers").length,S.speeches.filter(s=>s.type==="ps").length);
  const d=welcomeDialog("Plan agenda",'<div class="phasePlan"><p>'+esc(meetingLabel())+' · '+esc(S.agenda.format||"In person")+'</p>'+
    '<label>Start time<input class="t" type="time" id="planTime" value="'+esc(start)+'"></label>'+
    '<label>Minutes<input class="t" id="planMinutes" type="number" min="30" max="360" value="'+(count>20?120:count>10?90:60)+'"></label>'+
    '<label>Expected participants<input class="t" id="planCount" type="number" min="1" max="999" value="'+count+'"></label>'+
    '<label>Prepared speeches<input class="t" id="planTurns" type="number" min="0" max="40" value="'+(speeches||Math.min(3,Math.floor(count/4)))+'"></label>'+
    '<p class="saved">Includes time for introductions, feedback and closing. Editing a number refreshes the preview.</p>'+
    '<div id="agendaPreview"></div><p role="status"></p><button class="btn primary" id="usePlan">Replace agenda items</button></div>',trigger);
  const get=id=>d.querySelector("#"+id),button=get("usePlan"),note=d.querySelector("[role=status]");
  let plan;
  function updateAgendaPreview(){
    const inputs=Array.from(d.querySelectorAll("input"));
    const start=hm2min(get("planTime").value),mins=+get("planMinutes").value,n=+get("planCount").value,k=+get("planTurns").value;
    plan=null;
    if(inputs.some(i=>!i.value||!i.validity.valid)||start==null)note.textContent="Enter a start time and whole numbers within the limits.";
    else if(start+mins>=1440)note.textContent="Choose a finish time before midnight.";
    else if(k<speeches||k>n)note.textContent="Include every existing speech and enough participants.";
    else if(meetingUnderway())note.textContent="Preview only. A meeting is underway.";
    else{
      plan=makeAgendaSuggestion(start,mins,n,k);
      note.textContent=plan?"Replaces the current agenda only. Roles stay assigned. Edit individual items in Agenda.":"Allow more time or reduce the number of speeches.";
    }
    button.disabled=!plan;
    get("agendaPreview").innerHTML=plan?'<ol>'+plan.map(r=>'<li><b>'+esc(fmtHM(r.time))+' · '+r.duration+' min</b> '+esc(r.text)+'</li>').join("")+'</ol><b>Finish '+esc(fmtHM(min2hm(start+mins)))+'</b>':"";
  }
  d.addEventListener("input",updateAgendaPreview);updateAgendaPreview();
  button.onclick=()=>{
    if(!plan||!confirmPlanChange(d,stamp,"Before agenda planning"))return;
    S.agenda.items=plan.map(({duration,...r},i)=>({...r,id:uid(),ord:i+1}));
    tick(S.agenda);applyAgenda();d.close();L.coTab="agenda";L.coAgendaLive=false;commit();
  };
}
function rotationOptions(){
  const used=new Set(AROLES.flatMap(a=>asList(a.k)).concat(Object.values(S.people),S.assigns.map(a=>a.evaluator),S.ttassign.map(a=>a.evaluator)).map(nkey));
  crewPeople().filter(p=>crewRoles(p.id).some(r=>r!=="member")).forEach(p=>used.add(nkey(p.name)));
  const available=S.members.list.filter(m=>m.kind!=="guest"&&!used.has(nkey(m.name))&&
    rsvpOf(m.name)?.status!=="no"&&crewByName(m.name).length<=1&&
    S.members.list.filter(x=>nkey(x.name)===nkey(m.name)).length===1);
  const history=Object.values(progLoad()).filter(h=>h?.mid&&h.mid!==S.mid&&h.roles);
  // A club can use its previous meeting without importing a course history.
  if(S.previousMid&&!history.some(h=>h.mid===S.previousMid)){
    const prior=recLoad().find(record=>record.mid===S.previousMid);
    if(prior)try{
      const summary=summarise(JSON.parse(prior.data).state);
      if(summary?.mid===S.previousMid)history.push(summary);
    }catch{/* Incomplete history must never block manual assignments. */}
  }
  const roles=new Set(S.agenda.items.map(it=>it.role));
  if(S.agenda.items.some(it=>it.x==="evals"||it.role==="ge"))["timer","ah","gram"].forEach(r=>roles.add(r));
  const proposals=[];
  for(const [key,title] of PROG_ROLES){
    if(!roles.has(key)||key==="keynote"||asList(key).length||S.people[key]||crewPeople().some(p=>crewRoles(p.id).includes(key)))continue;
    const candidates=available.filter(m=>!used.has(nkey(m.name))).map(m=>{
      const name=m.name,id=m.person||m.id;
      let repeats=0,total=0;
      for(const h of history){
        for(const [who,held] of Object.entries(h.roles)){
          if(!Array.isArray(held))continue;
          const prior=h.identities?.[nkey(who)];
          if(prior?prior!==id&&prior!==m.id:nkey(who)!==nkey(name))continue;
          if(held.includes(key))repeats++;
          total+=held.length;
        }
      }
      const here=present(name),confirmed=here||["in","online"].includes(rsvpOf(name)?.status);
      return {name,repeats,total,here,confirmed};
    }).sort((a,b)=>Number(b.confirmed)-Number(a.confirmed)||a.repeats-b.repeats||a.total-b.total||Number(b.here)-Number(a.here)||a.name.localeCompare(b.name));
    if(!candidates.length)break;
    const best=candidates[0];used.add(nkey(best.name));proposals.push({key,title,...best});
  }
  return proposals;
}
function reviewRotation(trigger){
  const stamp=planSnapshot(),options=rotationOptions();
  const d=welcomeDialog("Suggest role rotation",'<div class="phasePlan"><p>Only open duties. Confirmed attendees come first, then people with fewer previous turns in local progress. Check availability before assigning.</p>'+
    options.map((r,i)=>'<label class="planCheck"><input type="checkbox" value="'+i+'" '+(r.confirmed?'checked':'')+'><span><b>'+esc(r.title)+' · '+esc(r.name)+'</b><br>'+ (r.here?"Present":r.confirmed?"Attending":"Unconfirmed")+' · '+r.repeats+' previous turns in this role</span></label>').join("")+
    '<p role="status">'+(options.length?"":"No suitable open roles. Check People and availability.")+'</p>'+
    (options.length?'<button id="applyRotation" class="btn primary">Assign selected roles</button>':'')+'</div>',trigger);
  if(!options.length)return;
  d.querySelector("#applyRotation").onclick=()=>{
    const chosen=Array.from(d.querySelectorAll("input:checked"),i=>options[i.value]);
    if(!chosen.length){d.querySelector("[role=status]").textContent="Choose at least one role.";return;}
    if(!confirmPlanChange(d,stamp,"Before rotation"))return;
    for(const item of chosen)S.agenda.assign[item.key]=item.name;
    tick(S.agenda);applyAgenda();d.close();commit();
  };
}
document.getElementById("view").addEventListener("click",e=>{
  const t=e.target.closest("[data-plan-open]");
  if(!t||L.role!=="coord"||!coordUnlocked())return;
  if(t.dataset.planOpen==="agenda")agendaPlanner(t);
  else reviewRotation(t);
});

// Session numbers remain compatible with existing Week and Session labels.
function courseStage(){
  if(meetingKind()!=="speechcraft")return null;
  const m=/^(?:Week|Session) (\d+) of (4|6|8|10)$/.exec(meetingWeek());
  if(m&&+m[1]>0&&+m[1]<=+m[2])return {index:+m[1],size:+m[2]};
  const size=+S.agenda.courseLogSize;
  return meetingWeek()==="Graduation"&&[4,6,8,10].includes(size)?{index:size,size,final:true}:null;
}
function learningActivity(i,size){
  if(i===1)return "Introduce yourself and choose a goal";
  if(i===size)return "Deliver a final speech and reflect";
  if(i===size-1)return "Practise your speech with feedback";
  return ["Organise a short speech","Use your voice and gestures","Practise impromptu speaking","Give a helpful evaluation","Tell a story","Adapt to your audience","Lead a meeting segment"][i-2];
}
function learningPath(m,editable){
  const stage=courseStage();
  if(!stage)return '<p class="saved">Choose a numbered course session in meeting details to track assignments.</p>';
  const plan=S.agenda["plan_"+m.id]||{},mentor=S.members.list.some(x=>x.id===plan.mentor&&x.id!==m.id);
  const rows=[],pending=[];
  for(let i=1;i<=stage.size;i++){
    const key="courseLog_"+m.id+"_"+stage.size+"_"+i,done=S.agenda[key]===true;
    if(!done)pending.push(i);
    const title=i+". "+learningActivity(i,stage.size);
    rows.push('<li'+(i===stage.index&&!stage.final?' class="stageCurrent"':'')+'>'+
      (editable?'<label class="planCheck"><input type="checkbox" data-activity="'+i+'" '+(done?'checked ':'')+(i>stage.index?'disabled':'')+'>'+esc(title)+'</label>':
        esc(title)+(done?' · Completed':i>stage.index?' · Upcoming':' · Unconfirmed'))+'</li>');
  }
  const gaps=[];
  if(!mentor)gaps.push("assign a mentor");
  if(!plan.goal)gaps.push("choose a goal");
  else if(!plan.done)gaps.push("confirm the goal");
  if(pending.length)gaps.push("confirm assignments "+pending.join(", "));
  return '<div class="learningPath"><b>'+ (stage.final?"Graduation":'This session · '+esc(learningActivity(stage.index,stage.size)))+'</b>'+
    '<p role="status">'+(stage.size-pending.length)+' of '+stage.size+' completed. '+(gaps.length?"To review: "+gaps.join(" · "):"Ready for graduation review.")+'</p>'+
    '<details><summary>Session assignments</summary><p class="saved">Suggested activities only. Confirm completed work with the mentor. An unchecked item can mean no record. Verify official credit separately.</p><ol>'+rows.join("")+'</ol></details></div>';
}
function refreshLearningPath(box){
  const m=S.members.list.find(x=>x.id===box.dataset.plan);
  const old=box.querySelector(".learningPath");
  if(!m||!old)return;
  const t=document.createElement("template");
  t.innerHTML=learningPath(m,true);
  old.querySelector("[role=status]").textContent=t.content.querySelector("[role=status]").textContent;
}
document.getElementById("view").addEventListener("change",e=>{
  const field=e.target,box=field.closest("[data-plan]");
  if(!box||!coordUnlocked()||L.role!=="coord")return;
  const stage=courseStage(),i=Number(field.dataset.activity);
  if(stage&&Number.isInteger(i)&&i>0&&i<=stage.index){
    S.agenda["courseLog_"+box.dataset.plan+"_"+stage.size+"_"+i]=field.checked;
    S.agenda.courseLogSize=stage.size;
    tick(S.agenda);commitQuiet();
  }
  refreshLearningPath(box);
});
function closingGuide(){
  const reviews=deskReviews(),roles=finExpected().filter(x=>finRec(x.r,x.name)?.state!=="done");
  const devices=checkDevices(!S.wrap.on),waiting=devices.filter(d=>d.note);
  const vote={closed:"Voting has not started",open:"Close voting",done:"Reveal results",shown:"Results shown"};
  return '<div class="closingGuide"><h3>Closing checklist</h3><ul>'+
    '<li>'+(anyRunning()?"Finish timing before preparing the next meeting":"No active timer")+'</li>'+
    '<li>'+esc(vote[S.vote.state]||"Check voting")+'</li>'+
    '<li>'+reviews.submitted+' of '+reviews.total+' evaluations submitted · '+reviews.queued+' queued'+
    (reviews.pending.length?'<details><summary>Review missing evaluations</summary>'+reviews.pending.map(esc).join("<br>")+'</details>':'')+'</li>'+
    '<li>'+roles.length+' role confirmations outstanding'+(roles.length?' · '+roles.map(x=>esc(finRoleName(x.r))).join(", "):"")+'</li>'+
    '<li>'+(devices.length?waiting.length+" of "+devices.length+" device checks pending":NET.room?"Waiting for device checks":"Working on this device")+'</li></ul>'+
    '<div class="row"><button class="btn" data-close-guide="report">Review reports</button>'+
    '<button class="btn" data-close-guide="checks">Device checks</button>'+
    '<button class="btn" data-close-guide="now">Live controls</button></div></div>';
}
document.getElementById("view").addEventListener("click",e=>{
  const action=e.target.closest("[data-close-guide]")?.dataset.closeGuide;
  if(!action||L.role!=="coord"||!coordUnlocked())return;
  if(action==="next")prepareNextMeeting();
  else if(action==="now")setView("now");
  else document.getElementById(action==="report"?"openReport":"connBtn").click();
});
