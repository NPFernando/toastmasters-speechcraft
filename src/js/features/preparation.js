/* Guidance uses the existing role catalogue. Checkmarks belong to this
   device and meeting, never to the shared meeting record. */
function preparationAdvice(kind,format){
  const session={
    club:"Check the Toastmaster, speakers and evaluators. Agree on timing and voting before opening the meeting.",
    speechcraft:"Confirm the session number, learning objective and each Speechcrafter’s mentor or evaluator.",
    workshop:"Confirm who leads each activity, how long it takes and what participants need."
  }[kind]||"Agree on the agenda, time limits and who will lead each item.";
  const connection=format==="Hybrid"?"Test one remote connection and the room audio. Use the same meeting for both groups. Share the online invitation only with expected guests.":
    format==="Online"?"Share the online invitation privately. Test the call and screen sharing separately. Keep this app open for meeting records.":
    "Use the same Wi-Fi for local sharing. Compare approval numbers before admitting anyone. A single device can also work alone.";
  return [session,connection];
}
function showPreparation(trigger){
  const kind=document.querySelector('[name=startType]:checked')?.value||meetingKind();
  const format=document.querySelector('[name=startFormat]:checked')?.value||S.agenda.format||(S.agenda.onlineLink?"Online":"In person");
  const [session,connection]=preparationAdvice(kind,format);
  const d=welcomeDialog("Before you host",'<div class="fileCentre"><h3>'+esc(meetingTypes[kind]||"Meeting")+' · '+esc(format)+'</h3>'+
    '<p>'+esc(session)+'</p><p>'+esc(connection)+'</p><p>Choose Coordinator to set up the agenda. Keep the recovery code safe and check that someone can cover the Timer.</p>'+
    '<button class="btn primary" id="returnHost">Back to hosting</button></div>',trigger);
  d.querySelector("#returnHost").onclick=()=>d.close();
}
function previewMeetingRoles(trigger){
  const d=welcomeDialog("Find your role",'<div class="fileCentre"><label class="f">What will you do?<select id="previewRole" class="t"></select></label>'+
    '<div id="previewAdvice" aria-live="polite"></div><button class="btn primary" id="choosePreview"></button></div>',trigger);
  const select=d.querySelector("select"),choose=d.querySelector("#choosePreview");
  for(const r of ROLES)if(ROLE_GUIDE[r.id])select.add(new Option(r.name,r.id));
  select.value=W.sel?.[0]||"member";
  const refresh=()=>{
    const g=ROLE_GUIDE[select.value];
    d.querySelector("#previewAdvice").innerHTML='<p>'+esc(g.what)+'</p><h3>First step</h3><p>'+esc(g.before[0])+'</p>';
    choose.textContent=W.sel?.includes(select.value)?"Keep selected":"Select this role";
  };
  select.onchange=refresh;refresh();
  choose.onclick=()=>{
    const id=select.value;
    if(W.step!=="role")return d.close();
    if(!W.sel?.includes(id))W.sel=(W.sel||[]).concat(id);
    const search=document.getElementById("roleSearch");if(search)search.value="";
    wRefreshWho();d.close();
  };
}
function showRolePlan(trigger){
  const mid=S.mid,person=crewId()||L.me||"",roles=myRoles().filter(r=>!!ROLE_GUIDE[r]);
  if(!roles.length)return;
  const d=welcomeDialog("My checklist",'<div class="fileCentre"><label class="f">Role<select id="planRole" class="t"></select></label>'+
    '<p id="planPurpose"></p><div id="planChecks"></div><p id="planStatus" role="status"></p>'+
    '<button class="btn" id="planPrint">View printable role guide</button></div>',trigger);
  const select=d.querySelector("select"),list=d.querySelector("#planChecks"),status=d.querySelector("#planStatus");
  roles.forEach(id=>select.add(new Option(roleObj(id).name,id)));
  if(roles.includes(L.role))select.value=L.role;
  function fillPlan(){
    const role=select.value,g=ROLE_GUIDE[role],format=S.agenda.format||(S.agenda.onlineLink?"Online":"In person");
    const key=JSON.stringify([mid,person,role]);
    const saved=L.rolePlan?.[key]||[];
    d.querySelector("#planPurpose").textContent=meetingLabel()+" · "+format+" · "+g.what;
    list.replaceChildren();
    const before=g.before.slice();
    if(role==="coord"){
      before.unshift(...preparationAdvice(meetingKind(),format));
      if(coordUnlocked()){
        const missing=healthRows().filter(x=>x.st!=="ok");
        const note=document.createElement("p");note.textContent=missing.length?
          "Review in Setup · "+missing.map(x=>x.t).join(", "):"No outstanding Setup checks.";
        list.append(note);
      }
    }
    if(S.access?.restricted&&["timer","ge","tmod"].includes(role)&&!permittedControl(role))
      before.unshift("Ask the coordinator to approve this device in Manage access.");
    for(const [title,tasks] of [["Before",before],["During",g.during],["After",g.after]]){
      const group=document.createElement("fieldset"),legend=document.createElement("legend");
      legend.textContent=title;group.append(legend);
      for(const task of tasks){
        const label=document.createElement("label"),box=document.createElement("input");
        box.type="checkbox";box.value=title+"|"+task;box.checked=saved.includes(box.value);
        label.append(box," "+task);group.append(label);
      }
      list.append(group);
    }
    const progress=()=>{
      const checked=Array.from(list.querySelectorAll("input:checked"),x=>x.value);
      status.textContent=checked.length+" of "+list.querySelectorAll("input").length+" done · Personal to this device. Meeting reports are separate.";
      return checked;
    };
    progress();
    list.onchange=()=>{
      if(mid!==S.mid||person!==(crewId()||L.me||"")||!myRoles().includes(role)){d.close();return;}
      const items=Object.entries(L.rolePlan||{}).filter(([id])=>id!==key);
      L.rolePlan=Object.fromEntries([...items,[key,progress()]]);saveL();
      if(failedWrites.size)status.textContent+=" Saving pending. Keep this app open.";
    };
  }
  select.onchange=fillPlan;fillPlan();
  d.querySelector("#planPrint").onclick=()=>{d.close();openGuides([select.value]);};
}
document.addEventListener("click",e=>{
  const b=e.target.closest("#rolePreview,#beforeHost,#myChecklist");
  if(!b)return;
  if(b.id==="rolePreview")previewMeetingRoles(b);
  else if(b.id==="beforeHost")showPreparation(b);
  else showRolePlan(b);
});
