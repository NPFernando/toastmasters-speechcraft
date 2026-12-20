/* ---------- merge (for live sync and restore) ---------- */
function mergeColl(a,b,dead,mergeRecord){
  var m={};
  a.forEach(function(x){ m[x.id]=x; });
  b.forEach(function(x){ var y=m[x.id]; if(y&&mergeRecord){ m[x.id]=mergeRecord(y,x); return; } if(!y||x.u>y.u||(x.u===y.u&&/^(v|role|field|note|live|report)\|/.test(x.id)&&stable(x)>stable(y))) m[x.id]=clone(x); });
  var out=Object.keys(m).map(function(k){return m[k];}).filter(function(x){ return !(dead[x.id]>=x.u); });
  out.sort(function(p,q){ return (p.ord-q.ord)||(p.id<q.id?-1:p.id>q.id?1:0); });
  return out;
}
// A partition can produce two valid stops for the same clock. Keep one
// report row and retain the original clock readings for later review.
function mergeTimingRow(a,b){
  var winner=a.u===b.u?(stable(a)>stable(b)?a:b):(a.u>b.u?a:b);
  if(!Number.isFinite(a.start)||a.start!==b.start||a.clockOwner!==b.clockOwner)
    return clone(winner);
  var ended=[a,b].filter(r=>Number.isFinite(r.end));
  if(!ended.length)return clone(winner);
  if(ended.length===1)return clone(ended[0]);
  var row=clone(winner), stops=new Map();
  for(var r of ended){
    var previous=Array.isArray(r.stopHistory)?r.stopHistory:[];
    for(var item of [r,...previous]){
      if(!Number.isFinite(item?.end))continue;
      var pz=Number.isFinite(item.pz)?item.pz:0;
      stops.set(item.end+','+pz,{end:item.end,pz:pz});
    }
  }
  if(stops.size>1){
    row.stopHistory=Array.from(stops.values()).sort((x,y)=>x.end-y.end||x.pz-y.pz);
    row.end=row.stopHistory[0].end;
    row.pz=row.stopHistory[0].pz;
  }
  return row;
}
function meetingEmpty(st){ return !COLLS.some(function(p){return getColl(st,p).length;}) && !st.gram.wotd; }
