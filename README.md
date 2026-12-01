# WickCheck

**[Open the live WickCheck demo](https://dreddxyz.github.io/wickcheck/)** · [Single-pool replay](https://dreddxyz.github.io/wickcheck/#isolated) · [Cross-pool replay](https://dreddxyz.github.io/wickcheck/#shared)

[![WINSTON: one of three sampled pools crossed five percent](media/winston.png)](data/provenance.md#winston--one-of-three-pools)
[![USELESS: all three sampled pools crossed five percent](media/useless.png)](data/provenance.md#useless--three-of-three-pools)

WickCheck lets a reader check whether a Solana token’s price spike appeared in one sampled liquidity pool or several. Open **index.html** directly in a modern browser. The two recorded cases, chart, source table, and PNG export work offline.

## Use the replay

Use **Check your own spike** in the [public demo](https://dreddxyz.github.io/wickcheck/). GitHub Pages sends the mint, time and interval to a Cloudflare Worker. It fetches CoinGecko Analyst data using a Worker secret. Searches for the same candle share a five-minute edge cache. The free deployment allows 100 uncached searches per UTC day across all visitors and stops live upstream requests when the complimentary access ends on December 31, 2026. Recorded replays work offline.

For local development, run `node serve.mjs` and open [WickCheck on localhost](http://127.0.0.1:8843).

With Node.js 20.12+ the server reads the project’s optional, git-ignored `.env` on each search. Copy `.env.example` to `.env` and set `COINGECKO_PRO_API_KEY` for Analyst or `COINGECKO_DEMO_API_KEY` for Demo. Shell environment values take precedence for the same key. The server sends the key in an HTTP header to the matching CoinGecko host. Opening the HTML directly uses the public GeckoTerminal API.

To check your own move, enter a Solana token mint, a UTC date and time, and a 1-, 5-, or 15-minute interval. Times snap down to the containing UTC candle. WickCheck checks up to three pools in the provider’s current ranking that already existed during the baseline. This sample can differ from the top pools at the historical time. A pool needs positive-volume candles for both the event and the previous interval. At least two comparable pools are required to show a verdict.

Select a case to see its event verdict. Drag the interval slider, use the arrow keys while the slider is focused, or click the plot to inspect a candle. The evidence table follows that selection. **Jump to spike** restores the event candle. The PNG and copy buttons always export the event finding, and the text export includes the exact API URLs.

## Reproduce the numbers

Run `node build.mjs` with Node.js 20 or later from this directory. No packages, API key, or network access are required. The build compares every plotted OHLCV row with the saved provider response, verifies mint orientation and adjacent baseline and event bars with positive volume, and checks that the two case labels follow the stated threshold. It then generates a self-contained `index.html`. Keep the sibling `data/` folder to use the saved-response links.

For each pool, the reference is the **close of the candle immediately preceding the event**. The displayed change is `100 × (interval high / reference close − 1)`. The reference stays fixed when scrubbing. A pool counts if its event candle is at least 5% above that close. The chart leaves gaps where no positive-volume candle was captured. A candle’s volume covers the full interval and gives no trade size at the high.

## How CoinGecko data is used

The bundled captures come from CoinGecko’s public GeckoTerminal on-chain API. Each pool’s source link fixes the token, USD denomination, interval and historical cutoff. The demo reads those saved captures. See the [GeckoTerminal API](https://www.geckoterminal.com/dex-api) and [CoinGecko pool OHLCV specification](https://docs.coingecko.com/demo/reference/pool-ohlcv-contract-address).

## Recheck against the provider

Run `node recheck.mjs` to compare the event and baseline bars against the public GeckoTerminal API. For CoinGecko, run `node recheck.mjs demo` with `COINGECKO_DEMO_API_KEY` or `node recheck.mjs analyst` with `COINGECKO_PRO_API_KEY` in the shell environment. The script sends the key only to the matching CoinGecko API host. The browser demo and the repository contain no key. The check stops and names the pool if a historical response changes.

## How Solana is used

The records identify a Solana mainnet token by mint and a DEX pool by its on-chain address. The replay compares observations for that mint in independently addressed pools. An isolated finding applies to the sampled pools only. Shared highs in one aggregate interval do not establish that the trades occurred in the same second.
