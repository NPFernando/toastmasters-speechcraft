/* ---------- report ---------- */
function fmtDate(iso){ if(!iso) return ""; var p=iso.split("-"); if(p.length!==3) return iso; return new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long",year:"numeric"}); }
var REPSECS=[{id:"timer",name:"Timer"},{id:"ttm",name:"Impromptu"},{id:"rrm",name:"Round Robin"},{id:"ah",name:"Filler counter"},{id:"gram",name:"Grammarian"},{id:"evals",name:"Evaluations"},{id:"ge",name:"General Evaluator"},{id:"awards",name:"Awards"},{id:"guests",name:"President & guests"},{id:"attend",name:"Attendance"}];
function hasData(k){
  if(k==="timer") return SESSIONS.some(function(s){return S.rows[s.id].length;});
  if(k==="ttm") return S.topics.length>0; if(k==="ah") return S.ahRows.length>0;
  if(k==="rrm") return S.rrq.length>0;
  if(k==="evals") return S.evals.some(function(e){return e.done;});
  if(k==="ge") return geHasNotes();
  if(k==="awards") return S.vote.state==="shown";
  if(k==="guests") return S.guests.length>0||Object.keys(S.pres.chk||{}).length>0;
  if(k==="attend") return S.attend.some(function(a){return a.mid===S.mid&&a.present;});
  return S.gramRows.length>0||!!S.gram.wotd;
}
// The report view is temporary and scoped to the meeting that opened it.
let recapView="full",recapMid="";
function recapNames(){
  const me=L.me||myName();
  if(!myRoles().includes("coord")||!coordUnlocked())return me?[me]:[];
  return uniq([me,...crewPeople().map(p=>p.name),...memberNames(),...AROLES.flatMap(a=>asList(a.k)),
    ...S.attend.filter(a=>a.mid===S.mid&&a.present).map(a=>a.name),
    ...["ps","tt"].flatMap(k=>S.rows[k].map(r=>baseName(r.name||"")))].filter(Boolean));
}
function recapReport(name){
  const m=summarise(S);
  if(!m)return "<p>Summary unavailable. Choose the detailed report.</p>";
  const mine=n=>!name||nkey(name)===nkey(n);
  const roles=Object.keys(m.roles).filter(mine).flatMap(n=>m.roles[n]);
  const person=crewByName(name)[0];
  if(person)roles.push(...crewRoles(person.id));
  const talks=m.speeches.filter(x=>mine(x.name)),topics=m.tt.filter(x=>mine(x.name));
  const awards=m.awards.filter(a=>mine(a.name));
  const list=rows=>'<ul>'+rows.map(row=>'<li>'+esc(row)+'</li>').join("")+'</ul>';
  let html='<h2>'+esc(name?"Individual report / "+name:"Meeting summary")+'</h2>'+
    '<p>'+[GROUP,m.week,fmtDate(m.date)].filter(Boolean).map(esc).join(" / ")+'</p>';
  if(name){
    html+='<h4>Participation</h4><p>'+(m.present.some(mine)?"Attendance confirmed":"Attendance not recorded")+'</p>'+
      '<p>Assigned or selected roles / '+esc(uniq(roles.map(r=>roleObj(r)?.name||PROG_TRY_N[r]||r)).join(", ")||"None recorded")+'</p>';
  }else{
    html+='<h4>Meeting totals</h4>'+list([m.present.length+" recorded present",m.submitted+" submitted evaluations",voteStateText()]);
  }
  html+='<h4>Completed speaking turns</h4><p>'+talks.length+' prepared / '+topics.length+' impromptu</p>';
  const turns=talks.concat(topics);
  if(turns.length)html+=list(turns.map(t=>[name?"":t.name,t.title||(talks.includes(t)?"Prepared speech":"Impromptu"),fmt(t.sec),t.ok?"Within time":"Outside time"].filter(Boolean).join(" / ")));
  if(anyRunning())html+='<p>Timing in progress. Running turns are excluded.</p>';
  if(awards.length)html+='<h4>Revealed awards</h4>'+list(awards.map(a=>name?a.cat:a.cat+" / "+a.name));
  if(name||myRoles().includes("coord")&&coordUnlocked())html+=courseRecap(m,name);
  return html;
}
function renderRepPick(){
  var picker=document.getElementById("repPick"), focused=document.activeElement?.dataset.rep;
  var choices=REPSECS.filter(function(r){return hasData(r.id);});
  var html=choices.length?'<strong>Include in report</strong>'+choices.map(function(r){
    return '<label><input type="checkbox" data-rep="'+r.id+'"'+(L.rep[r.id]!==false?' checked':'')+'> '+r.name+'</label>';
  }).join(""):'<strong>Meeting details</strong>';
  const people=recapNames();
  if(recapMid!==S.mid||!["full","summary"].includes(recapView)&&!people.some(n=>"person:"+n===recapView)){
    recapMid=S.mid;recapView="full";
  }
  const options=[["full","Detailed report"],["summary","Meeting summary"],...people.map(n=>["person:"+n,"Individual / "+n])];
  html='<label class="recapPicker">Report view <select id="recapView" class="t">'+options.map(([value,title])=>
    '<option value="'+esc(value)+'"'+(value===recapView?' selected':'')+'>'+esc(title)+'</option>').join("")+'</select></label>'+
    (recapView==="full"?html:"");
  if(picker.repHTML===html&&picker.querySelector("#recapView"))return;
  const refocus=document.activeElement?.id==="recapView";
  picker.repHTML=html;
  picker.innerHTML=html;
  if(refocus)picker.querySelector("#recapView").focus({preventScroll:true});
  if(focused) (picker.querySelector('[data-rep="'+focused+'"]:not(:disabled)')||document.getElementById("closeReport")).focus({preventScroll:true});
}
function refreshOpenMeetingReport(){
  var wrap=document.getElementById("reportWrap");
  if(wrap.classList.contains("on")&&wrap.dataset.kind==="report"){ renderRepPick(); buildReport(); }
}
function buildReport(){
  if(recapView!=="full"&&recapMid===S.mid){
    const name=recapNames().find(n=>"person:"+n===recapView);
    if(name||recapView==="summary"){
      document.getElementById("report").innerHTML=recapReport(name);return;
    }
  }
  var t=now(), m=S.meta, h="";
  var inc=function(k){ return L.rep[k]!==false && hasData(k); };
  h+='<div class="rlogos"><img src="'+document.querySelector(".logo img").src+'" alt="Speaking Club Companion"><img src="'+clubLogo()+'" alt="Club logo"></div>';
  h+='<h2>Meeting report'+(meetingKind()?' · '+esc(meetingLabel()):'')+'</h2>'+(meetingWeek()?'<div class="sub">'+esc(meetingWeek())+'</div>':'');
  h+='<div class="mgrid"><div><span>Group</span>'+esc(GROUP)+'</div><div><span>Date</span>'+esc(fmtDate(m.date)||"—")+'</div><div><span>Format</span>'+esc(S.agenda.format||(S.agenda.onlineLink?"Online":"In person"))+'</div><div>'+(meetingWeek()?'<span>Week</span>'+esc(meetingWeek()):'')+'</div>'+
     AROLES.map(function(a){ var v=asList(a.k).join(", ")||S.people[a.k]||""; return v?'<div><span>'+a.n+'</span>'+esc(v)+'</div>':''; }).join("")+'</div>';
  if(S.wrap.on&&crewCloseWarnings().length)h+='<p>Provisional report. Meeting checks are still outstanding.</p>';
  else if(pendingEdits(S).length)h+='<p>Provisional report. Offline edits await coordinator review.</p>';
  if(inc("timer")){
    h+='<h4>⏱ Timer’s Report</h4>';
    var totalDone=0,totalOk=0,script=[];
    SESSIONS.forEach(function(s){
      var L2=S.limits[s.id], rows=timerRows(s.id);
      var lim=s.type==="rr"?"Bell at "+fmt(L2.b):s.type==="rep"?"Timer & Filler counter 1 min · Grammarian 2 min":"Green "+fmt(L2.g)+" · Amber "+fmt(L2.a)+" · Red "+fmt(L2.r);
      var done=rows.filter(function(r){return rowState(r)!=="idle";}), ok=done.filter(function(r){return rowState(r)==="done"&&status(s.id,r,t).ok;}).length;
      var untimed=rows.filter(function(r){return rowState(r)==="idle";}).map(function(r){return displayName(r,rows.indexOf(r));});
      h+='<h3>'+s.name+'<small>'+lim+'</small></h3>';
      if(!done.length){ h+='<div class="none">No speakers recorded.'+(untimed.length?' Not timed: '+esc(untimed.join(", "))+'.':'')+'</div>'; return; }
      h+='<table><thead><tr><th style="width:34px">#</th><th>Speaker</th><th class="c">Time</th><th>Result</th></tr></thead><tbody>';
      var shown=0;
      rows.forEach(function(r,i){
        if(rowState(r)==="idle") return; shown++;
        var st=status(s.id,r,t), sec=elapsed(r,t), cls=st.ok?"q":(st.cls==="st-o"?"o":(st.cls==="st-u"?"u":""));
        var txt=rowState(r)==="running"?"Still running":st.text;
        h+='<tr><td>'+shown+'</td><td>'+esc(displayName(r,i))+(s.id==="ps"&&speechTitle(baseName(r.name),r.nameId)?'<div style="color:#666;font-size:11px">“'+esc(speechTitle(baseName(r.name),r.nameId))+'”</div>':'')+'</td><td class="c">'+fmt(sec)+'</td><td class="'+cls+'">'+esc(txt)+esc(pauseNote(r))+(r.manual!=null?' <span style="color:#888;font-weight:400">'+(r.start==null?'(entered manually)':'(adjusted)')+'</span>':'')+'</td></tr>';
      });
      h+='</tbody></table>';
      if(untimed.length) h+='<div style="margin-top:3px;color:#666">Not timed: '+esc(untimed.join(", "))+'</div>';
      var st2=statsText(timeStats([s.id],t),"Segment ran");
      h+='<div style="margin-top:4px;color:#444">'+ok+' of '+done.length+' speakers '+(s.type==="rr"?"within time":"qualified")+'.'+(st2?' &nbsp;·&nbsp; '+esc(st2):'')+'</div>';
      totalDone+=done.length; totalOk+=ok;
      var names=done.filter(function(r){return rowState(r)==="done";}).map(function(r){return displayName(r,rows.indexOf(r))+" "+fmt(elapsed(r,t));});
      if(names.length) script.push(s.name+": "+names.join(", ")+".");
    });
    var all=timeStats(SESSIONS.map(function(s){return s.id;}),t);
    h+='<div class="summary"><b>Overall:</b> '+totalOk+' of '+totalDone+' speakers within their time.';
    if(all.n){
      h+='<table style="margin-top:6px"><thead><tr><th>Session</th><th class="c">Speakers</th><th class="c">Speaking time</th><th>Segment</th></tr></thead><tbody>';
      SESSIONS.forEach(function(s){ var ts=timeStats([s.id],t); if(!ts.n) return; h+='<tr><td>'+s.name+'</td><td class="c">'+ts.n+'</td><td class="c">'+fmtLong(ts.speak)+'</td><td>'+(ts.span!=null?clock(ts.from)+' – '+clock(ts.to)+' ('+fmtLong(ts.span)+')':'—')+'</td></tr>'; });
      h+='<tr style="font-weight:700"><td>Whole meeting</td><td class="c">'+all.n+'</td><td class="c">'+fmtLong(all.speak)+'</td><td>'+(all.span!=null?clock(all.from)+' – '+clock(all.to)+' ('+fmtLong(all.span)+')':'—')+'</td></tr></tbody></table>';
    }
    h+='</div>';
    if(script.length) h+='<div class="script"><b>Report to the meeting</b>\n'+esc(script.join("\n"))+'</div>';
  }
  if(inc("ttm")){
    var used=S.topics.filter(function(x){return x.used;}).sort(function(a,b){return (a.usedAt||0)-(b.usedAt||0);}), rem=remaining();
    h+='<h4>🎤 Impromptu</h4>';
    if(used.length){
      h+='<table><thead><tr><th style="width:34px">#</th><th>Topic</th><th>Speaker</th><th class="c">Time</th></tr></thead><tbody>';
      used.forEach(function(x,i){ var r=x.rowId&&findRow("tt",x.rowId), sec=r?elapsed(r,t):null;
        h+='<tr><td>'+(i+1)+'</td><td>'+esc(x.text)+'</td><td>'+esc(x.speaker||"—")+'</td><td class="c">'+(sec==null?"—":fmt(sec))+'</td></tr>'; });
      h+='</tbody></table>';
    } else h+='<div class="none">No topics used.</div>';
    if(rem.length) h+='<div style="margin-top:4px;color:#555"><b>Unused topics ('+rem.length+'):</b> '+esc(rem.map(function(x){return x.text;}).join(" · "))+'</div>';
  }
  if(inc("ah")){
    var words=S.fill.words.filter(function(w){return S.ahRows.some(function(r){return r.c[w];});}), grand=0;
    h+='<h4>🔢 Filler counter’s Report</h4><table><thead><tr><th>Speaker</th><th>Format</th>'+words.map(function(w){return '<th class="c">'+esc(w)+'</th>';}).join("")+'<th class="c">Total</th></tr></thead><tbody>';
    S.ahRows.forEach(function(r){ var tot=ahTotal(r); grand+=tot; h+='<tr><td>'+esc(r.name)+'</td><td>'+esc(ahFormatName(r.format))+'</td>'+words.map(function(w){return '<td class="c">'+(r.c[w]||0)+'</td>';}).join("")+'<td class="c"><b>'+tot+'</b></td></tr>'; });
    h+='</tbody></table><div style="margin-top:4px;color:#444">'+grand+' filler words counted across '+S.ahRows.length+' speaker entries.'+'</div>';
  }
  if(inc("gram")){
    h+='<h4>📝 Grammarian’s Report</h4>';
    if(S.gram.wotd) h+='<div><b>Word of the Day:</b> '+esc(S.gram.wotd)+(S.gram.meaning?' — '+esc(S.gram.meaning):'')+'</div>'+(S.gram.example?'<div><b>Example:</b> '+esc(S.gram.example)+'</div>':'');
    if(S.gramRows.length){
      h+='<table style="margin-top:6px"><thead><tr><th>Speaker</th><th>Format</th><th class="c">WOTD uses</th><th>Great phrases</th><th>Slips / corrections</th></tr></thead><tbody>';
      S.gramRows.forEach(function(r){ h+='<tr><td>'+esc(r.name)+'</td><td>'+esc(ahFormatName(r.format))+'</td><td class="c">'+(r.w||0)+'</td><td>'+esc(r.good.join("; "))+'</td><td>'+esc(r.slips.join("; "))+'</td></tr>'; });
      h+='</tbody></table>';
      var wsum=S.gramRows.reduce(function(s,r){return s+(r.w||0);},0);
      h+='<div style="margin-top:4px;color:#444">Word of the Day used '+wsum+' time'+(wsum===1?'':'s')+'.</div>';
    }
  }
  if(inc("rrm")){
    h+='<h4>🔁 Round Robin</h4><table><thead><tr><th>Question</th><th>Answered by</th></tr></thead><tbody>'+S.rrq.filter(function(q){return q.used;}).map(function(q){ var who=S.rows.rr.filter(function(r){return r.qid===q.id;}).map(function(r){ var sec=elapsed(r,t); return r.name+(sec!=null?" ("+fmt(sec)+")":""); }); return '<tr><td>'+esc(q.text)+'</td><td>'+esc(who.join(", ")||"—")+'</td></tr>'; }).join("")+'</tbody></table>';
  }
  if(inc("evals")){
    h+='<h4>🗣 Evaluations</h4>';
    h+='<table><thead><tr><th>Speaker</th><th>Type</th><th>Evaluated by</th></tr></thead><tbody>'+S.evals.filter(function(e){return e.done;}).map(function(e){ return '<tr><td>'+esc(e.speaker)+'</td><td>'+(e.kind==="tt"?"Impromptu":"Prepared speech")+'</td><td>'+esc(e.by)+'</td></tr>'; }).join("")+'</tbody></table><div style="color:#666;margin-top:3px">🔒 Evaluation contents are private to each speaker (on their feedback card).</div>';
  }
  if(inc("ge")){ h+='<h4>🧭 General Evaluator</h4>'+geObservationLines().map(function(line){return '<div>'+esc(line)+'</div>';}).join('')+(S.genotes.good?'<div><b>What went well:</b> '+esc(S.genotes.good)+'</div>':'')+(S.genotes.improve?'<div><b>What could be better:</b> '+esc(S.genotes.improve)+'</div>':''); }
  if(inc("awards")){ h+='<h4>🏆 Awards</h4><table><tbody>'+VCATS.map(function(c){ var tl=tally(c.k); return '<tr><td>'+c.n+'</td><td><b>'+esc(tl.winners.map(function(w){return w.name;}).join(" & ")||"—")+'</b></td><td class="c">'+(tl.winners.length?tl.winners[0].n+' votes':'')+'</td></tr>'; }).join("")+'</tbody></table><div style="color:#666;margin-top:3px">'+votersCount()+' voters recorded.</div>'; }
  if(inc("guests")){ var pc2=presChecks(), od=pc2.open.length-chkLeft("pres","open",pc2.open).length, cd=pc2.close.length-chkLeft("pres","close",pc2.close).length;
    h+='<h4>🔔 President &amp; guests</h4><div>Opening '+od+'/'+pc2.open.length+' · Closing '+cd+'/'+pc2.close.length+(S.pres.notes?' · Announcements: '+esc(S.pres.notes):'')+'</div>';
    if(S.guests.length){ h+='<table style="margin-top:4px"><thead><tr><th style="width:34px">#</th><th>Guest</th><th>From / how they heard</th><th class="c">Welcomed</th></tr></thead><tbody>'+S.guests.map(function(g,i){ return '<tr><td>'+(i+1)+'</td><td>'+esc(g.name)+'</td><td>'+esc(g.from||"—")+'</td><td class="c">'+(g.welcomed?'✓':'—')+'</td></tr>'; }).join("")+'</tbody></table>'; }
    else h+='<div class="none">No guests recorded.</div>'; }
  if(inc("attend")){ var pr=S.attend.filter(function(a){return a.mid===S.mid&&a.present;}).map(function(a){return a.name;}); h+='<h4>✅ Attendance</h4><div>'+pr.length+' present: '+esc(pr.join(", "))+'</div>'; }
  if(!REPSECS.some(function(r){return inc(r.id);})) h+='<div class="none" style="margin-top:14px">'+(REPSECS.some(function(r){return hasData(r.id);})?'Select a section above to include it in the report.':'No results yet. Timings, attendance and other reports will appear here as people add them.')+'</div>';
  h+='<div class="sign"><span>'+esc(myName()?ROLES.find(function(r){return r.id===L.role;}).name+": "+myName():"")+'</span><span>Generated '+new Date().toLocaleString("en-AU",{dateStyle:"medium",timeStyle:"short"})+'</span></div>';
  document.getElementById("report").innerHTML=h;
}
document.getElementById("openReport").addEventListener("click",async function(){
  if(anyRunning()&&!await askAction("Open live report","A speaker is still being timed. Open the report anyway? (They will show as 'Still running'.)")) return;
  recapView="full";recapMid=S.mid;
  renderRepPick(); buildReport(); document.getElementById("reportWrap").dataset.kind="report"; document.getElementById("reportWrap").classList.add("on");
});
document.getElementById("repPick").addEventListener("change",function(e){
  if(e.target.id==="recapView"){recapView=e.target.value;renderRepPick();buildReport();return;}
  var k=e.target.dataset.rep; if(!k) return; L.rep[k]=e.target.checked; saveL(); buildReport(); });
document.getElementById("closeReport").addEventListener("click",function(){ document.getElementById("reportWrap").classList.remove("on"); });
document.getElementById("printReport").addEventListener("click",function(){ var old=document.title; if(document.getElementById("reportWrap").dataset.kind==="card"){ document.title="Speaker feedback "+(document.getElementById("reportWrap").dataset.card||"")+" "+(S.meta.date||""); window.print(); setTimeout(function(){document.title=old;},500); return; }
  if(document.getElementById("reportWrap").dataset.kind==="guide"){ document.title="Meeting role guides"; window.print(); setTimeout(function(){document.title=old;},500); return; }
  if(document.getElementById("reportWrap").dataset.kind==="agenda"){ document.title="Meeting agenda "+(S.agenda.no?"No "+S.agenda.no+" ":"")+(S.meta.date||""); window.print(); setTimeout(function(){document.title=old;},500); return; } document.title="Meeting report "+(S.meta.date||"")+(meetingWeek()?" "+meetingWeek():""); window.print(); setTimeout(function(){document.title=old;},500); });
["reportWrap","connModal"].forEach(function(id){ document.getElementById(id).addEventListener("click",function(e){ if(e.target.id===id) e.target.classList.remove("on"); }); });
