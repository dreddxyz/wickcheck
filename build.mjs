import { readFile, writeFile } from "node:fs/promises";
import { cases } from "./verify.mjs";

const local = file => new URL(file, import.meta.url);
const read = file => readFile(local(file), "utf8");
const [css, lookup, card, js] = await Promise.all([read("src/style.css"), read("src/lookup.mjs"), read("src/card.mjs"), read("src/app.js")]);
const page = (await read("src/page.html"))
  .replace("/* WICKCHECK_CSS */", () => css)
  .replace("WICKCHECK_DATA", () => JSON.stringify(cases).replaceAll("<", "\\u003c"))
  .replace("/* WICKCHECK_JS */", () => [lookup, card, js].join("\n"));
await writeFile(local("index.html"), page);
console.log("Verified snapshots and built index.html.");
