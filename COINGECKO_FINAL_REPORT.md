# WickCheck | final judging pass

5 December 2026. **78 → 84 / 100.** This is an internal technical re-evaluation under the [rubric frozen before implementation](COINGECKO_JUDGE_REPORT.md). It is not a score from CoinGecko or Superteam. The reviewer also implemented the changes. A separate clean checkout, archived source data and a real API round trip provided the independent checks; there was no external judging panel.

| Same criterion, 20 each | Baseline `5a53382` | Candidate `5333a01` | Reason for each increase |
|---|---:|---:|---|
| Usefulness to a specific user | 15 | 16 | +1: an editor can now compare the exact same historical question against the current ranking and inspect the shared, new and removed pool addresses. No evidence of recurring editorial use was added. |
| CoinGecko data and accuracy | 16 | 18 | +1: the archive cutoff is respected in the gap count. +1: follow-up closes and copied findings distinguish unrequested periods from requested periods without observations. The tests separately preserve two genuine gaps in USELESS. |
| End-to-end execution and reproducibility | 15 | 17 | +1: an offline historical replay builds using the capture clock even when the host predates the event. +1: a checked-in browser release check now verifies the real requery against returned OHLCV and exercises rule changes and navigation back to the original. |
| Solana integration | 17 | 17 | Same mainnet mint/pool data and same local Anchor verifier. No points for an unchanged integration. |
| Design and demo | 15 | 16 | +1: a first-time visitor can open the existing narrated walkthrough from the landing page and see linked provider attribution beside the finding. The video itself and its hosting format are unchanged. |
| **Total** | **78** | **84** | **+6** |

## What survived a fresh review

- **WINSTON at 20:36 UTC.** For +5%, the frozen data still gives two of three pools touching and one closing at the threshold or beyond. There were zero missing traded observations within the requested series and nine pool intervals beyond its endpoint. The original interface counted those nine as missing.
- **WINSTON at 20:32 UTC.** A fresh Analyst query at 02:02 UTC returned two comparable pools; the archive has three. The browser check independently computed touch and close counts from the returned high, close and baseline at two thresholds. The +10% setting gave 0/3 in the archive and 0/2 on recheck. Address matching uses full Solana addresses and requires the same mint, time, interval and pinned-pool choice. A changed denominator alone cannot explain a price revision.
- **Verification and build.** The baseline had 35 passing tests. After the capture-clock change there were 36, after the coverage change 37, and after the comparison feature 39. In a separate checkout with no project .env, all 39 passed and both the ordinary build and a build pinned to January 2025 produced pages with no Git diff. An initial clean-checkout check caught an out-of-date generated verifier stylesheet; the corrected candidate passed both rebuilds.
- **Browser and public inputs.** Revisited the four baseline reports at 375, 768, 1280 and 1920 px. Tested the candidate locally against the real Analyst service, including a narrow-screen address list, rule changes, archive return, signed original/edited CSV outcomes and the hosted MP4 response. Original recorded captures, CSV fixtures, receipts and Anchor sources are identical to the baseline.

## Remaining constraints and submission gates

The current ranking is not a historical census. WickCheck compares up to three pools. OHLCV cannot attribute a trade size to the extreme or establish market-wide activity. Reopening a live link re-queries the provider; keep the original CSV and digest when quoting a finding. Reviewers can use recorded cases offline even when the public API budget is exhausted. No mainnet program deployment, editor retention study or external judging result is claimed.

The working product, public repo, dated timeline, setup, environment template, figures, linked attribution and narrated 2:59 MP4 are available. **The final application still needs a verified public YouTube, Loom or X video URL.** GitHub Pages serves the media for review, but its URL does not meet the listed video-field format. Entrant eligibility and the application itself remain the entrant's responsibility. The strongest walkthrough is WINSTON's isolated candle → same-candle recheck → address overlap → USELESS as a counterexample → original/edited CSV.

[Official scoring criteria and submission requirements](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) · [Live demo](https://dreddxyz.github.io/wickcheck/) · [Walkthrough](https://dreddxyz.github.io/wickcheck/media/wickcheck-walkthrough.mp4)
