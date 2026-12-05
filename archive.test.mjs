import test from "node:test";
import assert from "node:assert/strict";

test("the archive reproduces its capture and follow-ups even on an earlier review clock", async t => {
  t.mock.method(Date, "now", () => Date.UTC(2025,0,1));
  const {cases} = await import("./verify.mjs");
  assert.equal(cases.length, 4);
  const claudia = cases.find(c => c.id === "claudia");
  assert.equal(claudia.retrievedAt, "2026-12-05T01:34:31.834Z");
  assert.deepEqual([claudia.pools.length, claudia.exclusions.length], [2,1]);
});
