import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const cases = JSON.parse(await readFile(new URL("data/cases.json", import.meta.url), "utf8"));
const provider = process.argv[2] || "geckoterminal";
assert.ok(["geckoterminal", "demo", "analyst"].includes(provider), "Use geckoterminal, demo or analyst.");
const plan = {
  demo: ["api.coingecko.com", "x-cg-demo-api-key", "COINGECKO_DEMO_API_KEY"],
  analyst: ["pro-api.coingecko.com", "x-cg-pro-api-key", "COINGECKO_PRO_API_KEY"]
}[provider];
const headers = { accept: "application/json" };
if (plan) {
  const key = process.env[plan[2]];
  assert.ok(key, "Set " + plan[2] + " in your shell first.");
  headers[plan[1]] = key;
}

async function requestBars(url) {
  for (let attempt = 0; ; attempt++) {
    const result = await fetch(url, {headers, redirect:"error", signal:AbortSignal.timeout(20000)});
    if (result.status !== 429 || attempt === 2) return result;
    const retry = result.headers.get("retry-after");
    const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
    await result.body?.cancel();
    const ms = Number.isFinite(delay) ? Math.max(delay,65000) : 65000;
    console.log("Rate limited. Retrying in " + Math.ceil(ms / 1000) + " seconds.");
    await wait(ms);
  }
}

for (const example of cases) {
  for (const pool of example.pools) {
    const url = new URL(pool.source);
    assert.equal(url.origin, "https://api.geckoterminal.com");
    if (plan) {
      url.hostname = plan[0];
      url.pathname = url.pathname.replace("/api/v2/", "/api/v3/onchain/");
    }
    const response = await requestBars(url);
    assert.ok(response.ok, pool.name + " returned HTTP " + response.status);
    const data = await response.json();
    assert.ok([data.meta.base.address, data.meta.quote.address].includes(example.mint));
    assert.equal(url.searchParams.get("token"), example.mint);
    const bars = data.data.attributes.ohlcv_list;
    for (const timestamp of [example.baseline, example.event]) {
      const expected = pool.candles.find(r => r[0] === timestamp);
      const actual = bars.find(r => r[0] === timestamp);
      assert.ok(actual, pool.name + ": missing candle at " + timestamp);
      const same = expected.every((n, i) => Math.abs(actual[i]-n) <= 1e-10*Math.max(Math.abs(n),1e-12));
      assert.ok(same, pool.name + ": historical data differs from the capture at " + timestamp);
    }
    console.log(example.id + " · " + pool.name + " · baseline and event match");
    if (!plan) await wait(15000);
  }
}
