import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import worker, {LookupBudget} from "./worker/index.mjs";

const read = async f => JSON.parse(await readFile(new URL("./data/" + f, import.meta.url)));
const replay = (await read("cases.json")).find(item => item.id === "shared");
const request = () => new Request("https://worker.test/lookup?" + new URLSearchParams({
  mint:replay.mint, time:"2026-11-23T13:45", minutes:"15"
}));
const env = {COINGECKO_PRO_API_KEY:"test-only", BUDGET:{idFromName:s => s, get:() => ({fetch:async () => new Response(null,{status:204})})}};
function cache(t) {
  t.mock.method(Date,"now",() => Date.UTC(2026,11,5,12));
  const entries = new Map(), previous = globalThis.caches;
  globalThis.caches = {default:{
    match:async key => entries.get(key.url)?.clone(),
    put:async (key,r) => entries.set(key.url,r.clone())
  }};
  t.after(() => { if (previous === undefined) delete globalThis.caches; else globalThis.caches = previous; });
  return entries;
}

test("cached reports keep capture time, never send a secret to callers and skip upstream work", async t => {
  cache(t);
  const fetcher = t.mock.method(globalThis,"fetch",async (url,options) => {
    assert.equal(new URL(url).hostname,"pro-api.coingecko.com");
    assert.equal(options.headers["x-cg-pro-api-key"],"test-only");
    if (url.endsWith("/key")) return Response.json({current_remaining_monthly_calls:2000});
    if (url.includes("/tokens/")) return Response.json(await read("pools-useless.json"));
    return Response.json(await read(replay.pools.find(p => url.includes(p.address)).file));
  });
  const live = await worker.fetch(request(),env);
  assert.equal(live.status,200);
  const data = await live.json();
  assert.equal(data.delivery,"live");
  const count = fetcher.mock.callCount();
  const cached = await worker.fetch(request(),env);
  assert.equal(cached.headers.get("cache-control"),"no-store");
  assert.deepEqual(await cached.json(),{...data,delivery:"cached"});
  assert.equal(fetcher.mock.callCount(),count);
  assert.ok(!JSON.stringify(data).includes("test-only"));
});

for (const [label,upstream,status] of [
  ["provider limit", () => new Response(null,{status:429}),429],
  ["unknown token", url => url.endsWith("/key") ? Response.json({current_remaining_monthly_calls:2000}) : new Response(null,{status:404}),404],
  ["interrupted connection", () => { throw new Error("offline"); },503],
  ["monthly reserve", () => Response.json({current_remaining_monthly_calls:999}),429]
]) test(label + " gives a readable error",async t => {
  cache(t);
  t.mock.method(globalThis,"fetch",upstream);
  const response = await worker.fetch(request(),env);
  assert.equal(response.status,status);
  assert.ok((await response.json()).error.length > 10);
});

test("the shared allowance accepts 100 reservations per UTC day", async () => {
  const entries = new Map();
  const budget = new LookupBudget({storage:{transaction:fn => fn({get:k => entries.get(k),put:(k,v) => entries.set(k,v)})}});
  for (let i=0;i<100;i++) assert.equal((await budget.fetch()).status,204);
  assert.equal((await budget.fetch()).status,429);
  entries.set("usage",{day:"2020-01-01",used:100});
  assert.equal((await budget.fetch()).status,204);
});

test("follow-up closes use a fresh cache window; an open candle never counts", async t => {
  const entries = cache(t);
  const event = Date.parse("2026-11-23T13:45:00Z");
  const observed = [];
  globalThis.caches.default.match = async key => { observed.push(key.url); return entries.get(key.url); };
  for (const mins of [15,29,30,45,60,90]) {
    Date.now.mock.mockImplementation(() => event + mins*60000);
    await worker.fetch(request(),{});
  }
  assert.deepEqual(observed.map(url => url.split("/").pop()),["0","0","1","2","3","3"]);
});

test("unknown origin and invalid inputs stop before upstream access",async () => {
  assert.equal((await worker.fetch(new Request(request(),{headers:{Origin:"https://other.example"}}),{})).status,403);
  assert.equal((await worker.fetch(new Request("https://worker.test/lookup"),{})).status,400);
});
