/* Meeting identities survive reconnects. A linked device shares a person,
   never the coordinator delegation granted to a specific installation. */
function crewId(){return L.crewMid===S.mid?L.crewId||"":"";}
function crewPeople(){return (S.crew||[]).filter(x=>x.kind==="person");}
function crewByName(name){return crewPeople().filter(x=>nkey(name)&&nkey(x.name)===nkey(name));}
function crewJoin(name){
  if(!name)return name;
  var match=crewByName(name),current=match.find(x=>x.id===crewId());
  var link=document.getElementById("crewLink");
  if(!current&&link?.checked&&match.length===1&&W.linkPerson===match[0].id)current=match[0];
  var remembered=L.identityName===nkey(name)?L.identityId:"";
  var id=current?.id||(!match.length&&(remembered||memberRec(name)?.person))||"person|"+uid();
  L.identityId=id;
  if(!current&&match.length)name+=" #"+id.slice(-5).toUpperCase();
  L.identityName=nkey(name);L.crewId=id;L.crewMid=S.mid;
  if(!current)upsert(["crew"],id,{kind:"person",name:name});
  return name;
}
function crewHint(){
  var box=document.getElementById("crewHint");if(!box)return;
  var match=crewByName(wName().trim());
  box.hidden=W.add||match.length!==1||match[0].id===crewId();
  if(box.hidden||W.linkPerson!==match[0]?.id)W.linkPerson="";
  box.querySelector("input").checked=!!W.linkPerson;
  box.dataset.id=match[0]?.id||"";
}
function crewRoles(id){return S.roleChoices.filter(x=>x.person===id&&x.on).map(x=>x.role);}
function duty(role){return S.crew?.find(x=>x.id==="duty|"+role);}
function crewOnline(id){return !!id&&(NET.peers||[]).some(p=>p.person===id);}
function dutyActive(role){
  var d=duty(role);
  return !!(NET.room&&NET.synced&&d?.backup&&d.device===L.devId&&d.backup===crewId()&&
    d.primary&&!(role==='coord'?NET.peers.some(p=>p.device===d.owner):crewOnline(d.primary))&&!L.dutyLocked?.[d.u]);
}
function dutyRoles(){
  return ["coord","timer","tmod","ge","ah","gram"].filter(dutyActive);
}
function crewNotes(){
  var people=crewPeople(),notes=[];
  if(pendingEdits(S).length)notes.push("Offline edits awaiting review: "+pendingEdits(S).length);
  if(!runningList().length&&Object.keys(NET.info).some(id=>NET.info[id].roles?.includes("timer")&&Math.abs(timerClockOffsets.get(id)||0)>2000))notes.push("Timer clock differs by over 2 seconds. Check automatic time on both devices.");
  if(runningList().some(x=>Math.abs(timerClockOffsets.get(x.r.clockOwner)||0)>2000))notes.push("Timer clock differs by over 2 seconds. Live elapsed time is adjusted.");
  for(var role of ["timer","tmod","ge","ah","gram"]){
    var members=people.filter(x=>crewRoles(x.id).includes(role));
    if(!members.some(x=>crewOnline(x.id))&&!myRoles().includes(role)&&!NET.peers.some(p=>p.roles?.includes(role)))notes.push(roleName(role)+" needs cover");
  }
  for(var key of ["coord","timer"]){
    var d=duty(key);
    if(!d?.backup)notes.push(key==="coord"?"Choose a deputy":"Choose a backup Timer");
    else if(!NET.peers.some(p=>p.device===d.device))notes.push(d.name+" unavailable for "+roleName(key));
  }
  var absent=people.filter(x=>x.id!==crewId()&&!crewOnline(x.id)&&crewRoles(x.id).length);
  if(absent.length)notes.push("Disconnected or left: "+absent.map(x=>x.name).join(", ")+". Check for unsynced work.");
  if(runningList().length)notes.push("Timing still in progress");
  var conflicts=SESSIONS.flatMap(s=>S.rows[s.id]).filter(r=>r.stopHistory?.length>1&&!validStopChoice(r,r.stopChoice)&&r.manual==null);
  if(conflicts.length)notes.push("Stop times awaiting review: "+conflicts.length);
  if(S.wrap.on){
    var pending=finExpected().filter(e=>!S.fin.some(f=>f.id===e.id&&f.state==="done"));
    if(pending.length)notes.push("Role confirmations pending: "+pending.length);
  }
  return notes;
}
function crewPanels(){
  var notes=crewNotes(), h='<details class="selcard" id="crewPanel"><summary>Cover and meeting checks · '+(notes.length?notes.length+' checks':'Ready')+'</summary>';
  h+='<ul>'+notes.map(n=>'<li>'+esc(n)+'</li>').join("")+'</ul>';
  if(isMainCoord()&&NET.room){
    h+='<p class="saved">Choose a connected device to cover a missing role. Cover ends when the primary returns. A deputy can manage this meeting while you are away.</p>';
    for(var role of ["coord","timer","tmod","ge","ah","gram"]){
      var d=duty(role), primary=role==="coord"?crewId():crewPeople().find(x=>crewRoles(x.id).includes(role)&&nkey(x.name)===nkey(S.people[role]))?.id||
        crewPeople().find(x=>crewRoles(x.id).includes(role))?.id;
      var label=role==="coord"?"Deputy coordinator":role==="timer"?"Backup Timer":"Cover for "+roleName(role);
      h+='<label class="f">'+esc(label)+'<select class="t" data-cover="'+role+'" data-primary="'+esc(primary||"vacant")+'"><option value="">No cover</option>';
      var options=(NET.peers||[]).filter(p=>p.device&&p.person&&p.person!==primary&&p.name);
      if(d?.backup&&!options.some(p=>p.device===d.device))options.push({device:d.device,name:d.name+" (offline)"});
      h+=options.map(p=>'<option value="'+esc(p.device)+'"'+(d?.device===p.device?' selected':'')+'>'+esc(p.name)+' · '+esc(p.device.slice(-4))+'</option>').join("")+'</select></label>';
    }
  }
  return h+'</details>';
}
document.addEventListener("change",function(e){
  var el=e.target.closest("[data-cover]");
  if(!el||L.role!=="coord"||!isMainCoord())return;
  var role=el.dataset.cover, peer=el.value?NET.peers.find(x=>x.device===el.value):null;
  if(el.value&&!peer?.person)return;
  var d=upsert(["crew"],"duty|"+role,{kind:"duty"});
  Object.assign(d,{owner:devId(),primary:el.dataset.primary,backup:peer?.person||"",device:peer?.device||"",name:peer?.name||""});
  tick(d);commit();document.getElementById("crewPanel").open=true;
});

function crewRefresh(){
  var sig=dutyRoles().join(",")+"|"+NET.peers.map(p=>p.person+":"+p.device).sort().join(",");
  if(sig!==NET.crewSig){
    NET.crewSig=sig;
    if(editingInApp())refreshReadiness();
    // Never replace an active role, a form or an existing cover session.
    var cover=dutyRoles();
    if(cover.length===1&&L.role==="member"&&!L.coverView&&curView()==="role"&&!editingInApp()&&
       !document.getElementById("welcome").classList.contains("on")&&!document.querySelector("dialog[open]")){
      var role=cover[0];
      if(!L.roles?.includes(role)){
        resumeDuty(role);L.coverPrev=L.role;L.coverView=role;L.role=role;saveL();
      }
    }
    if(S.crew?.length)laterRender();
  }
}
function crewCloseWarnings(){
  var pending=checkDevices().filter(d=>d.note);
  var notes=pending.length?["Device confirmations pending: "+pending.length]:[];
  if(recoveryFailures.size)notes.push("Some changes have not been saved on this device.");
  if(!S.crew?.length)return notes;
  return notes.concat(crewNotes().filter(x=>/^(Offline edits|Disconnected|Timing still|Stop times|Role confirmations)/.test(x)));
}
