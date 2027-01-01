/* Local Wi-Fi standbys cache removal IDs until promotion. Never merge the list into the meeting,
   match on a display name, or remove existing records or private drafts. */
function hostBlockedDevices(){
  return NET.mode==="host"&&L.hostSafety?.mid===S.mid&&Array.isArray(L.hostSafety.blocked)
    ?L.hostSafety.blocked:[];
}
function hostAllowsSnapshot(pid){
  if(onlineGate()&&!onlineKnown(pid))return false;
  const blocked=hostBlockedDevices();
  if(!blocked.length)return true;
  const id=NET.info[pid]?.device;
  return !!id&&!blocked.includes(id);
}
function sendHostRemoval(pid,id){
  sendTo(pid,{t:"host-remove",mid:S.mid,recipient:id});
  if(NET.info[pid]){delete NET.info[pid];refreshPeers();}
}
function hostSafetyMessage(pid,m,relayed){
  if(m.t==="host-remove"){
    // A role or display name never authorises an instruction. Require the
    // hosting device previously seen delivering this meeting's snapshot.
    if(relayed||NET.mode!=="join"||!m.host||m.mid!==S.mid||m.recipient!==devId()||
      L.safetyOrigin?.mid!==S.mid||!m.device||L.safetyOrigin.host!==m.device||
      (NET.info[pid]&&(!NET.info[pid].host||NET.info[pid].device!==m.device)))return true;
    W.auto=false;W.advance=false;
    stopNet(false);
    if(document.querySelector("#welcome.on"))openWelcome();
    showMeetingNotice("Device removed","The host removed this device from the meeting. Your saved copy stays here. Ask the host to allow this device before rejoining.");
    return true;
  }
  const blocked=hostBlockedDevices();
  if(!blocked.length)return false;
  const device=NET.info[pid]?.device||String(m.device||"").slice(0,80);
  if(!device)return true;
  if(!blocked.includes(device)&&!blocked.includes(m.device))return false;
  if(!relayed&&["hello","who","ping","state-request"].includes(m.t))sendHostRemoval(pid,device);
  return true;
}
function openHostSafety(trigger){
  const room=NET.room,mid=S.mid;
  const mayManage=()=>!!room&&NET.room===room&&NET.mode==="host"&&NET.synced&&S.mid===mid;
  const label=id=>"Device "+id.slice(-6).toUpperCase();
  const mine=devId();
  const d=welcomeDialog("Meeting devices",'<p>This device · '+esc(label(mine))+'</p><p>Local Wi-Fi replacements can inherit removed device IDs. Check this list after handover. Removal cannot erase existing copies or prevent a different device joining.</p><button class="btn" id="freshRoom36">Change invitation and room key</button><div data-host-list></div><p role="status"></p>',trigger);
  d.querySelector("#freshRoom36").onclick=()=>rotateRoom36(d,mayManage);
  const list=d.querySelector("[data-host-list]"),status=d.querySelector("[role=status]");
  function render(){
    d.querySelector("#freshRoom36").hidden=!mayManage();
    if(!mayManage()){
      list.textContent="Open Meeting devices on the device hosting this meeting to remove or allow a device.";
      return;
    }
    const blocked=hostBlockedDevices(),devices=new Map();
    for(const p of NET.peers){
      if(p.me||!p.device||p.device===mine||blocked.includes(p.device))continue;
      devices.set(p.device,p.name||"Guest");
    }
    list.innerHTML='<p>Compare device numbers before removing someone. This host rejects edits from removed devices and asks them to disconnect. Existing copies remain. For sensitive meetings, start a new connection and share the new invitation privately.</p>';
    function row(id,name,remove){
      const item=document.createElement("div");
      item.className="card";
      const info=document.createElement("p");
      info.textContent=name+" · "+label(id);
      const button=document.createElement("button");
      button.type="button";button.className=remove?"btn danger":"btn";
      const action=remove?"Remove device":"Allow again";
      button.textContent=action;
      button.setAttribute("aria-label",action+" · "+info.textContent);
      button.onclick=async()=>{
        if(!mayManage()||!d.open){render();return;}
        const question=remove?"Remove "+info.textContent+" from this meeting? Saved work stays on each device.":"Allow "+label(id)+" to rejoin this meeting?";
        if(!await askAction(action,question)||!d.open)return;
        if(!mayManage()){render();return;}
        const ids=new Set(hostBlockedDevices());
        if(remove)ids.add(id);else ids.delete(id);
        L.hostSafety={mid,blocked:Array.from(ids)};saveL();
        if(remove)for(const [pid,p] of Object.entries(NET.info)){
          if(p.device===id)sendHostRemoval(pid,id);
        }
        if(room.wifi)sendAll({t:"wifi-pulse",sharing:!!NET.hybrid});
        render();
        status.textContent=label(id)+(remove?" blocked on this host.":" can now rejoin.");
        status.tabIndex=-1;status.focus();
      };
      item.append(info,button);list.appendChild(item);
    }
    if(!devices.size)list.insertAdjacentHTML("beforeend","<p>No other devices connected.</p>");
    devices.forEach((name,id)=>row(id,name,true));
    for(const id of blocked)row(id,"Removed",false);
  }
  render();
}
