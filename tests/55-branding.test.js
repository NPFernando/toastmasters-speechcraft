const T = require("./lib");
module.exports = async browser => {
  const page = await T.device(browser,{url:T.FILE});
  const name = "Speaking Club Companion";
  T.assert.equal(await page.title(),name);
  T.assert.equal(JSON.parse(require("fs").readFileSync(require("path").join(T.ROOT,"manifest.webmanifest"),"utf8")).name,name);
  for(const width of [320,360,390,768,1280]){
    await page.setViewportSize({width,height:720});
    const title = page.locator("#wbox .familyBar h2");
    await title.waitFor();
    T.assert.equal((await title.textContent()).trim(),name);
    T.assert.ok(await title.evaluate(el=>el.getBoundingClientRect().right<=innerWidth && document.documentElement.scrollWidth<=innerWidth), "title fits at "+width);
  }
  T.noErrors(page);
};
