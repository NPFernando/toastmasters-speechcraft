// Drag only the sheet heading. Use the normal close path for focus and camera cleanup.
(function(){
  document.addEventListener("pointerdown",function(e){
    var head=e.target.closest("#moreMenu .morehead,dialog.mcDialog[open] .dialogHead");
    if(!head||!e.isPrimary||e.button!==0||e.target.closest("button,a,input,select,textarea")||
       getComputedStyle(head).touchAction!=="pan-x")return;
    var sheet=head.closest("#moreMenu,dialog"),close=head.querySelector("#moreClose,#scanClose,button[aria-label='Close']");
    if(!close||sheet.scrollTop>1)return;
    var motion=!matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Prevent WebKit from starting a text drag after a short swipe.
    e.preventDefault();
    head.setPointerCapture(e.pointerId);
    function move(ev){
      if(ev.pointerId===e.pointerId&&motion)sheet.style.transform="translateY("+Math.max(0,ev.clientY-e.clientY)+"px)";
    }
    function end(ev){
      if(ev.pointerId!==e.pointerId)return;
      head.removeEventListener("pointermove",move);
      ["pointerup","pointercancel","lostpointercapture"].forEach(function(t){head.removeEventListener(t,end)});
      var dy=ev.clientY-e.clientY,from=sheet.style.transform;
      sheet.style.transform="";
      if(ev.type==="pointerup"&&dy>=72&&dy>Math.abs(ev.clientX-e.clientX)&&getComputedStyle(head).touchAction==="pan-x")close.click();
      else if(from&&sheet.animate)sheet.animate([{transform:from},{transform:"none"}],{duration:130,easing:"ease-out"});
    }
    head.addEventListener("pointermove",move);
    ["pointerup","pointercancel","lostpointercapture"].forEach(function(t){head.addEventListener(t,end)});
  });
})();
