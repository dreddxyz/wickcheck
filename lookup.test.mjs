import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { latestClosedTime, lookupSpike } from "./src/lookup.mjs";

test("automatic time selects the last fully closed UTC candle across interval and day boundaries", () => {
  const midnight = Date.parse("2026-12-02T00:00:00Z");
  assert.equal(latestClosedTime(1, midnight), "2026-12-01T23:59");
  assert.equal(latestClosedTime(5, midnight + 299999), "2026-12-01T23:55");
  assert.equal(latestClosedTime(15, midnight + 899999), "2026-12-01T23:45");
  assert.equal(latestClosedTime(15, midnight + 900000), "2026-12-02T00:00");
});

const read = async file => JSON.parse(await readFile(new URL("data/" + file, import.meta.url), "utf8"));
const example = (await read("cases.json")).find(item => item.id === "shared");
const input = { mint:example.mint, time:"2026-11-23T13:49", minutes:15 };
const catalog = await read("pools-useless.json");
const raw = new Map(await Promise.all(example.pools.map(async p => [p.address, await read(p.file)])));
function recordedRequest(omit = []) {
  return async url => {
    if (url.includes("/tokens/")) return catalog;
    const path = new URL(url);
    const address = path.pathname.split("/pools/")[1].split("/")[0];
    assert.equal(path.searchParams.get("token"), input.mint);
    assert.equal(path.searchParams.get("aggregate"), "15");
    const response = structuredClone(raw.get(address));
    if (omit.includes(address)) response.data.attributes.ohlcv_list = response.data.attributes.ohlcv_list.filter(r => r[0] !== example.baseline);
    return response;
  };
}
test("custom UTC lookup reproduces the recorded cross-pool spike", async () => {
  const found = await lookupSpike(input, undefined, recordedRequest());
  assert.equal(found.event, example.event);
  assert.equal(found.baseline, example.baseline);
  assert.equal(found.pools.length, 3);
  for (const p of found.pools) {
    const high = p.candles.find(r => r[0] === found.event)[2];
    const close = p.candles.find(r => r[0] === found.baseline)[4];
    assert.ok(high / close >= 1.05);
  }
});

test("the requested mint can be the quote asset while each candle is requested in USD", async () => {
  const fixture = recordedRequest();
  const result = await lookupSpike(input, undefined, async url => {
    if (url.includes("/tokens/")) {
      const swapped = structuredClone(catalog);
      for (const {relationships:r} of swapped.data) [r.base_token,r.quote_token] = [r.quote_token,r.base_token];
      return swapped;
    }
    assert.equal(new URL(url).searchParams.get("currency"),"usd");
    const r = await fixture(url);
    [r.meta.base,r.meta.quote] = [r.meta.quote,r.meta.base];
    return r;
  });
  assert.equal(result.symbol,example.symbol);
  assert.equal(result.pools.length,3);
});

for (const [label, change, reason] of [
  ["wrong token", (r) => { r.meta.base.address = "different"; }, /orientation/],
  ["duplicate bar", (r,row) => { r.data.attributes.ohlcv_list.push(row); }, /Duplicate/],
  ["missing volume", (_r,row) => { row[5] = null; }, /Invalid/],
  ["impossible high", (_r,row) => { row[2] = 0; }, /Invalid/],
  ["untraded event", (_r,row) => { row[5] = 0; }, /Missing traded event/]
]) {
  test(label + " is excluded with a reason and kept out of the denominator", async () => {
    const fixture = recordedRequest();
    const target = example.pools[0].address;
    const result = await lookupSpike(input, undefined, async url => {
      const r = await fixture(url);
      if (url.includes(target + "/ohlcv/")) change(r,r.data.attributes.ohlcv_list.find(row => row[0] === example.event));
      return r;
    });
    assert.equal(result.pools.length,2);
    assert.equal(result.exclusions[0].address,target);
    assert.match(result.exclusions[0].reason,reason);
  });
}
test("missing baseline reduces coverage and one comparable pool cannot support a verdict", async () => {
  const addresses = example.pools.map(p => p.address);
  const partial = await lookupSpike(input, undefined, recordedRequest(addresses.slice(0,1)));
  assert.equal(partial.pools.length, 2);
  assert.equal(partial.skipped.length, 1);
  await assert.rejects(lookupSpike(input, undefined, recordedRequest(addresses.slice(0,2))), /Insufficient evidence: 1 of 3/);
});
test("invalid mint and incomplete or invalid date are rejected before network access", async () => {
  const offline = () => assert.fail("Unexpected network request");
  await assert.rejects(lookupSpike({...input, mint:"1".repeat(44)}, undefined, offline), /mint address/);
  await assert.rejects(lookupSpike({...input, time:"2026-02-31T12:00"}, undefined, offline), /valid UTC/);
  await assert.rejects(lookupSpike({...input, time:"2099-01-01T12:01"}, undefined, offline), /completed UTC/);
});

test("wrong-network charts identify the network before any provider request", async () => {
  const offline = () => assert.fail("Unexpected provider request");
  for (const [network, link] of [
    ["base", "https://www.geckoterminal.com/base/pools/0x" + "ab".repeat(32)],
    ["ethereum", "https://dexscreener.com/ethereum/0x" + "12".repeat(20) + "?ref=share"]
  ]) {
    await assert.rejects(lookupSpike({...input, mint:link}, undefined, offline, undefined, offline),
      {message: "This pool is on " + network + ". WickCheck checks Solana pools. Copy a pool link from the Solana network or paste a Solana token mint."});
  }
});

test("the pasted chart stays in the sample even when it is absent from the current catalog", async () => {
  const anchor = catalog.data[2];
  const address = anchor.attributes.address;
  const fixture = recordedRequest();
  const request = async url => {
    if (url.endsWith("/pools/" + address)) return {data: anchor};
    if (url.includes("/tokens/")) return {data: catalog.data.slice(0, 2)};
    return fixture(url);
  };
  const mint = "https://dexscreener.com/solana/" + address.toLowerCase() + "?ref=demo";
  const resolve = async slug => { assert.equal(slug, address.toLowerCase()); return {chainId:"solana", pairAddress:address}; };
  const result = await lookupSpike({...input, mint}, undefined, request, undefined, resolve);
  assert.equal(result.chartPool, address);
  assert.equal(result.mint, input.mint);
  assert.equal(result.pools[0].address, address);
  assert.equal(result.pools.length, 3);
  await assert.rejects(lookupSpike({...input, mint}, undefined, request, undefined, async () => ({chainId:"base", pairAddress:address})), /identify/);
});
test("a missing chart candle cannot be replaced with a verdict about unrelated pools", async () => {
  const anchor = catalog.data[1];
  const address = anchor.attributes.address;
  const request = recordedRequest([address]);
  const mint = "https://www.geckoterminal.com/solana/pools/" + address;
  await assert.rejects(lookupSpike({...input,mint}, undefined, url => url.endsWith("/pools/" + address) ? {data:anchor} : request(url)), /chart pool had no comparable/);
  await assert.rejects(lookupSpike({...input,mint:mint.replace(".com/",".com.example.org/")}, undefined, () => assert.fail()), /mint address/);
});
