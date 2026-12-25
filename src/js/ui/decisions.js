/* A dismissed question never commits. Never apply a choice to a different meeting. */
function askAction(action,message,options){
  options=options||{};
  if(document.querySelector("dialog.decision[open]"))return Promise.resolve(false);
  var mid=S.mid, role=L.role, room=NET.room, opener=document.activeElement;
  var dialog=document.createElement("dialog");
  dialog.className="mcDialog decision";
  dialog.setAttribute("aria-labelledby","decisionTitle");
  dialog.setAttribute("aria-describedby","decisionText");
  dialog.innerHTML='<h2 id="decisionTitle">'+esc(options.title||action)+'</h2>'+
    '<p id="decisionText"></p>'+(options.choices||"")+
    '<div class="dialogActions"><button type="button" class="btn" autofocus data-cancel>Cancel</button>'+
    '<button type="button" class="btn primary" data-accept>'+esc(action)+'</button></div>';
  dialog.querySelector("p").textContent=message;
  document.body.appendChild(dialog);
  return new Promise(function(resolve){
    var choice=false;
    dialog.querySelector("[data-cancel]").onclick=()=>dialog.close();
    dialog.querySelector("[data-accept]").onclick=()=>{
      choice=dialog.querySelector("input:checked")?.value||true;
      dialog.close();
    };
    dialog.onkeydown=e=>{if(e.key==="Escape")e.stopPropagation();};
    dialog.onclose=()=>{
      dialog.remove();
      if(opener?.isConnected&&!opener.closest("[inert]"))opener.focus({preventScroll:true});
      if(choice&&(mid!==S.mid||role!==L.role||room!==NET.room)){
        setSaved("Meeting changed. Review the action again.");choice=false;
      }
      resolve(choice);
    };
    dialog.showModal();
  });
}
function showMeetingNotice(title,message){
  var d=welcomeDialog(title,"<p></p>",document.activeElement||document.body);
  d.querySelector("p").textContent=message;
}
