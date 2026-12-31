// Minimal Nostr relay for local testing only (ephemeral, in-memory).
const {WebSocketServer}=require('ws');
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const port=+(process.env.RELAY_PORT||7000);
// Use the same HTTP origin across tabs and full navigations. Restrict reads
// to the exact public release files; never expose the workspace directory.
const published=new Set(["index.html","sw.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","icon-maskable-512.png"]);
const server=http.createServer((req,res)=>{
  const file=req.url.split("?")[0].slice(1)||"index.html";
  if(req.method!=="GET"||!published.has(file)){res.writeHead(404);return res.end();}
  res.setHeader("Cache-Control","no-store");
  res.setHeader("Content-Type",file==="sw.js"?"text/javascript":file==="index.html"?"text/html; charset=utf-8":file.endsWith("png")?"image/png":"application/manifest+json");
  res.end(fs.readFileSync(path.resolve(__dirname,"..",file)));
});
const wss=new WebSocketServer({server});
server.listen(port,"127.0.0.1",()=>process.send?.("ready"));
process.once("disconnect",()=>process.exit(0));
const subs=new Set(); // {ws,id,filters}
const match=(f,ev)=>{
  if(f.kinds&&!f.kinds.includes(ev.kind)) return false;
  if(f.since&&ev.created_at<f.since) return false;
  for(const k of Object.keys(f)) if(k[0]==='#'){ const tag=k.slice(1); const vals=ev.tags.filter(t=>t[0]===tag).map(t=>t[1]); if(!f[k].some(v=>vals.includes(v))) return false; }
  return true;
};
let n=0;
wss.on('connection',ws=>{
  ws.on('message',raw=>{
    let m; try{ m=JSON.parse(raw); }catch{ return; }
    if(m[0]==='EVENT'){ const ev=m[1]; n++; ws.send(JSON.stringify(['OK',ev.id,true,''])); for(const s of subs) if(s.ws.readyState===1 && s.filters.some(f=>match(f,ev))) s.ws.send(JSON.stringify(['EVENT',s.id,ev])); }
    else if(m[0]==='REQ'){ for(const s of [...subs]) if(s.ws===ws&&s.id===m[1]) subs.delete(s); subs.add({ws,id:m[1],filters:m.slice(2)}); ws.send(JSON.stringify(['EOSE',m[1]])); }
    else if(m[0]==='CLOSE'){ for(const s of [...subs]) if(s.ws===ws&&s.id===m[1]) subs.delete(s); }
  });
  ws.on('close',()=>{ for(const s of [...subs]) if(s.ws===ws) subs.delete(s); });
});
console.log('nostr test relay on ws://127.0.0.1:7000');
if(process.env.RELAY_VERBOSE) setInterval(()=>console.log('events',n,'subs',subs.size),10000);
