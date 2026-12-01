# WickCheck evidence

The demo counts a spike when a pool’s event high is at least 5% above its previous candle’s close. For each pool, the percentage is 100 × (event high / previous close − 1). The six comparisons cover the same Solana mint within each case. Every baseline and event candle contains positive USD volume. [OHLCV fields and interval behavior](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)

## WINSTON · one of three pools

The one-minute event began at **20:32 UTC on November 30, 2026**. Each baseline is the close of the candle starting at 20:31 UTC. The two Meteora rows represent different pool addresses. The pinned requests finished at 16:53:08 UTC on December 1. [WINSTON pool catalog snapshot](pools-winston.json) · [GeckoTerminal catalog](https://api.geckoterminal.com/api/v2/networks/solana/tokens/7Y2CVbnqZRvR5RUvEJ9RQ73fZEfv7ybNcysytAepump/pools?include=dex)

| Pool | Baseline close (USD) | Event high (USD) | Change to high | Event close (USD) | Baseline volume (USD) | Event volume (USD) | Source capture |
|---|---:|---:|---:|---:|---:|---:|---|
| PumpSwap | 0.000550616 | 0.000582695 | +5.8260% | 0.000513132 | 27,497.08 | 25,334.29 | [OHLCV](isolated-pumpswap-ASo1Pd.json) |
| Meteora 3Ey68w | 0.000549208 | 0.000549210 | +0.0004% | 0.000512265 | 340.51 | 1,326.83 | [OHLCV](isolated-meteora-3Ey68w.json) |
| Meteora 66fcxP | 0.000554430 | 0.000554430 | 0.0000% | 0.000508510 | 2,604.26 | 1,405.17 | [OHLCV](isolated-meteora-66fcxP.json) |

Only PumpSwap crossed +5% during this minute and it closed 6.81% below its baseline. All three pools had higher highs in the preceding minute. The isolated reading describes a brief rebound from the prior close within a wider decline. [Full precision and pinned requests](cases.json)

## USELESS · three of three pools

The 15-minute event began at **13:45 UTC on November 23, 2026**. Each baseline is the close of the candle starting at 13:30 UTC. The pinned requests finished at 16:51:40 UTC on December 1. [USELESS pool catalog snapshot](pools-useless.json) · [GeckoTerminal catalog](https://api.geckoterminal.com/api/v2/networks/solana/tokens/Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk/pools?include=dex)

| Pool | Baseline close (USD) | Event high (USD) | Change to high | Event close (USD) | Baseline volume (USD) | Event volume (USD) | Source capture |
|---|---:|---:|---:|---:|---:|---:|---|
| Raydium | 0.079366410 | 0.084928929 | +7.0087% | 0.084784846 | 1,121.20 | 31,283.89 | [OHLCV](shared-raydium-Q2sPHP.json) |
| Meteora | 0.079126756 | 0.084611525 | +6.9316% | 0.084608734 | 463.37 | 12,064.66 | [OHLCV](shared-meteora-8ztFxj.json) |
| Orca | 0.078911611 | 0.083764829 | +6.1502% | 0.083764829 | 97.47 | 937.45 | [OHLCV](shared-orca-HsQGWE.json) |

All three pools crossed +5% and closed above their respective baseline closes. Their event volumes ranged from $937 on Orca to $31,284 on Raydium. [Full precision and pinned requests](cases.json)

## Reading the snapshots

The six OHLCV files preserve the original GeckoTerminal response bytes. The source URL for each pool specifies its address, mint, USD currency, candle interval, result limit and a fixed end timestamp. The chart keeps observations from six intervals before the event through five after it, sorted by timestamp. GeckoTerminal skips empty intervals by default. In the shared case, 11 Raydium, 12 Meteora and 8 Orca candles fall inside those 12 slots. [Chart data and URLs](cases.json) · [CoinGecko API reference](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)

These episodes were selected to illustrate the threshold. Coverage is limited to the named pools. OHLCV records provide interval extremes and total volume. They leave the order and size of individual trades, execution at the high and the cause of the moves unresolved.
