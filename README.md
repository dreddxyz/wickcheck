# WickCheck

**[Open the live WickCheck demo](https://dreddxyz.github.io/wickcheck/)** · [Watch the 2:59 walkthrough](https://dreddxyz.github.io/wickcheck/media/wickcheck-walkthrough.mp4) · [Single-pool replay](https://dreddxyz.github.io/wickcheck/#isolated) · [Cross-pool replay](https://dreddxyz.github.io/wickcheck/#shared)

[![WINSTON: one of three sampled pools crossed five percent](media/winston.png)](data/provenance.md#winston--one-of-three-pools)
[![USELESS: all three sampled pools crossed five percent](media/useless.png)](data/provenance.md#useless--three-of-three-pools)

WickCheck helps an editor check a claim about a Solana price move before publishing it. Paste a DEX Screener or GeckoTerminal chart to check its latest closed candle. For an older wick, select its UTC time. Compare that chart’s base token in the original pool and up to two peers. The report shows where the wick touched your level and how many pools still met it at close.

### Try the same candle two ways

On November 30 at 20:32 UTC, WINSTON touched **+5% in one of three pools** and closed above that level in **zero**. In the very same minute, **three of three** closed at least 5% below their previous close. Open the two preserved views or recheck the original PumpSwap chart with live CoinGecko data. [Upward wick](https://dreddxyz.github.io/wickcheck/#isolated) · [Downward wick](https://dreddxyz.github.io/wickcheck/#isolated?side=down) · [Check the original chart](https://dreddxyz.github.io/wickcheck/#lookup?mint=https%3A%2F%2Fdexscreener.com%2Fsolana%2Faso1pdfe7jqwlt2vdt4ry1qwubitduqhwrwtsd2vv2ps&time=2026-11-30T20%3A32&minutes=1)

Set a threshold of 1%, 3%, 5% or 10% in either direction. A replay link preserves the rule and candle. Opening a live link rechecks the provider and its peer list can change. Download the CSV to keep the exact sample, price observations, capture time and source URLs used in a finding. All four recorded cases, charts and exports work offline when opening `index.html`.

### Two cases where the denominator matters

Open a recorded report and choose **Recheck this candle with the current pool ranking** under Evidence quality. For a live lookup that matches an archive's mint, UTC candle, interval and pinned chart, WickCheck compares both captures under the selected rule. The table shows both denominators, touches, closes and volume shares. Expand the address list to see which pools appeared in either or both samples. A shared live link asks the provider again; the recorded replay and its source files remain fixed.

| Recorded UTC candle | At +5% | At close | Share of comparable candle volume in touched pools |
|---|---:|---:|---:|
| [WINSTON, Nov 30 at 20:36, 1 min](https://dreddxyz.github.io/wickcheck/#split) | 2/3 | 1/3 | 97.57% |
| [CLAUDIA, Dec 1 at 18:00, 15 min](https://dreddxyz.github.io/wickcheck/#claudia) | 2/2 | 2/2 | 100% |

WINSTON uses a second candle from the original capture. For CLAUDIA, the provider returned 20 catalog entries. We sampled three pools and excluded one because it lacked a traded baseline. All raw responses, including the excluded pool, are listed in the [CLAUDIA manifest](data/claudia-capture.json).

[![CLAUDIA shows catalog size, sample size and the excluded pool](media/coverage.png)](https://dreddxyz.github.io/wickcheck/#claudia)

**Reading the verdict.** A comparison needs at least two pools. Zero touches means *Threshold not reached*. One touch means *Isolated wick*. If every comparable pool touches, the label is *Cross-pool move*. Any other multi-pool touch is *Mixed evidence*. The close is reported separately. Both USD prices and candle volume must pass validation. A missing traded candle stays a gap. Historical liquidity and token-wide market share are unknown from these candles.

## Use the replay

Use **Check your own spike** in the [public demo](https://dreddxyz.github.io/wickcheck/). GitHub Pages sends the mint, time and interval to a Cloudflare Worker. It fetches CoinGecko Analyst data using a Worker secret. Searches for the same candle share a five-minute edge cache. The free deployment allows 100 uncached searches per UTC day across all visitors and stops live upstream requests when the complimentary access ends on December 31, 2026. Recorded replays work offline.

For local development, run `node serve.mjs` and open [WickCheck on localhost](http://127.0.0.1:8843).

With Node.js 20.12+ the server reads the project’s optional, git-ignored `.env` on each search. Copy `.env.example` to `.env` and set `COINGECKO_PRO_API_KEY` for Analyst or `COINGECKO_DEMO_API_KEY` for Demo. Shell environment values take precedence for the same key. The server sends the key in an HTTP header to the matching CoinGecko host. Opening the HTML directly uses the public GeckoTerminal API.

To check your own move, enter a Solana token mint or supported Solana pool chart URL. Check spike uses the most recently completed candle for the selected 1-, 5-, or 15-minute interval. For a historical move, enable **Set UTC time manually**. The report link preserves the candle that was checked. For a mint, WickCheck takes up to three pools from the provider’s current ranking. For a chart URL, it pins that pool and uses the next eligible peers. DEX Screener’s public pair endpoint resolves its lowercase chart links to case-sensitive Solana addresses. CoinGecko supplies the pool’s base mint and its candles. A pool needs positive-volume candles for both the event and the previous interval. At least two comparable pools, including the pasted chart when supplied, are required.

Select a case to see its event verdict. Drag the interval slider, use the arrow keys while the slider is focused, or click the plot to inspect a candle. The evidence table follows that selection. **Jump to spike** restores the event candle. The PNG and copy buttons always export the event finding, and the text export includes the exact API URLs.

## Reproduce the numbers

The replay and its PNG card show the share of event-candle USD volume in pools whose high or low touched the selected level. The denominator is the total event-candle volume of the comparable pools. At +5%, WINSTON’s one qualifying pool accounted for 90.27% of the sample’s volume. All three USELESS pools qualified, accounting for 100%.

**Did the move last?** compares the event close and the next three candle closes against the same pre-spike baseline. Each count is a separate observation. A pool can fall back and later cross the level again. Only pools with a traded candle at that time enter its denominator. Each checkpoint shows its closing time in UTC and opens the corresponding interval in the evidence table. Copying the findings includes the follow-up counts.

Run `node build.mjs` with Node.js 20 or later from this directory. No packages, API key, or network access are required. The build compares every plotted OHLCV row with the saved provider response, verifies mint orientation and adjacent baseline and event bars with positive volume, and checks that the two case labels follow the stated threshold. It generates two self-contained pages: `index.html` for searches and reports, and `verify.html` for CSV verification. Keep the sibling `data/` folder to use the saved-response links.

For each pool, the reference is the **close of the candle immediately preceding the event**. The signed change is `100 × (price − reference close) / reference close`. An upward check uses the high, a downward check uses the low, and both compare the close separately with the same threshold. The reference stays fixed when scrubbing. The chart leaves gaps where no positive-volume candle was captured. Each pool has one vote. Candle volume covers the full interval and gives no trade size at the extreme.

## How CoinGecko data is used

The bundled captures come from CoinGecko’s public GeckoTerminal on-chain API. Each pool’s source link fixes the token, USD denomination, interval and historical cutoff. The demo reads those saved captures. See the [GeckoTerminal API](https://www.geckoterminal.com/dex-api) and [CoinGecko pool OHLCV specification](https://docs.coingecko.com/demo/reference/pool-ohlcv-contract-address).

## Recheck against the provider

Run `node recheck.mjs` to compare the event and baseline bars against the public GeckoTerminal API. For CoinGecko, run `node recheck.mjs demo` with `COINGECKO_DEMO_API_KEY` or `node recheck.mjs analyst` with `COINGECKO_PRO_API_KEY` in the shell environment. The script sends the key only to the matching CoinGecko API host. The browser demo and the repository contain no key. The check stops and names the pool if a historical response changes.

## How Solana is used

### Verify an exported CSV

Open [Verify a CSV](https://dreddxyz.github.io/wickcheck/verify.html) and choose a file (up to 1 MiB). The browser hashes the original bytes locally. Both recorded cases have signed reference receipts for all eight direction/threshold combinations. Select a specific original to check an edited copy. With automatic matching, an unknown file has no verdict about edits.

After downloading a live CSV, share the verification link shown below the export buttons through a trusted channel. Its SHA-256 fragment lets a reader compare an exact copy without repeating the market lookup. Anyone can create such a link. Only recorded receipts carry the fixture publisher’s Ed25519 signature. The comparison covers file integrity, including line endings, and does not attest to the accuracy of market prices.

The [Anchor report verifier](anchor/README.md) registers exact CSV digests. The public site checks a signed snapshot of local LiteSVM receipts offline, without a wallet, RPC or transaction fee. Signed references cover the original WINSTON 20:32 and USELESS cases. The extra cases and live exports can be verified against a digest shared through a trusted channel.

The records identify a Solana mainnet token by mint and a DEX pool by its on-chain address. The replay compares observations for that mint in independently addressed pools. An isolated finding applies to the sampled pools only. Shared highs in one aggregate interval do not establish that the trades occurred in the same second.

## Architecture and hackathon timeline

The static browser app computes findings and exports locally. The lookup Worker validates the request, checks its cache and reserves one daily search before contacting CoinGecko. It requests the pool catalog and the selected mint’s USD candles. The browser uses the same analysis for live responses and recorded cases. An offline build checks the captured source data and reproduces the two site pages.

| Date (2026) | Work in Git |
|---|---|
| December 1 | First project commits. Captured six pools, built replay and exports, and connected the budgeted Analyst lookup. The events themselves happened in November. |
| December 2 | Added latest completed candle selection, historical time override and route transitions. |
| December 5 | Added orientation and candle validation, coverage and exclusions, close-aware classifications, fresh captures, labeled cache delivery and research cards. |

Run `node --test` for the regression suite and `node build.mjs` to reproduce the pages. The [demo storyboard](DEMO.md) and [release audit](FINAL_AUDIT.md) describe what the evidence can establish and what remains for submission.

The optional release check uses Playwright Core and an installed Chrome. With `playwright-core` available to Node and the local server running, use `node qa/check-browser.cjs http://127.0.0.1:8843/`. Append `--live` to exercise one Analyst lookup and check its rendered counts against the returned candles. The browser check also verifies the hosted walkthrough link. Neither Playwright nor a live key is required for the offline build and Node suite.
