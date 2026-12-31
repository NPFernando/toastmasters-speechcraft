/* Optional agenda fields use the same per-field merge clock as the meeting title. */
var packagedPortal=typeof location!=="undefined" && location.hostname==="appassets.androidplatform.net";
var clubIndexKey="speechcraft.clubs.v1";
function clubLogo(){
  var data=S.agenda.clubLogo;
  return typeof data==="string" && data.length<32000 && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(data) ? data : "";
}
// Absence of a type is valid in existing records. Never write defaults on load.
var meetingTypes={club:"Speaking club meeting",speechcraft:"Speaking course session",workshop:"Workshop"};
function meetingKind(){
  var key=S.agenda.meetingType;
  if(key==="general")return "";
  return Object.prototype.hasOwnProperty.call(meetingTypes,key)?key:(S.meta.week?"speechcraft":"");
}
function meetingWeek(){
  var kind=meetingKind();
  return !kind||kind==="speechcraft"?S.meta.week:"";
}
function meetingLabel(){ return meetingTypes[meetingKind()]||"Meeting"; }
function typePicker(attr){
  return '<label class="f">Meeting type<select class="t" '+attr+'>'+
    '<option value="general">General meeting</option>'+Object.keys(meetingTypes).map(function(key){
      return '<option value="'+key+'"'+(meetingKind()===key?' selected':'')+'>'+meetingTypes[key]+'</option>';
    }).join("")+'</select></label>';
}
function refreshClub(){
  var kind=meetingKind(), week=document.getElementById("mWeek");
  document.getElementById("weekLabel").textContent=kind==="speechcraft"?"Course session":"Session or week (optional)";
  week.parentElement.hidden=!!kind && kind!=="speechcraft";
  KINDS.sc.n=kind==="speechcraft"?"Learner":"Participant";
  KINDS.sc.p=kind==="speechcraft"?"Learners":"Participants";

  GROUP=String(S.agenda.clubName||"").trim()||meetingLabel();
  var logo=clubLogo(), box=document.querySelector(".logo.co");
  if(box){
    box.hidden=!logo;
    var img=box.querySelector("img");
    if(logo && img.getAttribute("src")!==logo) img.src=logo;
    if(!logo) img.removeAttribute("src");
  }
  document.getElementById("clubCaption").textContent=S.agenda.clubName||"Fernando Family Labs";
  document.getElementById("clubGroup").textContent=GROUP;
}
function clubSetup(){
  var a=S.agenda;
  function field(key,label,max){
    return '<label class="f">'+label+'<input class="t" data-ag="'+key+'" maxlength="'+(max||80)+'" value="'+esc(String(a[key]||""))+'"></label>';
  }
  return '<details class="clubSetup"><summary>Meeting type, format &amp; group</summary>'+
    '<p class="saved">Optional. Everyone in this meeting can see these details.</p><div class="meta">'+
    typePicker('data-ag="meetingType"')+field("clubName","Club, group or organisation")+field("clubNumber","Club number",24)+
    field("district","District",30)+field("division","Division",30)+field("area","Area",30)+
    field("country","Country")+field("language","Meeting language")+
    field("timeZone","Time zone")+
    '<label class="f">Format<select class="t" data-ag="format">'+["In person","Online","Hybrid"].map(function(f){
      return "<option"+(a.format===f?" selected":"")+">"+f+"</option>";
    }).join("")+'</select></label>'+field("onlineLink","Video call URL (Teams, Zoom or similar)",512)+
    '</div><label class="f">Group logo (PNG or JPEG)<input class="t" type="file" accept="image/png,image/jpeg" id="clubUpload"><small>Only upload a logo you may share with participants, display and print. No advertising.</small></label>'+
    (clubLogo()?'<button class="linkbtn" id="clubRemove">Remove logo</button>':'')+'</details>';
}
function clubAccess(){
  var a=S.agenda, url=String(a.onlineLink||""), format=a.format||(url?"Online":"In person");
  if(!a.format&&!url) return "";
  var link="";
  try{ if(new URL(url).protocol==="https:" && format!=="In person")
    link=' · <a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Join video call</a>'; }catch(e){}
  return '<p class="saved">'+esc(format)+(a.timeZone?" · "+esc(a.timeZone):"")+link+'</p>';
}
function putClubLogo(data){
  var old=S.agenda.clubLogo;
  S.agenda.clubLogo=data;
  if(failedWrites.has(KEY)||!lsSet(KEY,JSON.stringify(S))){
    S.agenda.clubLogo=old;
    alert("Storage full. The logo was not changed."); return;
  }
  tick(S.agenda); commit();
  var panel=document.querySelector(".clubSetup"); if(panel) panel.open=true;
}
document.addEventListener("change",async function(e){
  if(e.target.id!=="clubUpload"||!coordUnlocked()) return;
  var file=e.target.files[0], meeting=S.mid;
  if(!file) return;
  try{
    if(!/^image\/(png|jpeg)$/.test(file.type)||file.size>5242880) throw Error();
    var image=await createImageBitmap(file), canvas=document.createElement("canvas"), data;
    for(var size=160;size>=40;size=Math.floor(size/2)){
      var scale=Math.min(1,size/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
      data=canvas.toDataURL("image/png");
      if(data.length<32000) break;
    }
    image.close();
    if(data.length>=32000) throw Error();
    if(meeting===S.mid&&coordUnlocked()) putClubLogo(data);
  }catch(err){ alert("Choose a valid PNG or JPEG up to 5 MB."); }
});
function clubList(){
  try{ return JSON.parse(lsGet(clubIndexKey)||"[]").filter(function(c){return /^club[a-z0-9]+$/.test(c.id);}); }
  catch(e){ return []; }
}
function clubChooser(){
  if(NS===".practice") return "";
  var list=[{id:"",name:"Original workspace"}].concat(clubList());
  return (packagedPortal?'<p role="status" id="restoreWarning" '+(meetingFiles.needsImportCheck()?'':'hidden')+'>A restored copy could not be found or is incomplete. Keep your backup. Check My meetings before restoring the file again.</p>':'')+
    '<details class="clubSetup entryGroup"><summary>'+welcomeIcon("book")+'<span>My meetings<small>Switch groups or find saved records</small></span>'+welcomeIcon("right")+'</summary><p class="saved">Each group keeps its own meetings on this device. Switch groups before joining. Use Coordinator → After for saved copies.</p>'+
    list.map(function(c){
      return '<button class="btn" data-club-open="'+c.id+'" '+(NS.slice(1)===c.id?"disabled":"")+'>'+esc(c.name)+(NS.slice(1)===c.id?" · current":"")+'</button>';
    }).join(" ")+' <button class="linkbtn" id="clubAdd">+ New group workspace</button></details>';
}
document.addEventListener("click",async function(e){
  if(e.target.id==="clubRemove"&&coordUnlocked()) putClubLogo("");
  var id=e.target.dataset.clubOpen;
  if(e.target.id==="clubAdd"){
    var name=(prompt("Name this club workspace on this device")||"").trim().slice(0,80);
    if(!name) return;
    id="club"+Date.now().toString(36);
    if(!lsSet(clubIndexKey,JSON.stringify(clubList().concat({id:id,name:name})))){
      alert("Not enough storage to add a workspace."); return;
    }
  }
  if(id===undefined||!e.target.closest("#wbox")) return;
  if(NET.room&&!await askAction("Switch workspace","Leave this connection and switch workspaces? Your meeting stays on this device.")) return;
  var url=new URL(location.href); url.hash="";
  if(id) url.searchParams.set("as",id); else url.searchParams.delete("as");
  location.assign(url.href);
});
if(packagedPortal){
  window.print=function(){ prompt("portal:print",""); };
  var nativeClick=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    if(!this.download||!this.href.startsWith("blob:")) return nativeClick.call(this);
    var name=this.download;
    fetch(this.href).then(function(r){return r.text();}).then(function(text){
      prompt("portal:save:"+name,text);
    }).catch(function(){alert("Could not prepare the download.");});
  };
}

// Android WebView can acknowledge a localStorage write before restart durability.
// Keep one scoped session choice, never a second meeting or participant history.
function sessionStore(change){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("scc-session-choice",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("choices");
    request.onerror=request.onblocked=()=>reject(Error("Session check unavailable"));
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction("choices","readwrite",{durability:"strict"});
        const result=change(tx.objectStore("choices"));
        tx.oncomplete=()=>resolve(result.result);
        tx.onabort=()=>reject(tx.error);
      }catch(e){reject(e);}finally{db.close();}
    };
  });
}
function saveSessionChoice(previous){
  if(!packagedPortal||PRACTICE||resetting)return;
  const record={mid:S.mid,week:S.meta.week,u:S.meta.u,previous};
  sessionStore(store=>{
    const read=store.get(KEY);
    read.onsuccess=()=>{
      const prior=read.result;
      if(prior?.mid===record.mid&&prior.u===previous)record.previous=prior.previous;
      if(prior?.mid!==record.mid||prior.u<record.u)store.put(record,KEY);
    };
    return read;
  }).catch(()=>showToastMsg("Extra session check unavailable. Keep a backup before closing."));
}
async function recoverSessionChoice(){
  if(!packagedPortal||PRACTICE)return;
  const mid=S.mid,stamp=S.meta.u||0;
  try{
    const item=await sessionStore(store=>store.get(KEY));
    if(!item||resetting||mid!==S.mid||stamp!==(S.meta.u||0)||item.mid!==mid||
       item.previous>stamp||!Number.isSafeInteger(item.u)||item.u<=stamp||
       !Array.from(document.getElementById("mWeek").options).some(o=>o.value===item.week))return;
    S.meta.week=item.week;S.meta.u=item.u;
    save();NET.push();renderAll();
    showToastMsg("Recovered the last session selection on this device.");
  }catch{ /* Normal meeting storage remains authoritative when unavailable. */ }
}
