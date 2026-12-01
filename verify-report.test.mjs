import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {analyzeEvent, thresholds} from "./src/evidence.mjs";
import {evidenceCSV} from "./src/replay.mjs";
import {fileDigest, compareReport} from "./src/verify-report.mjs";

const data = name => readFile(new URL("./data/" + name, import.meta.url), "utf8");
const receipts = JSON.parse(await data("report-receipts.json"));
const publisher = (await data("receipt-publisher.hex")).trim();
const cases = JSON.parse(await data("cases.json"));
const hash = text => fileDigest(new TextEncoder().encode(text));

test("every supported recorded CSV has a signed Anchor receipt", async () => {
  const hashes = new Set();
  for (const example of cases) for (const side of ["up","down"]) for (const threshold of thresholds) {
    const digest = await hash(evidenceCSV(example, analyzeEvent(example, {side,threshold})));
    hashes.add(digest);
    const result = await compareReport(digest, null, receipts, publisher);
    assert.equal(result.state, "match");
    assert.ok(result.entry.label.startsWith(example.symbol));
  }
  assert.equal(hashes.size, receipts.length);
});

test("unknown bytes need an independent reference, and changed bytes differ", async () => {
  const original = await hash("custom\r\n");
  const changed = await hash("custom\n");
  assert.equal((await compareReport(changed,null,receipts,publisher)).state,"unknown");
  assert.deepEqual(await compareReport(original,original,receipts,publisher), {state:"match",entry:undefined});
  assert.equal((await compareReport(changed,original,receipts,publisher)).state,"different");
  assert.equal((await compareReport(changed,receipts[0].digest,receipts,publisher)).state,"different");
  await assert.rejects(compareReport(original,"",receipts,publisher));
});

test("a modified receipt or another publisher cannot confirm a match", async () => {
  const first = receipts[0];
  await assert.rejects(compareReport(first.digest,null,[{...first,label:"Another report"}],publisher));
  await assert.rejects(compareReport(first.digest,null,[first],"00".repeat(32)));
});

test("the demonstration changes one digit of the signed PumpSwap move", async () => {
  const [original, edited] = await Promise.all(["original", "edited"].map(kind => data("winston-" + kind + ".csv")));
  const winston = cases.find(example => example.id === "isolated");
  assert.equal(original, evidenceCSV(winston, analyzeEvent(winston)));
  assert.match(original, /,5\.826023215873422,/);
  assert.equal(edited, original.replace(",5.826023215873422,", ",9.826023215873422,"));
  const reference = await hash(original);
  const match = await compareReport(reference, reference, receipts, publisher);
  assert.ok(match.entry);
  assert.equal(match.state, "match");
  assert.equal((await compareReport(await hash(edited), reference, receipts, publisher)).state, "different");
});
