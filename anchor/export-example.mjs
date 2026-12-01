import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { analyzeEvent, thresholds } from "../src/evidence.mjs";
import { evidenceCSV } from "../src/replay.mjs";

const captures = JSON.parse(await readFile(new URL("../data/cases.json", import.meta.url), "utf8"));
if (process.argv.includes("--catalog")) {
  const entries = [];
  for (const example of captures) {
    for (const side of ["up", "down"]) {
      for (const threshold of thresholds) {
        const report = analyzeEvent(example, {side, threshold});
        entries.push({
          label: example.symbol + " · " + new Date(example.event * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC · " + report.label,
          digest: createHash("sha256").update(evidenceCSV(example, report)).digest("hex")
        });
      }
    }
  }
  process.stdout.write(JSON.stringify(entries));
} else {
  const winston = captures.find(c => c.id === "isolated");
  process.stdout.write(evidenceCSV(winston, analyzeEvent(winston)));
}
