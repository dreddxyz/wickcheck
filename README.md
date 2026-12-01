# WickCheck

WickCheck lets a reader check whether a Solana token’s price spike appeared in one sampled liquidity pool or several. Open **index.html** directly in a modern browser. The two recorded cases, chart, source table, and PNG export work offline.

## Use the replay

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
