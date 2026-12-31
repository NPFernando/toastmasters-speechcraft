const join=require("./45-join.test");
module.exports=async browser=>{
  const p=await browser.newPage();
  console.log("Native RTCPeerConnection:",await p.evaluate(()=>typeof RTCPeerConnection));
  await p.close();
  await join(browser,{localOnly:true});
};
