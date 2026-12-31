const T=require("./lib");
module.exports=async browser=>{
  const p=await T.device(browser);
  await T.solo(p,"Private tester",["coord"]);
  await T.setCoordPin(p);
  // Capture links without contacting GitHub or posting an issue.
  await p.evaluate(()=>{window.openedReports=[];window.open=url=>{window.openedReports.push(url);return null;};});
  const links=()=>p.evaluate(()=>window.openedReports);
  await p.click("#moreBtn");await p.click("#fbBtn");
  // Wait for the form's initial focus before moving on to the details field.
  await p.waitForFunction(()=>document.activeElement?.id==="fbTitle");
  T.assert.equal(await p.inputValue("#fbBy"),"");
  T.assert.equal(await p.isChecked("#fbDev"),false);
  await p.fill("#fbTitle","Display problem");
  await p.fill("#fbText","Private meeting details");
  T.assert.equal(await p.inputValue("#fbText"),"Private meeting details","details entered");
  await p.fill("#fbBy","Private tester");
  await p.check("#fbDev");
  await p.click("#fbGithub");await p.waitForSelector("#issueOpen");
  T.assert.equal(await p.inputValue("#fbText"),"Private meeting details","details present before cancellation");
  await p.keyboard.press("Escape");await p.waitForSelector("#issueOpen",{state:"detached"});
  T.assert.equal((await links()).length,0);
  T.assert.equal(await p.inputValue("#fbText"),"Private meeting details");
  await p.click("#fbSend");
  await T.coTab(p,"after");
  await p.click("[data-idgh]");
  T.assert.equal((await links()).length,0);
  await p.fill("#issueText","Public description");await p.click("#issueOpen");
  const urls=await links();T.assert.equal(urls.length,1);
  const link=new URL(urls[0]);T.assert.equal(link.origin,"https://github.com");
  T.assert.equal(link.searchParams.get("what"),"Public description");
  for(const k of ["from","role","device"])T.assert.equal(link.searchParams.has(k),false);
  T.assert.ok(!urls[0].includes("Private"));
  const record=JSON.parse(await T.stored(p)).ideas;
  T.assert.equal(record.length,1);
  T.assert.equal(record[0].text,"Private meeting details","review retained the shared record");
  T.assert.equal(record[0].status,"new");
  T.noErrors(p);
};
