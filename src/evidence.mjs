export const defaultRule = { side: "up", threshold: 5 };
export const thresholds = [1, 3, 5, 10];
export const changePct = (value, baseline) => 100 * ((value - baseline) / baseline);
const spotUSD = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD", maximumSignificantDigits:6});
export const formatSpotPrice = value => spotUSD.format(value);

const shareFormat = new Intl.NumberFormat("en-US", {style:"percent", maximumFractionDigits:2});
export function volumeShareText(volume) {
  if (!(volume.total > 0)) return "Unavailable";
  const fraction = volume.touched / volume.total;
  const rounded = shareFormat.format(fraction);
  if (fraction > 0 && rounded === "0%") return "<0.01%";
  if (fraction < 1 && rounded === "100%") return ">99.99%";
  return rounded;
}

export const volumeShareCaption = label => "of sampled candle volume in pools that touched " + label;

export function meetsLevel(price, baseline, side, threshold) {
  const sign = side === "down" ? -1 : 1;
  const boundary = baseline * (100 + sign * threshold) / 100;
  return sign * (price - boundary) >= -Number.EPSILON * Math.max(price, boundary);
}

export function classifyEvidence(comparable, touched, held) {
  let movement = "Insufficient data";
  if (comparable >= 2) {
    if (touched === 0) movement = "Threshold not reached";
    else if (touched === 1) movement = "Isolated wick";
    else if (touched === comparable) movement = "Cross-pool move";
    else movement = "Mixed evidence";
  }
  let closing = "Close data unavailable";
  if (comparable > 0 && Number.isInteger(held)) {
    if (held === 0) closing = "Not held at close";
    else closing = held === touched ? "Held at close" : "Partially held";
  }
  return {movement, closing};
}

// Each provider request ends before its pinned timestamp. A later capture date
// does not extend the requested series when another event reuses the archive.
function seriesCutoff(pool) {
  const before = pool.source && new URL(pool.source).searchParams.get("before_timestamp");
  return before ? Number(before) : Infinity;
}

export function evidenceQuality(example) {
  const comparable = example.pools.length;
  const excluded = example.skipped?.length || 0;
  const lastClosed = Math.floor(Date.parse(example.retrievedAt) / 1000 / example.interval) * example.interval - example.interval;
  const start = example.event - 4 * example.interval;
  const end = Math.min(example.event + 4 * example.interval, lastClosed);
  let missing = 0, outside = 0;
  for (const pool of example.pools) {
    const observed = new Set(pool.candles.filter(r => r[5] > 0).map(r => r[0]));
    const cutoff = seriesCutoff(pool);
    for (let at = start; at <= end; at += example.interval) {
      if (at >= cutoff) outside++;
      else if (!observed.has(at)) missing++;
    }
  }
  return {returned:example.catalogCount ?? null, sampled:comparable + excluded, excluded, comparable, missing, outside, start, end};
}

export function analystSummary(example, report) {
  const n = report.rows.length;
  const when = new Date(example.event * 1000).toISOString().slice(0,16).replace("T", " ");
  const held = report.touched ? report.held + " of those " + report.touched + " closed at or beyond it." : "No sampled close met the threshold.";
  return when + " UTC · " + example.symbol + " reached " + report.label + " versus the prior close in " +
    report.touched + " of " + n + " comparable pools over " + example.interval/60 + " min. " + held +
    " Those pools that touched the level accounted for " + volumeShareText(report.volume) + " of comparable candle volume.";
}

export function matchingArchive(archives, current) {
  return archives.find(saved => saved.mint === current.mint && saved.interval === current.interval &&
    saved.event === current.event && (saved.chartPool ?? null) === (current.chartPool ?? null));
}

export function comparePoolSets(recorded, current) {
  const before = new Set(recorded.map(pool => pool.address));
  const after = new Set(current.map(pool => pool.address));
  return {
    retained: current.filter(pool => before.has(pool.address)),
    added: current.filter(pool => !before.has(pool.address)),
    removed: recorded.filter(pool => !after.has(pool.address))
  };
}

export function analyzeEvent(example, rule = defaultRule) {
  const down = rule.side === "down";
  if ((!down && rule.side !== "up") || !thresholds.includes(rule.threshold)) throw new Error("Unsupported replay rule.");
  const label = (down ? "−" : "+") + rule.threshold + "%";
  const priceIndex = down ? 3 : 2;
  const rows = example.pools.map(pool => {
    const baseline = pool.candles.find(row => row[0] === example.baseline)[4];
    const candle = pool.candles.find(row => row[0] === example.event);
    const extreme = candle[priceIndex], close = candle[4];
    // Compare in price space, with a roundoff allowance at the exact boundary.
    const meets = price => meetsLevel(price, baseline, rule.side, rule.threshold);
    return { address: pool.address, name: pool.name, baseline, extreme, close, volume: candle[5],
      change: changePct(extreme, baseline), closeChange: changePct(close, baseline),
      touched: meets(extreme), held: meets(close), source: pool.source };
  });
  const touched = rows.filter(row => row.touched);
  const sumVolume = subset => subset.reduce((sum, row) => sum + row.volume, 0);
  const volume = {touched: sumVolume(touched), total: sumVolume(rows)};
  const held = rows.filter(r => r.held).length;
  return { ...rule, label, priceIndex, rows, volume, touched: touched.length, held,
    ...classifyEvidence(rows.length, touched.length, held) };
}

export function analyzeCloses(example, report) {
  const capturedAt = Date.parse(example.retrievedAt) / 1000;
  return [0, 1, 2, 3].map(offset => {
    const start = example.event + offset * example.interval;
    const close = start + example.interval;
    const pending = close > capturedAt;
    let observed = 0, atLevel = 0, requested = 0;
    if (!pending) {
      for (const [index, pool] of example.pools.entries()) {
        if (start >= seriesCutoff(pool)) continue;
        requested++;
        const bar = pool.candles.find(row => row[0] === start && row[5] > 0);
        if (!bar) continue;
        observed++;
        if (meetsLevel(bar[4], report.rows[index].baseline, report.side, report.threshold)) atLevel++;
      }
    }
    return {start, close, pending, requested, observed, atLevel, minutesAfter: offset * example.interval / 60};
  });
}
