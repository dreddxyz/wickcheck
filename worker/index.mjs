import { lookupSpike, lookupWindow } from "../src/lookup.mjs";

const origin = "https://dreddxyz.github.io";
const provider = "https://pro-api.coingecko.com";
const publicHeaders = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store" };
const failure = (message, status) => Response.json({ error: message }, { status, headers: publicHeaders });

// All regions reserve from the same UTC-day budget before fetching any market data.
export class LookupBudget {
  constructor(ctx) { this.storage = ctx.storage; }

  async fetch() {
    const day = new Date().toISOString().slice(0, 10);
    const allowed = await this.storage.transaction(async txn => {
      const last = await txn.get("usage");
      const used = last?.day === day ? last.used : 0;
      if (used >= 100) return false;
      await txn.put("usage", { day, used: used + 1 });
      return true;
    });
    return new Response(null, { status: allowed ? 204 : 429 });
  }
}

class ProviderError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/lookup") return failure("Unknown route.", 404);
    if (request.method !== "GET") return failure("Use GET.", 405);
    if (request.headers.has("Origin") && request.headers.get("Origin") !== origin)
      return failure("Unknown site.", 403);
    const input = {
      mint: url.searchParams.get("mint") || "", time: url.searchParams.get("time") || "",
      minutes: Number(url.searchParams.get("minutes"))
    };
    let window;
    try { window = lookupWindow(input); }
    catch (error) { return failure(error.message, 400); }
    const asset = window.dexSlug ? "dex/" + window.dexSlug : window.chartPool ? "pool/" + window.chartPool : window.mint;
    const closedFollowups = Math.min(3, Math.floor((window.now - window.event) / window.interval) - 1);
    const cacheKey = new Request(url.origin + "/cache/v2/" + asset + "/" + window.interval + "/" + window.event + "/" + closedFollowups);
    const cached = await caches.default.match(cacheKey);
    if (cached) return Response.json({ ...await cached.json(), delivery:"cached" }, {headers:publicHeaders});
    if (!env.COINGECKO_PRO_API_KEY || Date.now() >= Date.UTC(2027, 0, 1))
      return failure("Live search is unavailable. The recorded replays are still available.", 503);
    const budget = env.BUDGET.get(env.BUDGET.idFromName("public-search"));
    const reservation = await budget.fetch("https://budget/reserve");
    if (!reservation.ok) return failure("Today's public search limit has been reached. Try again after 00:00 UTC.", 429);

    const signal = AbortSignal.timeout(25000);
    const getJSON = async target => {
      if (new URL(target).origin !== provider) throw new ProviderError("Invalid data source.", 502);
      let response;
      try {
        response = await fetch(target, { headers: { "x-cg-pro-api-key": env.COINGECKO_PRO_API_KEY }, redirect: "manual", signal });
      } catch { throw new ProviderError("CoinGecko could not be reached. Try again shortly.", 503); }
      if (response.status === 404) throw new ProviderError("CoinGecko has no record for this token or pool.", 404);
      if (response.status === 429) throw new ProviderError("CoinGecko is rate limiting searches. Try again later.", 429);
      if (!response.ok) throw new ProviderError("CoinGecko is temporarily unavailable.", 503);
      try { return await response.json(); }
      catch { throw new ProviderError("CoinGecko returned unreadable data.", 502); }
    };
    try {
      const usage = await getJSON(provider + "/api/v3/key");
      if (!(usage.current_remaining_monthly_calls >= 1000))
        return failure("The public CoinGecko allowance is low. Try a recorded replay.", 429);
      const result = await lookupSpike(input, signal, getJSON, provider + "/api/v3/onchain/networks/solana");
      result.provider = "CoinGecko";
      const response = Response.json(result, { headers: { ...publicHeaders, "Cache-Control": "public, max-age=300" } });
      await caches.default.put(cacheKey, response.clone());
      return Response.json({...result, delivery:"live"}, {headers:publicHeaders});
    } catch (error) { return failure(error.message, error.status ?? 422); }
  }
};
