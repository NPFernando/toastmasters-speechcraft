/* ---------- first-time tips for each role ---------- */
var TIPS={
  keynote:["Confirm the topic and time with the host.","Share the introduction and materials before the session.","Ask the Timer to check the speaking limits before you begin."],
  coord:["Set your Coordinator PIN, then add the group's members once; they're remembered every week.","Fill in the role players and agenda. Everyone's screens update, and 📄 Print agenda makes the sheet.","At the end, tap 🏁 Finish meeting, then ⤓ Save meeting record."],
  president:["Your agenda times are at the top; tick each opening step as you go.","Add guests as they arrive (or the Sergeant at Arms will) and welcome them by name.","At the close, the award winners appear here once the meeting host reveals the votes."],
  saa:["Work through the 'Before the meeting' list while you set up the room.","Add each guest to the shared guest list; the President sees them straight away.","Tick 'After the meeting' when the room is packed up."],
  tmod:["Tap ▶ Start the meeting when the President hands over; then Next ▶ for each agenda item.","The run-sheet shows if you're on time or behind. Running late? +5 min or ⟳ Next starts now moves the rest of the agenda; you can also move a late item to the end or skip it.","Open and reveal the votes from here at the end. 🎯 Focus shows just Now / Next."],
  ge:["Your evaluation team and who evaluates whom are listed for you.","Call for the Timer, Filler counter and Grammarian reports; their results appear here.","Open and close voting, and write your overall notes as the meeting goes."],
  timer:["Plan speakers ahead with + Add to list, or just press Start speaker.","Show green, amber and red as the screen tells you; your phone vibrates at each signal.","Copy report text gives your report. 🎯 Focus shows big Start buttons."],
  ttm:["Add your topics before the meeting, one per line.","Pick or 🎲 randomise a topic, show it on screen, then type who takes it and tap Call speaker.","The Timer gets each speaker's name automatically."],
  rrm:["Add your Round Robin questions before the meeting.","Tap a name to queue them on the Timer (using the shared bell limit).","Show the question on screen with 📺 so everyone can read it."],
  ah:["When the Timer starts someone, their name appears here automatically.","Tap a word each time you hear it.","🎯 Focus gives big buttons with Undo. Copy report text gives your report."],
  gram:["Draft the word, meaning and example, then tap Reveal to everyone when you introduce it.","Tap +1 each time a speaker uses it, and note good phrases and slips.","🎯 Focus gives a big +1 button. Copy report text gives your report."],
  speaker:["Add your speech title and objectives so your evaluator and the meeting host can see them.","When the Timer starts you, your screen shows your time and the green / amber / red signal.","Set a feedback PIN so only you can read your evaluation."],
  seval:["Your speaker and their speech title are listed under 'Your speakers'.","Write Commend · Recommend · Commend; it stays a private draft.","Tap Submit when you're done; only the speaker can read it."],
  tteval:["Pick each impromptu speaker you're evaluating.","Write Commend · Recommend · Commend; it stays a private draft.","Tap Submit when you're done; only the speaker can read it."],
  member:["Tap In person / Online / Can't make it so the Coordinator knows.","Vote when voting opens, and send private notes to speakers.","Set a feedback PIN to read the feedback written for you."]
};
/* One set of real controls per role. Shortcuts focus them without performing an action. */
var taskMap={
  coord:["Plan the meeting","Check attendance and assignments before sharing the agenda.",["Setup","[data-cotab=setup]"],["Agenda","[data-cotab=agenda]"],["People","[data-cotab=people]"],["Records","[data-cotab=after]"]],
  speaker:["Prepare your speech","Share your title and objectives. Your timer appears above when you speak.",["Title","[data-sp=title]"],["Feedback","#cardOpen,#fbPin,#fbPin1"]],
  timer:["Time a speaker","Select the speech category first. Check the name and limits before starting.",["Speaker","#qname"],["Signals","#timerDemoStart"],["Results","#panelStats"]],
  tmod:["Lead the agenda","Start the next item only when the room is ready.",["Run sheet","#runNext,#runStart"],["Agenda copy","#agPrint"]],
  ge:["Coordinate evaluations","Check the evaluation team and call for each report.",["Notes","#geObservationText,textarea"],["Report","#geReport"],["Voting","#openVote"]],
  ttm:["Run impromptu speaking","Select a topic and call a speaker. Their name goes to the Timer.",["Topics","textarea"],["Speaker","input[type=text],input[list]"]],
  rrm:["Lead Round Robin","Start with a question. Queue each person when it is their turn.",["Question","#rrQ,#rrQText"],["Choose a speaker","#rrRandom"]],
  ah:["Count filler words","Check the speaker before recording a word. Use minus to correct an extra tap.",["Counters","[data-plus]"],["Words","#wordAdd"]],
  gram:["Record language highlights","Choose the speaker before recording usage and examples.",["Speaker","#gramSpeakerName"],["Phrases","#goodInput"],["Corrections","#slipInput"]],
  member:["Take part","Confirm attendance and send feedback. Vote when the ballot opens.",["Feedback","#noteTo"],["Vote","#openVote"],["My notes","#cardName"]],
  keynote:["Present a topic","Check the introduction, objectives and time limit with the host.",["Topic","[data-ag=ktopic],input"],["Timing","#keynoteQueue"]],
  president:["Open and close","Welcome guests, follow the checklist and announce the results.",["Guests","#gName"],["Notes","#presNotes"]],
  saa:["Prepare the room","Check the room or online setup, then welcome guests.",["Checklist","input[type=checkbox],.chk"],["Guests","#gName"]],
  seval:["Evaluate a speech","Choose the assigned speaker. Keep the evaluation private until it is ready.",["Speaker","[data-assign],select"],["Draft","textarea"],["Submit review","#evSubmit"]],
  tteval:["Evaluate impromptu speeches","Check the speaker for each topic before writing feedback.",["Speaker","[data-assign],select"],["Draft","textarea"],["Submit review","#evSubmit"]]
};
function taskContext(){
  if(L.role==="coord"&&!coordUnlocked())return ["Coordinator access","Unlock with your PIN before changing the agenda or preparing another meeting.",["PIN","#pinIn,#pin1"]];
  if(L.role==="timer"&&runningList().length)return ["Timing in progress","Keep the clock in view. Stop only when the speaker finishes.",["Live controls","#live [data-act=livestop]"]];
  if(L.role==="speaker"&&document.querySelector("#nowStrip .mecard"))return ["Your turn","Watch the timing signals above. Finish when your speech is complete.",["Live controls","#nowStrip .mecard"]];
  return taskMap[L.role];
}
function taskTarget(selector){
  return document.querySelector(selector.startsWith("#live ")||selector.startsWith("#nowStrip ")?selector:"#view :is("+selector+")");
}
function renderTasks(){
  refreshTourOffer();
  var root=document.getElementById("roleTasks");
  var task=taskContext();
  root.hidden=!task||curView()!=="role"||inFocus();
  if(root.hidden)return;
  var links=task.slice(2).map(function(pair,index){
    return taskTarget(pair[1])?'<button class="taskLink" data-task="'+index+'">'+pair[0]+'</button>':"";
  }).join("");
  var cue=liveRoleStatus(L.role);
  var html='<div class="taskTop"><strong>'+task[0]+'</strong><button class="taskLink" data-steps aria-expanded="'+!!L.tipsOpen+'">'+welcomeIcon("help")+' Guide</button></div>'+
    '<div class="taskNext"><b>'+esc(cue||"Next step")+'</b> '+esc(task[1])+'</div>'+
    (links?'<div class="taskLinks">'+links+'</div>':'')+
    (L.tipsOpen?'<div class="taskSteps"><ol>'+TIPS[L.role].map(step=>'<li>'+esc(step)+'</li>').join("")+'</ol><button class="btn" data-tipsdone>Got it</button> <button class="btn" data-full-guide>Full guide</button></div>':'');
  if(root.taskHTML!==html){
    var old=root.contains(document.activeElement)?document.activeElement:null;
    root.innerHTML=html;root.taskHTML=html;
    if(old){
      var same=Array.from(root.querySelectorAll("button")).find(b=>b.textContent===old.textContent);
      (same||root.querySelector("[data-steps]")).focus({preventScroll:true});
    }
  }
}
document.getElementById("roleTasks").addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b)return;
  if(b.hasAttribute("data-full-guide")){openGuides([L.role]);return;}
  if(b.hasAttribute("data-steps")||b.hasAttribute("data-tipsdone")){
    L.tipsOpen=!L.tipsOpen;saveL();renderTasks();
    document.querySelector("[data-steps]")?.focus({preventScroll:true});return;
  }
  var pair=taskContext()[+b.dataset.task+2];if(!pair)return;
  var target=taskTarget(pair[1]);if(!target)return;
  if(target.hasAttribute("data-cotab")){
    target.click();
    target=taskTarget(pair[1]);if(!target)return;
  }
  for(var p=target.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;
  if(target.tabIndex<0)target.tabIndex=-1;
  target.focus({preventScroll:true});target.scrollIntoView({block:"center"});
});
