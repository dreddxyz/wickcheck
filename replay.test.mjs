import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { analyzeEvent } from "./src/evidence.mjs";
import { evidenceCSV, replayHash } from "./src/replay.mjs";

const captured = JSON.parse(await readFile(new URL("data/cases.json", import.meta.url), "utf8"))[0];
const rule = { side: "down", threshold: 10 };
test("historic links keep their default rule and live links pin the aligned UTC candle", () => {
  assert.equal(replayHash(captured, analyzeEvent(captured)), "#isolated");
  assert.equal(replayHash(captured, rule), "#isolated?side=down&threshold=10");
  const live = { ...captured, id: "lookup" };
  const params = new URLSearchParams(replayHash(live, rule).split("?")[1]);
  assert.equal(params.get("mint"), captured.mint);
  assert.equal(params.get("time"), "2026-11-30T20:32");
  assert.equal(params.get("minutes"), "1");
});
test("the CSV quotes token text safely and records negative moves as numbers", () => {
  const sample = { ...captured, symbol: '=TEST("x,y")', skipped: ["another pool"] };
  const csv = evidenceCSV(sample, analyzeEvent(sample,rule));
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length, 4);
  assert.ok(lines[1].startsWith(`"'=TEST(""x,y"")",`));
  assert.ok(lines[1].includes('"down",10,4,3,'));
  assert.match(lines[1], /,-10\.4\d*,-6\.8\d*,true,false,/);
  assert.ok(lines[1].includes(sample.pools[0].source));
});
