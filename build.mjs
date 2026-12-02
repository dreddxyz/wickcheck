import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { cases } from "./verify.mjs";

const local = file => new URL(file, import.meta.url);
const read = file => readFile(local(file), "utf8");
const [css, lookup, evidence, replay, card, verifier, receipts, publisher, js] = await Promise.all([
  "src/style.css", "src/lookup.mjs", "src/evidence.mjs", "src/replay.mjs", "src/card.mjs", "src/verify-report.mjs",
  "data/report-receipts.json", "data/receipt-publisher.hex", "src/app.js"
].map(read));
const [original, edited] = await Promise.all(["original", "edited"].map(kind => read("data/winston-" + kind + ".csv")));
const reference = createHash("sha256").update(original).digest("hex");
if (!JSON.parse(receipts).some(entry => entry.digest === reference)) throw new Error("Missing signed reference for the CSV examples.");
const dom = await read("src/dom.js");
const motion = await read("src/motion.js");
const transition = (await read("src/transition.html")).replace("/* WICKCHECK_MOTION */", () => motion);
const page = (await read("src/page.html"))
  .replace("<!-- WICKCHECK_TRANSITION -->", () => transition)
  .replace("/* WICKCHECK_CSS */", () => css)
  .replace("WICKCHECK_DATA", () => JSON.stringify(cases).replaceAll("<", "\\u003c"))
  .replace("/* WICKCHECK_JS */", () => [dom, lookup, evidence, replay, card.replace(/^import [^\n]+ from "\.\/evidence\.mjs";\r?\n/m, ""), verifier, js].join("\n"));
const verifyJs = await read("src/verify-page.js");
const verifyPage = (await read("src/verify-page.html"))
  .replace("<!-- WICKCHECK_TRANSITION -->", () => transition)
  .replace("/* WICKCHECK_CSS */", () => css)
  .replace("WICKCHECK_RECEIPTS", () => JSON.stringify({publisher:publisher.trim(), entries:JSON.parse(receipts)}).replaceAll("<", "\\u003c"))
  .replace("WICKCHECK_CSV_EXAMPLES", () => JSON.stringify({original, edited, reference}).replaceAll("<", "\\u003c"))
  .replace("/* WICKCHECK_JS */", () => [dom, verifier, verifyJs].join("\n"));
await writeFile(local("index.html"), page);
await writeFile(local("verify.html"), verifyPage);
console.log("Verified snapshots and built search, replay and CSV verification views.");
