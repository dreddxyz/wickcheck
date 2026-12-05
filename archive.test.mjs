import test from "node:test";
import assert from "node:assert/strict";
import {analyzeEvent, analyzeCloses, evidenceQuality, matchingArchive, comparePoolSets} from "./src/evidence.mjs";

test("the archive reproduces its capture and follow-ups even on an earlier review clock", async t => {
  t.mock.method(Date, "now", () => Date.UTC(2025,0,1));
  const {cases} = await import("./verify.mjs");
  assert.equal(cases.length, 4);
  const claudia = cases.find(c => c.id === "claudia");
  assert.equal(claudia.retrievedAt, "2026-12-05T01:34:31.834Z");
  assert.deepEqual([claudia.pools.length, claudia.exclusions.length], [2,1]);
});

test("the later WINSTON event distinguishes unrequested follow-ups from actual traded gaps", async () => {
  const {cases} = await import("./verify.mjs");
  const split = cases.find(c => c.id === "split");
  const quality = evidenceQuality(split);
  assert.deepEqual([quality.missing,quality.outside],[0,9]);
  assert.deepEqual(analyzeCloses(split,analyzeEvent(split)).map(p => [p.requested,p.observed]),[[3,3],[3,3],[0,0],[0,0]]);
  const shared = evidenceQuality(cases.find(c => c.id === "shared"));
  assert.deepEqual([shared.missing,shared.outside],[2,0]);
});

test("archive matching requires the same mint, UTC bucket, interval and pinned pool", async () => {
  const {cases} = await import("./verify.mjs");
  const saved = cases.find(c => c.id === "claudia");
  assert.equal(matchingArchive(cases, {...saved,id:"lookup"}),saved);
  for (const mismatch of [{mint:"other"}, {event:saved.baseline}, {interval:60}, {chartPool:undefined}])
    assert.equal(matchingArchive(cases,{...saved,...mismatch}),undefined);
  const loose = cases.find(c => c.id === "isolated");
  assert.equal(matchingArchive(cases,{...loose,chartPool:null}),loose);
});

test("pool overlap uses complete addresses even when names repeat or the order changes", () => {
  const rows = addresses => addresses.map(address => ({address,name:"same DEX"}));
  assert.deepEqual(comparePoolSets(rows(["a","b","c"]),rows(["c","d","a"])),{
    retained:rows(["c","a"]), added:rows(["d"]), removed:rows(["b"])
  });
  assert.deepEqual(comparePoolSets(rows(["a"]),rows(["b"])).retained,[]);
});
