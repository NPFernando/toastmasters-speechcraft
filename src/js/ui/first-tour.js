/* A voluntary introduction. Never interrupt entry, timing or a projected screen.
   Only the dismissal preference belongs in local settings. */
var newMeetingUser=!L.setup&&!PRACTICE;
function refreshTourOffer(){
  var offer=document.getElementById("tourOffer");
  var tour=document.getElementById("meetingTour");
  if(tour?.open&&(tour.meetingId!==S.mid||(!tour.liveAtStart&&runningList().length)))tour.close();
  offer.hidden=!(newMeetingUser&&L.setup&&!L.tourDismissed&&curView()==="role"&&
    !inFocus()&&!runningList().length&&!S.wrap.on);
}
(function(){
  var firstSteps={
    coord:"Open Setup to check the meeting type and format. Add members under People before assigning roles.",
    timer:"Use Signals to practise the colours without starting a real speech.",
    speaker:"Open Title to add your speech title and objectives. Keep your feedback PIN private.",
    tmod:"Check the order in Agenda. Use the run sheet to move the meeting forward.",
    ge:"Confirm who is evaluating each speech and where your team will give their reports.",
    ttm:"Prepare a short topic. Check who has already spoken before calling the next person.",
    rrm:"Choose a question everyone can answer briefly, then agree on the speaking order.",
    ah:"Check which sounds and filler words your group wants counted.",
    gram:"Prepare a definition and an example sentence for the Word of the Day.",
    member:"Choose the right speaker before writing feedback, especially if two people share a name.",
    keynote:"Agree on the handover with the host and test any slides or materials.",
    president:"Confirm the guest list and who will lead the meeting after your welcome.",
    saa:"Check the guest welcome and room setup. For online guests, test the audio link.",
    seval:"Ask the speaker which skill they want you to observe.",
    tteval:"Plan a short observation for each speaker and check how much time you have to report."
  };
  var start=document.getElementById("tourStart"), skip=document.getElementById("tourSkip");
  function dismissTour(){
    if(!L.tourDismissed){L.tourDismissed=true;saveL();}
    refreshTourOffer();
  }
  function activeTab(){return document.querySelector("#bnav [aria-current]");}
  skip.onclick=function(){dismissTour();activeTab()?.focus({preventScroll:true});};
  start.onclick=function(){openMeetingTour(start);};
  document.getElementById("tourReplay").onclick=function(){
    if(document.getElementById("moreMenu").classList.contains("on"))openMoreMenu();
    var button=document.getElementById("moreBtn");
    openMeetingTour(button.getClientRects().length?button:document.querySelector('[data-nav="more"]'));
  };
  function openMeetingTour(trigger){
    if(document.querySelector("dialog[open],#proj.on,#stage.on")||document.body.classList.contains("privateTimer"))return;
    var ids=uniq([L.role].concat(myRoles())).filter(id=>roleObj(id)&&ROLE_GUIDE[id]&&taskMap[id]);
    if(!ids.length)return;
    var d=welcomeDialog("Meeting tour",
      '<div class="tourTrack" aria-hidden="true"><span></span><span></span><span></span></div>'+
      '<label class="f" id="tourPicker">Preview role<select class="t" id="tourRole"></select></label>'+
      '<div id="tourContent" aria-live="polite" aria-atomic="true"></div>'+
      '<div class="tourActions"><button class="linkbtn" id="tourLeave">Skip</button>'+
      '<button class="btn" id="tourBack">Back</button><button class="btn primary" id="tourNext">Next</button></div>',trigger);
    d.id="meetingTour";d.meetingId=S.mid;d.liveAtStart=runningList().length>0;
    var picker=d.querySelector("#tourRole"), back=d.querySelector("#tourBack"), next=d.querySelector("#tourNext"), index=0;
    ids.forEach(id=>picker.add(new Option(roleObj(id).name,id)));
    d.querySelector("#tourPicker").hidden=ids.length<2;
    function drawTour(){
      var id=picker.value,guide=ROLE_GUIDE[id],task=taskMap[id];
      var pages=[
        [task[0],task[1],firstSteps[id]||guide.before[0]],
        ["Follow the meeting","Use My role for your tools, Now for the current activity and Agenda to see what’s next.",guide.during[0]],
        ["Before you leave",guide.after[0],"Check Report and your save status. If saving fails, keep the app open while it retries. Replay this tour from More."]
      ];
      var step=pages[index];
      d.querySelectorAll(".tourTrack span").forEach((n,i)=>n.classList.toggle("done",i<=index));
      d.querySelector("#tourContent").innerHTML='<p class="tourLabel">'+(index+1)+' of 3 · '+esc(roleObj(id).name)+'</p>'+
        '<h3>'+esc(step[0])+'</h3><p>'+esc(step[1])+'</p><p class="tourCue">'+esc(step[2])+'</p>';
      back.disabled=index===0;next.textContent=index===2?"Finish":"Next";
      d.scrollTop=0;
    }
    function finishTour(){
      dismissTour();d.close();
      if(trigger===start)activeTab()?.focus({preventScroll:true});
    }
    picker.onchange=function(){index=0;drawTour();};
    back.onclick=function(){if(index>0){index--;drawTour();if(back.disabled)next.focus({preventScroll:true});}};
    next.onclick=function(){if(index===2)finishTour();else{index++;drawTour();}};
    d.querySelector("#tourLeave").onclick=finishTour;
    drawTour();
  }
})();
