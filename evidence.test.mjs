import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { analyzeEvent, analyzeCloses } from "./src/evidence.mjs";

const cases = JSON.parse(await readFile(new URL("data/cases.json", import.meta.url), "utf8"));
test("the same WINSTON candle has one upward touch, but three downward closes", () => {
  const winston = cases.find(c => c.id === "isolated");
  const up = analyzeEvent(winston);
  const down = analyzeEvent(winston, { side: "down", threshold: 5 });
  assert.deepEqual([up.touched, up.held, down.touched, down.held], [1, 0, 3, 3]);
  assert.deepEqual(down.rows.map(r => +r.change.toFixed(2)), [-10.41, -6.73, -8.29]);
  const ten = analyzeEvent(winston, { side: "down", threshold: 10 });
  assert.deepEqual([ten.touched, ten.held], [1, 0]);
});
test("all three USELESS pools hold +5% at close", () => {
  const report = analyzeEvent(cases.find(c => c.id === "shared"));
  assert.deepEqual([report.touched, report.held], [3, 3]);
});

test("post-spike closes keep the pre-event baseline across both replay intervals", () => {
  const counts = cases.map(example => analyzeCloses(example, analyzeEvent(example)).map(c => [c.minutesAfter, c.atLevel, c.observed]));
  assert.deepEqual(counts, [
    [[0,0,3],[1,0,3],[2,0,3],[3,0,3]],
    [[0,3,3],[15,3,3],[30,3,3],[45,3,3]]
  ]);
});

test("a gap, a recovered threshold and a still-open candle have distinct outcomes", () => {
  const bar = (t,close,volume=1) => [t,100,110,90,close,volume];
  const example = {event:60, baseline:0, interval:60, retrievedAt:new Date(270000).toISOString(),
    pools:[{candles:[bar(0,100),bar(60,95),bar(120,98),bar(180,95),bar(240,90)]},
           {candles:[bar(0,100),bar(60,95),bar(120,92,0)]}]};
  const points = analyzeCloses(example, analyzeEvent(example,{side:"down",threshold:5}));
  assert.deepEqual(points.map(p => [p.atLevel,p.observed,p.pending]), [[2,2,false],[0,1,false],[1,1,false],[0,0,true]]);
});
test("an exact boundary is inclusive in both directions", () => {
  const pool = { candles: [[0, 100, 100, 100, 100, 1], [60, 100, 105, 95, 95, 1]] };
  const input = { baseline: 0, event: 60, pools: [pool] };
  assert.equal(analyzeEvent(input).touched, 1);
  assert.equal(analyzeEvent(input, {side: "down", threshold: 5}).held, 1);
});
