export const defaultRule = { side: "up", threshold: 5 };
export const thresholds = [1, 3, 5, 10];
export const changePct = (value, baseline) => 100 * ((value - baseline) / baseline);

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

function meetsLevel(price, baseline, side, threshold) {
  const sign = side === "down" ? -1 : 1;
  const boundary = baseline * (100 + sign * threshold) / 100;
  return sign * (price - boundary) >= -Number.EPSILON * Math.max(price, boundary);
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
  return { ...rule, label, priceIndex, rows, volume, touched: touched.length,
    held: rows.filter(r => r.held).length };
}

export function analyzeCloses(example, report) {
  const capturedAt = Date.parse(example.retrievedAt) / 1000;
  return [0, 1, 2, 3].map(offset => {
    const start = example.event + offset * example.interval;
    const close = start + example.interval;
    const pending = close > capturedAt;
    let observed = 0, atLevel = 0;
    if (!pending) {
      for (const [index, pool] of example.pools.entries()) {
        const bar = pool.candles.find(row => row[0] === start && row[5] > 0);
        if (!bar) continue;
        observed++;
        if (meetsLevel(bar[4], report.rows[index].baseline, report.side, report.threshold)) atLevel++;
      }
    }
    return {start, close, pending, observed, atLevel, minutesAfter: offset * example.interval / 60};
  });
}
