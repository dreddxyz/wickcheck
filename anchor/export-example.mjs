import { readFile } from "node:fs/promises";
import { analyzeEvent } from "../src/evidence.mjs";
import { evidenceCSV } from "../src/replay.mjs";

const captures = JSON.parse(await readFile(new URL("../data/cases.json", import.meta.url), "utf8"));
const winston = captures.find(c => c.id === "isolated");
process.stdout.write(evidenceCSV(winston, analyzeEvent(winston)));
