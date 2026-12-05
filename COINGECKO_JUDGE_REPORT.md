# WickCheck | first judging pass

5 December 2026. Candidate and deployed Pages baseline: `5a53382`. This is a technical assessment by the project reviewer. No organizer supplied a numeric rubric. I froze the five equally weighted rows below before editing the candidate. Originality, accuracy and shareability are assessed within the rows. Submission eligibility is a separate gate.

| Criterion (20 each) | Before | Evidence and deductions |
|---|---:|---|
| Usefulness to a specific user | 15 | An editor can distinguish a touch from a close and publish the card. The same historical minute produces different comparable samples on requery; the reader has to match addresses manually. No external repeat-use evidence. |
| CoinGecko data and accuracy | 16 | Correct USD mint-specific OHLCV and an actual working Analyst lookup. The split replay mistakenly counts nine unrequested observations as missing. Ranking today limits historical coverage. |
| End-to-end execution and reproducibility | 15 | 35 tests pass. Public reports and signed/edited CSV examples work. One offline archive build depends on the reviewer's clock. README setup depends on Node; a fresh installation of the optional Anchor stack was not tested. |
| Solana integration | 17 | Mints, pool addresses and DEX trades on Solana are essential inputs. Inspected Anchor registration and verification: publisher and digest determine the receipt PDA; browser checks signed local fixtures. There is no public receipt registry or independently verified usage of that feature. |
| Design and demo | 15 | Tested landing and four reports at 375, 768, 1280 and 1920 px, keyboard scrub and CSV export. The report footer has attribution, but the live/replay source next to the finding is plain text. The 2:59 walkthrough is linked from GitHub rather than the app. No verified organizer-accepted video URL in the package. |
| **Total** | **78/100** | No ranking or probability of winning inferred. |

## Reproducible findings and acceptance criteria

1. **P0, coverage.** Open WINSTON at 20:36 UTC on November 30. Its three source queries end at Unix time 1796071079, covering the 20:37 candle. Evidence quality currently counts three pools times 20:38, 20:39 and 20:40 as nine missing observations. Follow-up closes show zero observed for intervals the capture never requested. Separate bars inside the query from intervals beyond its coverage in the report, follow-ups and copy export. Preserve the 2/3 touch and 1/3 close.
2. **P0, archive replay.** With the wall clock set to January 2025 in the Node process, importing verify.mjs rejects the recorded CLAUDIA candle as unfinished. A known archive must use its recorded observation time. A live query must still reject an unfinished candle.
3. **P1, editorial comparison.** Querying WINSTON for November 30 at 20:32 on December 5 returned 20 catalog entries, two comparable pools and one exclusion. The original shows three comparable pools. Support an explicit recheck and an address-based comparison against the same recorded mint, interval, UTC candle and selection mode. Expose both denominators, both capture times and the original source. Never attribute all discrepancies to changes in prices.
4. **P1, judge access.** Put the existing walkthrough on the public landing page and link the appropriate attribution beside the finding. Verify the link, keyboard access and actual delivery on both supported entry points.

## Method and entry gates

Read the source, static build, capture manifests, Worker, signature checker and Anchor program. Reran the tests, build and the published-site Chrome flow; the public Analyst response recorded at 01:58:21 UTC contained two comparable pools. Compared the query cutoffs with the exact candle timestamps. These are engineering checks; none is evidence of recurring editorial use.

The official listing requires a live demo, public code, setup and template, two to four visuals, attribution and a public YouTube, Loom or X video of up to three minutes. The repo contains three linked figures, a dated timeline, environment template and an MP4. No verified accepted-platform video URL was found in the candidate. Eligibility, entrant submission and real user demand are unverified. Relevant sources: [track and requirements](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data), [OHLCV fields and gaps](https://docs.coingecko.com/reference/pool-ohlcv-contract-address), [attribution](https://brand.coingecko.com/resources/attribution-guide).
