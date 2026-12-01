import { readFile, writeFile } from "node:fs/promises";
import { cases } from "./verify.mjs";

const local = file => new URL(file, import.meta.url);
const read = file => readFile(local(file), "utf8");
const [css, lookup, evidence, replay, card, js] = await Promise.all([
  "src/style.css", "src/lookup.mjs", "src/evidence.mjs", "src/replay.mjs", "src/card.mjs", "src/app.js"
].map(read));
const page = (await read("src/page.html"))
  .replace("/* WICKCHECK_CSS */", () => css)
  .replace("WICKCHECK_DATA", () => JSON.stringify(cases).replaceAll("<", "\\u003c"))
  .replace("/* WICKCHECK_JS */", () => [lookup, evidence, replay, card.replace('import { analyzeEvent } from "./evidence.mjs";', ''), js].join("\n"));
await writeFile(local("index.html"), page);
console.log("Verified snapshots and built index.html.");
