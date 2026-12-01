import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { lookupSpike } from "./src/lookup.mjs";

const port = Number(process.env.PORT || 8843);
async function loadProvider() {
  let local = {};
  try { local = parseEnv(await readFile(new URL(".env", import.meta.url), "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const pro = process.env.COINGECKO_PRO_API_KEY || local.COINGECKO_PRO_API_KEY;
  const demo = process.env.COINGECKO_DEMO_API_KEY || local.COINGECKO_DEMO_API_KEY;
  if (!pro && !demo) return { label:"GeckoTerminal" };
  const host = pro ? "pro-api.coingecko.com" : "api.coingecko.com";
  const header = pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
  return {
    label:"CoinGecko", base:"https://" + host + "/api/v3/onchain/networks/solana",
    async request(url, signal) {
      if (new URL(url).origin !== "https://" + host) throw new Error("Unexpected data provider.");
      const response = await fetch(url, {redirect:"error", headers:{[header]:pro || demo},
        signal:AbortSignal.any([signal, AbortSignal.timeout(20000)])});
      if (response.status === 401 || response.status === 403) throw new Error("CoinGecko rejected this key or plan. Check your local .env.");
      if (response.status === 429) throw new Error("CoinGecko’s rate limit was reached. Try again later.");
      if (!response.ok) throw new Error("CoinGecko returned HTTP " + response.status + ".");
      return response.json();
    }
  };
}
createServer(async (req, res) => {
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host)) { res.writeHead(403).end(); return; }
  const url = new URL(req.url, "http://localhost");
  if (req.method !== "GET") { res.writeHead(405).end(); return; }
  if (url.pathname === "/lookup") {
    if (req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)) { res.writeHead(403).end(); return; }
    const stop = new AbortController();
    res.on("close", () => stop.abort());
    try {
      const provider = await loadProvider();
      const result = await lookupSpike({
        mint:url.searchParams.get("mint") || "", time:url.searchParams.get("time") || "",
        minutes:Number(url.searchParams.get("minutes"))
      }, stop.signal, provider.request, provider.base);
      result.provider = provider.label;
      res.writeHead(200, {"Content-Type":"application/json"}).end(JSON.stringify(result));
    } catch (error) {
      if (!res.destroyed) res.writeHead(400, {"Content-Type":"application/json"}).end(JSON.stringify({error:error.message}));
    }
    return;
  }
  try {
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const html = await readFile(new URL("index.html", import.meta.url), "utf8");
      res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(html.replace('<html lang="en">','<html lang="en" data-lookup="/lookup">'));
    } else if (url.pathname === "/verify.html") {
      res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(await readFile(new URL("verify.html", import.meta.url)));
    } else if (/^\/data\/[a-zA-Z0-9-]+\.json$/.test(url.pathname)) {
      const file = await readFile(new URL("." + url.pathname, import.meta.url));
      res.writeHead(200, {"Content-Type":"application/json"}).end(file);
    } else res.writeHead(404).end();
  } catch { res.writeHead(404).end(); }
}).listen(port, "127.0.0.1", () => console.log("WickCheck: http://127.0.0.1:" + port));
