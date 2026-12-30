/* Local visibility and delivery rules. Never send a block list with a meeting. */
function feedbackBlocks(){
  return Array.isArray(L.feedbackBlocks)?L.feedbackBlocks:[];
}
function feedbackBlocked(id,name){
  return feedbackBlocks().some(b=>id&&b.id?b.id===id:nkey(b.name)===nkey(name));
}
function feedbackTargetBlocked(name){
  return feedbackBlocked(personFor(name),name);
}
function visibleEvaluation(e){
  return !feedbackBlocked(e.authorId,e.by);
}
function hideAnonymousNotes(){
  return L.hideAnonymousNotes||feedbackBlocks().length>0;
}
function visibleNotes(name){
  return hideAnonymousNotes()?[]:S.notes.filter(n=>nkey(n.to)===nkey(name)&&n.enc);
}
function openSafetyBlock(trigger){
  const dialog=welcomeDialog("Block private feedback",
    '<p>Blocking hides this person’s evaluations and prevents sending them feedback on this device. Anonymous notes have no sender ID, so blocking anyone hides all incoming anonymous notes.</p>'+
    '<p>Shared meeting records and saved feedback stay intact. Unblocking restores visibility and resumes queued delivery. Repeat on other devices. A new identity may need a new block.</p>'+
    '<div id="blockList"></div><p role="status" id="blockResult"></p>',trigger);
  const list=dialog.querySelector("#blockList");
  function draw(){
    const blocked=feedbackBlocks(), people=crewPeople().filter(p=>p.id!==crewId()&&!feedbackBlocked(p.id,p.name));
    list.replaceChildren();
    function blockActionButton(label,fn){
      const item=document.createElement("p"),btn=document.createElement("button");
      btn.type="button";btn.className="btn";btn.textContent=label;
      btn.onclick=()=>{
        const pos=Array.from(list.querySelectorAll("button")).indexOf(btn);
        const message=fn();
        saveL();renderAll();draw();
        const buttons=list.querySelectorAll("button");
        buttons[Math.min(pos,buttons.length-1)].focus();
        dialog.querySelector("#blockResult").textContent=message;
      };
      item.appendChild(btn);list.appendChild(item);
    }
    blockActionButton(L.hideAnonymousNotes?"Allow anonymous notes when no one is blocked":"Always hide anonymous notes",()=>{
      L.hideAnonymousNotes=!L.hideAnonymousNotes;
      return hideAnonymousNotes()?"Anonymous notes hidden.":"Anonymous notes visible.";
    });
    function label(p){return p.name+" · "+String(p.id).slice(-5).toUpperCase();}
    blocked.forEach(p=>blockActionButton("Unblock "+label(p),()=>{
      L.feedbackBlocks=feedbackBlocks().filter(b=>b.id!==p.id);
      return p.name+" unblocked.";
    }));
    people.forEach(p=>blockActionButton("Block "+label(p),()=>{
      L.feedbackBlocks=feedbackBlocks().concat({id:p.id,name:p.name});
      return p.name+" blocked.";
    }));
    if(!blocked.length&&!people.length)list.insertAdjacentHTML("beforeend","<p>No other participants have joined yet.</p>");
  }
  draw();
}
