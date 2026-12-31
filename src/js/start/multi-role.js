/* ---------- one person, several roles on the same device ---------- */
function roleObj(id){ return ROLES.find(function(x){return x.id===id;}); }
function selectedRoles(name){
  var key=crewByName(name)[0]?.id||nkey(name);
  return key?S.roleChoices.filter(function(c){return c.person===key&&c.on&&roleObj(c.role);}).map(function(c){return c.role;}):[];
}
function saveRoleChoices(roles,on){
  var person=crewId()||nkey(L.me);
  if(!person) return;
  registerMeetingDevice();
  roles.forEach(function(role){
    var c=upsert(["roleChoices"],"role|"+JSON.stringify([person,role]),{person:person,role:role});
    c.on=on; tick(c);
  });
  commitQuiet();
}
function myRoles(){
  var cover=dutyRoles();
  if(L.coverView&&!cover.includes(L.coverView)){
    if(L.role===L.coverView)L.role=L.coverPrev||"member";
    delete L.coverView;delete L.coverPrev;saveL();
  }
  return uniq(baseRoles().concat(cover));
}
function baseRoles(){
  var person=crewId()||nkey(L.me), roles=Array.isArray(L.roles)?L.roles:[L.role];
  if(L.rolesMid && L.rolesMid!==S.mid) roles=[L.role];
  var removed=S.roleChoices.filter(function(c){return person&&c.person===person&&!c.on;}).map(function(c){return c.role;});
  var result=uniq(roles.concat(selectedRoles(L.me))).filter(function(r){return roleObj(r)&&!removed.includes(r);});
  if(!result.length) return [L.role];
  if(removed.includes(L.role)){ L.role=result[0]; saveL(); }
  return result.includes(L.role)?result:result.concat(L.role);
}
function switchRole(id){
  if(dutyActive(id))resumeDuty(id);
  if(dutyActive(id)&&!L.roles?.includes(id)){
    L.coverPrev=L.coverPrev||L.role; L.coverView=id; L.role=id; L.view="role";
    saveL();NET.hello();renderAll();return;
  }
  delete L.coverView;delete L.coverPrev;
  L.view="role"; L.roles=L.roles||[L.role]; if(!L.roles.includes(id)) L.roles.push(id); L.rolesMid=S.mid; L.role=id; saveL(); NET.hello(); renderAll(); window.scrollTo(0,0); }
function dropRole(id){ if(dutyActive(id))return; L.roles=baseRoles(); if(L.roles.length<2) return; saveRoleChoices([id],false); L.roles=L.roles.filter(function(r){return r!==id;}); if(L.role===id) L.role=L.roles[0]; saveL(); NET.hello(); renderAll(); }
/* Stored evaluator pairs can outlive the speaker's place on the agenda. */
function agendaPreparedSpeakers(){
  return Object.prototype.hasOwnProperty.call(S.agenda.assign,"speakers")?asList("speakers"):preparedSpeakers();
}
function activeEvaluatorPairs(kind){
  var names=(kind==="ps"?agendaPreparedSpeakers():ttSpeakers()).map(nkey);
  return (kind==="ps"?S.assigns:S.ttassign).filter(function(pair){
    return pair.evaluator&&names.includes(nkey(pair.speaker));
  });
}
/* roles the agenda gives this person today */
function agendaRoleNames(role){
  switch(role){
    case "keynote": return asList("keynote").concat(S.presentations.map(function(p){ return p.name; }));
    case "speaker": return agendaPreparedSpeakers();
    case "seval": return asList("sevals").concat(activeEvaluatorPairs("ps").map(function(a){ return a.evaluator; }));
    case "tteval": return asList("ttevals").concat(activeEvaluatorPairs("tt").map(function(a){ return a.evaluator; }));
    case "member": return [];
    default: return asList(role);
  }
}
function agendaNames(){
  return uniq(ROLES.flatMap(function(role){ return agendaRoleNames(role.id); }));
}
function meetingNames(){ return uniq(memberNames().concat(agendaNames())); }
function agendaRolesFor(name){
  if(!name) return [];
  var key=nkey(name);
  return ROLES.filter(function(role){
    return agendaRoleNames(role.id).some(function(assignedName){ return nkey(assignedName)===key; });
  }).map(function(role){ return role.id; });
}
/* Reconcile the local role tabs once when a different meeting is adopted. */
function selectRolesForNewMeeting(){
  if(!L.setup||!L.me||W.step==="guest") return;
  var person=crewByName(L.me)[0]?.id||nkey(L.me);
  if(!crewId()&&crewByName(L.me).length===1){ L.crewId=person;L.crewMid=S.mid; }
  if(!crewId()&&(NET.synced||W.inviteRole))crewJoin(L.me);
  var removed=S.roleChoices.filter(function(choice){return choice.person===person&&!choice.on;}).map(function(choice){return choice.role;});
  var roles=uniq(agendaRolesFor(L.me).concat(selectedRoles(L.me))).filter(function(role){return !removed.includes(role);});
  var inviteRole=W.inviteRole;
  if(!roles.length) roles=[inviteRole||"member"];
  L.roles=roles;
  L.role=roles.includes(L.role)?L.role:roles[0];
  L.rolesMid=S.mid;
  L.myNames={};
  L.ahSel=null;
  L.gramSel=null;
  L.evSel={};
  L.view="role";
  if(crewId()&&NET.synced)saveRoleChoices(roles,true);
  saveL();
}
function roleTabsHTML(){
  var rs=myRoles(), h='<div class="rtabs">';
  rs.forEach(function(id){
    var r=roleObj(id), status=liveRoleStatus(id), active=id===L.role;
    h+='<button class="rtab'+(active?' on':'')+'" aria-pressed="'+active+'" data-rtab="'+esc(id)+'"><span aria-hidden="true">'+r.icon+'</span><span>'+esc(r.name)+'</span>'+(status?' <span class="role-turn-status">'+status+'</span>':'')+'</button>';
  });
  h+='<button class="rtab add" data-radd title="Add another role">＋ Role</button></div>';
  var cover=dutyRoles();
  if(cover.length)h+='<div role="status" class="note">Cover active: '+cover.map(r=>esc(dutySummary(r))).join(" / ")+'. Choose the role above to open it.</div>';
  var miss=agendaRolesFor(L.me||myName()).filter(function(r){ return rs.indexOf(r)<0; });
  if(miss.length) h+='<div class="rsuggest">📋 The agenda also has you as '+miss.map(function(r){var o=roleObj(r);return o.icon+' '+esc(o.name);}).join(", ")+' <button class="btn sm" data-raddall="'+miss.join(",")+'">Add '+(miss.length>1?'them':'it')+'</button></div>';
  return h;
}
/* compact panels for your other roles, so you can do both at once */
function speakingNowName(){ var r=runningList()[0]; return r?baseName(displayName(r.r,r.i)):""; }
function companionHTML(){
  var rs=myRoles(), h="";
  if(rs.indexOf("ah")>=0 && L.role!=="ah"){
    var who=speakingNowName()||((S.ahRows.find(function(r){return r.id===L.ahSel;})||{}).name||"");
    var format=runningList()[0]?.sid||ahFormat(), rec=who?ahRecord(who,format):null;
    h+='<div class="cmp"><b>🔢 Filler counter</b> <span class="muted">'+(who?esc(who)+(speakingNowName()?' (speaking now)':''):'— no one speaking')+'</span><div class="cmpbtns">'+
       (who?S.fill.words.map(function(w){ return '<button class="cmpb" data-format="'+format+'" data-cmpah="'+esc(w)+'" data-who="'+esc(who)+'">'+esc(w)+' <b>'+((rec&&rec.c[w])||0)+'</b></button>'; }).join(""):'')+'</div></div>';
  }
  if(rs.indexOf("gram")>=0 && L.role!=="gram"){
    var g=personNow(); var format=runningList()[0]?.sid||counterFormat("gram"), gr=g?formatRecord("gram",g,format):null;
    h+='<div class="cmp"><b>📝 Grammarian</b> <span class="muted">'+(g?esc(g)+' (speaking now)':'— no one speaking')+'</span><div class="cmpbtns">'+
       (g?'<button class="cmpb" data-format="'+format+'" data-cmpgram="'+esc(g)+'">+1 Word of the Day'+(S.gram.wotd?' “'+esc(S.gram.wotd)+'”':'')+' <b>'+((gr&&gr.w)||0)+'</b></button>':'')+'</div></div>';
  }
  return h;
}
function renderCompanion(){ var el=document.getElementById("companion"); if(!el) return; var h=companionHTML(); el.innerHTML=h; el.classList.toggle("on",!!h); }


function roleRemovalHTML(){
  var roles=baseRoles();
  if(roles.length<2)return "";
  return roles.filter(id=>id!==L.role&&!dutyActive(id)).map(id=>
    '<button class="btn sm" data-rdrop="'+esc(id)+'">Remove '+esc(roleObj(id).name)+'</button>'
  ).join(" ");
}
async function confirmRoleRemoval(id){
  if(!await askAction("Remove role","Remove "+roleObj(id).name+" from your roles on your devices for this meeting?"))return;
  var roles=baseRoles();
  if(roles.length<2||!roles.includes(id)||id===L.role||dutyActive(id))return;
  dropRole(id);
  document.querySelector("#roles .roleTools summary")?.focus();
}
