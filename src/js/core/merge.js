/* ---------- merge (for live sync and restore) ---------- */
function mergeColl(a,b,dead,mergeRecord){
  var m={};
  a.forEach(function(x){ m[x.id]=x; });
  b.forEach(function(x){ var y=m[x.id]; if(y&&mergeRecord){ m[x.id]=mergeRecord(y,x); return; } if(!y||x.u>y.u||(x.u===y.u&&/^(v|person|duty|role|field|note|live|report)\|/.test(x.id)&&stable(x)>stable(y))) m[x.id]=clone(x); });
  var out=Object.keys(m).map(function(k){return m[k];}).filter(function(x){ return !(dead[x.id]>=x.u); });
  out.sort(function(p,q){ return (p.ord-q.ord)||(p.id<q.id?-1:p.id>q.id?1:0); });
  return out;
}
// A partition can produce two valid stops for the same clock. Keep one
// report row and retain the original clock readings for later review.
function validStopChoice(row,c){
  return c&&c.start===row.start&&Number.isSafeInteger(c.rev)&&c.rev>0&&
    Number.isFinite(c.end)&&Number.isFinite(c.pz)&&Array.isArray(row.stopHistory)&&
    row.stopHistory.some(x=>x?.end===c.end&&x.pz===c.pz);
}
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
    // Independent revisions protect a review from stale peers and clock skew.
    var choice=[a.stopChoice,b.stopChoice].filter(c=>validStopChoice(row,c))
      .sort((x,y)=>y.rev-x.rev||x.end-y.end||x.pz-y.pz)[0];
    if(choice)row.stopChoice=clone(choice);
    else delete row.stopChoice;
    var selected=choice||row.stopHistory[0];
    row.end=selected.end;
    row.pz=selected.pz;
  }
  return row;
}
function meetingEmpty(st){ return !COLLS.some(function(p){return p[0]!=="crew"&&getColl(st,p).length;}) && !st.gram.wotd; }
