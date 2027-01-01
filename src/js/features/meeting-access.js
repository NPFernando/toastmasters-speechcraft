/* Meeting-scoped controls for trusted clients. Never infer authority from a display name. */
function permittedControl(role){
  if(!S.access?.restricted)return true;
  if(dutyActive(role)||timerOverride())return true;
  return myRoles().includes(role)&&!!crewId()&&S.access.grants?.some(g=>g.role===role&&g.person===crewId()&&g.device===L.devId);
}
function requireControl(role){
  if(permittedControl(role))return true;
  showToastMsg("Ask the coordinator to approve this device for "+roleName(role)+".");
  return false;
}
function admissionClosed(){return S.access?.paused===true;}
function accessPanel(){
  var a=S.access;
  return '<section class="card"><h3>Meeting access</h3><p class="saved">'+
    (a.paused?"New nearby requests paused":"Nearby requests need host approval")+" · "+
    (a.restricted?"Approved controls only":"Standard role controls")+
    ' · '+(a.onlinePaused?"Online entry paused":"Online entry open")+'</p><div class="row"><button class="btn" id="meetingAccess">Manage access</button><button class="btn" id="accessDevices36">Meeting devices</button></div></section>';
}
function editMeetingAccess(trigger){
  if(L.role!=="coord"||!coordUnlocked())return;
  const a=S.access,mid=S.mid;
  const devices=S.crew.filter(x=>x.kind==="device"&&x.device&&x.person);
  const choices=[];
  const d=welcomeDialog("Meeting access",'<div class="fileCentre">'+
    '<button class="btn" id="pauseBoth36">Pause all new joins</button><label><input type="checkbox" id="pauseEntry"> Pause new Wi-Fi and hybrid requests</label>'+
    '<label><input type="checkbox" id="pauseOnline"> Pause online-only and hybrid joins</label>'+
    '<small>Use both to pause entry. Nearby and hybrid requests need host approval. Online-only rooms allow recognised devices back. A pause cannot revoke saved keys or stop older clients. For removal, change the invitation on the host.</small>'+
    '<label><input type="checkbox" id="requireGrant"> Require device approval for timing and voting controls</label>'+
    '<small>Choose devices below. Active backups, coordinator overrides and the speaker’s own Finish button remain available. These controls require updated apps and trusted peers.</small>'+
    '<div id="accessList"></div>'+
    '<label><input type="checkbox" id="privateRound"> Use unnamed ballots for new rounds</label>'+
    '<small>One ballot per device per category. Use one device per person. Choices sync with a random round ID. Peers may still infer who voted. This is not a secret election. Current and past rounds keep their settings.</small>'+
    '<p role="alert"></p><button class="btn primary" id="applyAccess">Save access settings</button></div>',trigger);
  const el=id=>d.querySelector("#"+id);
  el("pauseOnline").checked=!!a.onlinePaused;el("pauseEntry").checked=!!a.paused;el("requireGrant").checked=!!a.restricted;el("privateRound").checked=!!a.unnamed;
  el("pauseBoth36").onclick=()=>{el("pauseEntry").checked=el("pauseOnline").checked=true;};
  for(const role of ["timer","ge","tmod"]){
    const group=document.createElement("fieldset"),heading=document.createElement("legend");
    heading.textContent=roleName(role);group.append(heading);
    for(const device of devices){
      const grant={role,person:device.person,device:device.device};
      const item=document.createElement("label"),box=document.createElement("input");
      box.type="checkbox";box.checked=a.grants.some(g=>g.role===role&&g.person===device.person&&g.device===device.device);
      item.append(box," "+device.name+" · "+String(device.device).slice(-5));group.append(item);choices.push({box,grant});
    }
    if(!devices.length)group.append("No meeting devices registered yet.");
    el("accessList").append(group);
  }
  const toggle=()=>el("accessList").hidden=!el("requireGrant").checked;
  toggle();el("requireGrant").onchange=toggle;
  el("applyAccess").onclick=()=>{
    const warn=msg=>d.querySelector("[role=alert]").textContent=msg;
    if(mid!==S.mid||L.role!=="coord"||!coordUnlocked()||stable(a)!==stable(S.access))return warn("Meeting access changed. Reopen settings.");
    const grants=choices.filter(c=>c.box.checked).map(c=>c.grant);
    const restricted=el("requireGrant").checked;
    if(restricted&&anyRunning()&&(!a.restricted||stable(grants)!==stable(a.grants)))return warn("Finish the current timer before restricting controls.");
    const onlinePaused=el("pauseOnline").checked;
    const admitted=onlinePaused?(a.onlinePaused&&Array.isArray(a.admitted)?a.admitted:
      [...new Set([devId(),...Object.values(NET.info).map(p=>p.device),...devices.map(p=>p.device)].filter(Boolean))]):[];
    S.access=tick({u:a.u,onlinePaused,admitted,grants,restricted,paused:el("pauseEntry").checked,unnamed:el("privateRound").checked});
    d.close();commit();showToastMsg("Meeting access saved");
  };
}
document.addEventListener("click",e=>{
  const button=e.target.closest("#meetingAccess");
  if(button)editMeetingAccess(button);
  if(e.target.closest("#accessDevices36"))openHostSafety(e.target);
});
function roundBallotId(){
  const key=JSON.stringify([S.mid,votingRound()]);
  if(L.ballotToken?.key!==key){
    const id="rnd-"+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
    L.ballotToken={key,id};saveL();
  }
  return L.ballotToken.id;
}
function beginBallot(){
  S.vote.unnamed=!!S.access?.unnamed;
  S.vote.round=uid();S.vote.state="open";tick(S.vote);commit();
}
