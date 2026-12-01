import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { analyzeEvent } from "./src/evidence.mjs";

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
test("an exact boundary is inclusive in both directions", () => {
  const pool = { candles: [[0, 100, 100, 100, 100, 1], [60, 100, 105, 95, 95, 1]] };
  const input = { baseline: 0, event: 60, pools: [pool] };
  assert.equal(analyzeEvent(input).touched, 1);
  assert.equal(analyzeEvent(input, {side: "down", threshold: 5}).held, 1);
});
