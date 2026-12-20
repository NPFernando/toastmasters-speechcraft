const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

module.exports = async (browser) => {
  let status = 200;
  const server = http.createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.url === "/app/sw.js") {
      res.setHeader("Content-Type", "application/javascript");
      return res.end(fs.readFileSync(path.join(__dirname, "../sw.js")));
    }
    res.setHeader("Content-Type", "text/html");
    res.writeHead(status);
    res.end(status === 200 ? "Meeting" : "Error");
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const ctx = await browser.newContext();
  try {
    const p = await ctx.newPage();
    const url = "http://127.0.0.1:" + server.address().port + "/app/";
    await p.goto(url);
    await p.evaluate(async () => {
      await caches.open("other-app");
      await caches.open("speechcraft-v23");
      await navigator.serviceWorker.register("sw.js");
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    const keys = await p.evaluate(() => caches.keys());
    assert.ok(keys.includes("other-app"));
    assert.ok(!keys.includes("speechcraft-v23"));
    status = 503;
    await p.goto(url + "?as=practice");
    assert.equal(await p.innerText("body"), "Meeting");
    assert.equal(await p.evaluate(async () => (await fetch("missing.png")).status), 503);
    assert.equal(await p.evaluate(async () => !!await caches.match("missing.png")), false);
    status = 404;
    assert.equal((await p.goto(url)).status(), 404);
    // Browser offline emulation can leave the worker's own fetch online.
    server.close();
    server.closeAllConnections();
    await p.goto(url + "index.html");
    assert.equal(await p.innerText("body"), "Meeting");
  } finally {
    await ctx.close();
    if (server.listening) server.close();
  }
};
