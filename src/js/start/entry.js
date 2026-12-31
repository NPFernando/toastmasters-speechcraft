/* Welcome actions share one visual language across the browser and WebView. */
function welcomeIcon(name){
  var paths={
    role:"M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M9.5 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8M16 11l2 2 4-5",
    now:"M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14",
    report:"M5 3h10l4 4v14H5zM14 3v5h5M9 16v-3M12 16v-6M15 16v-2",
    more:"M5 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2M12 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2M19 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2",
    menu:"M4 6h16M4 12h16M4 18h16",
    qr:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3M14 21h3M21 21h-1",
    wifi:"M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20v-1",
    plus:"M12 4v16M4 12h16",right:"M9 5l7 7-7 7",back:"M20 12H4M11 5l-7 7 7 7",
    calendar:"M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
    clock:"M12 4a9 9 0 1 0 .01 0M12 8v5l3 2M10 2h4",
    people:"M10 11a4 4 0 1 0-.01 0M3 21v-2a7 6 0 0 1 14 0v2M17 4q5 4 0 7M19 14q3 1 3 6",
    book:"M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
    screen:"M3 4h18v13H3zM12 17v4M8 21h8",
    image:"M3 3h18v18H3zM3 17l6-6 5 5 3-3 4 4M16 9a1.5 1.5 0 1 0-.01 0",
    close:"M6 6l12 12M18 6L6 18",check:"M4 12l5 5 11-11",
    help:"M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2"
  };
  return '<svg aria-hidden="true" class="mcIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function entryRow(id,icon,title,hint){
  return '<button class="entryRow" id="'+id+'">'+welcomeIcon(icon)+'<span>'+title+(hint?'<small>'+hint+'</small>':'')+'</span>'+welcomeIcon("right")+'</button>';
}
function hostChoices(name,title,choices){
  return '<fieldset><legend>'+title+'</legend>'+choices.map(function(c,i){
    const extra=name==="startType"&&i===2?'<details><summary>More options</summary>':"";
    return extra+'<label class="hostChoice"><input type="radio" name="'+name+'" value="'+c[0]+'"'+(!i?' checked':'')+'>'+
      welcomeIcon(c[1])+'<span><span class="hostTypeLabel">'+c[2]+'</span><small>'+c[3]+'</small></span>'+welcomeIcon("check")+'</label>'+(name==="startType"&&i===choices.length-1?'</details>':'');
  }).join("")+(name==="startType"?'<label class="f" id="courseChoice" hidden>Course length<select class="t" id="courseSize"><option value="">Choose later or resume a session</option><option value="4">4 sessions</option><option value="6">6 sessions</option><option value="8">8 sessions</option><option value="10">10 weeks</option></select></label>':"")+'</fieldset>';
}
function hostPanel(setup){
  var types=[["club","people",meetingTypes.club,"Club roles, speeches and voting"],
    ["speechcraft","book",meetingTypes.speechcraft,"Speechcraft or another speaking programme"],["general","calendar","General meeting","Use a flexible agenda"],["workshop","screen",meetingTypes.workshop,"Presentations and group activities"]];
  var formats=[["In person","people","In person","Everyone is in the room"],["Online","screen","Online","Everyone joins remotely"],["Hybrid","wifi","Hybrid","In the room and online"]];
  return '<section id="hostPanel" hidden><button id="backJoin" class="linkbtn">'+welcomeIcon("back")+' Back to join</button>'+
    '<h3 tabindex="-1">'+(setup?'Start a meeting':'Host this meeting')+'</h3>'+
    (packagedPortal?'<p class="saved">App files installed · Nearby meetings work on shared Wi-Fi without internet.</p>':'')+
    (setup?'<div class="hostChoices">'+hostChoices("startType","What are you hosting?",types)+
      hostChoices("startFormat","How will people attend?",formats)+'</div>':
    '<p>'+esc(meetingLabel())+' · '+esc(S.agenda.format||(S.agenda.onlineLink?"Online":"In person"))+'</p><p>Hosting shares the current meeting. Change its type or format in Coordinator settings.</p>')+
    '<div class="hostActions">'+(setup?'<strong id="hostReview" aria-live="polite"></strong>':'')+'<button class="linkbtn" id="beforeHost" aria-haspopup="dialog">What should I prepare?</button><p class="saved" id="hostHint" role="status"></p>'+
    (localJoinAvailable()?'<button class="btn primary" id="wifiHost">Host on local Wi-Fi</button>':'')+
    '<button class="btn'+(localJoinAvailable()?'':' primary')+'" id="wHost">Start with an online code</button>'+
    '<button class="btn" id="hostSolo">Use this device only</button></div></section>';
}
function updateHostHint(){
  var hint=document.getElementById("hostHint");
  if(!hint)return;
  var format=document.querySelector('[name=startFormat]:checked')?.value||S.agenda.format||(S.agenda.onlineLink?"Online":"In person");
  var local=document.getElementById("wifiHost"),online=document.getElementById("wHost");
  var review=document.getElementById("hostReview");
  var type=document.querySelector("[name=startType]:checked");
  const course=document.getElementById("courseChoice");
  if(course)course.hidden=type?.value!=="speechcraft";
  if(review&&type)review.textContent=type.closest("label").querySelector(".hostTypeLabel").textContent+" / "+format;
  if(local)local.hidden=format==="Online";
  online.classList.toggle("primary",!local||format==="Online");
  hint.textContent=format==="Online"?"Share the code with remote participants. Internet required.":
    !local?"An online code needs internet. For local Wi-Fi hosting, use Android or the laptop launcher.":
    format==="Hybrid"?"Start on Wi-Fi, then share online from the coordinator’s connection panel. Or use an online code for everyone.":
    "On the same Wi-Fi? Host locally without internet. An online code needs internet.";
}
function showHost(open){
  var panel=document.getElementById("hostPanel");
  if(!panel)return;
  document.getElementById("joinPanel").hidden=open;
  panel.hidden=!open;
  updateHostHint();
  document.getElementById("welcome").scrollTop=0;
  (open?panel.querySelector("h3"):document.getElementById("showHost")).focus({preventScroll:true});
}
function welcomeDialog(title,html,trigger){
  var d=document.createElement("dialog");
  d.className="mcDialog";
  d.setAttribute("aria-labelledby","entryTitle");
  d.innerHTML='<div class="dialogHead"><h2 id="entryTitle">'+title+'</h2><button type="button" class="iconBtn" aria-label="Close">'+welcomeIcon("close")+'</button></div>'+html;
  d.querySelector(".iconBtn").onclick=()=>d.close();
  d.onclose=()=>{d.remove();if(trigger.isConnected&&!document.querySelector("dialog[open]")&&!trigger.closest("[inert]"))trigger.focus();};
  document.body.appendChild(d);d.showModal();return d;
}
function showEntryMenu(trigger){
  var d=welcomeDialog("Menu",'<h3>Appearance</h3><div class="seg" role="group" aria-label="Appearance">'+
    ["auto","light","dark"].map(key=>'<button data-theme-set="'+key+'">'+key[0].toUpperCase()+key.slice(1)+'</button>').join("")+'</div>'+
    textOptionsHTML()+'<div class="dialogActions"><button id="guideMenu" class="btn">Quick guide</button><button class="btn" id="entryPrivacy">Privacy &amp; backups</button><button class="btn" id="entryLegal">About &amp; licences</button><button class="btn" id="wReport">Report a problem</button><a href="'+REPO_URL+'" target="_blank" rel="noopener">Source code</a><a href="'+REPO_URL+'/issues" target="_blank" rel="noopener">Known issues</a></div>',trigger);
  if(PRACTICE){
    const leave=document.createElement("button");
    leave.id="entryExitPractice";leave.className="btn";leave.textContent="Exit practice · Return to real meetings";
    leave.onclick=exitPractice;
    d.querySelector(".dialogActions").prepend(leave);
  }
  if(offlineWeb()||packagedPortal){
    var offline=document.createElement("button");
    offline.className="btn";offline.textContent="Offline readiness";
    offline.onclick=()=>{d.close();showOfflineCheck(trigger);};
    d.querySelector(".dialogActions").appendChild(offline);
  }
  var manual=document.getElementById("manualConnection");
  if(manual&&!document.getElementById("joinPanel").hidden){
    var help=document.createElement("button");help.className="btn";help.textContent="Trouble joining on Wi-Fi?";
    d.querySelector(".dialogActions").prepend(help);
    help.onclick=()=>{
      d.addEventListener("close",()=>{manual.hidden=false;manual.querySelector("details").open=true;document.getElementById("wifiIP").focus();},{once:true});
      d.close();
    };
  }
  applyDisplay();
  d.querySelector("#entryLegal").onclick=()=>{
    d.close();
    d.remove();
    welcomeDialog("About &amp; licences",document.getElementById("legalText").innerHTML,trigger);
  };
  d.querySelector("#entryPrivacy").onclick=()=>{d.close();meetingFiles.centre(trigger);};
  d.querySelector("#guideMenu").onclick=()=>{d.close();showGuide(trigger);};
  d.querySelector("#wReport").onclick=()=>{d.close();openFb();};
}
function showGuide(trigger){
  var d=welcomeDialog("Quick guide",'<div id="guideStep" aria-live="polite"></div><div id="guidePaths" class="dialogActions" hidden><button class="btn" data-path="wCode">Enter a code</button><button class="btn" data-path="showHost">Host</button><button class="btn" data-path="wSolo">Work offline</button></div><div class="dialogActions"><button class="btn primary" id="guideNext"></button><button class="btn" id="guidePrev">Back</button></div>',trigger);
  var steps=[
    ["Join or host",localJoinAvailable()?"To host, choose Start a meeting. To join, enter the host’s code, scan their QR or find the meeting on this Wi-Fi. Compare the six digits with the host before joining locally.":"To host, choose Start a meeting. To join, enter the host’s online code or scan a QR invitation. To find nearby meetings, use the Android app or laptop launcher."],
    ["Choose your role","Use the name on the agenda. Pick all your roles, such as Timer and Evaluator. For voting and feedback without a speaking role, choose Participant. Use Role options to open My checklist for each role."],
    ["Keep your work","Check the connection and saved status before leaving. If a save fails, keep the app open while it retries. Practise uses separate sample data."]
  ];
  var at=0,next=d.querySelector("#guideNext"),prev=d.querySelector("#guidePrev");
  const paths=d.querySelector("#guidePaths");
  paths.onclick=e=>{
    const id=e.target.closest("[data-path]")?.dataset.path;
    if(!id)return;
    d.addEventListener("close",()=>{
      const target=document.getElementById(id);
      if(id==="wCode")target?.focus();else target?.click();
    },{once:true});
    d.close();
  };
  function drawStep(){
    paths.hidden=at!==2;
    paths.querySelectorAll("button").forEach(b=>{b.hidden=!document.getElementById(b.dataset.path)?.getClientRects().length;});
    d.querySelector("#guideStep").innerHTML='<div class="eyebrow">Step '+(at+1)+' of 3</div><h3>'+steps[at][0]+'</h3><p>'+steps[at][1]+'</p>';
    next.textContent=at===2?"Done":"Next";prev.hidden=!at;
    if(!at)next.focus();
  }
  prev.onclick=()=>{at--;drawStep();};
  next.onclick=()=>{if(at===2)d.close();else{at++;drawStep();}};
  drawStep();
}
