const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
module.exports=async()=>{
 const source=name=>fs.readFileSync(path.join(__dirname,"../src/js/core",name+".js"),"utf8");
 const wifi=source("wifi"),sync=source("sync"),queue=[],sent=[],room={};
 const env={atob,setTimeout:fn=>queue.push(fn),NET:{room,mode:"host",synced:true,act:{send:m=>sent.push(m)}},S:{mid:"first"},flags:m=>m};
 vm.runInNewContext(wifi.slice(wifi.indexOf("function wifiDuplicateFilter"),wifi.indexOf("function wifiStart"))+
 sync.slice(sync.indexOf("function scheduleWifiRepair"),sync.indexOf("function onMsg")),env);
 const scope={setTimeout,clearTimeout},wire=[],groups=[];
 vm.runInNewContext(source("wifi-links"),scope);
 const batch=scope.wifiForwardQueue(frame=>wire.push(frame),frames=>{groups.push(frames.length);wire.push(...frames)});
 const sentFrames=Array.from({length:70},(_,i)=>String(i));
 sentFrames.forEach(batch.push);batch.flush();
 assert.deepEqual(groups,[32,32,6]);assert.deepEqual(wire,sentFrames);
 batch.push("small");batch.push("x".repeat(131073));
 assert.deepEqual(wire.slice(-2),["small","x".repeat(131073)]);
 batch.push("stale");batch.cancel();batch.flush();assert(!wire.includes("stale"));
 const applied=[],started=[];
 let done=0,live=true,release;
 const blocked=new Promise(resolve=>release=resolve);
 const receive=env.wifiOrderedReceiver(async frame=>{
   started.push(frame);
   if(frame==="bad")throw Error("invalid");
   if(frame==="slow")await blocked;
   return frame;
 },packet=>applied.push(packet),()=>done++,()=>live);
 for(const name of ["first","slow","bad","fast"])receive(name,true);
 await new Promise(r=>setImmediate(r));
 assert.equal(started.length,4);assert.deepEqual(applied,["first"]);
 release();await new Promise(r=>setImmediate(r));
 assert.deepEqual(applied,["first","slow","fast"]);assert.equal(done,4);
 receive("old room",true);live=false;await new Promise(r=>setImmediate(r));
 assert.equal(done,4);
 const dup=env.wifiDuplicateFilter();
 for(const direction of [false,true]){
   assert.equal(dup("same",direction),false);
   assert.equal(dup("same",direction),true);
 }
 for(let i=0;i<300;i++)assert(!dup(String(i),true));
 assert(!dup("same",true));
 const frame=Buffer.alloc(50000,239);
 assert.deepEqual(Buffer.from(env.wifiDecodeFrame(frame.toString("base64"))),frame);
 for(let i=0;i<14;i++)env.scheduleWifiRepair(room);
 assert.equal(queue.length,1);
 env.S={mid:"first",edit:"during wait"};queue.shift()();
 assert.equal(sent.length,1);assert.equal(sent[0].state.edit,"during wait");
 for(const change of [()=>env.S.mid="next",()=>env.NET.mode="join",()=>env.NET.room={}]){
   env.NET.mode="host";env.scheduleWifiRepair(room);change();queue.shift()();
   assert.equal(sent.length,1);
 }
};
