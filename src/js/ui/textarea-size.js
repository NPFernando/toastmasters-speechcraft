/* Older browsers need help fitting multiline fields to their content. */
(function(){
  if(CSS.supports("field-sizing","content")) return;
  var selector="textarea.t";
  function fitTextarea(field){
    if(!field.clientWidth) return;
    field.style.height="auto";
    var border=field.offsetHeight-field.clientHeight;
    field.style.height=(field.scrollHeight+border)+"px";
  }
  // Do not observe geometry that we write. WebKit may report a resize loop
  // even when the write is deferred to the next animation frame.
  var pending=new Set(), fitFrame=0;
  function scheduleFit(field){
    pending.add(field);
    if(!fitFrame)fitFrame=requestAnimationFrame(function(){
      fitFrame=0;
      pending.forEach(function(el){if(el.isConnected)fitTextarea(el);});
      pending.clear();
    });
  }
  function fitVisibleFields(){document.querySelectorAll(selector).forEach(scheduleFit);}
  window.addEventListener("resize",fitVisibleFields);
  document.fonts?.ready.then(fitVisibleFields);
  document.addEventListener("toggle",fitVisibleFields,true);
  document.addEventListener("focusin",function(e){if(e.target.matches(selector))scheduleFit(e.target);});
  document.addEventListener("change",function(e){if(e.target.matches("[data-text-size]"))fitVisibleFields();});
  function trackTextareas(node,track){
    if(node.nodeType!==1) return;
    function trackField(field){
      if(track&&field.isConnected){ scheduleFit(field); }
      else if(!field.isConnected){ pending.delete(field); }
    }
    if(node.matches(selector)) trackField(node);
    node.querySelectorAll(selector).forEach(trackField);
  }
  new MutationObserver(function(records){
    records.forEach(function(record){
      record.removedNodes.forEach(function(node){trackTextareas(node,false);});
      record.addedNodes.forEach(function(node){trackTextareas(node,true);});
    });
  }).observe(document.body,{childList:true,subtree:true});
  trackTextareas(document.body,true);
  document.addEventListener("input",function(event){
    if(event.target.matches(selector)) fitTextarea(event.target);
  });
})();
