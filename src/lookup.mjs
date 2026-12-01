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
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) });
  if (response.status === 429) throw new Error("GeckoTerminal’s rate limit was reached. Wait a minute and try again.");
  if (response.status === 404) throw new Error("GeckoTerminal has no record for this address or pool.");
  if (!response.ok) throw new Error("GeckoTerminal returned HTTP " + response.status + ". Try again later.");
  return response.json();
}

export function lookupWindow({ mint, time, minutes }) {
  mint = mint.trim();
  if (!isAddress(mint)) throw new Error("Enter a Solana token mint address (32 bytes in base58).");
  if (![1, 5, 15].includes(minutes)) throw new Error("Choose a supported candle interval.");
  const ms = Date.parse(time + ":00Z");
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,16) !== time)
    throw new Error("Enter a valid UTC date and time.");
  const interval = minutes * 60;
  const event = Math.floor(ms / 1000 / interval) * interval;
  const baseline = event - interval;
  const now = Math.floor(Date.now() / 1000);
  if (event + interval > now) throw new Error("Select a completed UTC candle. This interval has not closed yet.");
  return { mint, minutes, event, baseline, interval, now };
}

export async function lookupSpike(input, signal, request = getJSON, base = api) {
  const { mint, minutes, event, baseline, interval, now } = lookupWindow(input);
  const catalog = await request(base + "/tokens/" + mint + "/pools?include=dex", signal);
  if (!Array.isArray(catalog.data)) throw new Error("The pool catalog could not be read.");
  const listed = new Map();
  for (const p of catalog.data) {
    const address = p.attributes?.address;
    const sides = [p.relationships?.base_token?.data?.id, p.relationships?.quote_token?.data?.id];
    if (!isAddress(address || "") || !sides.includes("solana_" + mint)) continue;
    if (Date.parse(p.attributes.pool_created_at) >= event * 1000) continue;
    listed.set(address, p);
    if (listed.size === 3) break;
  }
  if (listed.size < 2) throw new Error("Fewer than two matching pools were found for this time in the current top-pools list.");
  const pools = [], skipped = [];
  let symbol = mint.slice(0, 8);
  for (const [address, pool] of listed) {
    const name = (pool.relationships?.dex?.data?.id || "Pool") + " · " + address.slice(0, 6);
    const cutoff = Math.min(event + interval * 5, Math.floor(now / interval) * interval) - 1;
    const params = new URLSearchParams({ aggregate: minutes, currency: "usd", token: mint, before_timestamp: cutoff, limit: 10 });
    const source = base + "/pools/" + address + "/ohlcv/minute?" + params;
    const raw = await request(source, signal);
    const token = [raw.meta?.base, raw.meta?.quote].find(t => t?.address === mint);
    if (!token || !Array.isArray(raw.data?.attributes?.ohlcv_list)) throw new Error("The provider returned an unverifiable candle series.");
    const candles = raw.data.attributes.ohlcv_list.filter(row =>
      Array.isArray(row) && row.length === 6 && row.every(Number.isFinite) &&
      row[0] % interval === 0 && row[0] >= event - interval * 4 && row[0] <= cutoff &&
      row.slice(1).every(n => n > 0)
    ).sort((a,b) => a[0] - b[0]);
    if (!candles.some(r => r[0] === event) || !candles.some(r => r[0] === baseline)) {
      skipped.push(name);
      continue;
    }
    symbol = token.symbol || symbol;
    pools.push({ name, address, candles, source });
  }
  if (pools.length < 2) throw new Error("Insufficient evidence: " + pools.length + " of " + listed.size +
    " sampled pools had trades in both adjacent candles at " + new Date(event * 1000).toISOString().slice(0,16).replace("T"," ") + " UTC. Try a wider interval.");
  return { id:"lookup", mint, symbol, event, baseline, interval, pools, skipped, retrievedAt:new Date().toISOString() };
}
