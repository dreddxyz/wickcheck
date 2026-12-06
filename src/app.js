"use strict";
const cases = JSON.parse(document.getElementById("cases").textContent);
const colors = ["#e2ff27", "#c295fa", "#f4ece5"];
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const clock = t => new Date(t * 1000).toISOString().slice(11, 16);
const utc = t => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const pct = n => (n >= 0 ? "+" : "") + n.toFixed(n !== 0 && Math.abs(n) < 0.01 ? 4 : 2) + "%";
const move = (p, bar) => changePct(bar[report.priceIndex], p.base);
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
let startPosition = 0;
let startControl;
function showSearch() {
  byId("start-screen").hidden = false;
  byId("replay").hidden = true;
  document.title = "Check a spike | WickCheck";
}
function openCase() {
  pendingLookup?.abort();
  wickMotion.finish();
  byId("lookup-form").querySelector("button").disabled = false;
  byId("lookup-status").textContent = "";
  const [id, query] = location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  if (id === "verify") {
    location.replace("verify.html" + (query ? "#" + query : ""));
    return;
  }
  if (!id || id === "search") {
    showSearch();
    setRule(defaultRule);
    if (startControl) startControl.focus({preventScroll:true});
    window.scrollTo(0,startPosition);
    return;
  }
  const side = params.get("side") ?? defaultRule.side;
  const threshold = Number(params.get("threshold") ?? defaultRule.threshold);
  if (!["up","down"].includes(side) || !thresholds.includes(threshold)) {
    showSearch();
    setRule(defaultRule);
    byId("lookup-status").textContent = "This link has an unsupported rule. Open a recorded case or start a new search.";
    return;
  }
  setRule({ side, threshold });
  if (id === "lookup") {
    // On a direct report URL, the search form is not an intermediate screen.
    if (current) showSearch();
    byId("lookup-mint").value = params.get("mint") ?? "";
    byId("lookup-minutes").value = params.get("minutes") ?? "1";
    const historical = params.has("time");
    setManualTime(historical);
    if (historical) byId("lookup-time").value = params.get("time");
    runLookup(historical ? byId("lookup-time").value : latestClosedTime(Number(byId("lookup-minutes").value) || 1));
    return;
  }
  const enteringReport = byId("replay").hidden;
  const saved = cases.find(c => c.id === id);
  if (!saved) {
    showSearch();
    byId("lookup-status").textContent = "Unknown replay. Choose a recorded investigation or start a search.";
    return;
  }
  renderCase(saved);
  if (enteringReport) focusReport();
}
function focusReport() {
  byId("report-title").focus({preventScroll:true});
  window.scrollTo(0,0);
}
function renderCase(example, inspectTime = example.event) {
  current = example;
  if (!byId("start-screen").hidden) {
    startPosition = window.scrollY;
    startControl = byId("start-screen").contains(document.activeElement) ? document.activeElement : null;
  }
  byId("start-screen").hidden = true;
  byId("replay-switch").hidden = example.id === "lookup";
  for (const a of byId("replay-switch").children) {
    if (a.hash === "#" + example.id) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
  byId("report-title").textContent = example.symbol + " spike report";
  const chartLink = byId("source-chart");
  chartLink.hidden = !example.chartPool;
  if (example.chartPool) chartLink.href = "https://www.geckoterminal.com/solana/pools/" + example.chartPool;
  else chartLink.removeAttribute("href");
  const mode = example.id !== "lookup" ? "Recorded replay" : example.delivery === "cached" ? "Cached lookup" : "Live lookup";
  const analyst = example.provider === "CoinGecko";
  byId("report-origin").replaceChildren(mode + " · ", link(analyst ? "Powered by CoinGecko API" : "On-chain data provided by GeckoTerminal",
    analyst ? "https://www.coingecko.com/en/api/" : "https://www.geckoterminal.com/"), " · Captured " + example.retrievedAt);
  document.title = example.symbol + " spike report | WickCheck";
  byId("csv-reference").hidden = true;
  byId("digest-value").textContent = "Download this CSV to calculate its SHA-256 digest.";
  report = analyzeEvent(example, {side: byId("side").value, threshold: Number(byId("threshold").value)});
  renderComparison(example, report);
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
  byId("verdict").textContent = report.movement;
  byId("close-verdict").textContent = report.closing;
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
    const coverage = point.pending ? "Not closed at capture" : !point.requested ? "Outside captured series" :
      point.observed + " of " + point.requested + " requested pools observed";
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
  byId("interpretation").textContent = analystSummary(example, report) + " " + byId("interpretation").textContent;
  const quality = evidenceQuality(example);
  const stats = [["Catalog returned",quality.returned ?? "N/A"],["Sampled",quality.sampled],["Comparable",quality.comparable],["Excluded",quality.excluded]];
  byId("coverage-stats").replaceChildren(...stats.map(([label,value]) => {
    const box = el("div", ""); box.append(el("dt",label),el("dd",value)); return box;
  }));
  byId("coverage-detail").textContent = example.interval/60 + "-minute candles in USD. " + quality.missing +
    " missing traded observations inside the requested series. " + (quality.outside ? quality.outside + " pool intervals fall outside the capture. " : "") +
    "Analysis window: " + utc(quality.start) + " – " + utc(quality.end) + ".";
  byId("exclusions").replaceChildren(...(example.exclusions || []).map(x => el("li",x.name + " · " + x.reason)));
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
    row.append(" · ", el("code",p.address));
    return row;
  }));
  if (example.manifest) {
    const item = el("li", "");
    item.append(link("Full capture manifest, including the excluded pool", "data/" + example.manifest));
    byId("sources").append(item);
  }
  byId("scrub").max = times.length - 1;
  inspect(selected, true);
}
function renderComparison(example, analysis) {
  const recheck = byId("recheck-candle");
  recheck.hidden = example.id === "lookup";
  if (!recheck.hidden) recheck.href = replayHash({...example, id:"lookup"}, analysis);
  const saved = example.id === "lookup" && matchingArchive(cases, example);
  byId("archive-comparison").hidden = !saved;
  if (!saved) return;
  const previous = analyzeEvent(saved, analysis);
  const groups = comparePoolSets(previous.rows, analysis.rows);
  const rows = [[saved, previous], [example, analysis]].map(([capture, result]) => {
    const row = el("tr", "");
    const count = value => value + " / " + result.rows.length;
    row.append(el("th", (capture === saved ? "Recorded · " : "Recheck · ") + utc(Date.parse(capture.retrievedAt)/1000)),
      el("td", count(result.touched)), el("td", count(result.held)), el("td", volumeShareText(result.volume)));
    return row;
  });
  byId("compare-values").replaceChildren(...rows);
  byId("compare-overlap").textContent = groups.retained.length + " comparable pools in both captures. " +
    (groups.added.length || groups.removed.length ? "The sample changed. Compare the denominators before quoting a difference." :
    "Both captures cover the same pool addresses.") + " Both rows use " + analysis.label + " against each pool’s previous close.";
  const list = [];
  for (const [label, group] of [["In both",groups.retained],["Only in recheck",groups.added],["Only in recording",groups.removed]]) {
    for (const pool of group) {
      const item = el("li", "");
      item.append(label + " · " + pool.name + " · ", link(pool.address,"https://www.geckoterminal.com/solana/pools/" + pool.address));
      list.push(item);
    }
  }
  byId("compare-pools").replaceChildren(...list);
  byId("compare-original").href = replayHash(saved, previous);
}
function renderPoolMoves(extreme) {
  byId("moves-caption").textContent = "Spot prices by pool · event candle " + extreme + " in USD · move vs. previous close";
  const maxMagnitude = Math.max(...report.rows.map(row => Math.abs(row.change)));
  byId("pool-moves").replaceChildren(...report.rows.map((row, i) => {
    const item = el("li", "");
    const track = el("span", "", "move-track");
    track.setAttribute("aria-hidden", "true");
    const bar = el("i", "", row.change < 0 ? "negative" : "positive");
    bar.style.width = (maxMagnitude ? 50 * Math.abs(row.change) / maxMagnitude : 0) + "%";
    item.style.setProperty("--pool-color", pools[i].color);
    track.append(bar);
    item.append(el("span", row.name, "pool-name"), el("b", formatSpotPrice(row.extreme), "spot-price"),
      el("strong", pct(row.change)), track, el("small", "Close " + formatSpotPrice(row.close)),
      el("small", "Volume " + dollars.format(row.volume)));
    return item;
  }));
}
function inspect(position, refresh = false) {
  const index = Math.round(position);
  byId("scrub").value = position;
  if (index === selected && !refresh) return;
  selected = index;
  const t = times[index];
  byId("prev-bar").disabled = index === 0;
  byId("next-bar").disabled = index === times.length - 1;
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
    const marked = price => bar && meetsLevel(price, p.base, report.side, report.threshold) ? "hit" : "";
    row.append(name, el("td", formatSpotPrice(p.base)), el("td", bar ? formatSpotPrice(bar[report.priceIndex]) : "No observation"),
      el("td", bar ? pct(change) : "—",marked(bar?.[report.priceIndex])), el("td", bar ? formatSpotPrice(bar[4]) : "—"),
      el("td", bar ? pct(close) : "—",marked(bar?.[4])), el("td", bar ? dollars.format(bar[5]) : "—"), source);
    return row;
  }));
  drawChart();
}
function drawChart() {
  if (!pools || byId("replay").hidden) return;
  const canvas = byId("chart"), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(w * scale), height = Math.round(h * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const c = canvas.getContext("2d");
  c.setTransform(scale,0,0,scale,0,0);
  c.clearRect(0,0,w,h);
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
  const query = new URLSearchParams({mint:byId("lookup-mint").value.trim(), minutes:byId("lookup-minutes").value});
  if (byId("custom-time").checked) query.set("time", byId("lookup-time").value);
  const hash = "#lookup?" + query;
  if (location.hash === hash) openCase(); else location.hash = hash;
});
function updateTimeLimit() {
  const minutes = Number(byId("lookup-minutes").value) || 1;
  const boundary = Math.floor(Date.now() / (minutes * 60000)) * minutes * 60000;
  byId("lookup-time").max = new Date(boundary - 60000).toISOString().slice(0,16);
}
function setManualTime(manual) {
  const field = byId("lookup-time");
  byId("custom-time").checked = manual;
  byId("auto-time").hidden = manual;
  field.hidden = field.disabled = !manual;
  field.required = manual;
  updateTimeLimit();
  if (manual && !field.value) field.value = latestClosedTime(Number(byId("lookup-minutes").value) || 1);
}
function editSearch() {
  pendingLookup?.abort();
  wickMotion.finish();
  byId("lookup-form").querySelector("button").disabled = false;
  byId("lookup-status").textContent = "";
  updateTimeLimit();
}
byId("lookup-form").addEventListener("input", editSearch);
byId("lookup-form").addEventListener("focusin", updateTimeLimit);
byId("custom-time").addEventListener("change", e => setManualTime(e.target.checked));
updateTimeLimit();
byId("chart-example").addEventListener("click", () => {
  editSearch();
  const sample = cases.find(c => c.id === "isolated");
  setManualTime(true);
  byId("lookup-mint").value = sample.mint;
  byId("lookup-time").value = new Date(sample.event * 1000).toISOString().slice(0,16);
  byId("lookup-minutes").value = sample.interval / 60;
  byId("lookup-status").textContent = "Sample filled. Select Check spike to run the search.";
  byId("lookup-form").querySelector("button").focus({preventScroll:true});
});
async function runLookup(time) {
  pendingLookup?.abort();
  const controller = new AbortController();
  pendingLookup = controller;
  byId("replay").hidden = true;
  const status = byId("lookup-status");
  const submit = byId("lookup-form").querySelector("button");
  submit.disabled = true;
  status.textContent = "Checking Solana pool activity…";
  wickMotion.loading();
  try {
    const input = {
      mint: byId("lookup-mint").value,
      time,
      minutes: Number(byId("lookup-minutes").value)
    };
    lookupWindow(input);
    let result;
    const endpoint = document.documentElement.dataset.lookup || (location.origin === "https://dreddxyz.github.io"
      ? "https://wickcheck-lookup.don-rail-a217ad.workers.dev/lookup" : "");
    if (endpoint) {
      const response = await fetch(endpoint + "?" + new URLSearchParams(input), {
        signal:AbortSignal.any([controller.signal, AbortSignal.timeout(35000)])
      });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error("Live search is temporarily unavailable. Try again shortly or open a recorded replay.");
      result = await response.json();
      if (!response.ok) throw new Error(result.error);
    } else result = await lookupSpike(input, controller.signal);
    if (controller.signal.aborted) return;
    await transitionScreen(() => {
      if (controller.signal.aborted) return;
      wickMotion.finish();
      renderCase(result);
      history.replaceState(null, "", replayHash(result, report));
      focusReport();
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    showSearch();
    status.textContent = error.name === "TimeoutError" ? "The lookup timed out. Try again or open a recorded replay." :
      error instanceof TypeError ? "Unable to reach live search. Try again shortly or open a recorded replay." : error.message;
  } finally {
    if (pendingLookup === controller) {
      submit.disabled = false;
      wickMotion.finish();
    }
  }
}
const scrub = byId("scrub");
let scrubFrame = 0;
scrub.addEventListener("input", () => {
  if (scrubFrame) return;
  scrubFrame = requestAnimationFrame(() => {
    scrubFrame = 0;
    if (!byId("replay").hidden) inspect(Number(scrub.value));
  });
});
function stepCandle(delta) {
  inspect(Math.max(0, Math.min(times.length - 1, Math.round(Number(scrub.value)) + delta)));
}
scrub.addEventListener("keydown", event => {
  const offsets = {ArrowLeft:-1, ArrowDown:-1, ArrowRight:1, ArrowUp:1, Home:-times.length, End:times.length, PageDown:-3, PageUp:3};
  if (!Object.hasOwn(offsets,event.key)) return;
  event.preventDefault();
  stepCandle(offsets[event.key]);
});
byId("prev-bar").addEventListener("click", () => stepCandle(-1));
byId("next-bar").addEventListener("click", () => stepCandle(1));
byId("jump").addEventListener("click", () => inspect(times.indexOf(current.event)));
byId("chart").addEventListener("click", e => {
  const box=e.currentTarget.getBoundingClientRect();
  const index=Math.round((e.clientX-box.left-51)/(box.width-61)*(times.length-1));
  inspect(Math.min(times.length-1,Math.max(0,index)));
});
function transitionScreen(update) {
  update();
  wickMotion.pass();
}
window.addEventListener("hashchange", () => {
  const route = location.hash;
  pendingLookup?.abort();
  if (route.startsWith("#lookup?") || route.startsWith("#verify")) {
    openCase();
  } else transitionScreen(() => { if (location.hash === route) openCase(); });
});
window.addEventListener("resize",drawChart);
const masthead = document.querySelector(".mast h1");
new ResizeObserver(() => {
  if (masthead.offsetWidth) masthead.style.setProperty("--fit", masthead.parentElement.clientWidth / masthead.offsetWidth);
}).observe(masthead.parentElement);
byId("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(byId("share-link").href);
    byId("feedback").textContent = "Replay link copied.";
  } catch {
    byId("share-link").focus({preventScroll:true});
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
    byId("csv-verify-link").href = "https://dreddxyz.github.io/wickcheck/verify.html#sha256=" + digest;
    byId("digest-value").textContent = digest;
    byId("csv-reference").hidden = false;
  } catch {
    if (report === exportedReport) byId("feedback").textContent = "CSV saved. This browser could not generate a verification link.";
  }
});
byId("copy").addEventListener("click", async () => {
  const lines = [report.movement + " · " + report.closing, analystSummary(current, report),
    report.held + "/" + pools.length + " still met " + report.label + " at close."];
  for (const point of checkpoints.slice(1)) {
    const result = point.observed ? point.atLevel + "/" + point.observed + " observed pools met " + report.label :
      (point.pending ? "candle had not closed at capture" : point.requested ? "no observed closes" : "outside captured series");
    lines.push("Close " + utc(point.close) + " (+" + point.minutesAfter + " min): " + result + ".");
  }
  for (const row of report.rows) {
    lines.push(row.name + " · spot " + (report.side === "down" ? "low " : "high ") + formatSpotPrice(row.extreme) +
      " (" + pct(row.change) + ") · close " + formatSpotPrice(row.close) + " (" + pct(row.closeChange) + ") · " +
      dollars.format(row.volume) + " candle volume", row.source);
  }
  for (const x of current.exclusions || []) lines.push("Excluded: " + x.name + " · " + x.reason);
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
function save(blob, extension, example = current) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "wickcheck-" + example.id + "-" + example.event + "." + extension;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
byId("card").addEventListener("click", () => {
  const example = current, exportedReport = report;
  const sheet = document.createElement("canvas");
  paintSpikeCard(sheet, example, exportedReport, byId("share-link").href);
  sheet.toBlob(blob => {
    if (!blob) return;
    save(blob, "png", example);
    if (report === exportedReport) byId("feedback").textContent = "Saved spike card.";
  }, "image/png");
});
openCase();
