# WickCheck release audit · December 5, 2026

## What changed

The [baseline audit](AUDIT.md) identified ambiguous duplicate bars, inconsistent token orientation, stale follow-up cache windows and a hidden sample denominator. The lookup now checks the token pair and candle geometry, requires traded adjacent candles and explains exclusions. The Worker labels cached responses and starts a fresh cache window when another follow-up candle closes. The report explains the outcome at the extreme and close separately.

| Area | Files | Evidence |
|---|---|---|
| Collection and budget | `src/lookup.mjs`, `worker/index.mjs`, lookup and Worker tests | USD and mint-specific requests, quote-side test, invalid observations excluded, upstream errors and shared budget tested |
| Report, fields and exports | `src/evidence.mjs`, `src/app.js`, `src/page.html`, `src/style.css`, `src/card.mjs`, generated HTML and `media/` | Four known replays, explicit denominator, gap count, separate closing verdict, share URL on the PNG |
| Reproducibility | `verify.mjs`, `recheck.mjs`, `data/claudia-*.json` | Raw responses for the excluded pool as well as comparable pools, replayed offline during the build |

## Verification

35 Node tests passed and the production build reproduced the recorded evidence. Chrome automation opened the landing page and four reports at 375, 768, 1280 and 1920 pixels, checked horizontal overflow, changed direction, scrubbed with the keyboard, downloaded a CSV and verified the signed original and the one-digit edit. Both research cards were downloaded through the normal UI.

The deployed Analyst Worker returned WINSTON for 2026-11-30 20:32 UTC. Its December 5 catalog returned 20 entries, with two comparable pools out of three sampled. One reached +5%, zero held it, and the qualifying pool represented 95.02% of the comparable candle volume. The repeated request returned a cached result with the same capture time. The frozen December 1 snapshot of that event had three comparable pools and 90.27%. This is a practical example of how a later pool ranking can change a historical comparison.

## Assessment against the track

The published Pages build passed the browser checks again. The walkthrough uses captures from that build, including the cached public recheck, and both actual verification outcomes. The H.264 video and AAC narration decoded in full. Runtime is 179 seconds, with a selectable English subtitle track. [Watch the walkthrough](https://dreddxyz.github.io/wickcheck/media/wickcheck-walkthrough.mp4)

- **Usefulness.** An editor can answer a specific question with a shareable claim and inspectable numbers. The split and exclusion examples demonstrate when a headline needs qualification. Independent newsroom usage has not been measured.
- **CoinGecko integration.** Catalog relationships, pool metadata and per-mint USD OHLCV drive the result. Losing the API disables new research. Recorded source responses remain available.
- **Solana integration.** The investigation identifies native mints and pool addresses. The optional Anchor receipt demonstration runs in local LiteSVM. No public chain transaction is claimed.
- **Execution and presentation.** A visitor can go from chart to verdict, source, CSV and research card. An incomplete candle produces feedback. The public free allowance and capture labels are visible in the product or its documentation.
- **Limits.** Up to three pools selected from the current catalog. Historical liquidity coverage, order of trades and volume executed at an extreme cannot be inferred. No token-wide verdict or trading recommendation is generated.

**Submission readiness.** The demo, source, screenshots, environment template and dated timeline cover the technical package. For the required video field, publish the final cut on a platform accepted by the organizer (YouTube, Loom or X) and check it while signed out. The [storyboard](DEMO.md) follows the two contrasting recorded cases into the live denominator and CSV evidence. [Official Analytics, Data & Media listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)
