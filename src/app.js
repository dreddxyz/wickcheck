"use strict";
const cases = JSON.parse(document.getElementById("cases").textContent);
const byId = id => document.getElementById(id);
const colors = ["#e2ff27", "#c295fa", "#f4ece5"];
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const clock = t => new Date(t * 1000).toISOString().slice(11, 16);
const utc = t => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const price = n => "$" + new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 }).format(n);
const pct = n => (n >= 0 ? "+" : "") + n.toFixed(n !== 0 && Math.abs(n) < 0.01 ? 4 : 2) + "%";
const move = (p, bar) => changePct(bar[report.priceIndex], p.base);
const el = (tag, text, cls) => { const node = document.createElement(tag); node.textContent = text; if (cls) node.className = cls; return node; };
function link(text, href) {
  const a = el("a", text, "source");
  a.href = href; a.target = "_blank"; a.rel = "noreferrer";
  return a;
}
function poolLabel(pool) {
  const label = el("span", "", "pool-name");
  const mark = el("span", "", "swatch");
  mark.style.setProperty("--pool-color", pool.color);
  label.append(mark, pool.name + (current.chartPool === pool.address ? " (your chart)" : ""));
  return label;
}
let current, pools, times, selected, report, checkpoints;
function setRule(rule) {
  byId("side").value = rule.side;
  byId("threshold").value = String(rule.threshold);
}
let pendingLookup;
function openCase() {
  pendingLookup?.abort();
  byId("lookup-status").textContent = "";
  const [id, query] = location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  if (id === "verify") {
    if (!current || byId("replay").hidden) { setRule(defaultRule); renderCase(cases[0]); }
    useVerificationLink(params);
    byId("verify").scrollIntoView({block:"start"});
    return;
  }
  const side = params.get("side") ?? defaultRule.side;
  const threshold = Number(params.get("threshold") ?? defaultRule.threshold);
  if (!["up","down"].includes(side) || !thresholds.includes(threshold)) {
    byId("replay").hidden = true;
    setRule(defaultRule);
    byId("lookup-status").textContent = "This link has an unsupported rule. Open a recorded case or start a new search.";
    return;
  }
  setRule({ side, threshold });
  if (id === "lookup") {
    byId("lookup-mint").value = params.get("mint") ?? "";
    byId("lookup-time").value = params.get("time") ?? "";
    byId("lookup-minutes").value = params.get("minutes") ?? "";
    runLookup(true);
    return;
  }
  renderCase(cases.find(c => c.id === id) || cases[0]);
  if (id) byId("replay").scrollIntoView({block:"start"});
}
function renderCase(example, inspectTime = example.event) {
  current = example;
  byId("csv-reference").hidden = true;
  report = analyzeEvent(example, {side: byId("side").value, threshold: Number(byId("threshold").value)});
  byId("share-link").href = "https://dreddxyz.github.io/wickcheck/" + replayHash(example, report);
  byId("replay").hidden = false;
  byId("feedback").textContent = "";
  pools = current.pools.map((p, i) => {
    const bars = new Map(p.candles.filter(r => r[5] > 0).map(r => [r[0], r]));
    return { ...p, bars, base: bars.get(current.baseline)[4], color: colors[i % colors.length] };
  });
  const start = Math.max(current.event - 4 * current.interval, Math.min(...pools.flatMap(p => [...p.bars.keys()])));
  const end = Math.min(current.event + 4 * current.interval, Math.max(...pools.flatMap(p => [...p.bars.keys()])));
  times = Array.from({length: 1 + (end - start) / current.interval}, (_, i) => start + i * current.interval);
  selected = times.indexOf(inspectTime);
  byId("case-meta").textContent = current.symbol + "  /  " + utc(current.event) + (current.chartPool ? "  /  chart base token" : "");
  byId("verdict").textContent = (report.touched === 1 ? "One pool" : report.touched + " pools") + " touched " + report.label + ".";
  byId("hit-count").textContent = report.touched;
  byId("pool-count").textContent = " / " + pools.length;
  byId("close-count").textContent = report.held + " / " + pools.length;
  byId("volume-share").textContent = volumeShareText(report.volume);
  byId("volume-caption").textContent = volumeShareCaption(report.label);
  byId("volume-amounts").textContent = dollars.format(report.volume.touched) + " of " + dollars.format(report.volume.total) + " traded during the event candle";
  const extreme = report.side === "down" ? "low" : "high";
  renderPoolMoves(extreme);
  checkpoints = analyzeCloses(example, report);
  byId("follow-rule").textContent = "Pools closing " + (report.side === "down" ? "at or below " : "at or above ") + report.label +
    " vs. their pre-spike close. Select a close to inspect its candle below.";
  byId("follow-closes").replaceChildren(...checkpoints.map(point => {
    const button = el("button", "");
    button.type = "button";
    button.dataset.start = point.start;
    button.disabled = !point.observed;
    const when = point.minutesAfter ? "+" + point.minutesAfter + " min" : "Spike close";
    const count = point.observed ? point.atLevel + " / " + point.observed : "—";
    const coverage = point.pending ? "Not closed at capture" : point.observed + " of " + pools.length + " observed";
    button.append(el("span", when), el("strong", count), el("small", clock(point.close) + " UTC · " + coverage));
    button.addEventListener("click", () => inspect(times.indexOf(point.start)));
    return button;
  }));
  const ranked = [...report.rows].sort((a,b) => report.side === "down" ? a.change-b.change : b.change-a.change);
  const first = ranked[0];
  byId("interpretation").textContent = first.name + " reached " + pct(first.change) + " and closed at " + pct(first.closeChange) +
    " relative to its previous close. The other sampled " + (ranked.length === 2 ? "pool reached " : "pools reached ") +
    ranked.slice(1).map(r => pct(r.change)).join(" and ") + ".";
  if (current.chartPool) {
    const own = report.rows.find(r => r.address === current.chartPool);
    const peers = report.rows.filter(r => r.address !== current.chartPool);
    byId("interpretation").textContent = "Your chart pool reached " + pct(own.change) + " and closed at " + pct(own.closeChange) +
      ". " + peers.filter(r => r.touched).length + " of " + peers.length + " comparable peer pools reached " + report.label + ".";
  }
  if (current.skipped?.length) byId("interpretation").textContent += " Excluded for missing traded candles: " + current.skipped.join(", ") + ".";
  byId("legend").replaceChildren(...pools.map(poolLabel));
  byId("extreme-title").textContent = "Interval " + extreme;
  byId("plot-title").textContent = (report.side === "down" ? "Low" : "High") + " vs. pre-spike close";
  byId("chart").setAttribute("aria-label", "Pool " + extreme + "s vs. prior close. The table lists exact figures for the selected interval.");
  byId("plot-desc").textContent = current.interval / 60 + "-minute candle " + extreme + "s · % relative to each pool’s close for the " + clock(current.baseline) + " UTC interval";
  byId("method").textContent = "For each sampled pool we compare the event candle’s " + extreme + " and closing USD price with its own previous close. A move of " + report.label + " or further counts. Missing trades leave gaps. Each pool has one vote. Volume covers the whole candle. These bars cannot establish the order, size or intent of trades at the extreme.";
  byId("mint").replaceChildren("Solana mint ", el("code", current.mint), " · Captured " + current.retrievedAt);
  byId("sources").replaceChildren(...pools.map(p => {
    const row = el("li", ""); row.append(p.name + " · ", link("API request", p.source));
    if (p.file) row.append(" · ", link("Saved response", "data/" + p.file));
    return row;
  }));
  document.querySelectorAll("[data-case]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.case === current.id)));
  byId("scrub").max = times.length - 1;
  inspect(selected);
}
function renderPoolMoves(extreme) {
  byId("moves-caption").textContent = "Event candle " + extreme + " vs. previous close";
  const maxMagnitude = Math.max(...report.rows.map(row => Math.abs(row.change)));
  byId("pool-moves").replaceChildren(...report.rows.map((row, i) => {
    const item = el("li", "");
    const track = el("span", "", "move-track");
    track.setAttribute("aria-hidden", "true");
    const bar = el("i", "", row.change < 0 ? "negative" : "positive");
    bar.style.width = (maxMagnitude ? 50 * Math.abs(row.change) / maxMagnitude : 0) + "%";
    item.style.setProperty("--pool-color", pools[i].color);
    track.append(bar);
    item.append(el("span", row.name), track, el("strong", pct(row.change)));
    return item;
  }));
}
function inspect(index) {
  selected = index;
  const t = times[index];
  byId("scrub").value = index;
  byId("scrub").setAttribute("aria-valuetext", utc(t));
  byId("selected-time").textContent = clock(t) + " UTC";
  byId("table-time").textContent = utc(t);
  for (const button of byId("follow-closes").children) button.setAttribute("aria-pressed", String(Number(button.dataset.start) === t));
  byId("jump").disabled = t === current.event;
  byId("pool-rows").replaceChildren(...pools.map(p => {
    const bar = p.bars.get(t), row = el("tr", "");
    const name = el("td",""); name.append(poolLabel(p));
    const source = el("td",""); source.append(link("Pool", "https://www.geckoterminal.com/solana/pools/" + p.address));
    const change = bar ? move(p, bar) : null;
    const close = bar ? changePct(bar[4], p.base) : null;
    const marked = n => bar && (report.side === "down" ? -n : n) >= report.threshold - 1e-12 ? "hit" : "";
    row.append(name, el("td", price(p.base)), el("td", bar ? price(bar[report.priceIndex]) : "No observation"),
      el("td", bar ? pct(change) : "—",marked(change)), el("td", bar ? pct(close) : "—",marked(close)), el("td", bar ? dollars.format(bar[5]) : "—"), source);
    return row;
  }));
  drawChart();
}
function drawChart() {
  if (!pools || byId("replay").hidden) return;
  const canvas = byId("chart"), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const c = canvas.getContext("2d"); c.scale(scale, scale);
  const values = pools.flatMap(p => times.filter(t => p.bars.has(t)).map(t => move(p,p.bars.get(t))));
  const level = report.side === "down" ? -report.threshold : report.threshold;
  const min = Math.min(...values,0,level), max = Math.max(...values,0,level);
  const rough = (max-min)/4, unit = 10 ** Math.floor(Math.log10(rough));
  const step = ([1,2,2.5,5,10].find(n => n*unit>=rough) || 10)*unit;
  const lo = Math.floor(min/step)*step, hi = Math.ceil(max/step)*step;
  const left = 51, top = 23, right = w-10, bottom = h-29;
  const x = i => left + i*(right-left)/(times.length-1);
  const y = n => bottom - (n-lo)/(hi-lo)*(bottom-top);
  const line = (x1,y1,x2,y2) => {c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
  c.font = "12px Consolas, monospace"; c.lineWidth=1;
  for(let n=lo;n<=hi+step*.001;n+=step){
    c.fillStyle="#aeb6a7";c.textAlign="right";c.fillText(+n.toFixed(2)+"%",left-9,y(n)+4);
    c.strokeStyle=n===0?"#67735b":"#343a31";line(left,y(n),right,y(n));
  }
  c.strokeStyle="#c298f1";c.setLineDash([6,5]);line(left,y(level),right,y(level));c.setLineDash([]);
  const eventX = x(times.indexOf(current.event));
  c.fillStyle="#e2ff271a";c.fillRect(eventX-7,top,14,bottom-top);
  c.fillStyle="#e2ff27";c.textAlign="center";c.fillText("SPIKE",eventX,14);
  const activeX=x(selected);c.strokeStyle="#b6bcab";c.setLineDash([3,5]);line(activeX,top,activeX,bottom);c.setLineDash([]);
  times.forEach((t,i)=>{
    if(i%(w<550?3:2)===0){c.textAlign=i===times.length-1?"right":(i===0?"left":"center");c.fillStyle="#aeb6a7";c.fillText(clock(t),x(i),h-7);}
  });
  for (const p of pools) {
    c.strokeStyle=p.color;c.fillStyle=p.color;c.lineWidth=2.1;c.lineJoin="round";c.beginPath();
    let joined=false;
    times.forEach((t,i)=>{const b=p.bars.get(t);if(!b){joined=false;return;}const yy=y(move(p,b));if(joined)c.lineTo(x(i),yy);else c.moveTo(x(i),yy);joined=true;});c.stroke();
    times.forEach((t,i)=>{
      const bar = p.bars.get(t);
      if (!bar) return;
      c.save();
      if (i === selected) { c.shadowColor = p.color; c.shadowBlur = 7; }
      c.beginPath(); c.arc(x(i), y(move(p,bar)), i === selected ? 4 : 2.4, 0, Math.PI*2); c.fill();
      c.restore();
    });
  }
}
for (const id of ["side","threshold"]) byId(id).addEventListener("change", () => {
  renderCase(current, times[selected]);
  history.replaceState(null, "", replayHash(current, report));
});
document.querySelectorAll("[data-case]").forEach(b => b.addEventListener("click", () => {
  if (location.hash === "#" + b.dataset.case) openCase();
  else location.hash = b.dataset.case;
}));
byId("lookup-form").addEventListener("submit", e => {
  e.preventDefault();
  runLookup();
});
async function runLookup(followLink = false) {
  pendingLookup?.abort();
  const controller = new AbortController();
  pendingLookup = controller;
  byId("replay").hidden = true;
  document.querySelectorAll("[data-case]").forEach(b => b.setAttribute("aria-pressed", "false"));
  const status = byId("lookup-status");
  status.textContent = "Checking Solana pool activity…";
  try {
    const input = {
      mint: byId("lookup-mint").value,
      time: byId("lookup-time").value,
      minutes: Number(byId("lookup-minutes").value)
    };
    lookupWindow(input);
    let result;
    const endpoint = document.documentElement.dataset.lookup || (location.origin === "https://dreddxyz.github.io"
      ? "https://wickcheck-lookup.don-rail-a217ad.workers.dev/lookup" : "");
    if (endpoint) {
      const response = await fetch(endpoint + "?" + new URLSearchParams(input), {signal:controller.signal});
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error("Live search is temporarily unavailable. Try again shortly or open a recorded replay.");
      result = await response.json();
      if (!response.ok) throw new Error(result.error);
    } else result = await lookupSpike(input, controller.signal);
    if (controller.signal.aborted) return;
    renderCase(result);
    history.replaceState(null, "", replayHash(result, report));
    status.textContent = "Live lookup via " + (result.provider || "GeckoTerminal") + " · " + result.pools.length + " of " + (result.pools.length + result.skipped.length) + " sampled pools had comparable candles.";
    if (followLink) status.scrollIntoView({block:"start"});
  } catch (error) {
    if (controller.signal.aborted) return;
    status.textContent = error instanceof TypeError ? "Unable to reach live search. Try again shortly or open a recorded replay." : error.message;
  }
}
byId("scrub").addEventListener("input", e => inspect(Number(e.target.value)));
byId("jump").addEventListener("click", () => inspect(times.indexOf(current.event)));
byId("chart").addEventListener("click", e => {
  const box=e.currentTarget.getBoundingClientRect();
  const index=Math.round((e.clientX-box.left-51)/(box.width-61)*(times.length-1));
  inspect(Math.min(times.length-1,Math.max(0,index)));
});
window.addEventListener("hashchange",openCase);
window.addEventListener("resize",drawChart);
const masthead = document.querySelector(".mast h1");
new ResizeObserver(() => {
  masthead.style.setProperty("--fit", masthead.parentElement.clientWidth / masthead.offsetWidth);
}).observe(masthead.parentElement);
byId("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(byId("share-link").href);
    byId("feedback").textContent = "Replay link copied.";
  } catch {
    byId("share-link").focus();
    byId("feedback").textContent = "Use the Replay link’s context menu to copy its address.";
  }
});
byId("csv").addEventListener("click", async () => {
  const exportedReport = report;
  const bytes = new TextEncoder().encode(evidenceCSV(current, report));
  save(new Blob([bytes], { type:"text/csv;charset=utf-8" }), "csv");
  byId("feedback").textContent = "Saved event-candle evidence.";
  try {
    const digest = await fileDigest(bytes);
    if (report !== exportedReport) return;
    byId("csv-verify-link").href = "https://dreddxyz.github.io/wickcheck/#verify?sha256=" + digest;
    byId("csv-reference").hidden = false;
  } catch {
    if (report === exportedReport) byId("feedback").textContent = "CSV saved. This browser could not generate a verification link.";
  }
});
byId("copy").addEventListener("click", async () => {
  const lines = [current.symbol + " · " + utc(current.event), byId("verdict").textContent,
    report.held + "/" + pools.length + " still met " + report.label + " at close."];
  for (const point of checkpoints.slice(1)) {
    const result = point.observed ? point.atLevel + "/" + point.observed + " observed pools met " + report.label :
      (point.pending ? "candle had not closed at capture" : "no observed closes");
    lines.push("Close " + utc(point.close) + " (+" + point.minutesAfter + " min): " + result + ".");
  }
  for (const row of report.rows) {
    lines.push(row.name + " · extreme " + pct(row.change) + " · close " + pct(row.closeChange) + " · " + dollars.format(row.volume) + " candle volume", row.source);
  }
  if (current.skipped?.length) lines.push("Excluded for missing traded candles: " + current.skipped.join(", "));
  lines.push("Solana mint " + current.mint, byId("share-link").href, "On-chain data provided by " + (current.provider || "GeckoTerminal") + ".");
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    byId("feedback").textContent = "Copied findings and source links.";
  } catch {
    const file = new Blob([lines.join("\n")], {type:"text/plain"});
    save(file, "txt");
    byId("feedback").textContent = "Saved findings and source links as text.";
  }
});
function save(blob, extension) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "wickcheck-" + current.id + "-" + current.event + "." + extension;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
byId("card").addEventListener("click", () => {
  const sheet = document.createElement("canvas");
  paintSpikeCard(sheet, current, report);
  sheet.toBlob(blob => { if(blob){save(blob,"png");byId("feedback").textContent="Saved spike card."; } }, "image/png");
});
const receiptCatalog = JSON.parse(byId("receipts").textContent);
const references = byId("verify-reference");
for (const entry of receiptCatalog.entries) references.add(new Option(entry.label, entry.digest));
const fileInput = byId("verify-file");
const csvExamples = JSON.parse(byId("csv-examples").textContent);
let referenceBeforeExample = null;
let verificationRun = 0;
function useVerificationLink(params) {
  referenceBeforeExample = null;
  references.querySelector("[data-link]")?.remove();
  const expected = params.get("sha256");
  if (expected !== null && !receiptCatalog.entries.some(entry => entry.digest === expected)) {
    const valid = isSha256(expected);
    const option = new Option(valid ? "Original hash from this link" : "Invalid verification link", valid ? expected : "invalid");
    option.dataset.link = "true";
    references.add(option);
    references.value = option.value;
  } else references.value = expected ?? "";
  checkFile();
}

async function checkFile() {
  const run = ++verificationRun;
  const status = byId("verify-status");
  const details = byId("verify-details");
  const file = fileInput.files[0];
  const expected = references.value || null;
  details.hidden = true;
  status.removeAttribute("data-state");
  status.textContent = "";
  if (expected && !isSha256(expected)) {
    status.textContent = "Invalid verification link. Ask for the original link or choose a recorded report.";
    return;
  }
  if (!file) return;
  if (!file.size || file.size > 1024 * 1024) {
    status.textContent = file.size ? "File is too large. Choose a CSV of 1 MiB or less." : "This file is empty. Choose an evidence CSV.";
    return;
  }
  status.textContent = "Checking file…";
  try {
    const actual = await fileDigest(await file.arrayBuffer());
    const {state, entry} = await compareReport(actual, expected, receiptCatalog.entries, receiptCatalog.publisher);
    if (run !== verificationRun) return;
    const lines = [["File SHA-256", actual]];
    if (expected || entry) lines.push(["Reference SHA-256", expected ?? entry.digest]);
    if (entry) lines.push(["Anchor receipt (local LiteSVM snapshot)", entry.receipt]);
    byId("verify-values").replaceChildren(...lines.flatMap(([label, value]) => [el("dt",label), el("dd",value)]));
    details.hidden = false;
    status.dataset.state = state;
    if (state === "unknown") status.textContent = "No matching signed receipt. Choose the expected recorded report, or open the original export’s verification link.";
    else if (entry) status.textContent = (state === "match" ? "Exact match with the signed receipt" : "File differs from the signed receipt") + " · " + entry.label + ".";
    else status.textContent = state === "match" ? "Exact match with the hash in this link. Its source is the person who shared it." : "File differs from the original hash in this link.";
  } catch {
    if (run === verificationRun) status.textContent = "Verification unavailable. The file or receipt could not be verified. Try a current browser.";
  }
}
document.querySelectorAll("[data-csv-example]").forEach(button => button.addEventListener("click", () => {
  const kind = button.dataset.csvExample;
  const transfer = new DataTransfer();
  transfer.items.add(new File([csvExamples[kind]], "winston-" + kind + ".csv", {type:"text/csv"}));
  referenceBeforeExample ??= references.value;
  references.value = csvExamples.reference;
  fileInput.files = transfer.files;
  checkFile();
}));
fileInput.addEventListener("change", () => {
  if (referenceBeforeExample !== null) references.value = referenceBeforeExample;
  referenceBeforeExample = null;
  checkFile();
});
references.addEventListener("change", () => {
  referenceBeforeExample = null;
  checkFile();
});
openCase();
