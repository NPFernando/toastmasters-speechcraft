const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
module.exports=async()=>{
 const source=fs.readFileSync(path.resolve(__dirname,"../src/js/core/sync.js"),"utf8");
 const timers=[],packets=[],errors=[];
 const room={makeAction:()=>({send:async()=>{throw Error("Error sending binary data through RTCDataChannel.");}})};
 const ctx={NET:{room,synced:true},S:{mid:"same"},setStatus:(_,msg)=>errors.push(msg),
   setTimeout:fn=>timers.push(fn),sendAll:message=>packets.push(message)};
 vm.runInNewContext(source.slice(source.indexOf("function rtcMeetingAction("),source.indexOf("function sendAll(")),ctx);
 const action=ctx.rtcMeetingAction(room);
 await action.send({t:"bye"});
 await action.send({t:"state"},{target:"one"});
 assert.equal(timers.length,0);
 await action.send({t:"state"});await action.send({t:"state"});
 ctx.S={mid:"same",revision:2};
 assert.equal(timers.length,1);timers.shift()();
 assert.equal(packets[0].state,ctx.S);
 await action.send(packets[0]);assert.equal(timers.length,0);
 await action.send({t:"state"});ctx.S={mid:"new"};timers.shift()();
 await action.send({t:"state"});ctx.NET.room=null;timers.shift()();
 assert.equal(packets.length,1);
 assert.deepEqual(errors,[]);
};
