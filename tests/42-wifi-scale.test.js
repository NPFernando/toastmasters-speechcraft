// 50 independent encrypted Wi-Fi transports, in-memory radios and a minimal
// meeting consumer. Browser tests cover the real UI, approvals and record merge.
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const T=require("./lib");
const source=["wifi-links","wifi"].map(name=>fs.readFileSync(path.join(T.ROOT,"src/js/core",name+".js"),"utf8")).join("\n");
module.exports=async()=>{
  const net=new Map(),nodes=[],key="12".repeat(16),label="MTEST99";
  const ads=new Set(), noop=()=>{};
  let packets=0;
  function emit(n,msg){queueMicrotask(()=>n.handler?.({data:"wifi:"+msg}));}
  function add(index){
    const n={addr:"192.168.4."+(100+index),links:new Map(),seen:new Set(),active:true};
    nodes.push(n);
    function radio(msg,data){
      const op=msg.slice(12);
      if(op==="mesh")return "yes";
      if(op==="address")return n.addr;
      if(op==="host"){net.set(n.addr,n);emit(n,"ready");}
      if(op==="advertise")data?ads.add(n):ads.delete(n);
      if(op==="search")for(const peer of ads)emit(n,"found:"+peer.addr+" "+label);
      if(op==="dial"){
        const dest=net.get(data);
        if(dest&&dest.active)n.links.set(data,dest);
        emit(n,"peer:"+data+":"+(dest?.active?"ready":"lost"));
      }
      if(op==="hangup")n.links.delete(data);
      if(op==="leave"){net.delete(n.addr);ads.delete(n);n.links.clear();}
      if(!n.active)return "";
      if(op==="cast")for(const dest of n.links.values())if(dest.active){packets++;emit(dest,"data:"+data);}
      if(op==="send")for(const dest of nodes)if(dest.active&&dest.links.has(n.addr)){
        packets++;emit(dest,"peer:"+n.addr+":data:"+data);
      }
      return "";
    }
    // An election can finish before all the replacement sockets are ready.
    // Model the portal's retained rows and ready() snapshot exchange.
    const S={mid:"only",rows:[]};
    const NET={info:{},hello:()=>sendAll({t:"who"}),push(){
      if(n.active&&S.rows.length)sendAll({t:"state",state:S});
    }};
    const sendAll=m=>NET.act.send({...m,host:NET.mode==="host",synced:NET.synced});
    const ctx=n.ctx=vm.createContext({
      crypto:require("node:crypto").webcrypto,btoa,atob,TextEncoder,TextDecoder,
      setInterval,clearInterval,Trystero:{selfId:"user"+index},PRACTICE:false,packagedPortal:true,
      wifiDesktop:()=>false,uid:()=>String(index),document:{getElementById:()=>({addEventListener:noop})},
      window:{crypto:require('node:crypto').webcrypto,prompt:radio,addEventListener:(e,f)=>n.handler=f,removeEventListener:()=>n.handler=null},
      NET,S,L:{conn:{wifi:true,mid:S.mid,label,key,term:1}},saveL:noop,stopNet:noop,
      refreshPeers:noop,setStatus:noop,sendHello:noop,sendAll,
      onMsg(pid,m){NET.info[pid]={last:Date.now()};NET.awaitingSnapshot=false;
        if(m.t==="who"&&NET.mode==="host")NET.push();
        if(m.t==="state")for(const row of m.state.rows){
          n.seen.add(row.id);
          if(!S.rows.some(r=>r.id===row.id))S.rows.push(row);
        }}
    });
    vm.runInContext(source,ctx);
    ctx.wifiStart(index===0,nodes[0].addr,key,label);
    return n;
  }
  const pulse=(n,id)=>{n.ctx.S.rows.push({id,end:45000});n.ctx.NET.push();};
  try{
    for(let i=0;i<50;i++){add(i);await T.sleep(55);}
    await T.eventually(()=>nodes.slice(1).every(n=>n.links.has(nodes[0].addr)),"50 joins",15000);
    pulse(nodes[49],"first");
    await T.eventually(()=>nodes.slice(0,49).every(n=>n.seen.has("first")),"speaker stop to all",20000);
    nodes[0].active=false;
    nodes[0].ctx.NET.room.leave();
    for(const n of nodes.slice(1)){
      n.links.delete(nodes[0].addr);emit(n,"peer:"+nodes[0].addr+":lost");
    }
    await T.eventually(()=>ads.size===1&&nodes.slice(1).every(n=>n.ctx.NET.room.ip===[...ads][0].addr),"single replacement",25000);
    pulse(nodes[48],"second");
    await T.eventually(()=>nodes.slice(1).every(n=>n===nodes[48]||n.seen.has("second")),"post-election delivery",15000);
    T.assert.ok(nodes.slice(1).every(n=>n.ctx.S.rows.length===2));
    T.assert.ok(nodes.every(n=>n.links.size<=6));
    console.log("50 transports, 49 after loss, frames",packets);
  }catch(error){
    console.log("frames",packets,"advertising",[...ads].map(n=>n.addr),"leaders",Array.from(new Set(nodes.filter(n=>n.active).map(n=>n.ctx.NET.room.ip))));
    for(const n of nodes.filter(n=>n.active&&(!ads.has(net.get(n.ctx.NET.room.ip))||!n.seen.has("first")&&n!==nodes[49])).slice(0,3))
      console.log("peer",n.addr,"host",n.ctx.NET.room.ip,"links",[...n.links.keys()]);
    throw error;
  }finally{
    for(const n of nodes){n.active=false;n.ctx.NET.room?.leave();n.ctx.NET.room=null;}
  }
};
