import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lookupSpike } from "./src/lookup.mjs";
import { analyzeEvent } from "./src/evidence.mjs";

const local = file => new URL(file, import.meta.url);
const read = file => readFile(local(file), "utf8");
export const cases = JSON.parse(await read("data/cases.json"));
assert.deepEqual(cases.map(c => c.id).sort(), ["isolated", "shared"]);

for (const example of cases) {
  assert.equal(example.event - example.baseline, example.interval, "Baseline must be adjacent");
  assert.ok(example.event + example.interval <= Date.parse(example.retrievedAt) / 1000, "Candle was still open at capture");
  const addresses = new Set(example.pools.map(p => p.address));
  assert.equal(addresses.size, example.pools.length);
  assert.ok(addresses.size >= 3);
  const hits = [];
  for (const pool of example.pools) {
    const source = new URL(pool.source);
    assert.equal(source.hostname, "api.geckoterminal.com");
    assert.ok(source.pathname.includes("/networks/solana/pools/" + pool.address + "/ohlcv/"));
    assert.equal(source.searchParams.get("currency"), "usd");
    assert.ok(source.searchParams.has("before_timestamp"));
    const raw = JSON.parse(await read("data/" + pool.file));
    const requested = source.searchParams.get("token") || "base";
    const mint = ["base","quote"].includes(requested) ? raw.meta[requested].address : requested;
    assert.equal(mint, example.mint, "Candle series priced the wrong side of the pool");
    assert.ok([raw.meta.base.address,raw.meta.quote.address].includes(mint));
    const original = new Map(raw.data.attributes.ohlcv_list.map(row => [row[0], row]));
    const candles = new Map();
    for (const row of pool.candles) {
      assert.deepEqual(row, original.get(row[0]), "Display must use the saved response");
      assert.ok(row.length === 6 && row.every(Number.isFinite));
      assert.ok(!candles.has(row[0]) && row[0] % example.interval === 0);
      candles.set(row[0], row);
    }
    const before = candles.get(example.baseline), event = candles.get(example.event);
    assert.ok(before?.[4] > 0 && before[5] > 0 && event?.[5] > 0, "Both candles need traded volume");
    if (100 * (event[2] / before[4] - 1) >= 5) hits.push(pool.name);
  }
  assert.ok(example.id === "isolated" ? hits.length === 1 : hits.length >= 2, "Evidence does not support case label");
  console.log(example.id + ": " + hits.length + "/" + addresses.size + " pools reached +5%");
  const catalog = JSON.parse(await read("data/pools-" + example.symbol.toLowerCase() + ".json"));
  example.catalogCount = catalog.data.length;
}

const capture = JSON.parse(await read("data/claudia-capture.json"));
const claudia = await lookupSpike({
  mint:"https://www.geckoterminal.com/solana/pools/" + capture.address, time:capture.time, minutes:capture.minutes
}, undefined, async url => {
  assert.ok(capture.sources[url], "Missing original response for " + url);
  return JSON.parse(await read("data/" + capture.sources[url]));
}, undefined, undefined, () => Date.parse(capture.retrievedAt));
claudia.id = "claudia";
claudia.manifest = "claudia-capture.json";
for (const pool of claudia.pools) pool.file = capture.sources[pool.source];
assert.deepEqual([claudia.pools.length, claudia.skipped.length, analyzeEvent(claudia).touched], [2,1,2]);
const original = cases.find(c => c.id === "isolated");
const mixed = {...original, id:"split", event:1796070960, baseline:1796070900};
const split = analyzeEvent(mixed);
assert.deepEqual([split.touched, split.held], [2,1]);
cases.push(mixed, claudia);
