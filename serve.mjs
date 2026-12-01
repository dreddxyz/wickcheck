import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { lookupSpike } from "./src/lookup.mjs";

const port = Number(process.env.PORT || 8843);
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method !== "GET") { res.writeHead(405).end(); return; }
  if (url.pathname === "/lookup") {
    const stop = new AbortController();
    res.on("close", () => stop.abort());
    try {
      const result = await lookupSpike({
        mint:url.searchParams.get("mint") || "", time:url.searchParams.get("time") || "",
        minutes:Number(url.searchParams.get("minutes"))
      }, stop.signal);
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
    } else if (/^\/data\/[a-zA-Z0-9-]+\.json$/.test(url.pathname)) {
      const file = await readFile(new URL("." + url.pathname, import.meta.url));
      res.writeHead(200, {"Content-Type":"application/json"}).end(file);
    } else res.writeHead(404).end();
  } catch { res.writeHead(404).end(); }
}).listen(port, "127.0.0.1", () => console.log("WickCheck: http://127.0.0.1:" + port));
