/* Local progress summarises meeting records without changing the original files. */
var PKEY="speechcraftProgress"+NS;
function progLoad(){ if(pendingHistory?.has(PKEY))return pendingHistory.get(PKEY).data; try{ return JSON.parse(lsGet(PKEY)||"{}")||{}; }catch(e){ return {}; } }
function progSave(p){ return saveHistory(PKEY,p,"Progress history"); }
var PROG_ROLES=[["keynote","Educational presenter"],["president","President"],["saa","Sergeant at Arms"],["tmod","Meeting host"],["ge","General Evaluator"],["timer","Timer"],["ah","Filler counter"],["gram","Grammarian"],["ttm","Impromptu host"],["rrm","Round Robin Master"]];
var PROG_TRY=["tmod","ge","timer","ah","gram","ttm","speaker","evaluator"];
var PROG_TRY_N={keynote:"Educational presenter",tmod:"Meeting host",ge:"General Evaluator",timer:"Timer",ah:"Filler counter",gram:"Grammarian",ttm:"Impromptu host",speaker:"Prepared speech",evaluator:"Evaluator"};
/* summarise one meeting (uses the normal helpers by briefly swapping in that meeting's data) */
function summarise(st){
  var keep=S, out=null;
  try{
    S=normalize(clone(st)); var t=now();
    var o={mid:S.mid,previousMid:S.previousMid||"",kind:meetingKind(),date:S.meta.date||"",week:meetingWeek()||"",no:S.agenda.no||"",roles:Object.create(null),speeches:[],tt:[],evals:[],ah:Object.create(null),wotd:Object.create(null),awards:[],present:[]};
    var addRole=function(n,k){ if(!n) return; var key=String(n).trim(); (o.roles[key]=o.roles[key]||[]).push(k); };
    PROG_ROLES.forEach(function(r){ asList(r[0]).forEach(function(n){ addRole(n,r[0]); }); });
    S.rows.ps.forEach(function(r,i){ if(rowState(r)!=="done") return;
      var n=baseName(displayName(r,i));
      if(r.presentationItemId||/^keynote:/.test(r.ak||"")){addRole(n,"keynote");return;}
      var st2=status("ps",r,t); o.speeches.push({name:n,person:r.nameId||speechOwner(n),title:speechTitle(n,r.nameId),sec:elapsed(r,t),ok:!!st2.ok}); addRole(n,"speaker"); });
    asList("speakers").forEach(function(n){ if(!o.speeches.some(function(x){return nkey(x.name)===nkey(n);})) addRole(n,"speaker"); });
    S.rows.tt.forEach(function(r,i){ if(rowState(r)!=="done") return; o.tt.push({name:baseName(displayName(r,i)),sec:elapsed(r,t),ok:!!status("tt",r,t).ok}); });
    var evs=uniq(asList("sevals").concat(asList("ttevals"),S.assigns.map(function(a){return a.evaluator;}))); evs.forEach(function(n){ addRole(n,"evaluator"); o.evals.push(n); });
    S.ahRows.forEach(function(r){ o.ah[r.name]=(o.ah[r.name]||0)+ahTotal(r); });
    S.gramRows.forEach(function(r){ if(r.w) o.wotd[r.name]=(o.wotd[r.name]||0)+r.w; });
    if(S.vote.state==="shown") VCATS.forEach(function(c){ tally(c.k).winners.forEach(function(w){ o.awards.push({cat:c.n,name:w.name}); }); });
    o.present=uniq(S.attend.filter(function(a){return a.mid===S.mid&&a.present;}).map(function(a){return a.name;}));
    Object.keys(o.roles).forEach(function(n){ o.roles[n]=uniq(o.roles[n]); });
    o.identities=Object.fromEntries([...S.members.list,...crewPeople()].map(m=>[nkey(m.name),personFor(m.name)]));
    o.submitted=S.evals.filter(e=>e.done&&e.state!=="queued"&&e.state!=="writing").length;
    out=o;
  }catch(e){ out=null; }
  S=keep; return out;
}
function progMeetings(){
  var p=Object.assign(Object.create(null),progLoad()), cur=summarise(S); if(cur&&(cur.present.length||cur.tt.length||cur.speeches.length||Object.keys(cur.roles).length)) p[cur.mid]=Object.assign(cur,{current:true});
  return Object.keys(p).map(function(k){return p[k];}).sort(function(a,b){ return (a.date||"").localeCompare(b.date||"") || (a.week||"").localeCompare(b.week||""); });
}
function progPeople(ms){
  var ids=null, ppl=Object.create(null), get=function(n,owner){
    var label=nkey(n); if(!label)return null;
    var id=owner||ids?.[label]||personFor(n), k=id?"id:"+id:"legacy:"+label; return ppl[k]=ppl[k]||{name:String(n).trim(),weeks:{},roles:{},speeches:[],tt:0,awards:[],fillers:0,wotd:0}; };
  memberNames().forEach(n=>get(n));
  ms.forEach(function(m,i){
    ids=m.identities;
    var wk=i;
    m.present.forEach(function(n){ var p=get(n); if(p) p.weeks[wk]=p.weeks[wk]||[]; });
    Object.keys(m.roles).forEach(function(n){ var p=get(n); if(!p) return; p.weeks[wk]=(p.weeks[wk]||[]).concat(m.roles[n]); m.roles[n].forEach(function(r){ p.roles[r]=(p.roles[r]||0)+1; }); });
    m.speeches.forEach(function(s){ var p=get(s.name,s.person); if(p) p.speeches.push({w:progressSessionLabel(m)||m.date,title:s.title,sec:s.sec,ok:s.ok}); });
    m.tt.forEach(function(s){ var p=get(s.name); if(p){ p.tt++; p.weeks[wk]=p.weeks[wk]||[]; } });
    m.awards.forEach(function(a){ var p=get(a.name); if(p) p.awards.push(a.cat.replace(/^Best /,"")+" ("+(progressSessionLabel(m)||m.date)+")"); });
    Object.keys(m.ah).forEach(function(n){ var p=get(n); if(p) p.fillers+=m.ah[n]; });
    Object.keys(m.wotd).forEach(function(n){ var p=get(n); if(p) p.wotd+=m.wotd[n]; });
  });
  return Object.keys(ppl).map(function(k){return ppl[k];}).filter(function(p){ return L.progAll || memberKind(p.name)==="sc" || (meetingKind()==="club"&&memberKind(p.name)==="tm"); }).sort(function(a,b){return a.name.localeCompare(b.name);});
}
var ROLE_ICON={keynote:"\u2b50",president:"🔔",saa:"🛎",tmod:"🎩",ge:"🧭",timer:"⏱",ah:"🔢",gram:"📝",ttm:"🎤",rrm:"🔁",speaker:"🎙",evaluator:"🗣"};
function progressSessionLabel(m){
  return (m.week||"").replace(/^Week (\d+).*$/,"W$1").replace(/^Session (\d+) of \d+$/,"S$1");
}
function progTableHTML(ms,ppl,print){
  var h='<table class="prog"><thead><tr><th>Name</th>'+ms.map(function(m,i){ return '<th class="c" title="'+esc(m.date)+'">'+esc(progressSessionLabel(m)||("#"+(i+1)))+'</th>'; }).join("")+'<th>Prepared speeches</th><th class="c">Impromptu</th><th>Awards</th>'+(print?'':'<th>Still to try</th>')+'</tr></thead><tbody>';
  ppl.forEach(function(p){
    var todo=PROG_TRY.filter(function(r){ return r==="speaker"?!p.speeches.length:!p.roles[r]; });
    h+='<tr><td><b>'+esc(p.name)+'</b>'+kindBadge(p.name)+'<div class="saved">'+Object.keys(p.weeks).length+' of '+ms.length+' meetings</div></td>'+
      ms.map(function(m,i){ var w=p.weeks[i]; return '<td class="c pw">'+(w?(w.length?uniq(w).map(function(r){return '<span title="'+esc(PROG_TRY_N[r]||r)+'">'+(ROLE_ICON[r]||"•")+'</span>';}).join(""):'✓'):'<span class="muted">·</span>')+'</td>'; }).join("")+
      '<td>'+(p.speeches.length?p.speeches.map(function(s){ return esc(s.w)+(s.title?' “'+esc(s.title)+'”':'')+' '+fmt(s.sec)+(s.ok?' ✓':' ✗'); }).join('<br>'):'<span class="muted">—</span>')+'</td>'+
      '<td class="c">'+(p.tt||'<span class="muted">—</span>')+'</td><td>'+(p.awards.length?'🏆 '+esc(p.awards.join(", ")):'<span class="muted">—</span>')+'</td>'+
      (print?'':'<td class="saved">'+(todo.length?esc(todo.map(function(r){return PROG_TRY_N[r];}).join(", ")):'✓ tried them all')+'</td>')+'</tr>';
  });
  return h+'</tbody></table>';
}
function progressHTML(){
  var ms=progMeetings(), ppl=progPeople(ms);
  var h='<details class="card" id="progCard" style="margin-top:12px"'+(L.progOpen?' open':'')+'><summary><h2 class="sec" style="margin:0;display:inline-flex">📈 Member progress <span class="cnt">'+ms.length+' meeting'+(ms.length===1?'':'s')+'</span></h2></summary>';
  if(meetingKind()==="speechcraft"){
    const current=ms.find(m=>m.current)||summarise(S);
    if(current)h+=courseRecap(current);
  }
  h+='<div class="note" style="margin-top:8px">Add a plain or password-protected record for each session. Only the meeting summary is saved here. To replace one, remove it first. Roles show assignments. Prepared speeches count completed timer entries only. This device keeps the progress history. For course credit, the coordinator verifies delivery separately.</div>';
  h+='<div class="row" style="margin:8px 0"><button class="btn primary" id="progAdd">⤒ Add meeting records</button><input type="file" id="progFile" accept=".json,application/json" multiple hidden>'+(ms.length?'<button class="btn" id="progPrint">📄 Print progress</button>':'')+'<label class="tgl"><input type="checkbox" id="progAll"'+(L.progAll?' checked':'')+'> <span>'+(meetingKind()==="club"?"Include guests":"Include club members &amp; guests")+'</span></label></div>';
  if(ms.length) h+='<div class="chips">'+ms.map(function(m){ return '<span class="chip word">'+esc(m.week||"Meeting")+' · '+esc(m.date)+(m.current?' <i>(this meeting)</i>':'<button data-progdel="'+esc(m.mid)+'" title="Remove this record">✕</button>')+'</span>'; }).join("")+'</div>';
  if(ms.length && ppl.length) h+='<div class="progwrap">'+progTableHTML(ms,ppl,false)+'</div><div class="saved" style="margin-top:6px">'+Object.keys(ROLE_ICON).map(function(k){return ROLE_ICON[k]+' '+(PROG_TRY_N[k]||{president:"President",saa:"Sergeant at Arms",rrm:"Round Robin Master"}[k]);}).join(" · ")+' · ✓ attended</div>';
  return h+'</details>';
}
function progPrint(){
  var ms=progMeetings(), ppl=progPeople(ms), tm=document.querySelector(".logo img").src;
  document.getElementById("report").innerHTML='<div class="rlogos"><img src="'+tm+'" alt="Speaking Club Companion"><img src="'+clubLogo()+'" alt="Club logo"></div><h2>Member progress</h2><div class="sub">'+esc(GROUP)+' · '+ms.length+' meetings</div>'+progTableHTML(ms,ppl,true);
  document.getElementById("repPick").innerHTML='<b style="font-size:14px">Member progress</b>';
  var w=document.getElementById("reportWrap"); w.dataset.kind="progress"; w.classList.add("on");
}
(function(){
  var V=document.getElementById("view");
  V.addEventListener("click",function(e){
    var t=e.target, b;
    if(L.role!=="coord"||!coordUnlocked()) return;
    if(t.closest("#progCard > summary")){ L.progOpen=!document.getElementById("progCard").open; saveL(); return; }
    if(t.closest("#progAdd")){ var f=document.getElementById("progFile"); f.value=""; f.click(); return; }
    if(t.closest("#progPrint")){ progPrint(); return; }
    if((b=t.closest("[data-progdel]"))){ var p=progLoad(), pk=b.dataset.progdel, psnap=clone(p[pk]); delete p[pk]; progSave(p); renderAll(); offerUndo("Removed from progress",function(){ var p2=progLoad(); p2[pk]=psnap; progSave(p2); }); return; }
  });
  V.addEventListener("change",function(e){
    if(e.target.id==="progAll"){ L.progAll=e.target.checked; saveL(); renderAll(); return; }
    if(e.target.id!=="progFile") return; var files=Array.prototype.slice.call(e.target.files||[]); if(!files.length) return;
    // Check in selection order. Re-read storage after asynchronous checks
    // so a stale batch cannot replace another import or the live meeting.
    const origin=PKEY, meeting=S.mid, input=e.target;
    input.disabled=true;
    (async()=>{
      const batch=[];
      let bad=0,added=0,skipped=0;
      for(const file of files){
        try{
          if(file.size>16*1024*1024)throw Error("File too large");
          const state=await meetingFiles.progressState(await file.text());
          if(!state){skipped++;continue;}
          const sm=summarise(state);
          if(!sm||typeof sm.mid!=="string"||!sm.mid)throw Error("Invalid meeting");
          batch.push(sm);
        }catch{bad++;}
      }
      if(origin!==PKEY||meeting!==S.mid||L.role!=="coord"||!coordUnlocked())return;
      if(!batch.length){showToastMsg(bad?"Could not read the file. Check the record and password.":"Import cancelled.");return;}
      let stored;
      try{
        stored=pendingHistory.has(PKEY)?pendingHistory.get(PKEY).data:JSON.parse(localStorage.getItem(PKEY)??"{}");
        if(!stored||typeof stored!=="object"||Array.isArray(stored))throw Error();
      }catch{showToastMsg("Cannot read existing progress. Import stopped to protect your records.");return;}
      const records=Object.assign(Object.create(null),stored);
      for(const sm of batch){
        if(Object.prototype.hasOwnProperty.call(records,sm.mid)){skipped++;continue;}
        records[sm.mid]=sm;added++;
      }
      if(added&&!progSave(records))return;
      L.progOpen=true;saveL();renderAll();
      showToastMsg("Added "+added+" records. "+skipped+" skipped. "+bad+" unreadable.");
    })().catch(()=>showToastMsg("Could not finish importing. Check Progress before retrying.")).finally(()=>{input.disabled=false;input.value="";});
  });
})();

// Preserve a compact course record locally. Never replace a previously imported summary.
function rememberCourseSession(){
  if(PRACTICE||meetingKind()!=="speechcraft"||!meetingWeek())return true;
  try{
    const prior=pendingHistory.get(PKEY)?.data??JSON.parse(localStorage.getItem(PKEY)??"{}");
    if(!prior||typeof prior!=="object"||Array.isArray(prior))return false;
    if(Object.prototype.hasOwnProperty.call(prior,S.mid)&&!pendingHistory.has(PKEY))return true;
    const summary=summarise(S);
    return !!summary&&progSave({...prior,[S.mid]:summary});
  }catch{return false;}
}
function courseRecap(current,name){
  if(current.kind!=="speechcraft")return "";
  const records=progLoad(),seen=new Set([current.mid]),sessions=[current];
  let session=current;
  while(session.previousMid&&!seen.has(session.previousMid)){
    const prior=records[session.previousMid];
    if(!prior||prior.mid!==session.previousMid||prior.kind!=="speechcraft"||prior.week==="Graduation"||
       !prior.week||nextWeek(prior.week)!==session.week)break;
    seen.add(prior.mid);sessions.unshift(prior);session=prior;
  }
  if(name){
    const id=personFor(name);
    const rows=sessions.map(m=>{
      const matches=n=>m===current?nkey(n)===nkey(name):!!id&&m.identities?.[nkey(n)]===id;
      const present=m.present.some(matches);
      const prepared=m.speeches.filter(s=>s.person&&id?s.person===id:matches(s.name)).length;
      const impromptu=m.tt.filter(s=>matches(s.name)).length;
      return '<li><b>'+esc(m.week||"Session number not set")+'</b> / '+
        (!present&&!prepared&&!impromptu?"No matched activity":(present?"Present / ":"")+prepared+" prepared / "+impromptu+" impromptu")+'</li>';
    });
    return '<h4>Speaking course progress</h4><p>Earlier sessions on this device are matched by participant ID. An unmatched session does not imply absence.</p><ol class="courseRecap">'+rows.join("")+'</ol>';
  }
  return '<h4>Speaking course progress</h4><p>Linked sessions on this device. Timed speeches count only after the timer stops. The coordinator verifies course credit.</p><ol class="courseRecap">'+
    sessions.map(m=>'<li><b>'+esc(m.week||"Session number not set")+'</b> / '+esc(m.date)+' / '+m.present.length+' present / '+m.speeches.length+' prepared speeches</li>').join("")+'</ol>';
}
