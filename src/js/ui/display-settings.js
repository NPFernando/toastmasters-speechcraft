/* ---------- display settings (per device) ---------- */
function textOptionsHTML(){
  return '<label class="sizeChoice">Text size<select class="t" data-text-size><option value="standard">Standard</option><option value="large">Large</option><option value="extra">Extra large</option></select></label>';
}
document.getElementById("textOptions").innerHTML=textOptionsHTML();
function applyDisplay(){
  var r=document.documentElement, th=L.theme||"auto";
  if(th==="auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme",th);
  r.classList.toggle("big",!!L.big);
  document.querySelectorAll("[data-theme-set]").forEach(function(b){ b.classList.toggle("on",b.dataset.themeSet===th); b.setAttribute("aria-pressed",String(b.dataset.themeSet===th)); });
  r.classList.toggle("extraText",!!L.big&&!!L.extraText);
  document.querySelectorAll("[data-text-size]").forEach(s=>s.value=!L.big?"standard":L.extraText?"extra":"large");
}
document.addEventListener("click",function(e){ var b=e.target.closest("[data-theme-set]"); if(b){ L.theme=b.dataset.themeSet; saveL(); applyDisplay(); } });
document.addEventListener("change",e=>{
  if(!e.target.matches("[data-text-size]"))return;
  L.big=e.target.value!=="standard";L.extraText=e.target.value==="extra";
  saveL();applyDisplay();
});
applyDisplay();
