/* A local Android or laptop participant keeps its own listener after receiving a snapshot.
   Browsers dial these addresses in advance. Only the elected listener advertises. */
// WebView prompts block the UI thread. Group only already-authenticated
// forwards, keeping individual frames and their ordering on the wire.
function wifiForwardQueue(send,sendGroup){
  var items=[],size=0,timer=null;
  function flush(){
    clearTimeout(timer);timer=null;
    var frames=items;
    items=[];size=0;
    if(frames.length===1)send(frames[0]);
    else if(frames.length)sendGroup(frames);
  }
  function push(frame){
    if(size+frame.length>131072)flush();
    if(frame.length>131072){send(frame);return;}
    items.push(frame);size+=frame.length;
    if(items.length>=32)flush();
    else if(timer===null)timer=setTimeout(flush,40);
  }
  function cancel(){clearTimeout(timer);timer=null;items=[];size=0;}
  return {push,flush,cancel};
}
function wifiLinks(initial,server,room,handlers){
  var native=packagedPortal&&wifiNative("mesh")==="yes";
  var grouped=native&&wifiNative("batch-support")==="yes"?
    wifiForwardQueue(fanOut,frames=>{if(listening&&!closed)wifiNative("batch",JSON.stringify(frames));}):null;
  var local="",listening=false,advertised=false,closed=false;
  var links=new Map(), lastBind=0, bridge=null, nextSearch=0, searchUntil=0;
  function forget(ip){
    var link=links.get(ip);
    if(!link)return;
    links.delete(ip);
    if(native)wifiNative("hangup",ip);
    if(link.ws){var socket=link.ws;link.ws=null;socket.close();}
  }
  // Keep the bounded, previously dialled routes across a period without an IP.
  // A reachable neighbour alone does not mean every part of the meeting is reachable.
  var suspended=[];
  function routes(){return [...new Set([...suspended,...links.keys()])].slice(-6);}
  function moved(addr){
    if(addr===local)return;
    var previous=local;
    local=addr;
    if(previous){
      listening=false;advertised=false;lastBind=0;nextSearch=0;
      suspended=routes();
      for(const ip of [...links.keys()])forget(ip);
      update();
    }
    if(addr&&suspended.length){
      const resume=routes();
      suspended=[];
      for(const ip of resume)dial(ip);
    }
  }
  function found(line){
    if(closed||!room.recover||Date.now()>searchUntil)return;
    var [addr,label]=line.split(" ");
    if(label===room.label&&wifiAddress(addr)&&addr!==local)dial(addr,true);
  }
  function retrySilent(){
    // A dropped access point can leave TCP open for minutes with no traffic.
    // Only rebuild outbound connections after authenticated traffic has stopped.
    nextSearch=0;
    var saved=Array.from(links.keys());
    saved.forEach(forget);
    update();
    if(room.ip!==local)dial(room.ip,true);
    if(initial!==local&&initial!==room.ip)dial(initial,true);
    for(var addr of saved)dial(addr);
  }
  function rediscover(urgent){
    if(closed||!room.recover||(!native&&!wifiDesktop())||Date.now()<nextSearch)return;
    // The room label is only a hint. Only authenticated messages can affect the election or state.
    nextSearch=Date.now()+(urgent?6500:30000)+Math.random()*1800;
    searchUntil=Date.now()+5200;
    if(native)wifiNative("search");
    else fetch("/nearby",{headers:{"X-Speechcraft":"nearby"},cache:"no-store"})
      .then(r=>r.json()).then(list=>list.forEach(found)).catch(()=>{});
  }
  function localSend(message){
    if(bridge?.readyState===1)bridge.send(message);
  }
  function fanOut(frame){
    if(!listening)return;
    if(packagedPortal)wifiNative("send",frame);
    else localSend("data:"+frame);
  }
  function listenLaptop(){
    var ws=bridge=new WebSocket("ws://127.0.0.1:47603/local-room");
    ws.onmessage=function(e){
      if(bridge!==ws||typeof e.data!=="string")return;
      if(e.data.startsWith("address:")){
        var addr=e.data.slice(8);
        if(wifiAddress(addr)){
          document.querySelector('meta[name="speechcraft-wifi"]').content=addr;
          moved(addr);
        }
      }else event("",e.data);
    };
    ws.onclose=function(){
      if(bridge!==ws||closed)return;
      bridge=null;event("","lost");
      if(!room.connected)setStatus("wait","Laptop hosting unavailable. Check Wi-Fi and keep just one local meeting tab open.");
    };
  }
  function update(){
    room.connected=listening||Array.from(links.values()).some(x=>x.up);
    handlers.changed();
  }
  function event(ip,kind){
    if(closed)return;
    var link=links.get(ip);
    if(ip&&!link)return;
    if(kind.startsWith("data:")){
      if(link)link.lastData=Date.now();
      handlers.receive(kind.slice(5),!ip);return;
    }
    if(kind!=="ready"&&kind!=="lost")return;
    var ok=kind==="ready";
    if(link){
      if(!ok&&!link.pending&&!link.up)return;
      link.up=ok; link.pending=false;if(ok)link.lastData=Date.now();
      link.next=Date.now()+Math.min(8000,800*(1+link.errors));
      link.errors=ok?0:link.errors+1;
    }else{
      if(!ok)grouped?.cancel();
      listening=ok;
      advertised=false;
    }
    update();
    if(ok)handlers.ready();
  }
  function onNative(e){
    if(typeof e.data!=="string"||!e.data.startsWith("wifi:"))return;
    var s=e.data.slice(5);
    if(s.startsWith("found:")){found(s.slice(6));return;}
    if(s.startsWith("peer:")){
      var split=s.indexOf(":",5);
      event(s.slice(5,split),s.slice(split+1));
    }else event(!native&&!server?initial:"",s);
  }
  function dial(addr,priority){
    if(closed||!wifiAddress(addr)||addr===local)return;
    var link=links.get(addr);
    if(!link){
      if(links.size>=6){
        if(!priority)return;
        var stale=Array.from(links).filter(([ip])=>ip!==room.ip)
          .sort((a,b)=>Number(a[1].up)-Number(b[1].up)||b[1].errors-a[1].errors)[0];
        if(!stale)return;
        forget(stale[0]);
      }
      link={up:false,pending:false,errors:0,next:0};links.set(addr,link);
    }
    if(link.up||link.pending||Date.now()<link.next)return;
    link.pending=true;link.started=Date.now();
    if(packagedPortal){
      wifiNative(native?"dial":"join",addr);
    }else{
      try{
        var ws=link.ws=new WebSocket("ws://"+addr+":47601/room");
        ws.onopen=()=>{if(link.ws===ws)event(addr,"ready");};
        ws.onmessage=e=>{if(link.ws===ws&&typeof e.data==="string")event(addr,"data:"+e.data);};
        ws.onclose=()=>{if(link.ws===ws)event(addr,"lost");};
      }catch(e){event(addr,"lost");}
    }
  }
  function advertise(on){
    if((native||bridge)&&listening&&on!==advertised){
      advertised=on;
      if(native)wifiNative("advertise",on?room.label:"");
      else localSend("advertise:"+(on?room.label:""));
    }
  }
  function maintainLinks(eligible){
    if(closed)return;
    if(wifiDesktop()&&eligible&&!bridge&&Date.now()-lastBind>3000){
      local=laptopAddress();
      if(wifiAddress(local)){lastBind=Date.now();listenLaptop();}
    }
    if(packagedPortal&&eligible&&(native||server)){
      var addr=wifiNative("address");
      if(addr!==local){
        if(local&&native)wifiNative("leave");
        moved(addr);
      }
      if(!listening&&wifiAddress(local)&&Date.now()-lastBind>3000){
        lastBind=Date.now();wifiNative("host",native?local:local+" "+room.label);
      }
    }
    for(var [ip,link] of links){
      // An outbound socket may remain open after a network change. Repair only
      // one silent path at a time, leaving active paths and the listener intact.
      if(link.up&&eligible&&room.recover&&Date.now()-link.lastData>16000){
        forget(ip);dial(ip);break;
      }
      if(link.pending&&Date.now()-link.started>8500){
        if(link.ws)link.ws.close();
        event(ip,"lost");
      }
      if(!link.up&&!link.pending&&(!native||local||!eligible))dial(ip);
    }
    if(room.connected&&!listening&&!Array.from(links.values()).some(x=>x.up))update();
  }
  function broadcast(frame){
    grouped?.flush();
    fanOut(frame);
    if(native)wifiNative("cast",frame);
    else if(packagedPortal&&!server)wifiNative("send",frame);
    else if(!packagedPortal)for(var link of links.values()){
      if(link.ws?.readyState===1)link.ws.send(frame);
    }
  }
  function close(){
    grouped?.cancel();
    closed=true;
    window.removeEventListener("message",onNative);
    if(packagedPortal)wifiNative("leave");
    if(bridge)bridge.close();
    for(var link of links.values())if(link.ws)link.ws.close();
  }
  if(packagedPortal)window.addEventListener("message",onNative);
  return {tick:maintainLinks,dial:dial,retrySilent:retrySilent,rediscover:rediscover,advertise:advertise,broadcast:broadcast,close:close,
    address:()=>listening?local:"",addresses:routes,
    forward:frame=>{if(listening){if(grouped)grouped.push(frame);else fanOut(frame);}}};
}

/* Epochs choose one advertiser after a partition. The IP tie-break only applies
   to equally recent claims. Losing the network role never resets the agenda. */
function wifiElection(initial,epoch,recovering){
  // A saved host is only a candidate. Allow a full discovery retry before reclaiming.
  var checkUntil=0;
  function recheck(){recovering=true;checkUntil=0;peers.clear();}
  var leader=initial,term=epoch||1,last=Date.now(),peers=new Map();
  function observe(ip,claim,number,at){
    if(!wifiAddress(ip)||!Number.isSafeInteger(number)||number<1)return;
    peers.set(ip,at);
    // A returning host yields to an active host at the same epoch.
    // Once settled, simultaneous claims follow the same deterministic tie break.
    if(recovering&&claim&&number>=term){recovering=false;leader=ip;term=number;last=at;}
    if(claim&&(number>term||(number===term&&ip<leader))){
      leader=ip;term=number;
    }
    if(claim&&ip===leader&&number===term)last=at;
  }
  function poll(local,at,mayPromote=true){
    for(var [ip,t] of peers)if(at-t>4500)peers.delete(ip);
    if(recovering){
      if(local&&!checkUntil)checkUntil=at+9500;
      if(!mayPromote||!checkUntil||at<checkUntil)return {ip:leader,term:term,checking:true};
      recovering=false;
      if(local===leader){
        // Prefer a lower-address live candidate when the prior host returns alone.
        const candidate=[local,...peers.keys()].sort()[0];
        leader=candidate;
        if(candidate===local)term++;
        last=at;
      }
    }
    if(local&&leader===local)last=at;
    else if(mayPromote&&local&&at-last>4500&&[local,...peers.keys()].sort()[0]===local){
      leader=local;term++;last=at;
    }
    return {ip:leader,term:term};
  }
  function leaderMissing(at){return at-last>4500;}
  return {recheck:recheck,checking:()=>!!recovering,observe:observe,poll:poll,leaderMissing:leaderMissing,backup:()=>Array.from(peers.keys()).filter(ip=>ip!==leader).sort()[0],current:()=>({ip:leader,term:term}),standby:()=>Array.from(peers.keys()).some(x=>x!==leader)};
}

// An election needs a responsive receiver. After a stall, let the queue
// seen at that moment drain and give the current host a heartbeat window.
// A stream of fresh packets cannot indefinitely extend a drained batch.
function wifiElectionGuard(start){
  var previous=start,through=0,settle=0,checking=false;
  return function(at,received,processed){
    const stalled=at-previous>2000||at<previous;
    previous=at;
    if(stalled||(!checking&&received-processed>3)){
      checking=true;through=received;settle=0;
    }
    if(!checking)return true;
    if(processed<through)return false;
    if(!settle)settle=at+4500;
    if(at<settle)return false;
    checking=false;
    return true;
  };
}
