"use strict";
const cases = JSON.parse(document.getElementById("cases").textContent);
const byId = id => document.getElementById(id);
const colors = ["#d8fa82", "#b39af8", "#72d4ed", "#f7b578", "#f39bba", "#80daad"];
const threshold = 5;
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const clock = t => new Date(t * 1000).toISOString().slice(11, 16);
const utc = t => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const price = n => "$" + new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 }).format(n);
const pct = n => (n >= 0 ? "+" : "") + n.toFixed(n !== 0 && Math.abs(n) < 0.01 ? 4 : 2) + "%";
const move = (p, bar) => 100 * (bar[2] / p.base - 1);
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
  label.append(mark, pool.name);
  return label;
}
let current, pools, times, selected;
let pendingLookup;
function openCase() {
  pendingLookup?.abort();
  byId("lookup-status").textContent = "";
  renderCase(cases.find(c => "#" + c.id === location.hash) || cases[0]);
}
function renderCase(example) {
  current = example;
  byId("replay").hidden = false;
  byId("feedback").textContent = "";
  pools = current.pools.map((p, i) => {
    const bars = new Map(p.candles.filter(r => r[5] > 0).map(r => [r[0], r]));
    return { ...p, bars, base: bars.get(current.baseline)[4], color: colors[i % colors.length] };
  });
  const start = Math.max(current.event - 4 * current.interval, Math.min(...pools.flatMap(p => [...p.bars.keys()])));
  const end = Math.min(current.event + 4 * current.interval, Math.max(...pools.flatMap(p => [...p.bars.keys()])));
  times = Array.from({length: 1 + (end - start) / current.interval}, (_, i) => start + i * current.interval);
  selected = times.indexOf(current.event);
  const hits = pools.filter(p => move(p, p.bars.get(current.event)) >= threshold);
  byId("case-meta").textContent = current.symbol + "  /  " + utc(current.event);
  byId("verdict").textContent = hits.length === 1 ? "One pool crossed +5%." : hits.length + " pools crossed +5%.";
  byId("hit-count").textContent = hits.length;
  byId("pool-count").textContent = " / " + pools.length;
  const ranked = pools.map(p => ({name:p.name, n:move(p,p.bars.get(current.event))})).sort((a,b) => b.n-a.n);
  byId("interpretation").textContent = hits.length === 1
    ? ranked[0].name + " reached " + pct(ranked[0].n) + ". The next-highest move among the sampled pools was " + pct(ranked[1].n) + "."
    : "The highs of the sampled pools ranged from " + pct(ranked.at(-1).n) + " to " + pct(ranked[0].n) + " in the same interval.";
  if (hits.length === 1) {
    const p = hits[0], closeMove = 100 * (p.bars.get(current.event)[4] / p.base - 1);
    byId("interpretation").textContent += " That first pool closed the interval at " + pct(closeMove) + " vs. its baseline.";
  }
  if (current.skipped?.length) byId("interpretation").textContent += " Excluded for missing traded candles: " + current.skipped.join(", ") + ".";
  byId("legend").replaceChildren(...pools.map(poolLabel));
  byId("plot-desc").textContent = current.interval / 60 + "-minute candle highs · % relative to each pool’s close at the end of the " + clock(current.baseline) + " UTC interval";
  byId("method").textContent = "We compare each pool’s highest USD price in the spike interval with its own close from the immediately preceding interval. A rise of at least 5% counts as a spike. Gaps indicate missing candles or zero reported volume. The verdict covers only these sampled pools. Aggregated highs do not show trade order, fill size at the high or intent.";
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
function inspect(index) {
  selected = index;
  const t = times[index];
  byId("scrub").value = index;
  byId("scrub").setAttribute("aria-valuetext", utc(t));
  byId("selected-time").textContent = clock(t) + " UTC";
  byId("table-time").textContent = utc(t);
  byId("jump").disabled = t === current.event;
  byId("pool-rows").replaceChildren(...pools.map(p => {
    const bar = p.bars.get(t), row = el("tr", "");
    const name = el("td",""); name.append(poolLabel(p));
    const source = el("td",""); source.append(link("Pool", "https://www.geckoterminal.com/solana/pools/" + p.address));
    const change = bar ? move(p, bar) : null;
    row.append(name, el("td", price(p.base)), el("td", bar ? price(bar[2]) : "No observation"),
      el("td", bar ? pct(change) : "—", change >= threshold ? "hit" : ""), el("td", bar ? dollars.format(bar[5]) : "—"), source);
    return row;
  }));
  drawChart();
}
function drawChart() {
  const canvas = byId("chart"), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const c = canvas.getContext("2d"); c.scale(scale, scale);
  const values = pools.flatMap(p => times.filter(t => p.bars.has(t)).map(t => move(p,p.bars.get(t))));
  const min = Math.min(...values,0), max = Math.max(...values,threshold);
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
  const eventX = x(times.indexOf(current.event));
  c.fillStyle="#d8fa8214";c.fillRect(eventX-7,top,14,bottom-top);
  c.fillStyle="#d8fa82";c.textAlign="center";c.fillText("SPIKE",eventX,14);
  const activeX=x(selected);c.strokeStyle="#b6bcab";c.setLineDash([3,5]);line(activeX,top,activeX,bottom);c.setLineDash([]);
  times.forEach((t,i)=>{
    if(i%(w<550?3:2)===0){c.textAlign=i===times.length-1?"right":(i===0?"left":"center");c.fillStyle="#aeb6a7";c.fillText(clock(t),x(i),h-7);}
  });
  for (const p of pools) {
    c.strokeStyle=p.color;c.fillStyle=p.color;c.lineWidth=2.1;c.lineJoin="round";c.beginPath();
    let joined=false;
    times.forEach((t,i)=>{const b=p.bars.get(t);if(!b){joined=false;return;}const yy=y(move(p,b));if(joined)c.lineTo(x(i),yy);else c.moveTo(x(i),yy);joined=true;});c.stroke();
    times.forEach((t,i)=>{const b=p.bars.get(t);if(!b)return;c.beginPath();c.arc(x(i),y(move(p,b)),i===selected?4:2.4,0,Math.PI*2);c.fill();});
  }
}
document.querySelectorAll("[data-case]").forEach(b => b.addEventListener("click", () => {
  if (location.hash === "#" + b.dataset.case) openCase();
  else location.hash = b.dataset.case;
}));
byId("lookup-form").addEventListener("submit", async e => {
  e.preventDefault();
  pendingLookup?.abort();
  const controller = new AbortController();
  pendingLookup = controller;
  byId("replay").hidden = true;
  document.querySelectorAll("[data-case]").forEach(b => b.setAttribute("aria-pressed", "false"));
  const status = byId("lookup-status");
  status.textContent = "Checking pool activity on GeckoTerminal…";
  try {
    const input = {
      mint: byId("lookup-mint").value,
      time: byId("lookup-time").value,
      minutes: Number(byId("lookup-minutes").value)
    };
    let result;
    if (document.documentElement.dataset.lookup) {
      const response = await fetch("/lookup?" + new URLSearchParams(input), {signal:controller.signal});
      result = await response.json();
      if (!response.ok) throw new Error(result.error);
    } else result = await lookupSpike(input, controller.signal);
    if (controller.signal.aborted) return;
    history.replaceState(null, "", location.href.split("#")[0]);
    renderCase(result);
    status.textContent = "Live lookup · " + result.pools.length + " of " + (result.pools.length + result.skipped.length) + " sampled pools had comparable candles.";
  } catch (error) {
    if (controller.signal.aborted) return;
    status.textContent = error instanceof TypeError ? "Unable to reach GeckoTerminal. For a local search, run node serve.mjs and open its URL." : error.message;
  }
});
byId("scrub").addEventListener("input", e => inspect(Number(e.target.value)));
byId("jump").addEventListener("click", () => inspect(times.indexOf(current.event)));
byId("chart").addEventListener("click", e => {
  const box=e.currentTarget.getBoundingClientRect();
  const index=Math.round((e.clientX-box.left-51)/(box.width-61)*(times.length-1));
  inspect(Math.min(times.length-1,Math.max(0,index)));
});
window.addEventListener("hashchange",openCase);
window.addEventListener("resize",drawChart);
byId("copy").addEventListener("click", async () => {
  const lines = [current.symbol + " · " + utc(current.event), byId("verdict").textContent,
    "Event candle high vs. the previous close in each sampled pool."];
  for (const p of pools) {
    const b = p.bars.get(current.event);
    lines.push(p.name + " " + pct(move(p, b)) + " · " + dollars.format(b[5]) + " volume", p.source);
  }
  if (current.skipped?.length) lines.push("Excluded for missing traded candles: " + current.skipped.join(", "));
  lines.push("Solana mint " + current.mint, "On-chain data provided by GeckoTerminal.");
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
  sheet.width = 1200; sheet.height = 390 + pools.length * 68;
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#141a13"; ctx.fillRect(0,0,sheet.width,sheet.height);
  function write(text, x, y, font, color, maxWidth) {
    ctx.fillStyle = color; ctx.font = font; ctx.fillText(text,x,y,maxWidth);
  }
  write("WickCheck",54,60,"bold 34px Segoe UI","#d8fa82",600);
  write(current.symbol + "  /  SOLANA  /  " + utc(current.event),54,118,"23px Consolas","#bdc9b2",1090);
  write(byId("verdict").textContent,54,190,"bold 58px Segoe UI","#eff1e9",1090);
  write(current.interval/60 + "-minute high vs. previous close · " + pools.length + " sampled pools",54,232,"25px Segoe UI","#bdc9b2",1090);
  pools.forEach((p,i) => {
    const y = 316 + i*68, b = p.bars.get(current.event);
    ctx.fillStyle = p.color; ctx.fillRect(54,y-19,19,4);
    write(p.name,90,y,"29px Segoe UI","#eff1e9",430);
    write(pct(move(p,b)),570,y,"bold 30px Consolas",p.color,220);
    write(dollars.format(b[5]) + " vol.",805,y,"24px Consolas","#d4dbcd",340);
  });
  write("Mint " + current.mint,54,sheet.height-66,"20px Consolas","#bdc9b2",1090);
  write("On-chain data provided by GeckoTerminal",54,sheet.height-31,"21px Segoe UI","#bdc9b2",1090);
  sheet.toBlob(blob => { if(blob){save(blob,"png");byId("feedback").textContent="Saved spike card."; } }, "image/png");
});
openCase();
