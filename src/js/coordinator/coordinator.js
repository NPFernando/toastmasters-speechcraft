/* ---------- coordinator view ---------- */
function memberNames(){ return S.members.list.map(function(m){return m.name;}); }
/* ---------- before the meeting: health check, reminders, dry run; automatic meeting-record copies ---------- */
var RKEY="speechcraftRecords"+NS, autoLastSig="";
function recLoad(){ if(pendingHistory?.has(RKEY))return pendingHistory.get(RKEY).data; try{ return JSON.parse(localStorage.getItem(RKEY)||"[]")||[]; }catch(e){ return []; } }
function meetingHasContent(st){ st=st||S; var n=0; SESSIONS.forEach(function(x){ n+=(st.rows[x.id]||[]).filter(function(r){return rowState(r)!=="idle";}).length; }); return n>0||st.topics.length>0||st.evals.length>0||Object.keys((st.run&&st.run.started)||{}).length>0; }
function autoSaveRecord(why,preserve,source){
  var state=source||S;
  try{
    if(!preserve&&(!myRoles().includes("coord")||!meetingHasContent())) return false;
    var sig=stable(state); if(!preserve&&sig===autoLastSig) return false;
    var list=recLoad().slice();
    var data=JSON.stringify({app:"speechcraft-meeting",version:2,savedAt:new Date().toISOString(),state:state});
    list.unshift({at:now(),why:why||"",mid:S.mid,label:(meetingWeek()||"")+(S.meta.date?" · "+fmtDate(S.meta.date):"")+(S.meta.test?" · dry run":""),sig:sig.length+":"+S.mid+":"+(S.u||0),data:data});
    /* one copy per meeting for the newest moment, max 5 */
    var seen={}; list=list.filter(function(r){ var k=r.mid+"|"+r.why; if(seen[k]) return false; seen[k]=1; return true; }).slice(0,recordLimit());
    // Keep the original pre-merge record, not a later snapshot of the live meeting.
    if(source||why==="Before resolving edits")return saveHistory(RKEY,list,"Recovery copy");
    if(pendingHistory.has(RKEY)||(!preserve&&failedWrites.size))return false;
    var raw=JSON.stringify(list);
    localStorage.setItem(RKEY,raw);
    if(localStorage.getItem(RKEY)!==raw)return false;
    pendingHistory.delete(RKEY); storageStatus("Late changes",true); autoLastSig=sig; return true;
  }catch(e){}
  return false;
}
setInterval(function(){ if(L.role==="coord"||myRoles().indexOf("coord")>=0) autoSaveRecord("Every 10 minutes"); },600000);
window.addEventListener("pagehide",function(){ autoSaveRecord("App closed"); });
function autoRecHTML(){
  var list=recLoad();
  return '<section class="card" style="margin-top:12px"><h2 class="sec" style="margin-top:0">🗄 Automatic copies on this device</h2><div class="saved" style="margin-bottom:6px">This device keeps the last 5 meeting records by itself: every 10 minutes during a meeting, when you tap Finish meeting, before New meeting, and when the app closes. Still save the meeting record each week.</div>'+
    (list.length?list.map(function(r,i){ return '<div class="grow"><div><b>'+esc(r.label||"Meeting")+'</b><div class="saved">'+esc(new Date(r.at).toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short"}))+(r.why?' · '+esc(r.why):'')+' · '+Math.round(r.data.length/1024)+' KB</div></div><span class="row"><button class="btn sm" data-arec-dl="'+i+'">⤓ Download</button><button class="btn sm" data-arec-rs="'+i+'">⤒ Restore</button></span></div>'; }).join(""):'<div class="muted">None yet. Copies start once the meeting has some timing or results.</div>')+'</section>';
}
function remNames(){
  var out=[], seen={}; function add(n){ if(n&&!seen[nkey(n)]){ seen[nkey(n)]=1; out.push(n); } }
  AROLES.forEach(function(a){ if(a.k!=="coord") asList(a.k).forEach(add); }); S.assigns.forEach(function(a){ add(a.speaker); add(a.evaluator); });
  return out;
}
function remindersText(){
  var first=itemsSorted()[0], A=S.agenda;
  var t=["📣 "+(A.title||meetingLabel())+" – "+GROUP+(meetingWeek()?" ("+meetingWeek()+")":""),
    (S.meta.date?agDateLong(S.meta.date):"Date to be confirmed")+(first?" · "+fmtHM(first.time):"")+(A.venue?" · "+A.venue:""),"","Role players — please check your part:"];
  remNames().forEach(function(n){ var u=myUpcoming(n); if(!u) return; t.push("• "+n+": "+u.parts.map(function(p){ return p.t+(p.d?" ("+p.d+")":""); }).join("; ")); });
  var miss=healthRows().filter(function(r){return r.key==="roles";});
  if(miss.length&&miss[0].st!=="ok") t.push("","Still needed: "+miss[0].list.join(", ")+". Reply if you can take one.");
  t.push("","Open the app before the meeting: https://npfernando.github.io/toastmasters-speechcraft/");
  return t.join("\n");
}
function healthRows(){
  var rows=[], today=todayISO(), its=itemsSorted();
  rows.push(S.meta.date?(S.meta.date<today?{st:"warn",t:"Meeting date",d:fmtDate(S.meta.date)+" is in the past — set this week’s date (top of the page)"}:{st:"ok",t:"Meeting date",d:fmtDate(S.meta.date)+(meetingWeek()?" · "+meetingWeek():"")}):{st:"no",t:"Meeting date",d:"Not set (top of the page)"});
  var ms=memberNames().length; rows.push({st:ms?"ok":"no",t:"Members",d:ms?ms+" on the list":"None yet — add them on 👥 People",tab:ms?"":"people"});
  var used={}; its.forEach(function(it){ used[it.role]=1; });
  var need=AROLES.filter(function(a){ return !a.multi&&a.k!=="coord"&&(used[a.k]||["timer","ah","gram","saa"].indexOf(a.k)>=0)&&!asList(a.k).length; }).map(function(a){return a.n;});
  rows.push({key:"roles",st:need.length?"warn":"ok",t:"Role players",d:need.length?"Not filled: "+need.join(", "):"Every role on the agenda has someone",list:need,tab:need.length?"setup":""});
  if(NET.room){ var rpn=remNames(), con=rpn.filter(isOnlineName), off=rpn.filter(function(n){return !isOnlineName(n);});
    if(rpn.length) rows.push({st:off.length?"warn":"ok",t:"Role players connected",d:con.length+" of "+rpn.length+(off.length?" · not yet: "+off.join(", "):" · everyone is here")}); }
  var sp=asList("speakers"), noEv=sp.filter(function(n){return !evaluatorOf(n);});
  if(sp.length) rows.push({st:noEv.length?"warn":"ok",t:"Speakers and evaluators",d:noEv.length?"No evaluator yet for "+noEv.join(", "):sp.length+" speaker"+(sp.length===1?"":"s")+", each with an evaluator",tab:noEv.length?"setup":""});
  else rows.push({st:"warn",t:"Prepared speakers",d:"None on the agenda yet",tab:"setup"});
  var empty=its.filter(function(it){return !String(it.text||"").trim();}).length, zero=its.filter(function(it,i){return agDur(its,i)===0;}).length;
  rows.push({st:(empty||zero)?"warn":"ok",t:"Agenda",d:its.length+" items · "+(agSpanText()||"no times")+(empty?" · "+empty+" without an activity":"")+(zero?" · "+zero+" with 0 min":""),tab:(empty||zero)?"agenda":""});
  var required=preparedBlockRequirement(), short=its.some(function(it,i){return it.x==="speakers"&&agDur(its,i)!=null&&agDur(its,i)<required;});
  if(required) rows.push({st:short?"warn":"ok",t:"Prepared speech timing",d:short?"Allow "+required+" minutes including transitions":"Prepared speeches have time for "+required+" minutes including transitions",tab:short?"agenda":""});
  var unavailable=uniq(roleClashes().filter(function(x){return x.status==="no";}).map(function(x){return x.name;}));
  rows.push({st:unavailable.length?"warn":"ok",t:"Role availability",d:unavailable.length?"Needs a replacement: "+unavailable.join(", "):"No assigned role players marked absent",target:unavailable.length?"availability":""});
  if(!NET.room) rows.push({st:"warn",t:"Meeting code",d:"Not hosting yet — tap Host meeting (🏠 Home) and share the code or QR"});
  else {
    if(NET.room.wifi)rows.push({st:NET.room.connected&&!NET.room.isolated?"ok":"warn",t:"Connection",d:healthNetwork()});
    else {var rs=relayStatus(); rows.push({st:rs.open?"ok":"no",t:"Connection",d:rs.open?"Hosting "+fmtCode(NET.code)+" · relays reachable":"Relays not reachable — try another network"});}
    var peers=Object.keys(NET.info).map(function(id){return NET.info[id];}).filter(function(p){return now()-p.last<20000;});
    var old=peers.filter(function(p){return p.v&&p.v!==APP_VERSION;}), unk=peers.filter(function(p){return !p.v;});
    rows.push({st:(old.length||unk.length)?"warn":"ok",t:"Devices",d:peers.length+" other device"+(peers.length===1?"":"s")+" connected"+(old.length||unk.length?" · on an older copy: "+old.concat(unk).map(function(p){return p.name||roleName(p.role);}).join(", ")+" — close and reopen the app":(peers.length?" · all on v"+APP_VERSION.split(" ")[0]:""))});
  }
  rows.push(S.meta.test?{st:"warn",t:"Dry run",d:"Test mode is on — tap Finish dry run & clean up before the real meeting"}:{st:"ok",t:"Dry run",d:"Not in test mode"});
  return rows;
}
function healthHTML(){
  var rows=healthRows(), bad=rows.filter(function(r){return r.st!=="ok";}).length, ic={ok:"✅",warn:"⚠️",no:"❌"};
  return '<details class="card health"'+(bad?' open':'')+'><summary><h2 class="sec" style="margin:0;display:inline">🩺 Ready for the meeting?</h2> <span class="'+(bad?'st-o':'st-q')+'"><b>'+(bad?bad+' to check':'All set')+'</b></span></summary>'+
    '<table class="sumtable cct" style="margin-top:8px"><tbody>'+rows.map(function(r){ return '<tr><td>'+ic[r.st]+'</td><td><b>'+esc(r.t)+'</b></td><td>'+esc(r.d)+(r.target?' <a href="#availability" class="linkbtn">Find replacements</a>':"")+(r.tab&&r.tab!==coTab()?' <button class="linkbtn" data-cotab="'+r.tab+'">Fix</button>':'')+'</td></tr>'; }).join("")+'</tbody></table>'+
    '<div class="row" style="margin-top:10px"><button class="btn" id="remCopy">📋 Copy reminders for the group chat</button>'+(S.meta.test?'<button class="btn go" id="dryEnd">✓ Finish dry run & clean up</button>':'<button class="btn" id="dryStart">🧪 Start a dry run</button>')+'</div>'+
    '<div class="saved" style="margin-top:6px">'+(S.meta.test?'Dry run: every device shows a test banner, feedback history isn’t kept, and members you add now are marked as test members.':'A dry run marks this meeting as a test so it can be cleared in one tap afterwards (see the 15-minute checklist in the repo).')+'</div></details>';
}
function refreshHealth(){ try{ var el=document.querySelector("#view .health"); if(!el) return; var open=el.open; var d=document.createElement("div"); d.innerHTML=healthHTML(); var n=d.firstChild; n.open=open; el.replaceWith(n); }catch(e){} }
function dryBannerHTML(){ return S.meta&&S.meta.test?'<div class="drybanner" role="status">🧪 <b>Dry run</b> — test data. The organiser clears it with “Finish dry run & clean up”.</div>':''; }
(function(){
  var V=document.getElementById("view");
  V.addEventListener("click",async function(e){
    var t=e.target, b;
    if((b=t.closest("[data-arec-dl]"))){var r=recLoad()[+b.dataset.arecDl]; if(!r)return;try{meetingFiles.send(false,false,JSON.parse(r.data));}catch(e){alert("Could not read the saved copy.");}return;}
    if((b=t.closest("[data-arec-rs]"))){ var r2=recLoad()[+b.dataset.arecRs]; if(!r2) return; try{ restoreData(JSON.parse(r2.data)); }catch(x){ alert("That copy couldn't be read."); } return; }
    if(L.role!=="coord"||!coordUnlocked()) return;
    if((b=t.closest("[data-stop-choice]"))){
      var d=b.dataset, row=findRow(d.sid,d.row);
      if(!row||row.start!==Number(d.start)||row.manual!=null||!Number.isFinite(row.end))return;
      var choice={start:row.start,end:Number(d.stopChoice),pz:Number(d.pz),
        rev:validStopChoice(row,row.stopChoice)?row.stopChoice.rev+1:1};
      if(!validStopChoice(row,choice))return;
      row.stopChoice=choice; row.end=choice.end; row.pz=choice.pz;
      tick(row); commit();
      Array.from(V.querySelectorAll("[data-stop-choice]")).find(x=>x.dataset.row===d.row&&
        x.dataset.sid===d.sid&&x.dataset.stopChoice===d.stopChoice&&x.dataset.pz===d.pz)?.focus();
      return;
    }
    if(t.closest("#remCopy")){ copyText(remindersText()); setSaved("Reminders copied — paste them in the group chat"); return; }
    if(t.closest("#dryStart")){ if(!await askAction("Start dry run","Start a dry run?\n\nThis meeting is marked as a test on every connected device. When you finish, one tap clears it.")) return; S.meta.test=true; tick(S.meta); commit(); return; }
    if(t.closest("#dryEnd")){
      if(!await confirmCrewClose())return;
      var tm=S.members.list.filter(function(m){return m.test;});
      if(!await askAction("Finish dry run","Finish the dry run and clean up?\n\n• Clears this meeting’s speakers, times, topics, counts, feedback and votes on every connected device\n• Removes today’s test attendance"+(tm.length?"\n• Removes "+tm.length+" test member"+(tm.length===1?"":"s")+" ("+tm.map(function(m){return m.name;}).join(", ")+")":"")+"\n\nMembers, PIN, agenda, role players and settings are kept.")) return;
      var mid=S.mid;
      S.attend.forEach(function(a){ if(a.mid===mid){ a.void=true; a.present=false; a.u=Math.max(now(),(a.u||0)+1); } });
      S.members.list=S.members.list.filter(function(m){return !m.test;});
      // Keep the dry-run agenda as a draft without turning its test names into saved members.
      agendaNames().forEach(function(name){ if(!memberRec(name)) excludeAgendaMember(name); });
      tick(S.members);
      var keepAssign=clone(S.agenda.assign), keepAssigns=clone(S.assigns||[]), keepMeta={date:S.meta.date,week:S.meta.week}, keepNo=S.agenda.no, keepNext=S.agenda.next;
      if(!await newMeetingCore(false,true))return;
      S.agenda.assign=keepAssign; S.agenda.no=keepNo; S.agenda.next=keepNext; S.assigns=keepAssigns; S.meta.date=keepMeta.date; S.meta.week=keepMeta.week; delete S.meta.test; tick(S.meta); tick(S.agenda); applyAgenda(); commit();
      setSaved("Dry run cleared — ready for the real meeting"); return;
    }
  });
})();
/* Coordinator area split into sub-tabs */
var CO_TABS=[["setup","⚙️","Set-up"],["agenda","📋","Agenda"],["people","👥","People"],["after","🏁","After"]];
function coTab(){ return CO_TABS.some(function(t){return t[0]===L.coTab;})?L.coTab:"setup"; }
function coTabsHTML(ct){ return '<div class="cotabs" role="tablist" aria-label="Coordinator sections">'+CO_TABS.map(function(t){ return '<button role="tab" aria-selected="'+(ct===t[0])+'" class="'+(ct===t[0]?'on':'')+'" data-cotab="'+t[0]+'"><span aria-hidden="true">'+t[1]+'</span> '+t[2]+'</button>'; }).join("")+'</div>'; }
(function(){ document.getElementById("view").addEventListener("click",function(e){ var mode=e.target.closest("[data-co-agenda]"); if(mode){ L.coAgendaLive=mode.dataset.coAgenda==="live"; saveL(); renderAll(); return; } var b=e.target.closest("[data-cotab]"); if(!b) return; L.coTab=b.dataset.cotab; saveL(); renderAll(); }); })();
function stopReviewHTML(){
  var html="";
  for(var s of SESSIONS)S.rows[s.id].forEach(function(r,i){
    if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||!Array.isArray(r.stopHistory))return;
    var stops=r.stopHistory.filter(x=>Number.isFinite(x?.end)&&Number.isFinite(x.pz));
    if(stops.length<2)return;
    var reviewed=validStopChoice(r,r.stopChoice);
    html+='<div class="selcard"><b>'+esc(displayName(r,i))+' &middot; '+esc(s.name)+'</b>'+
      '<p class="saved" role="status">'+(r.manual!=null?'Manual time in use. Clear it in Timer to choose a stop.':
      (reviewed?'Coordinator selected ':'Earliest stop used by default &middot; ')+fmt(timerElapsed(s.id,r,now())))+'</p>'+
      '<div class="row" style="flex-wrap:wrap">';
    stops.forEach(function(x,j){
      var active=reviewed&&r.end===x.end&&r.pz===x.pz;
      var seconds=timerElapsed(s.id,{start:r.start,end:x.end,pz:x.pz},now());
      html+='<button class="btn'+(active?' go':'')+'" data-stop-choice="'+x.end+'" data-pz="'+x.pz+
        '" data-sid="'+s.id+'" data-start="'+r.start+'" data-row="'+esc(r.id)+'" aria-pressed="'+!!active+'"'+
        (r.manual!=null?' disabled':'')+'>'+(active?'Selected':'Use')+' '+fmt(seconds)+' &middot; Stop '+(j+1)+'</button>';
    });
    html+='</div></div>';
  });
  return html?'<h3 class="sec">Review stop times</h3><p class="saved">Choose the time for the report. All recorded stops are kept. You can change your choice.</p>'+html:"";
}
function coordHTML(){
  var h='<section class="card">';
  if(!S.pin.hash && (L.pendingCo || (NET.mode && !NET.synced))){
    h+='<h2 class="sec" style="margin-top:0">⏳ Getting the meeting set-up…</h2><p class="muted" style="margin:0">'+(L.pendingCo?'Your invite will unlock the set-up as soon as the meeting data arrives.':'Waiting for the meeting data from the other devices.')+'</p></section>';
    return h;
  }
  if(!S.pin.hash){
    h+='<h2 class="sec" style="margin-top:0">🔒 Set a coordinator PIN</h2><p class="muted" style="margin-top:0">Only someone with this PIN can change the agenda, role players and member list. If the coordinator changes, hand over the PIN or set a new one here.</p>'+
       '<div class="row"><input class="t" id="pin1" type="password" inputmode="numeric" placeholder="New PIN (4–8 digits)" maxlength="8" style="max-width:220px"><input class="t" id="pin2" type="password" inputmode="numeric" placeholder="Repeat PIN" maxlength="8" style="max-width:220px"><button class="btn primary" id="pinSet">Set PIN</button></div></section>';
    return h;
  }
  if(!coordUnlocked()){
    h+='<h2 class="sec" style="margin-top:0">🔒 Coordinator area is locked</h2><p class="muted" style="margin-top:0">Enter the coordinator PIN to edit the agenda, role players and members.</p>'+
       '<div class="row"><input class="t" id="pinIn" type="password" inputmode="numeric" placeholder="PIN" maxlength="8" style="max-width:200px"><button class="btn primary" id="pinUnlock">Unlock</button></div>'+
       '<div class="selcard" style="margin-top:12px"><b>👥 Invited as a co-organiser?</b><div class="saved" style="margin:2px 0 8px">Type the invite code the Coordinator gave you.</div><div class="row"><input class="t" id="coCode" placeholder="Invite code (8 characters)" maxlength="10" style="max-width:220px;text-transform:uppercase" value="'+esc(L.pendingCo?inviteCodeFmt(L.pendingCo):'')+'"><button class="btn primary" id="coUnlock">Unlock</button></div></div>'+
       '<details style="margin-top:12px"><summary class="saved" style="cursor:pointer">Forgot the PIN? Use the recovery code</summary><div class="row" style="margin-top:8px"><input class="t" id="recIn" placeholder="Recovery code (8 characters)" maxlength="10" style="max-width:240px;text-transform:uppercase;letter-spacing:2px"><button class="btn" id="recUnlock">Unlock</button></div></details>'+
       '</section>'+agendaPreviewHTML();
    return h;
  }
  if(coordRecovery){
    h+='<div class="selcard" style="border-color:var(--a)"><b>Write down this recovery code</b><div class="code" style="font-size:30px">'+coordRecovery.slice(0,4)+'-'+coordRecovery.slice(4)+'</div><div class="saved">It unlocks the coordinator area if the PIN is forgotten. It is shown only once. Take a screenshot or keep it with the coordinator handover notes.</div><div style="text-align:right;margin-top:8px"><button class="btn" id="recDone">I\'ve saved it</button></div></div>';
  }
  if(L.coordForcePin){
    h+='<div class="selcard" style="border-color:var(--a)"><b>Set a new PIN</b><div class="saved" style="margin:4px 0 8px">You unlocked with the recovery code. Choose a new PIN now.</div><div class="row"><input class="t" id="pin1" type="password" inputmode="numeric" placeholder="New PIN" maxlength="8" style="max-width:200px"><input class="t" id="pin2" type="password" inputmode="numeric" placeholder="Repeat PIN" maxlength="8" style="max-width:200px"><button class="btn primary" id="pinSet">Save new PIN</button></div></div>';
  }
  var A=S.agenda;
  h+='<div class="row" style="justify-content:space-between"><h2 class="sec" style="margin:0">🗂 Meeting set-up</h2><div class="row"><button class="btn" id="agPrint">📄 Print agenda</button>'+(isMainCoord()?'<button class="btn" id="pinChange">Change PIN</button>':'<span class="badge on" style="align-self:center">Co-organiser</span>')+'<button class="btn" id="coordLock">🔒 Lock</button></div></div>';
  if(!NET.room) h+='<div class="note" style="margin-bottom:8px">Tip: start a meeting (top of the page) and share its code or QR in your group chat before the meeting. Everyone who joins gets this agenda and their names automatically.</div>';
  var CT=coTab();
  h+=coTabsHTML(CT)+(CT==="setup"?readinessHTML():"")+crewPanels()+recoveryHTML()+stopReviewHTML();
  if(CT==="setup") h+=planningActions()+clubSetup();
  if(CT==="setup"&&!memberNames().length) h+='<div class="note">Add recurring members on <button class="linkbtn" data-cotab="people">👥 People</button>. Names entered for agenda roles are saved to Members automatically.</div>';
  if(CT==="setup") h+='<div class="meta" style="margin-top:10px">'+
     '<label class="f">Program title<input class="t" data-ag="title" value="'+esc(A.title)+'"></label>'+
     '<label class="f">Meeting no<input class="t" data-ag="no" value="'+esc(A.no)+'" placeholder="e.g. 05"></label>'+
     '<label class="f">Venue<input class="t" data-ag="venue" value="'+esc(A.venue)+'" placeholder="e.g. Level 12 East Tower WTC"></label>'+
     '<label class="f">Next meeting date<input class="t" type="date" data-ag="next" value="'+esc(A.next)+'"></label></div>'+
     '<label class="f">Meeting theme<input class="t" data-ag="theme" maxlength="160" value="'+esc(A.theme||"")+'" placeholder="Optional session theme"></label>'+
     '<button class="linkbtn" id="useWelcomingTheme">Use “Welcoming 2027: New Voices, New Possibilities”</button>';
  /* members */
  var ms=memberNames();
  if(CT==="people") h+='<h2 class="sec">👥 Members <span class="cnt">('+ms.length+') · remembered for every meeting · tap a name to choose a participant type</span></h2>'+membersEditorHTML()+courseMentorsHTML();
  /* role players */
  if(CT==="setup"){
  h+='<h2 class="sec">🎭 Role players</h2><div class="rp">';
  AROLES.forEach(function(a){
    if(a.multi){
      var v=asList(a.k);
      h+='<div class="rprow"><span class="rpl">'+a.n+'</span><div class="rpv"><div class="chips">'+v.map(function(n,i){ return '<span class="chip word">'+onDot(n)+esc(n)+rsvpBadge(n)+'<button data-rpdel="'+a.k+'" data-i="'+i+'">✕</button></span>'; }).join("")+'</div>'+
         '<div class="row" style="margin-top:4px"><input class="t" data-rpadd-in="'+a.k+'" list="memberlist" autocomplete="off" placeholder="Add a name"><button class="btn sm" data-rpadd="'+a.k+'">+ Add</button></div></div></div>';
    } else {
      h+='<div class="rprow"><span class="rpl">'+a.n+rsvpBadge(assigned(a.k))+(assigned(a.k)?' '+onDot(assigned(a.k),true):'')+'</span><div class="rpv"><input class="t" data-rp="'+a.k+'" list="memberlist" autocomplete="off" value="'+esc(assigned(a.k))+'" placeholder="Pick a member or type a guest\'s name"></div></div>';
    }
  });
  h+='</div>'+keynoteHTML();
  h+=assignTableHTML();
  h+='<div class="note">Role players fill in automatically on every device: names for each role, the Timer\'s Prepared Speech, Evaluations and Role reports lists, and the report header.</div>';
  }
  /* agenda items */
  if(CT==="agenda") h+='<div class="row" role="group" aria-label="Agenda view">'+
    '<button class="btn" data-co-agenda="plan" aria-pressed="'+(!L.coAgendaLive)+'">Saved plan</button>'+
    '<button class="btn" data-co-agenda="live" aria-pressed="'+!!L.coAgendaLive+'">Live running order</button></div>';
  if(CT==="agenda"&&L.coAgendaLive) return h+'</section>'+agendaViewHTML(true);
  if(CT==="agenda"){
  var AGL=itemsSorted();
  h+='<h2 class="sec">📋 Saved agenda plan</h2>'+planningActions()+tplHTML()+
    '<div class="agtools"><label class="agst">Start at <input class="t" type="time" id="agStart" aria-label="Agenda start time" value="'+esc(AGL[0]?AGL[0].time:"")+'"></label>'+
    '<span class="seg" role="group" aria-label="Move the whole agenda"><button data-agshift="-5" title="Move every item 5 minutes earlier">−5 min</button><button data-agshift="5" title="Move every item 5 minutes later">+5 min</button></span>'+
    '<span class="saved" id="agSpan">'+esc(agSpanText())+'</span></div>'+
    '<div class="note" style="margin-top:4px">▲▼ (or drag ▲▼ on a laptop) moves an item and keeps how long it runs. Changing the <b>min</b> of an item moves everything after it. <b>＋</b> inserts a 5-minute item below and <b>✕</b> removes one; the items after it move to suit.</div><div class="agedit">';
  var preparedMinutes=preparedBlockRequirement();
  AGL.forEach(function(it,i){
    var du=agDur(AGL,i);
    if(it.x==="speakers"&&du!==null&&preparedMinutes>du){
      h+='<div class="note">Prepared speeches need '+preparedMinutes+' min including introductions and transitions. <button class="btn sm" data-fit-speeches="'+esc(it.id)+'">Fit prepared speeches</button></div>';
    }
    h+='<div class="agrow" data-iid="'+it.id+'"><span class="agmv" draggable="true" title="Drag to move (or use ▲▼)"><button data-agmv="-1" title="Move up" aria-label="Move up"'+(i?'':' disabled')+'>▲</button><button data-agmv="1" title="Move down" aria-label="Move down"'+(i<AGL.length-1?'':' disabled')+'>▼</button></span>'+
       '<input class="t agtime" type="time" data-it="time" aria-label="Time" value="'+esc(it.time)+'">'+
       (du==null?'<span class="agdurw agend">end</span>':'<label class="agdurw"><input class="t agdur" type="number" inputmode="numeric" min="0" max="240" data-agdur value="'+du+'" aria-label="Length in minutes"><span>min</span></label>')+
       '<select class="t agrole" data-it="role" aria-label="Role">'+AROLES.filter(function(a){return !a.multi;}).map(function(a){ return '<option value="'+a.k+'"'+(it.role===a.k?' selected':'')+'>'+a.n+'</option>'; }).join("")+'</select>'+
       '<textarea class="t agtext" data-it="text" rows="2" aria-label="Activity">'+esc(it.text)+'</textarea>'+
       '<select class="t agx" data-it="x" title="Add names automatically" aria-label="Add names automatically">'+XTRAS.map(function(x){ return '<option value="'+x.k+'"'+((it.x||"")===x.k?' selected':'')+'>'+x.n+'</option>'; }).join("")+'</select>'+
       '<span class="agacts"><button class="iconbtn" data-agins title="Insert an item below" aria-label="Insert an item below">＋</button><button class="iconbtn" data-itdel title="Remove item" aria-label="Remove item">✕</button></span></div>'+
       (["speakers","evals"].includes(it.x)?'<div class="agplan-assignments">'+(agExtraHTML(it.x,it)||'<span class="saved">No role players assigned yet.</span>')+'<button class="linkbtn" data-cotab="setup">Edit role players</button></div>':'');
  });
  h+='</div><div class="row" style="margin-top:8px"><button class="btn" id="itAdd">+ Add agenda item</button></div>';
  }
  h+='</section>';
  return h;
}
function agendaPreviewHTML(){
  var A=S.agenda, h='<section class="card" style="margin-top:12px"><h2 class="sec" style="margin-top:0">📋 Agenda'+(A.no?' · No '+esc(A.no):'')+'</h2>';
  itemsSorted().forEach(function(it){ var who=whoFor(it.role); h+='<div class="agview"><b>'+fmtHM(it.time)+'</b><span>'+arole(it.role).n+(who?' · '+esc(who):'')+'</span><div class="muted">'+esc(it.text)+(extraText(it.x,it)?'<br>'+esc(extraText(it.x,it)).replace(/\n/g,'<br>'):'')+'</div></div>'; });
  return h+'<div class="row" style="margin-top:8px"><button class="btn" id="agPrint">📄 Print agenda</button></div></section>';
}


// Read the current meeting only. Never create a speech record or change an assignment.
function readinessHTML(){
  const needed=new Set(),people=crewPeople();
  for(const item of S.agenda.items){
    needed.add(item.role);
    if(item.x==="evals"){
      for(const key of ["timer","ah","gram","sevals"])needed.add(key);
    }else if(item.x)needed.add(item.x);
  }
  const aliases={speakers:"speaker",sevals:"seval",ttevals:"tteval"};
  const selected=new Set(myRoles());
  const talks=keynoteItems();
  if(talks.length&&talks.every(it=>nkey(presentationOf(it.id).name)))selected.add("keynote");
  if(S.speeches.some(s=>s.type==="ps"&&nkey(s.name)))selected.add("speaker");
  for(const person of people)for(const role of crewRoles(person.id))selected.add(role);
  const gaps=AROLES.filter(a=>needed.has(a.k)&&!asList(a.k).some(n=>nkey(n))&&!selected.has(aliases[a.k]||a.k));
  const speakers=new Map();
  function include(name,person){
    if(!nkey(name))return;
    const id=linkedOwner(person)||speechOwner(name);
    if(!id&&crewByName(name).length>1){
      crewByName(name).forEach(p=>include(p.name,p.id));
      return;
    }
    speakers.set(id||"legacy:"+nkey(name),{name,id});
  }
  asList("speakers").forEach(n=>include(n));
  people.filter(p=>crewRoles(p.id).includes("speaker")).forEach(p=>include(p.name,p.id));
  if(myRoles().includes("speaker"))include(myName(),speakerIdentity(myName()));
  S.speeches.filter(s=>s.type==="ps").forEach(s=>include(s.name,s.nameId));
  const missing=Array.from(speakers.values()).filter(p=>!speechTitle(p.name,p.id).trim())
    .map(p=>esc(p.name+(crewByName(p.name).length>1?" · "+p.id.slice(-5):""))+" &middot; missing title");
  for(const talk of talks){
    if(!String(presentationOf(talk.id).topic||"").trim())
      missing.push('<button class="linkbtn" data-ready-field="ktopic" data-talk="'+esc(talk.id)+'">Add keynote topic '+esc(fmtHM(talk.time))+'</button>');
  }
  const known=NET.room&&NET.synced&&NET.status==="on";
  const absent=known?people.filter(p=>p.id!==crewId()&&!crewOnline(p.id)):[];
  function group(id,label,rows,help,unknown){
    return '<details id="ready-'+id+'"><summary>'+label+' <b>'+(unknown?"Unknown":rows.length)+'</b></summary>'+
      (rows.length?'<ul>'+rows.map(row=>'<li>'+row+'</li>').join("")+'</ul>':"")+
      '<p class="saved">'+esc(help)+'</p></details>';
  }
  return '<section class="selcard readiness" aria-labelledby="readyTitle"><h3 id="readyTitle">Meeting readiness</h3>'+
    group("roles","Unfilled roles",gaps.map(a=>'<button class="linkbtn" data-ready-field="'+a.k+'">'+esc(a.n)+'</button>'),
      gaps.length?"Choose a role to assign someone. An offline holder still counts as assigned.":"No unfilled agenda roles found.")+
    group("speeches","Missing speech details",missing,missing.length?"Ask speakers to add titles in My role. Objectives are optional.":"No missing titles or topics found.")+
    group("people","Disconnected participants",absent.map(p=>esc(p.name)+" &middot; "+esc(crewRoles(p.id).map(roleName).join(", ")||"Participant")),
      !known?"Connect to a shared meeting to check presence.":absent.length?"They may have left. Ask them to reconnect and sync before closing.":"No disconnected participants detected.",!known)+
    '</section>';
}
document.getElementById("view").addEventListener("click",function(e){
  const button=e.target.closest("[data-ready-field]");
  if(!button||!coordUnlocked())return;
  const key=button.dataset.readyField;
  if(!arole(key)&&key!=="ktopic")return;
  if(curView()==="now"){
    L.coTab="setup";
    if(L.role!=="coord")switchRole("coord");
    setView("role");
  }
  if(key==="ktopic"){
    const select=document.getElementById("keynoteItem");
    if(!select||!keynoteItems().some(it=>it.id===button.dataset.talk))return;
    select.value=button.dataset.talk;
    select.dispatchEvent(new Event("change",{bubbles:true}));
  }
  const target=document.querySelector('#view [data-rp="'+key+'"],#view [data-rpadd-in="'+key+'"],#view [data-keynote="'+key+'"]');
  if(!target)return;
  for(let node=target.parentElement;node;node=node.parentElement)if(node.tagName==="DETAILS")node.open=true;
  target.focus({preventScroll:true});target.scrollIntoView({block:"center"});
});

// Keep form controls mounted while remote updates or quiet topic edits arrive.
function refreshReadiness(){
  const card=document.querySelector("#view .readiness");
  if(!card||!coordUnlocked()||card.contains(document.activeElement))return;
  const template=document.createElement("template");
  template.innerHTML=readinessHTML();
  const next=template.content.firstElementChild;
  for(const section of card.querySelectorAll("details[open]"))next.querySelector("#"+section.id).open=true;
  if(next.innerHTML!==card.innerHTML)card.replaceWith(next);
}
document.getElementById("view").addEventListener("change",function(e){
  if(["ktopic","name"].includes(e.target.dataset.keynote))refreshReadiness();
});

// Keep each learner's plan in its own agenda field for sync and backup.
// Sign-off belongs to the exact mentor and goal, never just the display name.
function courseMentorsHTML(){
  if(meetingKind()!=="speechcraft")return "";
  const members=S.members.list;
  const learners=members.filter(m=>(m.kind||guessKind(m.name))==="sc");
  function courseMemberLabel(m){
    const same=members.filter(x=>nkey(x.name)===nkey(m.name));
    return esc(m.name)+(same.length>1?" ("+(same.indexOf(m)+1)+")":"");
  }
  return '<section class="coursePlans"><h3>Mentors and learning goals</h3>'+
    '<p class="saved">Visible to meeting participants. Keep goals brief and leave private feedback out. Confirm progress with the mentor before signing off.</p>'+
    (learners.length?learners.map(m=>{
      const key="plan_"+m.id,plan=S.agenda[key]||{};
      const mentor=members.find(x=>x.id===plan.mentor&&x.id!==m.id);
      return '<fieldset data-plan="'+esc(m.id)+'"><legend>'+courseMemberLabel(m)+'</legend>'+
        '<label class="f">Mentor<select class="t" data-plan-field="mentor"><option value="">Unassigned</option>'+
        (plan.mentor&&!mentor?'<option selected disabled>Mentor unavailable</option>':'')+
        members.filter(x=>x.id!==m.id).map(x=>'<option value="'+esc(x.id)+'"'+(mentor===x?' selected':'')+'>'+courseMemberLabel(x)+'</option>').join("")+
        '</select></label><label class="f">Learning goal<input class="t" maxlength="160" data-plan-field="goal" value="'+esc(plan.goal||"")+'"></label>'+
        '<label><input type="checkbox" data-plan-field="done" '+(mentor&&plan.goal?.trim()?(plan.done?'checked':''):'disabled')+'> Goal achieved'+(plan.done&&mentor?' · '+esc(plan.done):'')+'</label>'+learningPath(m,true)+'</fieldset>';
    }).join(""):'<p>Add a learner in Members to assign a mentor.</p>')+'</section>';
}
function changeCoursePlan(e){
  const input=e.target,field=input.dataset.planField;
  if(!field||L.role!=="coord"||!coordUnlocked()||meetingKind()!=="speechcraft")return;
  const box=input.closest("[data-plan]"),id=box.dataset.plan,key="plan_"+id;
  const plan={...S.agenda[key]};
  if(field==="goal"||field==="mentor"){
    if(input.value===(plan[field]||""))return;
    plan[field]=input.value;
    plan.done="";
  }else if(field==="done"){
    plan.done=input.checked?new Date().toLocaleDateString("en-GB"):"";
  }else return;
  const check=box.querySelector('[data-plan-field="done"]');
  check.disabled=!plan.goal?.trim()||!S.members.list.some(x=>x.id===plan.mentor&&x.id!==id);
  if(check.disabled)plan.done="";
  check.checked=!!plan.done;
  check.nextSibling.textContent=" Goal achieved"+(plan.done?" · "+plan.done:"");
  S.agenda[key]=plan;
  refreshLearningPath(box);
  tick(S.agenda);commitQuiet();
}
document.getElementById("view").addEventListener("input",e=>{
  if(e.target.dataset.planField==="goal")changeCoursePlan(e);
});
document.getElementById("view").addEventListener("change",changeCoursePlan);

function myCoursePlanHTML(){
  if(meetingKind()!=="speechcraft"||!crewId())return "";
  const lines=[];
  for(const learner of S.members.list){
    const plan=S.agenda["plan_"+learner.id];
    if(!plan)continue;
    const mentor=S.members.list.find(m=>m.id===plan.mentor);
    if(learner.person===crewId()||mentor?.person===crewId()){
      lines.push('<li>'+esc(learner.name)+' · Mentor '+esc(mentor?.name||"unassigned")+
        '<br>'+esc(plan.goal||"Goal pending")+(plan.done&&mentor?' · Signed off '+esc(plan.done):'')+learningPath(learner,false)+'</li>');
    }
  }
  return lines.length?'<section class="card"><h3>My course goals</h3><ul>'+lines.join("")+'</ul></section>':"";
}
