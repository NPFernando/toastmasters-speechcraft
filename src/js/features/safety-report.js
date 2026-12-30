/* Private support drafts never enter meeting state, participant sync or app storage. */
let safetyDraft=null;
function openSafetyReport(trigger){
  const d=welcomeDialog("Report abuse privately",
    '<p>Report harmful content or a participant directly to support, even if the organiser is involved. This draft stays out of the meeting.</p>'+
    '<div id="safetyEdit"><label class="f">What are you reporting?<select class="t" id="safetyKind"><option value="content">Harmful content</option><option value="participant">A participant or organiser</option></select></label>'+
    '<label class="f">What happened?<textarea class="t" rows="5" maxlength="3000" id="safetyText" autocomplete="off" spellcheck="false" aria-describedby="safetyHint"></textarea></label>'+
    '<p class="saved" id="safetyHint">Describe the item or person, what happened and when. Leave out PINs, meeting codes and unrelated personal details.</p>'+
    '<button class="btn primary" id="safetyReview">Review report</button></div>'+
    '<div id="safetyPreview" hidden><label class="f">Report for support<textarea class="t" rows="6" id="safetyBody" readonly></textarea></label>'+
    '<p>Copy the report into an email to <strong>support@fernandofamily.com</strong>. Review it and send it yourself. Your email address will be visible to support.</p>'+
    '<div class="dialogActions"><button class="btn" id="safetyBack">Edit</button><button class="btn primary" id="safetyCopy">Copy report</button></div>'+
    (packagedPortal?'<p>Opening a draft shares the reviewed text with your email app. Check the recipient and message before sending.</p><button class="btn" id="safetyEmail">Open email draft</button>':'<p><a href="mailto:support@fernandofamily.com?subject=Speaking%20Club%20Companion%20safety%20report">Open email app</a> and paste the report.</p>')+'</div>'+
    '<p role="status" id="safetyStatus"></p>'+
    '<p class="saved">Nothing is sent automatically. Closing keeps the draft in this tab until you discard it or reload. Copied text and email drafts must be cleared separately.</p>'+
    '<button class="btn" id="safetyDiscard">Discard draft</button>',trigger);
  const get=id=>d.querySelector("#"+id);
  const kind=get("safetyKind"),text=get("safetyText"),body=get("safetyBody"),status=get("safetyStatus");
  if(safetyDraft){kind.value=safetyDraft.kind;text.value=safetyDraft.text;}
  function rememberSafetyDraft(){safetyDraft=text.value?{kind:kind.value,text:text.value}:null;}
  text.oninput=kind.onchange=rememberSafetyDraft;
  function preview(on){
    get("safetyEdit").hidden=on;
    get("safetyPreview").hidden=!on;
    status.textContent="";
    (on?body:text).focus();
  }
  get("safetyReview").onclick=()=>{
    if(!text.value.trim()){status.textContent="Describe what happened before reviewing.";text.focus();return;}
    rememberSafetyDraft();
    body.value="Speaking Club Companion safety report\n"+kind.selectedOptions[0].text+"\n\n"+text.value.trim();
    preview(true);
  };
  get("safetyBack").onclick=()=>preview(false);
  if(packagedPortal)get("safetyEmail").onclick=()=>{
    const opened=prompt("portal:safety-email",body.value)==="opened";
    status.textContent=opened?"Check your mail app to finish. This app cannot confirm delivery.":"No mail app opened. Copy the report and email support manually.";
  };
  get("safetyCopy").onclick=async()=>{
    try{
      await navigator.clipboard.writeText(body.value);
      status.textContent="Copied. Paste into your email app. No email has been sent.";
    }catch{
      if(!d.open)return;
      body.focus();body.select();
      status.textContent="Copy the selected text manually and paste it into your email app.";
    }
  };
  get("safetyDiscard").onclick=()=>{
    safetyDraft=null;text.value="";body.value="";kind.value="content";preview(false);
    status.textContent="Draft discarded from this app.";
  };
}
