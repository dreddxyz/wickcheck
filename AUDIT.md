# Baseline review · 5 December 2026

Reviewed main at `6d65d73`, including the two raw OHLCV bundles, signed receipts, CSV and canvas exports, lookup server, Worker and Anchor PDA verifier. The published Pages entry returned HTTP 200. All 19 baseline tests passed and the production build reproduced WINSTON 1/3 and USELESS 3/3 at +5%.

| Priority | Observed behavior | Acceptance check |
|---|---|---|
| P0 | A timestamp could occur twice in a provider series. The analytics used the first row and the plot's Map used the last. Positive but impossible OHLC bars also passed. | Reject ambiguous and inconsistent observations before chart or verdict. |
| P0 | The candle response could identify the requested mint on the opposite side to its catalog entry. | Require the catalog pair and the OHLCV pair to agree, including for quote-side mints. |
| P0 | A cache hit looked like a new lookup. Near the event, a cached result could miss a newly closed follow-up candle. | Tell the reader when evidence was captured. Refresh the cache window when another follow-up closes. |
| P0 | Search selected up to three pools but a reader could not see the catalog size or distinguish incomplete observations from a threshold miss. | Publish catalog, sample and comparable counts separately. Define disjoint verdicts and disclose historical selection bias. |
| P1 | The share card gave the numbers without an editorial verdict or a replay address. | Match the page's rule, close finding and event, including zero touches. |

The competition asks whether an editor could use and share the insight, requires a working demo, two to four images, reproducible setup and a public video under three minutes. The existing distinctive poster layout and offline verification are worth retaining. [Official listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)
