/* ---------- welcome: pick role, then host / join ---------- */
var W={step:"role",role:null,code:""};
var ROLE_DESC={keynote:"Educational topic, objectives, introduction, materials and presentation timing",president:"Opens and closes the meeting, welcomes guests by name",saa:"Room set-up, greets members and guests, packs up",speaker:"Your speech title, time limits, result and private feedback",ge:"Calls for reports, tracks evaluations, opens voting",rrm:"Round Robin questions; queues each person on the Timer",seval:"Commend / Recommend / Commend for prepared speakers",tteval:"Commend / Recommend / Commend for impromptu speakers",member:"Check in, vote, send notes, see your feedback card",coord:"Sets up the agenda, role players and members (PIN)",tmod:"Runs the meeting: Now / Next, on time or behind",timer:"Times every speaker and shows the signals",ttm:"Runs impromptu speaking and calls the speakers",ah:"Counts filler words for each speaker",gram:"Word of the Day, great phrases and slips"};
var SITE_URL="https://npfernando.github.io/toastmasters-speechcraft/";
function baseUrl(){ return (!packagedPortal && !wifiDesktop() && /^https?:/.test(location.protocol) ? location.origin+location.pathname : SITE_URL)+(NS===".practice"?"?as=practice":""); }
function inviteLink(code){ return baseUrl()+"#join="+fmtCode(code); }
function roleLink(code,role){ return inviteLink(code)+"&role="+role; }
function qrSvg(text){ try{ var q=qrcode(0,"M"); q.addData(text); q.make(); return '<div class="qr">'+q.createSvgTag({cellSize:4,margin:2,scalable:true,alt:"QR code"})+'</div>'; }catch(e){ return ""; } }
/* 📱 open my role on another device: same meeting, same role, data comes across through the sync */
function renderPhoneQR(){
  if(NET.room?.wifi){ document.getElementById('qrBox').innerHTML=wifiInvite()+'<button class="btn" id="qrClose">Close</button>'; return; }
  var r=ROLES.find(function(x){return x.id===L.role;}), h='<h3>📱 Open '+r.name+' on another device</h3>';
  if(!NET.room){
    h+='<p class="muted">Your phone gets this role\'s data through a meeting connection. Start one now (it also lets the other roles join), then scan the code.</p><button class="btn primary big1" id="qrStart">Start meeting &amp; show QR</button>';
  } else {
    var link=myDeviceLink();
    h+='<p class="muted" style="margin-top:0">Scan with your phone camera. It opens as <b>'+r.icon+' '+r.name+'</b> in meeting <b>'+fmtCode(NET.code)+'</b>, and all the data comes across. Keep this page open until the phone shows ✓ Connected.</p>'+
       '<div class="qrwrap">'+qrSvg(link)+'</div><div class="row" style="justify-content:center"><button class="btn" id="qrCopy">Copy link</button></div>'+
       '<div class="saved" style="margin-top:6px;word-break:break-all">'+esc(link)+'</div>'+
       (NET.status!=="on"?'<div class="saved" style="margin-top:6px">'+esc(NET.msg||"Connecting…")+'</div>':'');
  }
  h+='<div style="text-align:right;margin-top:12px"><button class="btn" id="qrClose">Close</button></div>';
  document.getElementById("qrBox").innerHTML=h;
}
function myDeviceLink(){
  return roleLink(NET.code,L.role)+(L.me?'&person='+encodeURIComponent(L.me):'');
}
function openPhoneQR(){ renderPhoneQR(); document.getElementById("qrModal").classList.add("on"); }
document.getElementById("qrBox").addEventListener("click",function(e){
  var t=e.target;
  if(t.closest("#qrStart")){ startHost(makeCode()); renderPhoneQR(); }
  else if(t.closest("#qrCopy")){ try{ navigator.clipboard.writeText(myDeviceLink()); t.textContent="Copied ✓"; }catch(err){} }
  else if(t.closest("#qrClose")) document.getElementById("qrModal").classList.remove("on");
});
document.getElementById("qrModal").addEventListener("click",function(e){ if(e.target.id==="qrModal") e.target.classList.remove("on"); });
function openWelcome(step){ W.linkPerson=""; W.name=null; W.step=step||"connect"; W.fresh=!L.setup; W.sel=[]; document.getElementById("welcome").classList.add("on"); renderWelcome(); if(offlineWeb()&&document.readyState==="complete")checkOfflineFiles(); }
function closeWelcome(resume){
  L.view=resume===true?meetingReturn.savedView():"role";
  if(resume!==true)meetingReturn.clear();
  L.setup=true; saveL(); document.getElementById("welcome").classList.remove("on"); renderAll();
  if(resume!==true||!meetingReturn.restore())window.scrollTo(0,0);
}
function refreshWelcome(){
  if(document.getElementById("welcome").classList.contains("on") && W.step==="guest" && !W.guestDone){ var gc=document.getElementById("gCheck"); if(gc){ var ok=NET.status==="on"&&NET.synced; gc.disabled=!ok; if(gc.nextElementSibling) gc.nextElementSibling.textContent=ok?"":(NET.msg||"Connecting to the meeting…"); } }
  if(document.getElementById("welcome").classList.contains("on") && W.step==="connect"){
    if(W.pressing!=null){W.deferredConnection=true;return;}
    renderWelcome();
    if(NET.room&&NET.entryHold===NET.room&&!NET.synced){
      document.getElementById("wbox").insertAdjacentHTML("afterbegin",'<p id="held36" class="note" role="status">Online entry paused. Ask the host to reopen, then retry.</p>');
    }
    if(W.auto && NET.synced && NET.status==="on" && (NET.peers.length>1||NET.mode==="host")){ W.auto=false; closeWelcome(true); }
    else if(W.advance && NET.status==="on" && NET.synced && NET.peers.length>1){ W.advance=false; W.step="role"; renderWelcome(); }
  }
  if(document.getElementById("qrModal").classList.contains("on")) renderPhoneQR();
}
var ROLE_GROUPS=[
  ["Common roles",["speaker","member","timer","coord"]],
  ["Evaluations and reports",["seval","tteval","ge","ah","gram"]],
  ["Leading the meeting",["tmod","keynote","ttm","rrm","president","saa"]]
];
function wName(){ return W.name!=null?W.name:(L.setup?(L.me||myName()||""):(L.me||"")); }
function roleCardHTML(r,today){
  var on=(W.sel||[]).indexOf(r.id)>=0, holder=S.people[r.id]||assigned(r.id)||"", nm=wName();
  var other=holder&&!MULTI_ROLES[r.id]&&nkey(holder)!==nkey(nm)?holder:"";
  return '<button class="rolecard'+(on?' active':'')+(today.indexOf(r.id)>=0?' mine':'')+'" data-wrole="'+r.id+'" aria-pressed="'+on+'"><span class="ic">'+r.icon+'</span><div><b>'+r.name+'</b>'+(clubRoleTerms[r.id]?'<small class="clubAlias">'+esc(clubRoleTerms[r.id])+'</small>':'')+'<span class="rdesc">'+ROLE_DESC[r.id]+'</span>'+
    (today.indexOf(r.id)>=0?'<span class="today">⭐ Yours today</span>':other?'<span class="taken">'+esc(other)+'</span>':'')+'</div><span class="tick" aria-hidden="true">✓</span></button>';
}
function roleGridHTML(today){
  var h='';
  if(today.length) h+='<div class="rgh">⭐ Your roles today</div><div class="rolegrid">'+today.map(function(id){return roleCardHTML(roleObj(id),today);}).join("")+'</div>';
  ROLE_GROUPS.forEach(function(g){
    var ids=g[1].filter(function(id){return today.indexOf(id)<0;}); if(!ids.length) return;
    h+='<div class="rgh">'+(today.length?'Other roles · ':'')+esc(g[0])+'</div><div class="rolegrid">'+ids.map(function(id){return roleCardHTML(roleObj(id),today);}).join("")+'</div>';
  });
  return h;
}
function wTodayText(t){ return t.length?'⭐ The agenda has you as '+t.map(function(r){return roleObj(r).name;}).join(", ")+'.'+(t.some(function(r){return (W.sel||[]).indexOf(r)<0;})?' <button class="linkbtn" id="wSelToday">Select '+(t.length>1?'them':'it')+'</button>':''):'Choose one or more roles.'; }
function wStartLabel(){
  var s=W.sel||[]; if(!s.length) return W.add?"Choose a role to add":"Choose your role";
  var o=roleObj(s[0]); return (W.add?"Add ":"Start: ")+o.icon+" "+o.name+(s.length>1?" +"+(s.length-1):"")+" →";
}
function wNamesHTML(){
  var ms=meetingNames(), nm=wName();
  var h='<div class="wlbl">Your name</div>';
  if(ms.length){ var nb=function(n){ return '<button class="chip'+(nkey(n)===nkey(nm)?' active':'')+'" data-wname="'+esc(n)+'">'+esc(n)+kindBadge(n)+'</button>'; };
    var scs=ms.filter(function(n){return memberKind(n)==="sc";}), others=ms.filter(function(n){return memberKind(n)!=="sc";});
    h+='<div class="chips wnames">'+scs.map(nb).join("")+'</div>'+(others.length?'<div class="wlbl" style="margin-top:2px">⭐ Club members · 👋 Guests</div><div class="chips wnames">'+others.map(nb).join("")+'</div>':''); }
  h+='<input class="t" id="wName" list="roster" autocomplete="off" placeholder="'+(ms.length?'Not on the list? Type your name':'Type your name')+'" value="'+esc(ms.some(function(n){return nkey(n)===nkey(nm);})?"":nm)+'">';
  h+='<label id="crewHint" hidden><input type="checkbox" id="crewLink"> This is my second device. Link my existing roles. Leave unchecked for another person with this name.</label>';
  return h;
}
function connStatusHTML(){
  if(NET.room?.wifi)return wifiInvite();
  var on=NET.status==="on", n=Math.max(onlinePeople().length,1), h='<div class="wcard" style="text-align:center"><div class="saved">'+(NET.mode==="host"?"Your meeting code — share it with the other roles":"Meeting code")+'</div><div class="code">'+fmtCode(NET.code)+'</div>';
  h+= on ? '<div class="ok">✓ '+(NET.mode==="host"?"Meeting open":"Connected")+' · '+n+' '+(n===1?'person':'people')+' online</div>' : '<div class="'+(NET.status==="err"?"connerr":"saved")+'">'+esc(NET.msg||"Connecting…")+'</div>';
  if(NET.peers.length>1) h+='<ul class="devlist" style="text-align:left">'+onlinePeople().map(function(p){ return '<li>'+peopleRoleNames(p)+(p.name?' — '+esc(p.name):'')+devTag(p)+(p.host?' <span class="saved">(host)</span>':'')+'</li>'; }).join("")+'</ul>';
  if(NET.mode==="host"){ var link=inviteLink(NET.code); h+='<div class="qrwrap">'+qrSvg(link)+'<div class="saved">Others scan this with their phone camera to join</div></div><div class="row" style="justify-content:center;margin-top:6px"><button class="btn" id="wCopyCode">Copy code</button><button class="btn" id="wCopyLink">Copy meeting record link</button></div>'; }
  return h+'</div>';
}
function welcomeBackHTML(){ var w=welcomeBack0(); return w?w+upcomingHTML(true):""; }
function welcomeBack0(){
  if(!L.setup||(NET.mode==="join"&&!NET.synced)) return "";
  var nm=L.me||myName(), rs=myRoles().map(roleObj).filter(Boolean); if(!nm&&!rs.length) return "";
  var last=L.lastCode&&!NET.mode?L.lastCode:"";
  return '<div class="wcard wback"><div class="eyebrow">Current meeting</div><h3>'+esc(S.agenda.title||GROUP)+' · '+esc(S.meta.date)+'</h3><div class="wbh">Welcome back'+(nm?', <b>'+esc(nm)+'</b>':'')+'</div><div class="saved">'+rs.map(function(r){return r.icon+' '+r.name;}).join(" + ")+'</div>'+
    '<div class="row" style="margin-top:10px">'+(NET.mode?'<button class="btn primary big1" id="wDone">Resume meeting →</button>':(last?'<button class="btn primary big1" id="wRejoin">↻ Rejoin '+fmtCode(last)+'</button>':'')+'<button class="btn'+(last?'':' primary')+'" id="wSolo2">Resume meeting'+(last?' offline':'')+'</button>')+'<button class="linkbtn" id="wChange">Change name or role</button></div></div>';
}
function renderWelcome(){
  if(W.step==="guest"){ renderGuestWelcome(); return; }
  var co=clubLogo(), who=W.step==="role";
  var h='<div class="familyBar"><h2><span class="familyMark"></span>Speaking Club <em>Companion</em></h2>'+
    '<button type="button" id="entryMenu" class="iconBtn" aria-label="Meeting menu" aria-haspopup="dialog">'+welcomeIcon("menu")+'</button></div>'+
    (co||S.agenda.clubName?'<div class="groupLine"><img class="co" src="'+co+'" alt="">'+esc(GROUP)+'</div>':'');
  if(PRACTICE) h+='<div class="practiceNotice"><strong>Practice mode</strong><button type="button" class="btn" id="wExitPractice">Exit practice</button></div>';
  if(!W.add && (who||NET.mode)) h+='<div class="steps"><button class="stp'+(who?'':' on')+'" id="wToJoin">Meeting</button><span>›</span><span class="stp'+(who?' on':'')+'">Name and roles</span></div>';
  if(!who){
    if(!W.fresh) h+=welcomeBackHTML();
    if(NET.mode){
      h+=connStatusHTML();
      h+='<div class="wfoot sticky"><button class="linkbtn" id="wLeave">'+(NET.mode==="host"?"Cancel this meeting":"Use a different code")+'</button><button class="btn primary big1" id="wNextWho"'+(NET.mode==="host"||NET.status==="on"&&NET.synced?'':' disabled')+'>Choose name and roles</button></div>';
    } else {
      var setup=!L.setup&&!S.pin.hash&&!S.agenda.u&&!S.meta.week;
      h+='<div id="joinPanel" class="entryGrid">'+joinPanel()+'<div class="entryList">'+
        offlineEntryHTML()+
        entryRow("showHost","plus",setup?"Start a meeting":"Host this meeting",setup?"Club meeting, course or workshop":esc(GROUP+" · "+S.meta.date))+
        (!setup&&!PRACTICE?entryRow("prepareNext","calendar","Prepare next meeting","Review the draft and backup options"):"")+
        clubChooser()+
        entryRow("wSolo","calendar","Work offline","Use this meeting on one device")+
        (PRACTICE?'':entryRow("wPractice","clock","Practise with sample data",""))+
        '<button class="linkbtn" id="entryGuide" aria-haspopup="dialog">'+welcomeIcon("help")+' Quick guide</button></div></div>'+hostPanel(setup);
    }
  } else {
    var today=uniq(agendaRolesFor(wName().trim()).concat(selectedRoles(wName())));
    if(W.add) h+='<div class="wcard" style="margin-bottom:8px"><b>＋ Add a role</b><div class="saved">Pick the extra role you’re doing today. Your other roles stay open.</div></div>';
    else h+=wNamesHTML();
    if(!W.add&&!W.inviteRole)
      h+='<button class="btn" id="guestRole"'+(today.length||W.sel?.length?' hidden':'')+'>No assigned role? Select '+esc(roleObj("member").name)+'</button>';
    h+='<div class="saved" id="wToday" style="margin:10px 0 2px">'+wTodayText(today)+'</div><button type="button" class="linkbtn" id="rolePreview" aria-haspopup="dialog">New to a role? Find your first step</button><input id="roleSearch" type="search" class="t" aria-label="Find a role" placeholder="Find a role by name"><div id="wGrid">'+roleGridHTML(today)+'</div><p hidden id="roleEmpty" role="status">No matching roles. Try another name.</p>';
    h+='<div class="wfoot sticky">'+(W.add?'<button class="linkbtn" id="wCancel">Cancel</button>':'<button class="linkbtn" id="wToJoin2">‹ Meeting</button>')+'<button class="btn primary big1" id="wNext"'+((W.sel||[]).length?'':' disabled')+'>'+wStartLabel()+'</button></div>';
  }
  const box=document.getElementById("wbox");
  const changedStep=!!box.querySelector("#wGrid")!==who;
  box.innerHTML=h+'<div class="familyCredit">Fernando Family <em>Labs</em></div>';
  applyDisplay(); crewHint();
  // Moving between steps must not carry over the previous panel's scroll.
  if(changedStep)document.getElementById("welcome").scrollTop=0;
}
function filterRoles(){
  var search=document.getElementById("roleSearch");
  if(!search) return;
  var query=search.value.trim().toLowerCase(), count=0;
  document.querySelectorAll("#wGrid .rolegrid").forEach(function(grid){
    var visible=false;
    grid.querySelectorAll("[data-wrole]").forEach(function(card){
      const id=card.dataset.wrole,alias=clubRoleTerms[id]||"";
      const clean=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,"");
      const match=!query||[roleObj(id).name,alias,roleHandover[id]?.[0]||""].some(t=>clean(query)&&clean(t).includes(clean(query)));
      card.style.display=match?"":"none";
      if(match){visible=true;count++;}
    });
    grid.style.display=grid.previousElementSibling.style.display=visible?"":"none";
  });
  var empty=document.getElementById("roleEmpty");
  if(empty) empty.hidden=count>0;
}
function wRefreshWho(){ if(W.pressing!=null){W.deferredRoles=true;return;} crewHint(); var t=uniq(agendaRolesFor(wName().trim()).concat(selectedRoles(wName()))), g=document.getElementById("wGrid"); if(g){
  var guest=document.getElementById("guestRole");
  if(guest)guest.hidden=!!(t.length||W.sel?.length);
  var focused=document.activeElement?.dataset.wrole;
  g.innerHTML=roleGridHTML(t); filterRoles();
  if(focused) g.querySelector('[data-wrole="'+focused+'"]')?.focus({preventScroll:true});
} var tt=document.getElementById("wToday"); if(tt) tt.innerHTML=wTodayText(t); var nb=document.getElementById("wNext"); if(nb){ nb.textContent=wStartLabel(); nb.disabled=!(W.sel||[]).length; } document.querySelectorAll("[data-wname]").forEach(function(c){ c.classList.toggle("active",nkey(c.dataset.wname)===nkey(wName())); }); }
function wFinish(){
  var sel=(W.sel||[]).slice(); if(!sel.length) return;
  var nmEl=document.getElementById("wName"), nm=W.name!=null?String(W.name).trim():(nmEl?nmEl.value.trim():"");
  if(W.add&&L.me) nm=L.me;
  if(nm)nm=crewJoin(nm);
  sel=uniq(sel.concat(selectedRoles(nm)));
  if(W.add){ L.roles=baseRoles().filter(r=>r!==L.coverView); sel.forEach(function(r){ if(L.roles.indexOf(r)<0) L.roles.push(r); }); L.role=sel[0]; W.add=false; }
  else { L.roles=sel; L.role=sel[0]; }
  if(nm){ var keep=L.role; sel.forEach(function(r){ L.role=r; if(nm!==myName()&&!(r==="timer"&&S.people.timer)) setMyName(nm); }); L.role=keep; L.me=nm; }
  L.rolesMid=S.mid; saveRoleChoices(sel,true); saveL(); NET.hello(); closeWelcome();
}
var wbox=document.getElementById("wbox");
// Apply explicit host choices only to a new workspace, never when joining.
wbox.addEventListener("click",function(e){
  var type=document.querySelector('[name=startType]:checked');
  if(e.target.id==="wHost"&&typeof RTCPeerConnection!=="function")return;
  if(!type||!e.target.closest("#wHost,#wifiHost,#hostSolo")||NET.mode||S.agenda.u||S.pin.hash)return;
  var format=document.querySelector('[name=startFormat]:checked');
  if(type.value==="general" && format.value==="In person")return;
  const size=document.getElementById("courseSize")?.value;
  if(type.value==="speechcraft"&&!S.meta.week&&["4","6","8","10"].includes(size)){
    const priorStamp=S.meta.u||0;
    S.meta.week=(size==="10"?"Week":"Session")+" 1 of "+size;
    tick(S.meta);saveSessionChoice(priorStamp);
  }
  S.agenda.meetingType=type.value;
  S.agenda.format=format.value;
  tick(S.agenda);commitQuiet();refreshClub();
},true);
wbox.addEventListener("change",function(e){
  if(e.target.name==="startFormat"||e.target.name==="startType")updateHostHint();
});
// Keep the original click target until a pointer gesture has completed.
wbox.addEventListener("pointerdown",function(e){
  if(e.target.closest("[data-wrole],#wNextWho,#wNext"))W.pressing=e.pointerId;
});
function releaseRolePress(e){
  if(W.pressing==null||e.pointerId!=null&&W.pressing!==e.pointerId)return;
  W.pressing=null;
  if(W.deferredConnection){
    W.deferredConnection=false;
    setTimeout(function(){if(W.step==="connect")refreshWelcome();},300);
  }
  if(W.deferredRoles){
    W.deferredRoles=false;
    setTimeout(function(){
      if(W.pressing==null&&W.step==="role"&&document.getElementById("welcome").classList.contains("on"))wRefreshWho();
    },300);
  }
}
window.addEventListener("pointerup",releaseRolePress,true);
window.addEventListener("pointercancel",releaseRolePress,true);
window.addEventListener("blur",releaseRolePress);
wbox.addEventListener("change",function(e){
  if(e.target.id==="crewLink")W.linkPerson=e.target.checked?e.target.parentElement.dataset.id:"";
});
wbox.addEventListener("input",function(e){ if(e.target.id==="roleSearch"){ filterRoles(); return; } if(e.target.id!=="wName") return; W.name=e.target.value;
  // Save the exact text immediately. Avoid rebuilding every role card per keystroke.
  clearTimeout(W.nameRefresh);
  const field=e.target;
  W.nameRefresh=setTimeout(()=>{if(field.isConnected&&W.step==="role")wRefreshWho();},100); });
wbox.addEventListener("click",function(e){
  var t=e.target, b;
  if(t.closest("#wPractice")){ location.href=practiceUrl(true); return; }
  if(t.closest("#guestRole")){
    var search=document.getElementById("roleSearch");
    search.value="";filterRoles();
    var member=document.querySelector("[data-wrole=member]");
    if(member.getAttribute("aria-pressed")!=="true")member.click();
    document.getElementById("wNext").focus();return;
  }
  if((b=t.closest("[data-wrole]"))){ var r=b.dataset.wrole; W.sel=W.sel||[]; var i=W.sel.indexOf(r); if(i>=0) W.sel.splice(i,1); else W.sel.push(r); wRefreshWho(); return; }
  if((b=t.closest("[data-wname]"))){ W.name=b.dataset.wname; var ni=document.getElementById("wName"); if(ni) ni.value=""; var td=uniq(agendaRolesFor(W.name).concat(selectedRoles(W.name))); if(!W.add) W.sel=td.slice(); wRefreshWho(); return; }
  if(t.closest("#wSelToday")){ W.sel=uniq((W.sel||[]).concat(agendaRolesFor(wName().trim()),selectedRoles(wName()))); wRefreshWho(); return; }
  if(t.closest("#wNext")){ wFinish(); return; }
  if(t.closest("#wNextWho")||t.closest("#wChange")){ if(NET.mode==="join"&&(!NET.synced||NET.status!=="on")) return; W.step="role"; renderWelcome(); return; }
  if(t.closest("#wToJoin")||t.closest("#wToJoin2")){ if(W.add) return; W.step="connect"; renderWelcome(); return; }
  if(t.closest("#wCancel")){ W.add=false; closeWelcome(true); return; }
  if(t.closest("#wJoin")){lookupCode(document.getElementById("wCode").value);return;}
  if(t.closest("#wHost")){ if(!onlineSupported())return; startHost(makeCode()); renderWelcome(); return; }
  if(t.closest("#wRejoin")){ var lc=L.lastCode; W.code=lc; if(L.lastHost) startHost(lc); else startJoin(lc); W.auto=true; renderWelcome(); return; }
  if(t.closest("#wSolo2")){ if(NET.mode==="join"&&!NET.synced) return; closeWelcome(true); return; }
  if(t.closest("#wExitPractice")){exitPractice();return;}
  if(t.closest("#entryMenu")){showEntryMenu(t.closest("button"));return;}
  if(t.closest("#entryGuide")){showGuide(t.closest("button"));return;}
  if(t.closest("#prepareNext")){
    // WebKit pointer activation may leave focus on the page body.
    t.closest("#prepareNext").focus({preventScroll:true});
    prepareNextMeeting();return;
  }
  if(t.closest("#showHost")){showHost(true);return;}
  if(t.closest("#backJoin")){showHost(false);return;}
  if(t.closest("#wSolo,#hostSolo")){ if(L.setup&&!W.fresh){ closeWelcome(true); return; } W.step="role"; renderWelcome(); return; }
  if(t.closest("#wDone")){ if(NET.mode==="join"&&(!NET.synced||NET.status!=="on")) return; closeWelcome(true); return; }
  if(t.closest("#wLeave")){ stopNet(false); W.code=""; W.step="connect"; document.getElementById("welcome").classList.add("on"); renderWelcome(); return; }
  if(t.closest("#wCopyCode")){ try{ navigator.clipboard.writeText(fmtCode(NET.code)); t.textContent="Copied ✓"; }catch(err){} return; }
  if(t.closest("#wCopyLink")){ try{ navigator.clipboard.writeText(inviteLink(NET.code)); t.textContent="Link copied ✓"; }catch(err){} return; }
});
wbox.addEventListener("keydown",function(e){
  if(e.key!=="Enter") return;
  if(e.target.id==="wCode"){ e.preventDefault(); document.getElementById("wJoin").click(); }
  if(e.target.id==="wName"){ e.preventDefault(); var b=document.getElementById("wNext"); if(b&&!b.disabled) b.click(); }
});

