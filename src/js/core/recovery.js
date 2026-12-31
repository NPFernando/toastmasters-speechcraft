/* Each edit carries the device counters it has seen. Wall clocks only
   determine the provisional display, never whether another edit survives. */
var recoveryShadow, recoveryMid, recoveryFailures=new Set();
function trackedFields(s){
  var p=agParts(s.agenda);
  for(var k of Object.keys(s.people))p["role."+k]=js(s.people[k]);
  return p;
}
function editTime(s,k){return (k.startsWith("role.")?s.peopleU[k.slice(5)]:s.agenda.fu?.[k])||0;}
function validEditKey(k){
  return /^(f|as|role|it)\.[\w|-]{1,128}$/.test(k)&&!["__proto__","constructor","prototype","fu","u","assign","items"].includes(k.split(".")[1]);
}
function writeVersion(k,value,resolve){
  var heads=S.versions[k]||[], seen={}, author="d"+devId();
  for(var h of heads)for(var d of Object.keys(h.seen))seen[d]=Math.max(seen[d]||0,h.seen[d]);
  seen[author]=(seen[author]||0)+1;
  var next={id:uid(),author,seen,value:value??null,time:editTime(S,k),by:L.me||"Device"};
  // Typing over a pending dispute must not silently approve it.
  S.versions[k]=resolve||!disputed(heads)?[next]:heads.filter(h=>h.author!==author).concat(next);
  if(!resolve&&disputed(heads)){
    next.seen=Object.assign({},heads.find(h=>h.author===author)?.seen||{},{[author]:seen[author]});
  }
}
function disputed(heads){return new Set(heads.map(h=>h.value)).size>1;}
function pendingEdits(s){return Object.keys(s.versions||{}).filter(k=>disputed(s.versions[k]));}
function trackChanges(){
  if(!recoveryShadow||recoveryMid!==S.mid)return;
  var p=trackedFields(S);
  for(var k of new Set([...Object.keys(p),...Object.keys(recoveryShadow)])){
    if(validEditKey(k)&&p[k]!==recoveryShadow[k])writeVersion(k,p[k],false);
  }
}
function applyVersion(s,k,h){
  var field=k.slice(k.indexOf(".")+1), v=JSON.parse(h.value);
  if(k.startsWith("role.")){
    if(Object.prototype.hasOwnProperty.call(s.people,field)) {s.people[field]=v||"";s.peopleU[field]=h.time;}
    return;
  }
  var ag=s.agenda;
  if(k.startsWith("it.")){
    var i=ag.items.findIndex(x=>x.id===field);
    if(v===null){if(i>=0)ag.items.splice(i,1);}
    else if(v.id===field){if(i>=0)ag.items[i]=v;else ag.items.push(v);}
  }else{
    var target=k.startsWith("as.")?ag.assign:ag;
    if(h.value===null)delete target[field];else target[field]=v;
  }
  (ag.fu||(ag.fu={}))[k]=h.time;
  ag.u=Math.max(ag.u||0,h.time);
}
function cleanVersions(raw){
  var out={};
  for(var [k,list] of Object.entries(raw||{})){
    if(!validEditKey(k)||!Array.isArray(list))continue;
    var ok=list.filter(h=>{
      if(!h||typeof h.id!=="string"||typeof h.by!=="string"||!Number.isSafeInteger(h.time)||!h.seen||!Object.prototype.hasOwnProperty.call(h.seen,h.author))return false;
      if(!Object.keys(h.seen).every(d=>/^d[\w-]+$/.test(d)&&Number.isSafeInteger(h.seen[d])&&h.seen[d]>0))return false;
      try{
        if(h.value===null)return true;
        if(typeof h.value!=="string")return false;
        var v=JSON.parse(h.value);
        return k.startsWith("it.")?v?.id===k.slice(3):k.startsWith("role.")?typeof v==="string":k.startsWith("as.")?typeof v==="string"||Array.isArray(v)&&v.every(x=>typeof x==="string"):typeof v!=="object"||v===null;
      }catch(e){return false;}
    });
    if(ok.length)out[k]=ok;
  }
  return out;
}
function mergeVersions(a,b){
  for(var k of new Set([...Object.keys(a.versions),...Object.keys(b.versions)])){
    var left=a.versions[k]||[],right=b.versions[k]||[];
    var all=Array.from(new Map(left.concat(right).map(h=>[h.id,h])).values());
    var heads=all.filter(h=>!all.some(g=>g!==h&&g.seen[h.author]>=h.seen[h.author]&&
      Object.keys(h.seen).every(d=>g.seen[d]>=h.seen[d])&&Object.keys(g.seen).some(d=>g.seen[d]>(h.seen[d]||0))));
    heads.sort((x,y)=>x.time-y.time||(x.id<y.id?-1:1));
    var best=heads[heads.length-1];
    if((!left.length||!right.length)&&editTime(a,k)>best.time){delete a.versions[k];continue;}
    a.versions[k]=heads;
    applyVersion(a,k,best);
  }
}
function recoveryHTML(){
  var html="";
  for(var k of pendingEdits(S)){
    var field=k.slice(k.indexOf(".")+1);
    html+='<section class="card"><h3>Review offline edits · '+esc(arole(field)?.n||field)+'</h3><p>Choose the version to keep on every device.</p>';
    for(var h of S.versions[k]){
      var value=JSON.parse(h.value);
      html+='<div class="grow" style="overflow-wrap:anywhere"><div><b>'+esc(h.by)+'</b> · '+esc(h.author.slice(-4))+'<br>'+esc(typeof value==="object"&&value?JSON.stringify(value):String(value??"")||"(cleared)")+'</div><button class="btn" data-resolve="'+esc(k)+'" data-version="'+esc(h.id)+'">Keep this</button></div>';
    }
    html+='</section>';
  }
  return html;
}
document.addEventListener("click",function(e){
  var el=e.target.closest("[data-resolve]");
  if(!el||L.role!=="coord"||!coordUnlocked())return;
  var k=el.dataset.resolve,heads=S.versions[k],h=heads?.find(x=>x.id===el.dataset.version);
  if(!h||!disputed(heads))return;
  if(!PRACTICE&&!autoSaveRecord("Before resolving edits",true)){storageStatus("Recovery copy",false);return;}
  var time=Math.max(now(),...heads.map(x=>x.time+1));
  applyVersion(S,k,{...h,time});
  writeVersion(k,h.value,true);
  shadowSync();commit();
});
var pendingHistory=new Map(),failedWrites=new Map(),lastSaved=new Map();
var retryTimer=null,retryDelay=3000;
// Keep only the original storage baseline. Each attempt serialises the
// latest in-memory meeting, including changes received while storage was full.
function verifiedSave(key,value){
  var pending=failedWrites.get(key),before,written=false;
  try{
    before=localStorage.getItem(key);
    if(before!==value){
      if(pending&&pending.before!==before&&pending.unconfirmed!==before&&
         !(pending.before===undefined&&before===null)){
        pending.conflict=true;
        return false;
      }
      if(pending)pending.conflict=false;
      localStorage.setItem(key,value);
      written=true;
      if(localStorage.getItem(key)!==value)throw new Error("Save not confirmed");
    }
    lastSaved.set(key,value);
    failedWrites.delete(key);
    return true;
  }catch(e){
    if(!pending){
      pending={before:before===undefined?lastSaved.get(key):before};
      failedWrites.set(key,pending);
    }
    if(written)pending.unconfirmed=value;
    return false;
  }
}
function scheduleRetry(){
  if(resetting||retryTimer!==null||!failedWrites.size)return;
  retryTimer=setTimeout(function(){
    retryTimer=null;
    retryDelay=Math.min(30000,retryDelay*2);
    retrySaves();
  },retryDelay);
}
function retrySaves(){
  if(resetting)return;
  if(failedWrites.has(KEY))save();
  if(failedWrites.has(LKEY))saveL();
  for(var [key,v] of pendingHistory)saveHistory(key,v.data,v.area);
  scheduleRetry();
}
document.addEventListener("visibilitychange",function(){
  if(!document.hidden&&failedWrites.size)retrySaves();
});
function saveHistory(key,data,area){
  var previous=pendingHistory.get(key);
  var ok=verifiedSave(key,JSON.stringify(data));
  if(ok)pendingHistory.delete(key);else pendingHistory.set(key,{data,area});
  storageStatus(area,ok);
  if(previous&&previous.area!==area)storageStatus(previous.area,true);
  return ok;
}
function storageStatus(area,ok){
  if(ok)recoveryFailures.delete(area);else recoveryFailures.add(area);
  var box=document.getElementById("storageAlarm");
  if(!failedWrites.size){
    if(retryTimer!==null)clearTimeout(retryTimer);
    retryTimer=null;retryDelay=3000;
  }else scheduleRetry();
  if(!recoveryFailures.size){box?.remove();return;}
  if(!box){
    box=document.createElement("section");box.id="storageAlarm";box.className="card";box.role="alert";
    box.style.cssText="position:fixed;bottom:0;left:0;right:0;z-index:10000;max-height:50vh;overflow:auto;background:white;color:#192638";
    box.innerHTML='<strong></strong><p>Keep this app open. Export the shared meeting now. Private device settings are excluded.</p><button class="btn">Export emergency backup</button> <button class="btn">Retry saving</button>';
    box.querySelector("button").onclick=()=>document.getElementById("backupBtn").click();
    box.lastChild.onclick=retrySaves;
    document.body.prepend(box);
  }
  var blocked=Array.from(failedWrites.values()).some(x=>x.conflict);
  var title="Could not save on this device. "+Array.from(recoveryFailures).join(", ");
  var note=blocked?"The saved copy changed elsewhere. Keep this app open and export a backup before comparing copies.":
    failedWrites.size?"Keep this app open. Saving will retry automatically. Export a backup before closing.":
    "Keep this app open and export a backup before closing.";
  note+=" Private device settings are excluded.";
  if(box.firstChild.textContent!==title)box.firstChild.textContent=title;
  var paragraph=box.querySelector("p");
  if(paragraph.textContent!==note)paragraph.textContent=note;
  box.lastChild.disabled=!failedWrites.size;
}

// A closed meeting is never merged into the active agenda.
function receiveLate(st){
  if(PRACTICE||(NET.mode!=="host"&&!myRoles().includes("coord"))||!S.previousMid||st?.mid!==S.previousMid)return;
  try{
    var list=recLoad(),base=list.find(x=>x.mid===st.mid);
    if(!base)return;
    var old=normalize(JSON.parse(base.data).state);
    if(!mergeInto(old,normalize(clone(st))))return;
    var why="Late changes · previous meeting";
    var copy={...base,why,at:now(),data:JSON.stringify({app:"speechcraft-meeting",version:2,savedAt:new Date().toISOString(),state:old})};
    var next=[copy,...list.filter(x=>x.mid!==st.mid||x.why!==why)];
    if(!saveHistory(RKEY,next.slice(0,typeof recordLimit==="function"?recordLimit():5),"Late changes"))return;
    showToastMsg("Late changes saved in After. The current meeting is unchanged.");
    softRender();
  }catch(e){storageStatus("Late changes",false);}
}
function personFor(name){
  if(!name)return "";
  var found=crewByName(name);
  if(found.length===1)return found[0].id;
  if(found.length>1)return "";
  var member=memberRec(name);
  return member?.person||member?.id||"";
}
function stampParticipants(){
  for(var m of S.members.list){
    var people=crewByName(m.name);
    if(!m.person&&people.length===1)m.person=people[0].id;
  }
  for(var row of [...Object.values(S.rows).flat(),...S.ahRows,...S.gramRows,...S.speeches,...S.attend,...S.votes,...S.evals,...S.assigns]){
    for(var key of ["name","speaker","evaluator","voter","candidate"]){
      if(!row[key]||typeof row[key]!=="string"||row[key+"Id"]&&row[key+"Label"]===row[key])continue;
      var id=personFor(row[key]);
      if(id){row[key+"Id"]=id;row[key+"Label"]=row[key];}
      else if(row[key+"Label"]){delete row[key+"Label"];delete row[key+"Id"];}
    }
  }
  S.assignmentIds={};
  for(var r of Object.keys(S.people))if(S.people[r])S.assignmentIds[r]=[personFor(S.people[r])];
  for(var k of Object.keys(S.agenda.assign))S.assignmentIds[k]=asList(k).map(personFor);
}
