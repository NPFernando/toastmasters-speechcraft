const disabled=require(require("path").resolve(__dirname,"node_modules/playwright-core/lib/server/chromium/chromiumSwitches.js")).chromiumSwitches(false,"chrome").filter(x=>x.startsWith("--disable-features="));
const guard={channel:"chrome",ignoreDefaultArgs:disabled,args:["--disable-features="+[...new Set([...disabled.flatMap(x=>x.split("=")[1].split(",")),"AutofillAiWalletPrivatePasses"])].join(",")]};
module.exports=guard;
