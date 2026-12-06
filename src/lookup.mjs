const api = "https://api.geckoterminal.com/api/v2/networks/solana";
const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function isAddress(text) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return false;
  let value = 0n;
  for (const char of text) value = value * 58n + BigInt(alphabet.indexOf(char));
  const leadingZeros = text.match(/^1*/)[0].length;
  return leadingZeros + (value ? Math.ceil(value.toString(2).length / 8) : 0) === 32;
}

async function getJSON(url, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)].filter(Boolean)) });
  if (response.status === 429) throw new Error("GeckoTerminal’s rate limit was reached. Wait a minute and try again.");
  if (response.status === 404) throw new Error("GeckoTerminal has no record for this address or pool.");
  if (!response.ok) throw new Error("GeckoTerminal returned HTTP " + response.status + ". Try again later.");
  return response.json();
}

export function latestClosedTime(minutes, now = Date.now()) {
  const interval = minutes * 60000;
  const boundary = Math.floor(now / interval) * interval;
  return new Date(boundary - interval).toISOString().slice(0, 16);
}

export function lookupWindow({ mint, time, minutes }, nowMs = Date.now()) {
  mint = mint.trim();
  let chartPool, dexSlug;
  if (!isAddress(mint)) {
    let url;
    try { url = new URL(mint); } catch { /* Handled by the input error below. */ }
    if (url?.protocol === "https:" && !url.username && !url.password && !url.port) {
      const path = url.pathname.replace(/\/$/, "");
      let chart;
      if (["dexscreener.com", "www.dexscreener.com"].includes(url.hostname)) {
        chart = /^\/([a-z0-9-]+)\/([a-zA-Z0-9]+)$/.exec(path);
        if (chart?.[1] === "solana" && /^[1-9A-Za-z]{32,44}$/.test(chart[2]))
          dexSlug = chart[2].toLowerCase();
      }
      if (["geckoterminal.com", "www.geckoterminal.com"].includes(url.hostname)) {
        chart = /^\/([a-z0-9-]+)\/pools\/([^/]+)$/.exec(path);
        if (chart?.[1] === "solana") chartPool = chart[2];
      }
      if (chart && chart[1] !== "solana" && (isAddress(chart[2]) || /^0x[0-9a-f]{40,64}$/i.test(chart[2])))
        throw new Error("This pool is on " + chart[1] + ". WickCheck checks Solana pools. Copy a pool link from the Solana network or paste a Solana token mint.");
    }
    if (!dexSlug && !isAddress(chartPool || "")) throw new Error("Enter a Solana token mint address or a Solana pool chart URL from DEX Screener or GeckoTerminal.");
    mint = "";
  }
  if (![1, 5, 15].includes(minutes)) throw new Error("Choose a supported candle interval.");
  const ms = Date.parse(time + ":00Z");
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,16) !== time)
    throw new Error("Enter a valid UTC date and time.");
  const interval = minutes * 60;
  const event = Math.floor(ms / 1000 / interval) * interval;
  const baseline = event - interval;
  const now = Math.floor(nowMs / 1000);
  if (event + interval > now) throw new Error("Select a completed UTC candle. This interval has not closed yet.");
  return { mint, chartPool, dexSlug, minutes, event, baseline, interval, now };
}

async function publicPair(slug, signal) {
  const response = await fetch("https://api.dexscreener.com/latest/dex/pairs/solana/" + slug, {
    redirect: "manual", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)].filter(Boolean))
  });
  if (!response.ok) throw new Error("DEX Screener could not resolve the link. Try the mint or a GeckoTerminal pool link.");
  return (await response.json()).pair;
}

export async function lookupSpike(input, signal, request = getJSON, base = api, resolvePair = publicPair, clock = Date.now) {
  const window = lookupWindow(input, clock());
  const { minutes, event, baseline, interval, now, dexSlug } = window;
  let { mint, chartPool } = window;
  if (dexSlug) {
    const pair = await resolvePair(dexSlug, signal);
    if (pair?.chainId !== "solana" || !isAddress(pair.pairAddress || "") || pair.pairAddress.toLowerCase() !== dexSlug)
      throw new Error("DEX Screener could not identify this Solana pool. Try the token mint instead.");
    chartPool = pair.pairAddress;
  }
  const listed = new Map();
  if (chartPool) {
    const { data: pool } = await request(base + "/pools/" + chartPool, signal);
    const tokenId = pool?.relationships?.base_token?.data?.id || "";
    if (pool?.attributes?.address !== chartPool || !tokenId.startsWith("solana_") || !isAddress(tokenId.slice(7)))
      throw new Error("CoinGecko could not verify the base token for this chart pool.");
    if (Date.parse(pool.attributes.pool_created_at) >= event * 1000)
      throw new Error("The chart pool did not exist before the event candle.");
    mint = tokenId.slice(7);
    listed.set(chartPool, pool);
  }
  const catalog = await request(base + "/tokens/" + mint + "/pools?include=dex", signal);
  if (!Array.isArray(catalog.data)) throw new Error("The pool catalog could not be read.");
  for (const p of catalog.data) {
    const address = p.attributes?.address;
    const sides = [p.relationships?.base_token?.data?.id, p.relationships?.quote_token?.data?.id];
    if (!isAddress(address || "") || !sides.includes("solana_" + mint)) continue;
    if (Date.parse(p.attributes.pool_created_at) >= event * 1000) continue;
    listed.set(address, p);
    if (listed.size === 3) break;
  }
  if (listed.size < 2) throw new Error("Insufficient evidence: fewer than two matching pools were found for this time in the current top-pools list.");
  const pools = [], skipped = [], exclusions = [];
  let symbol = mint.slice(0, 8);
  for (const [address, pool] of listed) {
    const name = (pool.relationships?.dex?.data?.id || "Pool") + " · " + address.slice(0, 6);
    const cutoff = Math.min(event + interval * 5, Math.floor(now / interval) * interval) - 1;
    const params = new URLSearchParams({ aggregate: minutes, currency: "usd", token: mint, before_timestamp: cutoff, limit: 10 });
    const source = base + "/pools/" + address + "/ohlcv/minute?" + params;
    const raw = await request(source, signal);
    const baseId = pool.relationships.base_token?.data?.id;
    const quoteId = pool.relationships.quote_token?.data?.id;
    const verified = baseId !== quoteId && baseId === "solana_" + raw.meta?.base?.address &&
      quoteId === "solana_" + raw.meta?.quote?.address;
    const rows = raw.data?.attributes?.ohlcv_list;
    if (!Array.isArray(rows)) throw new Error("The provider returned an unreadable candle series.");
    const seen = new Set(), candles = [];
    let reason = verified ? "" : "Unverified token orientation";
    for (const row of rows) {
      if (!Array.isArray(row) || !Number.isSafeInteger(row[0])) { reason ||= "Malformed candle"; continue; }
      const [at, open, high, low, close, volume] = row;
      if (at < event - interval * 4 || at > cutoff) continue;
      if (seen.has(at)) reason ||= "Duplicate candle timestamp";
      seen.add(at);
      if (row.length !== 6 || !row.every(Number.isFinite) || at % interval || low <= 0 ||
          low > Math.min(open, close) || high < Math.max(open, close) || volume < 0) {
        reason ||= "Invalid OHLCV values";
      } else if (volume > 0) candles.push(row);
    }
    candles.sort((a,b) => a[0] - b[0]);
    if (!candles.some(r => r[0] === event)) reason ||= "Missing traded event candle";
    if (!candles.some(r => r[0] === baseline)) reason ||= "Missing traded baseline candle";
    if (reason) {
      if (address === chartPool) throw new Error("Insufficient evidence: the chart pool had no comparable series. " + reason + ". Try a wider interval.");
      skipped.push(name);
      exclusions.push({address, name, reason});
      continue;
    }
    const token = baseId === "solana_" + mint ? raw.meta.base : raw.meta.quote;
    symbol = token.symbol || symbol;
    pools.push({ name, address, candles, source });
  }
  if (pools.length < 2) throw new Error("Insufficient evidence: " + pools.length + " of " + listed.size +
    " sampled pools were comparable. " + exclusions.map(pool => pool.name + ": " + pool.reason).join("; ") + ". Try another candle or a wider interval.");
  return { id:"lookup", mint, chartPool, symbol, event, baseline, interval, pools, skipped, exclusions,
    catalogCount:catalog.data.length, retrievedAt:new Date(clock()).toISOString() };
}
