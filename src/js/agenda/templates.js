/* ---------- 3. agenda templates ---------- */
function clubTemplate(id,name,format){
  var opening=format==="Online"?"Check audio and chat.":format==="Hybrid"?"Check room audio and welcome remote attendees.":"Welcome guests and check the room.";
  var rows=[
    ["18:00","saa",opening],["18:05","president","Open the meeting and welcome guests."],
    ["18:10","tmod","Introduce the theme and meeting team."],["18:15","ge","Introduce the Timer, Grammarian and Filler counter."],
    ["18:20","tmod","Prepared Speech Session","speakers"],["18:45","ttm","Impromptu session","ttevals"],
    ["19:00","ge","Evaluation Session and role reports","evals"],["19:20","president","Awards, announcements and close."]
  ];
  return {id:id,name:name,builtin:true,format:format,items:rows.map(function(row,i){
    return {id:id+i,ord:i+1,time:row[0],role:row[1],text:row[2],x:row[3]||""};
  })};
}
function tplList(){ return [{id:"std",name:"Extended meeting · keynote and Round Robin",builtin:true,items:defaultItems()},
  clubTemplate("regular","Regular club meeting · shorter agenda","In person"),
  clubTemplate("online","Online club meeting","Online"),
  clubTemplate("hybrid","Hybrid club meeting","Hybrid")].concat(S.tpls.filter(function(t){return !t.removed;})); }
function tplHTML(){
  return '<div class="row tplrow"><select class="t" id="tplSel" aria-label="Agenda template" style="max-width:280px"><option value="">Load a template…</option>'+tplList().map(function(t){ return '<option value="'+esc(t.id)+'">'+esc(t.name)+(t.builtin?' (built in)':' · '+t.items.length+' items')+'</option>'; }).join("")+'</select>'+
    '<button class="btn" id="tplSave">💾 Save as template</button>'+(S.tpls.some(function(t){return !t.removed;})?'<button class="linkbtn" id="tplManage">Remove a template</button>':'')+'</div>';
}
(function(){
  var V=document.getElementById("view");
  V.addEventListener("change",async function(e){
    if(e.target.id!=="tplSel"||L.role!=="coord"||!coordUnlocked()) return; var id=e.target.value; if(!id) return;
    var t=tplList().find(function(x){return x.id===id;}); e.target.value="";
    if(!t||!await askAction("Apply agenda","Replace this meeting's agenda items with “"+t.name+"”?\n\nRole players are kept."+(t.format?" Format changes to "+t.format+".":"")+"")) return;
    if(t.format) S.agenda.format=t.format;
    S.agenda.items=clone(t.items).map(function(it,i){ it.id=uid(); it.ord=i+1; return it; }); tick(S.agenda); applyAgenda(); commit(); showToastMsg("📋 Agenda set from “"+t.name+"”");
  });
  V.addEventListener("click",async function(e){
    var t=e.target; if(L.role!=="coord"||!coordUnlocked()) return;
    if(t.closest("#tplSave")){ var n=prompt("Name for this agenda template (e.g. Orientation, Graduation):",""); if(!n||!n.trim()) return; n=n.trim();
      var ex=S.tpls.find(function(x){return !x.removed&&nkey(x.name)===nkey(n);});
      var items=clone(itemsSorted()).map(function(it){ return {time:it.time,role:it.role,text:it.text,x:it.x||""}; });
      if(ex){ if(!await askAction("Replace template","Replace the template “"+ex.name+"”?")) return; ex.items=items; tick(ex); } else S.tpls.push({id:"tpl|"+nkey(n),name:n,items:items,removed:false,ord:maxOrd(S.tpls)+1,u:now()});
      commit(); showToastMsg("💾 Saved template “"+n+"”"); return; }
    if(t.closest("#tplManage")){ var live=S.tpls.filter(function(x){return !x.removed;}); var n2=prompt("Type the name of the template to remove:\n\n"+live.map(function(x){return "• "+x.name;}).join("\n"),""); if(!n2) return;
      var r=live.find(function(x){return nkey(x.name)===nkey(n2);}); if(!r){ alert("No template called “"+n2+"”."); return; } r.removed=true; tick(r); commit(); return; }
  });
})();

