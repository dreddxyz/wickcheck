// Optional release check. Supply playwright-core and an installed Chrome.
const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");

(async () => {
  const site = process.argv[2] || "http://127.0.0.1:8843/";
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({reducedMotion:"reduce"});
    const errors = [];
    page.on("pageerror",err => errors.push(err.message));
    for (const width of [375,768,1280,1920]) {
      await page.setViewportSize({width,height:900});
      for (const [id,label] of [["isolated","Isolated wick"],["shared","Cross-pool move"],["split","Mixed evidence"],["claudia","Cross-pool move"]]) {
        await page.goto(site + "#" + id);
        await page.waitForFunction(([id,label]) => document.querySelector("#verdict")?.textContent === label &&
          document.querySelector("#share-link").hash === "#" + id,[id,label]);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (id === "split") {
          assert.match(await page.locator("#coverage-detail").innerText(),/0 missing.*9 pool intervals fall outside/);
          assert.equal(await page.getByText(/Outside captured series/).count(),2);
        }
      }
    }
    await page.goto(site + "#isolated");
    await page.locator("#pool-moves li").first().waitFor();
    const example = await page.locator("#cases").evaluate(node => JSON.parse(node.textContent).find(c => c.id === "isolated"));
    const usd = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumSignificantDigits:6});
    for (const [side, index] of [["up",2],["down",3]]) {
      await page.locator("#side").selectOption(side);
      const tiles = page.locator("#pool-moves li");
      for (const [i,pool] of example.pools.entries()) {
        const candle = pool.candles.find(row => row[0] === example.event);
        assert.equal(await tiles.nth(i).locator(".spot-price").textContent(),usd.format(candle[index]));
        assert.equal(await tiles.nth(i).locator("small").first().textContent(),"Close " + usd.format(candle[4]));
        assert.equal(await page.locator("#pool-rows tr").nth(i).locator("td").nth(4).textContent(),usd.format(candle[4]));
      }
    }
    await page.evaluate(() => {
      window.cardText = [];
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(value,...args) {
        if (this.canvas.width === 1200 && this.canvas.height === 675) window.cardText.push(value);
        return original.call(this,value,...args);
      };
    });
    const download = page.waitForEvent("download");
    await page.locator("#card").click();
    assert.equal(await (await download).failure(),null);
    const cardText = await page.evaluate(() => window.cardText);
    for (const pool of example.pools) {
      const candle = pool.candles.find(row => row[0] === example.event);
      assert.ok(cardText.includes(pool.name + "  /  SPOT LOW"));
      assert.ok(cardText.includes(usd.format(candle[3])));
      assert.ok(cardText.includes("Close " + usd.format(candle[4])));
    }
    await page.goto(site + "#search");
    await page.goto(new URL("verify.html",site).href);
    for (const [id,expected] of [["original","Exact match"],["edited","File differs"]]) {
      await page.locator("[data-csv-example="+id+"]").click();
      await page.waitForFunction(s => document.querySelector("#verify-status").textContent.includes(s),expected);
    }
    if (process.argv.includes("--live")) {
      await page.goto(site + "#isolated");
      const receive = page.waitForResponse(r => new URL(r.url()).pathname === "/lookup",{timeout:45000});
      await page.locator("#recheck-candle").click();
      const response = await receive;
      assert.equal(response.status(),200);
      const result = await response.json();
      assert.equal(result.provider,"CoinGecko");
      const comparison = page.locator("#archive-comparison");
      await comparison.waitFor();
      const rows = page.locator("#compare-values tr");
      const asset = result.pools.map(p => {
        const base = p.candles.find(r=>r[0]===result.baseline)[4];
        const bar = p.candles.find(r=>r[0]===result.event);
        return {high:bar[2]/base,close:bar[4]/base};
      });
      for (const threshold of [5,10]) {
        await page.locator("#threshold").selectOption(String(threshold));
        const cells = await rows.nth(1).locator("td").allInnerTexts();
        const tally = k => asset.filter(r=>r[k] >= 1+threshold/100).length+" / "+asset.length;
        assert.deepEqual(cells.slice(0,2),[tally("high"),tally("close")]);
      }
      await page.setViewportSize({width:375,height:800});
      await comparison.locator("summary").click();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log("Public input rechecked:",result.symbol,result.retrievedAt,await rows.allInnerTexts());
      await page.locator("#compare-original").click();
      await page.waitForFunction(()=>location.hash === "#isolated?threshold=10" && document.querySelector("#archive-comparison").hidden);
    }
    assert.deepEqual(errors,[]);
    console.log("Passed: four widths, four cases, capture boundary, CSV integrity" + (process.argv.includes("--live") ? ", Analyst recheck and return." : "."));
  } finally {await browser.close();}
})().catch(err => {console.error(err); process.exitCode = 1;});
