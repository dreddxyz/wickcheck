export const defaultRule = { side: "up", threshold: 5 };
export const thresholds = [1, 3, 5, 10];
export const changePct = (value, baseline) => 100 * ((value - baseline) / baseline);

export function analyzeEvent(example, rule = defaultRule) {
  const down = rule.side === "down";
  if ((!down && rule.side !== "up") || !thresholds.includes(rule.threshold)) throw new Error("Unsupported replay rule.");
  const sign = down ? -1 : 1;
  const label = (down ? "−" : "+") + rule.threshold + "%";
  const priceIndex = down ? 3 : 2;
  const rows = example.pools.map(pool => {
    const baseline = pool.candles.find(row => row[0] === example.baseline)[4];
    const candle = pool.candles.find(row => row[0] === example.event);
    const extreme = candle[priceIndex], close = candle[4];
    // Compare in price space, with a roundoff allowance at the exact boundary.
    const boundary = baseline * (100 + sign * rule.threshold) / 100;
    const meets = price => sign * (price - boundary) >= -Number.EPSILON * Math.max(price, boundary);
    return { address: pool.address, name: pool.name, baseline, extreme, close, volume: candle[5],
      change: changePct(extreme, baseline), closeChange: changePct(close, baseline),
      touched: meets(extreme), held: meets(close), source: pool.source };
  });
  return { ...rule, label, priceIndex, rows, touched: rows.filter(r => r.touched).length,
    held: rows.filter(r => r.held).length };
}
