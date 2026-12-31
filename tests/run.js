// Runs every *.test.js with a fresh test relay and isolated contexts; exits 1 if any test fails.
const fs = require("fs"), path = require("path");
const T = require("./lib");
(async () => {
  const only = process.argv.slice(2);
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith(".test.js") && (!only.length || only.some((o) => f.includes(o)))).sort();
  let failed = 0;
  const b = await T.browserType.launch(process.platform === "win32" && T.BROWSER === "chromium" ? require("./windows-browser.cjs") : {});
  try { for (const f of files) {
    const relay = await T.startRelay();
    const t0 = Date.now();
    try { await require(path.join(__dirname, f))(b); console.log("✓ " + f + "  (" + ((Date.now() - t0) / 1000).toFixed(1) + "s)"); }
    catch (e) { failed++; console.log("✗ " + f + "\n    " + String(e && e.message || e).split("\n").slice(0, 6).join("\n    ")); }
    finally {
      await Promise.all(b.contexts().map(c => c.close().catch(() => {})));
      if (relay.exitCode === null && relay.signalCode === null) {
        const done = new Promise(resolve => relay.once("exit", resolve));
        relay.kill();
        await done;
      }
    }
  } } finally { await b.close(); }
  console.log("\n" + T.BROWSER + ": " + (files.length - failed) + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})();
