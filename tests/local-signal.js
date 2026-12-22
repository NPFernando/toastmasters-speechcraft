module.exports=async function localSignal(page){
    // The test WebView origin has no local-network grant. Route only the
    // synthetic signalling endpoint to the in-memory relay run by this suite.
    await page.routeWebSocket("wss://signal.invalid/**",socket=>{
      const relay=new (require("ws"))("ws://127.0.0.1:"+(process.env.RELAY_PORT||7000));
      const queue=[];
      socket.onMessage(data=>{if(relay.readyState===1)relay.send(data);else queue.push(data);});
      relay.on("open",()=>queue.forEach(data=>relay.send(data)));
      relay.on("message",data=>socket.send(data.toString()));
      socket.onClose(()=>relay.close());
      relay.on("error",()=>socket.close());
    });
};
