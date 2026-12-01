export function replayHash(example, report) {
  const params = new URLSearchParams();
  if (example.id === "lookup") {
    params.set("mint", example.chartPool ? "https://www.geckoterminal.com/solana/pools/" + example.chartPool : example.mint);
    params.set("time", new Date(example.event * 1000).toISOString().slice(0, 16));
    params.set("minutes", String(example.interval / 60));
  }
  if (report.side !== "up") params.set("side", report.side);
  if (report.threshold !== 5) params.set("threshold", String(report.threshold));
  return "#" + example.id + (params.size ? "?" + params : "");
}

export function evidenceCSV(example, report) {
  const fields = ["symbol","mint","event_utc","baseline_utc","interval_seconds","direction","threshold_pct",
    "sampled_pool_count","comparable_pool_count","pool","pool_address","baseline_close_usd","extreme_usd","event_close_usd",
    "extreme_move_pct","close_move_pct","touched","held_at_close","event_volume_usd","source","captured_at","chart_pool"];
  const utcTime = t => new Date(t * 1000).toISOString();
  const rows = report.rows.map(r => [example.symbol, example.mint, utcTime(example.event), utcTime(example.baseline),
    example.interval, report.side, report.threshold, report.rows.length + (example.skipped?.length || 0), report.rows.length,
    r.name, r.address, r.baseline, r.extreme, r.close, r.change, r.closeChange, r.touched, r.held,
    r.volume, r.source, example.retrievedAt, example.chartPool ?? ""]);
  function cell(value) {
    if (typeof value !== "string") return String(value);
    const literal = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + literal.replaceAll('"', '""') + '"';
  }
  return [fields, ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
