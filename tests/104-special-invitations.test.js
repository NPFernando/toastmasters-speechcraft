// A local socket label must never create a public room or invite.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
module.exports=async()=>{
  const read=f=>fs.readFileSync(path.resolve(__dirname,"../src/js",f),"utf8");
  const env={S:{mid:"a"},NET:{room:{wifi:true},code:"WIFI00",synced:true},
    inviteLink:c=>"#join="+c,roleLink:(c,r)=>"#join="+c+"&role="+r};
  const guests=read("features/guest-check-in.js").split("function guestSpeakerRole")[0];
  const org=read("coordinator/co-organisers.js").split("\n").find(l=>l.startsWith("function coLink("));
  vm.runInNewContext(guests+"\n"+org,env);
  function verify(code){
    assert.equal(env.guestLink(),code?"#join="+code+"&guest=1":"");
    assert.equal(env.coLink("test"),code?"#join="+code+"&role=coord&co=test":"");
  }
  verify("");
  assert.match(env.guestQRHTML(),/Find nearby/);
  env.NET.hybrid={mid:"a",code:"0QRX61"}; verify("0QRX61");
  env.S.mid="b"; verify("");
  env.NET.hybrid=null;verify("");
  env.NET.room={};env.NET.code="ABCDEF";verify("ABCDEF");
  env.NET.synced=false;verify("");
};
