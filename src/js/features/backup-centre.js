/* A backup is one meeting. A device transfer adds the selected workspace's
   archives and histories, never credentials, local authority or unlocked keys. */
const meetingFiles=(function(){
  const limit=16*1024*1024;
  const isMap=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  const encoder=new TextEncoder();
  let writing=false, lastDigest, exportMid;
  function check(ok,message="This file is incomplete or incompatible."){if(!ok)throw new Error(message);}
  function parse(text){
    check(typeof text==="string"&&text.length<=limit);
    return JSON.parse(text,(k,v)=>{
      check(!["__proto__","constructor","prototype"].includes(k));
      return v;
    });
  }
  function notify(title,text){
    const d=welcomeDialog(title,'<p role="status"></p>',document.activeElement||document.body);
    d.querySelector("p").textContent=text;
    return d;
  }
  function fail(e){
    const msg=e instanceof SyntaxError?"This file is not valid JSON.":e.name==="QuotaExceededError"?"Not enough space. Export a backup or free device storage.":e.name==="Error"?e.message:"Could not read or save this file.";
    notify("Backup not completed",msg+" The current meeting was not replaced.");
  }
  async function hash(value){
    check(cryptoOK(),"Use HTTPS or the Android app to verify files.");
    return b64(await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify(value))));
  }
  function validState(s){
    check(isMap(s)&&isMap(s.meta)&&isMap(s.rows)&&typeof s.mid==="string"&&s.mid.length>0);
    check(!s.v||s.v===2,"Use a compatible app version to read this meeting.");
    check(["tt","rr","ps"].every(id=>Array.isArray(s.rows[id])));
    for(const path of COLLS){
      const list=path.reduce((obj,k)=>obj?.[k],s);
      if(list===undefined)continue;
      check(Array.isArray(list)&&list.every(r=>isMap(r)&&r.id));
      check(new Set(list.map(r=>String(r.id))).size===list.length,"Duplicate record IDs found. Check the source file.");
    }
    for(const k of ["agenda","members","people","pin","limits","run","vote"])if(k in s)check(isMap(s[k]));
    if(s.members)check(Array.isArray(s.members.list)&&s.members.list.every(m=>isMap(m)&&typeof m.name==="string"));
    if(s.agenda?.items)check(Array.isArray(s.agenda.items)&&s.agenda.items.every(isMap));
    const normalized=normalize(clone(s));
    for(const path of COLLS){
      const list=path.reduce((obj,k)=>obj?.[k],s);
      if(list)check(list.length===getColl(normalized,path).length,"Some entries cannot be read safely.");
    }
    return normalized;
  }
  function legacyTimer(data){
    const o=data.state;check(isMap(o)&&isMap(o.rows));
    const st=blank();
    st.meta.week=o.meta?.session||"";st.meta.date=o.meta?.date||todayISO();
    st.people.timer=o.meta?.timer||"";
    if(o.limits)Object.assign(st.limits,o.limits);
    for(const id of ["tt","ps","rr"])st.rows[id]=(o.rows[id]||[]).map((r,i)=>({...r,id:String(r.id||uid()),ord:i+1,u:1}));
    st.names=data.names||[];
    return st;
  }
  function validateHistory(h){
    check(isMap(h)&&Array.isArray(h.records)&&isMap(h.feedback)&&isMap(h.progress));
    for(const r of h.records){
      const a=parse(r.data);
      check(a.app==="speechcraft-meeting"&&a.version===2);
      validState(a.state);
    }
  }
  async function inspect(data,protectedFile=false){
    check(isMap(data));
    const timer=data.app==="speechcraft-timer";
    check(timer||data.app==="speechcraft-meeting");
    const verified=data.version===3;
    if(verified){
      const {sha256,...body}=data;
      check(sha256===await hash(body),"Integrity check failed. Get a new copy from the original device.");
    }else check([1,2,undefined].includes(data.version)&&!("sha256" in data),"Unsupported backup version.");
    if(data.history!==undefined){
      check(verified&&protectedFile,"Device transfers must be password protected.");
      validateHistory(data.history);
    }
    const state=validState(timer?legacyTimer(data):data.state);
    return {state,history:data.history,verified,savedAt:data.savedAt,fingerprint:await hash({state:data.state,history:data.history})};
  }
  function askPassword(create){
    return new Promise(resolve=>{
      const d=welcomeDialog(create?"Protect this file":"Unlock backup",
        '<form><label class="f">Password<input class="t" type="password" required autocomplete="off" id="filePass"></label>'+
        (create?'<label class="f">Confirm password<input class="t" type="password" required autocomplete="off" id="fileRepeat"></label><p>Use at least 12 characters. Keep this password safe. We cannot recover it.</p>':'')+
        '<p role="alert"></p><div class="dialogActions"><button type="button" class="btn" data-dismiss>Cancel</button><button type="submit" class="btn primary">'+(create?'Save protected file':'Unlock')+'</button></div></form>',document.activeElement||document.body);
      // Some WebKit password fields consume Escape before native dialog cancellation.
      d.addEventListener("keydown",event=>{
        if(event.key==="Escape"&&!event.isComposing){
          event.preventDefault();event.stopPropagation();d.close();
        }
      });
      const first=d.querySelector("#filePass");first.focus();
      d.querySelector("[data-dismiss]").onclick=()=>d.close();
      let value=null;
      d.querySelector("form").onsubmit=e=>{
        e.preventDefault();
        if(create&&(first.value.trim().length<12||first.value!==d.querySelector("#fileRepeat").value)){
          d.querySelector("[role=alert]").textContent="Enter the same password twice, with at least 12 characters.";return;
        }
        value=first.value;d.close();
      };
      d.addEventListener("close",()=>{d.querySelector("form").reset();resolve(value);},{once:true});
    });
  }
  async function decode(data){
    if(data?.app!=="speaking-club-protected")return inspect(data);
    check(data.version===1&&cryptoOK(),"This protected file needs a compatible app with secure storage support.");
    const salt=unb64(data.salt),iv=unb64(data.iv);
    check(salt.length===16&&iv.length===12);
    const password=await askPassword(false);if(!password)return null;
    let bytes;
    try{bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv},await pinKey(password,salt),unb64(data.payload));}
    catch(e){throw Error("Incorrect password or damaged file. Check the password or get a new copy.");}
    return inspect(parse(new TextDecoder().decode(bytes)),true);
  }
  function result(status){
    const messages={
      verified:["Backup verified","Android wrote the file and read it back successfully. Keep the file in a safe place."],
      cancelled:["Save cancelled","No backup was confirmed. Try again when you are ready."],
      failed:["Save failed","Could not confirm the written file. Keep the original meeting and try another location."],
      requested:["Download requested","Choose the downloaded JSON file to verify its contents before relying on it."]
    };
    if(!Object.prototype.hasOwnProperty.call(messages,status))return;
    if(status==="verified"&&exportMid)backupStamp={mid:exportMid,at:Date.now()};
    const [title,text]=messages[status];setSaved(title);
    const d=notify(title,text);
    if(status==="requested"||status==="verified"){
      const btn=document.createElement("button");btn.className="btn primary";btn.textContent="Verify a file";btn.id="verifyDownload";
      const digest=lastDigest;
      btn.onclick=()=>{d.close();pick(true,digest);};d.appendChild(btn);
    }
  }
  window.addEventListener("meeting-file-result",e=>{if(packagedPortal&&writing){writing=false;result(e.detail);}});
  async function send(protect=false,move=false,copy=null){
    if(writing)return;
    writing=true;
    let pending=false;
    try{
      const state=clone(copy?copy.state:S);
      validState(state);
      exportMid=copy?null:state.mid;
      const body={app:"speechcraft-meeting",version:3,savedAt:copy?.savedAt||new Date().toISOString(),state};
      if(move){
        check(protect&&!PRACTICE&&!pendingHistory.size&&!failedWrites.size,"Finish pending saves and leave practice before moving this workspace.");
        const read=(k,def)=>parse(localStorage.getItem(k)??def);
        body.history={records:read(RKEY,"[]"),feedback:read(FKEY,"{}"),progress:read(PKEY,"{}")};
        validateHistory(body.history);
      }
      let data={...body,sha256:await hash(body)};
      if(protect){
        const password=await askPassword(true);if(!password)return;
        const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
        const payload=await crypto.subtle.encrypt({name:"AES-GCM",iv},await pinKey(password,salt),encoder.encode(JSON.stringify(data)));
        data={app:"speaking-club-protected",version:1,salt:b64(salt),iv:b64(iv),payload:b64(payload)};
      }
      const text=JSON.stringify(data);
      lastDigest=await hash(data);
      check(encoder.encode(text).length<=limit,"This workspace is too large. Save the current meeting separately.");
      const name=(move?"Workspace-transfer-":protect?"Protected-meeting-":"Meeting-record-")+todayISO()+"-"+uid()+".json";
      if(packagedPortal){
        pending=prompt("portal:backup:"+name,text)==="pending";
        check(pending,"The file picker is unavailable. Finish any other save and try again.");
      }else{
        const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/json"}));a.download=name;
        document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);result("requested");
      }
    }catch(e){fail(e);}finally{if(!pending)writing=false;}
  }
  function openWorkspace(id){
    if(NET.room||anyRunning()||failedWrites.size||pendingHistory.size){
      notify("Copy saved separately","Stay in the current meeting. Open the copy later from My meetings after disconnecting and finishing pending work.");return;
    }
    const url=new URL(location.href);url.hash="";url.search="";url.searchParams.set("as",id);location.assign(url.href);
  }
  // One receipt per pending Android import. No names, file bytes or meeting content.
  const pendingImports=new Map();
  function receipts(change){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("scc-import-check",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("pending",{keyPath:"id"});
      req.onerror=req.onblocked=()=>reject(new Error("Import check unavailable."));
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction("pending","readwrite",{durability:"strict"});
          const result=change(tx.objectStore("pending"));
          tx.oncomplete=()=>resolve(result.result);
          tx.onabort=()=>reject(tx.error);
        }catch(e){reject(e);}finally{db.close();}
      };
    });
  }
  function showImportWarning(){
    const el=document.getElementById("restoreWarning");
    if(el)el.hidden=!pendingImports.size;
  }
  async function reviewReceipts(){
    const rows=await receipts(s=>s.getAll());
    for(const row of rows){
      const match=clubList().some(c=>c.id===row.id&&c.importHash===row.hash);
      if(match&&row.keys.every(k=>lsGet(k)!==null)){
        await receipts(s=>s.delete(row.id));
      }else pendingImports.set(row.id,row);
    }
    showImportWarning();
  }
  const importReady=packagedPortal?reviewReceipts().then(()=>true,()=>false):Promise.resolve(true);
  async function saveSeparate(item){
    const {state,history}=item;
    const fingerprint=item.fingerprint;
    const available=await importReady;
    async function store(){
      const old=localStorage.getItem(clubIndexKey),list=parse(old??"[]");
      check(Array.isArray(list)&&list.every(c=>isMap(c)&&/^club[a-z0-9]+$/.test(c.id)),"The workspace list needs recovery first.");
      const prior=list.find(c=>c.importHash===fingerprint&&localStorage.getItem("speechcraftMeeting.v2."+c.id)!==null);
      const retry=[...pendingImports.values()].find(r=>r.hash===fingerprint);
      if(prior&&!retry)return {...prior,existing:true};
      check(!retry||(!prior&&!list.some(c=>c.id===retry.id)),"A previous restore is incomplete. Keep the original file and contact support before retrying.");
      const id=retry?retry.id:"club"+uid(),suffix="."+id;
      const entry={id,name:("Copy · "+(state.agenda.title||state.meta.week||"Meeting")+" · "+state.meta.date).slice(0,80),importHash:fingerprint};
      check(!list.some(c=>c.id===id)&&!Object.keys(localStorage).some(k=>k.endsWith(suffix)));
      const values=[["speechcraftMeeting.v2",state]];
      if(history)values.push(["speechcraftRecords",history.records],["speechcraftFeedback",history.feedback],["speechcraftProgress",history.progress]);
      let logged=false;
      if(packagedPortal&&available){
        try{
          await receipts(s=>s.put({id,hash:fingerprint,keys:values.map(([prefix])=>prefix+suffix)}));
          logged=true;
        }catch(e){ /* Retain the manual restore path when IndexedDB is unavailable. */ }
      }
      const written=[];
      try{
        check(localStorage.getItem(clubIndexKey)===old&&!Object.keys(localStorage).some(k=>k.endsWith(suffix)),"Workspaces changed. Please try again.");
        for(const [prefix,value] of values){
          const key=prefix+suffix,raw=JSON.stringify(value);
          localStorage.setItem(key,raw);written.push([key,raw]);
          check(localStorage.getItem(key)===raw,"Could not verify the saved workspace.");
        }
        check(localStorage.getItem(clubIndexKey)===old,"Workspaces changed. Please try again.");
        const index=JSON.stringify(list.concat(entry));
        localStorage.setItem(clubIndexKey,index);
        check(localStorage.getItem(clubIndexKey)===index,"Could not verify the workspace list.");
        pendingImports.delete(id);showImportWarning();
        return {...entry,logged};
      }catch(e){
        for(const [key,raw] of written)if(localStorage.getItem(key)===raw)localStorage.removeItem(key);
        if(logged&&!retry)await receipts(s=>s.delete(id)).catch(()=>{});
        throw e;
      }
    }
    const c=navigator.locks?await navigator.locks.request("speaking-club-import",store):await store();
    const d=packagedPortal&&!c.existing?
      notify("Copy added to My meetings",c.name+". Keep your backup until you reopen the app and check My meetings. "+(c.logged?"The app will check for the copy on restart.":"Automatic checking is unavailable.")):
      notify(c.existing?"Already imported":"Copy saved and verified",c.name+". Find it under My meetings. "+(c.existing?"Your existing copy was kept.":"The original workspace is unchanged."));
    const btn=document.createElement("button");btn.className="btn primary";btn.id="openImported";btn.textContent="Open separate copy";
    btn.onclick=()=>{d.close();openWorkspace(c.id);};d.appendChild(btn);
  }
  async function review(data,only=false,matched=false){
    try{
      const item=await decode(data);if(!item)return;
      const {state:s,history:h,verified}=item;
      const summary=(s.agenda.title||s.meta.week||"Meeting")+" · "+s.meta.date+"\n"+
        s.members.list.length+" members · "+s.speeches.length+" speeches · "+s.votes.length+" ballots\n"+
        SESSIONS.reduce((n,k)=>n+s.rows[k.id].length,0)+" timer entries · "+s.topics.length+" topics"+
        (h?"\n"+h.records.length+" saved copies, feedback history and progress":"")+
        (s.pin.hash?"\nCoordinator PIN retained.":"")+
        (SESSIONS.some(k=>s.rows[k.id].some(r=>rowState(r)==="running"))?"\nContains a running timer. Check its time before using the copy.":"");
      const title=verified?"Integrity verified":"Older file · no checksum";
      const message=summary+"\n\n"+(verified?"File integrity checked. Import only from a trusted source.":"This file has no integrity check. Use only if you trust its source.");
      if(only){
        if(matched&&verified&&s.mid===S.mid)backupStamp={mid:s.mid,at:Date.now()};
        notify(title,message);return;
      }
      if(await askAction("Save separate copy",message+"\n\nA new, disconnected workspace will be saved on this device. No live meeting will change.",{title}))await saveSeparate(item);
    }catch(e){fail(e);}
  }
  const file=document.getElementById("restoreFile");
  function pick(only,digest=""){file.dataset.digest=digest;file.value="";file.dataset.check=only?"yes":"no";file.click();}
  file.addEventListener("change",async()=>{
    const f=file.files?.[0],only=file.dataset.check==="yes";
    file.dataset.check="no";if(!f)return;
    try{check(f.size>0&&f.size<=limit,"Choose a JSON file up to 16 MB.");const data=parse(await f.text());
      check(!file.dataset.digest||file.dataset.digest===await hash(data),"Choose the file you just saved. This file differs.");
      await review(data,only,!!file.dataset.digest);}
    catch(e){fail(e);}
  });
  function centre(trigger){
    const d=welcomeDialog("Privacy &amp; backups",'<div class="fileCentre">'+
      '<p>Keep a copy before switching devices. Files stay under your control.</p>'+
      '<h3>Meeting record</h3><p>Contains the shared roster, agenda, timing, ballots and protected feedback. Anyone with a plain file can read shared information.</p>'+
      '<button class="btn primary" id="protectedBackup">Save with a password</button><button class="btn" id="plainBackup">Save plain JSON</button>'+
      '<button class="btn" id="checkBackup">Verify a file</button><button class="btn" id="safeRestore">Preview and restore</button>'+
      '<h3>Move to another device</h3><p>1. Save a protected transfer for this workspace, including automatic copies, feedback history and progress.</p>'+
      '<p>2. Move it privately. On the new device choose Preview and restore. Enter your file password and check the record counts.</p>'+
      '<p>3. Open the separate copy. Check the meeting and unlock feedback with your existing PIN before removing anything from the old device.</p>'+
      '<small>Connection keys, unlocked private keys, role permissions, personal drafts and device settings stay here. Move each workspace separately.</small>'+
      '<button class="btn" id="transferWorkspace">Create protected transfer</button>'+
      '<details><summary>Privacy and sharing</summary><p>Speaking Club Companion by Fernando Family Labs stores meeting and personal records on this device. It does not require an account. Meeting participants receive copies of shared records, including names, timing and ballot choices. Voting is not anonymous.</p>'+
      '<p>Local meetings use Wi-Fi. Online and hybrid invitations use public signalling services and peer connections that can expose network addresses. Only join trusted groups. Sharing files or posting issues can disclose information outside your meeting.</p>'+
      '<p>Camera access is optional for scanning a meeting QR code. You can enter a code instead. Microphone access is not required.</p>'+
      '<p>Records remain until removed, reset or cleared by your device. Removing a local copy cannot remove files, other devices’ copies or exported reports. For help, email support@fernandofamily.com without including private information. For privacy or deletion questions, email privacy@fernandofamily.com.</p><p><a href="https://npfernando.github.io/toastmasters-speechcraft/privacy.html" rel="noopener" target="_blank">Privacy policy</a></p></details>'+
      '<details><summary>Storage on this device</summary><p>Automatic copies rotate. Changing the limit affects future saves. Export older records first.</p>'+
      '<label class="f">Maximum automatic copies<select class="t" id="copyLimit">'+[3,5,10,20].map(n=>'<option>'+n+'</option>').join("")+'</select></label>'+
      '<button class="btn" id="manageCopies">Review saved copies</button><button class="btn" id="forgetPersonal">Clear personal history here</button></details></div>',trigger);
    const use=(id,fn)=>d.querySelector("#"+id).onclick=()=>{d.close();fn();};
    use("protectedBackup",()=>send(true));use("plainBackup",()=>send());use("transferWorkspace",()=>send(true,true));
    use("checkBackup",()=>pick(true));use("safeRestore",()=>pick(false));
    const cap=d.querySelector("#copyLimit");cap.value=String(recordLimit());
    cap.onchange=async()=>{
      const n=Number(cap.value);
      if(n<recLoad().length&&!await askAction("Change limit","Future saves will rotate out older copies. Export any you still need first.")){cap.value=String(recordLimit());return;}
      L.recordLimit=n;saveL();
    };
    use("manageCopies",()=>manage(trigger));
    use("forgetPersonal",async()=>{
      if(!await askAction("Clear histories","Remove this workspace’s feedback and progress histories from this device? The shared meeting, PIN, saved copies and other workspaces stay intact."))return;
      try{
        check(!pendingHistory.size,"Wait for pending saves before clearing histories.");
        localStorage.removeItem(FKEY);localStorage.removeItem(PKEY);
        notify("Histories cleared","Current meeting data can appear again when you view or save a report.");
      }catch(e){fail(e);}
    });
  }
  function manage(trigger){
    const items=recLoad();
    const d=welcomeDialog("Saved copies",'<div class="fileCentre"><p>'+items.length+' saved here. The active meeting is separate.</p></div>',trigger);
    for(const r of items){
      const box=document.createElement("section");box.innerHTML='<p></p><button class="btn">Review</button> <button class="btn">Remove</button>';
      box.querySelector("p").textContent=r.label+" · "+r.why+" · "+new Date(r.at).toLocaleString();
      box.children[1].onclick=()=>{d.close();try{review(parse(r.data));}catch(e){fail(e);}};
      box.children[2].onclick=async()=>{
        if(!await askAction("Remove this copy","Remove only this automatic copy from this device? This cannot be undone."))return;
        try{
          const list=recLoad(),i=list.findIndex(x=>x.at===r.at&&x.data===r.data);
          check(i>=0&&!pendingHistory.has(RKEY),"Copies changed. Reopen the list.");
          list.splice(i,1);check(saveHistory(RKEY,list,"Saved copies"),"Could not save the updated list.");
          d.close();manage(trigger);
        }catch(e){fail(e);}
      };
      d.firstElementChild.nextElementSibling.appendChild(box);
    }
  }
  document.getElementById("privacyBtn").onclick=e=>centre(e.currentTarget);
  document.getElementById("backupBtn").onclick=()=>send();
  document.getElementById("restoreBtn").onclick=()=>pick(false);
  async function progressState(text){
    const data=parse(text);
    check(["speechcraft-meeting","speaking-club-protected"].includes(data?.app));
    const item=await decode(data);
    return item?.state;
  }
  return {progressState,needsImportCheck:()=>pendingImports.size>0,review,centre,inspect:data=>inspect(parse(JSON.stringify(data))),send};
})();
function restoreData(data){return meetingFiles.review(data);}
function recordLimit(){return [3,5,10,20].includes(L.recordLimit)?L.recordLimit:5;}
