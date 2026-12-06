import { analyzeEvent, formatSpotPrice, volumeShareCaption, volumeShareText } from "./evidence.mjs";

export function paintSpikeCard(sheet, example, report = analyzeEvent(example), replayURL = "") {
  const ink = "#181618", acid = "#e2ff27", violet = "#c298f1";
  const utc = new Date(example.event * 1000).toISOString().slice(0,16).replace("T"," ") + " UTC";
  const hits = report.touched;
  const paper = hits === 1 ? violet : acid;
  sheet.width = 1200; sheet.height = 675;
  const ctx = sheet.getContext("2d");
  function box(x,y,w,h,color) { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); }
  function text(value,x,y,font,color,width) {
    ctx.fillStyle = color; ctx.font = font; ctx.fillText(value,x,y,width);
  }
  box(0,0,1200,675,ink);
  ctx.save();
  ctx.font = '900 155px "Arial Black", Arial, sans-serif';
  ctx.translate(27,144);
  ctx.scale(1140 / ctx.measureText("WickCheck").width,1);
  ctx.fillStyle = acid; ctx.fillText("WickCheck",0,0);
  ctx.restore();
  box(30,173,1140,164,paper);
  text(example.symbol + "   /   " + report.movement.toUpperCase(),52,238,'900 60px Arial',ink,1090);
  text(hits + " / " + report.rows.length + " comparable pools touched " + report.label,54,284,"italic 40px Arial",ink,1090);
  text(volumeShareText(report.volume) + " " + volumeShareCaption(report.label),54,318,"26px Arial",ink,1090);
  const gap = 14, width = (1140 - (report.rows.length - 1) * gap) / report.rows.length;
  const extreme = report.side === "down" ? "SPOT LOW" : "SPOT HIGH";
  const volumeUSD = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"});
  report.rows.forEach((row,i) => {
    const x = 30 + (width + gap)*i;
    const accent = [acid,violet,"#f0ece4"][i % 3];
    box(x,358,width,4,accent);
    text(row.name + "  /  " + extreme,x,398,"bold 25px Arial",accent,width);
    text(formatSpotPrice(row.extreme),x,449,"bold 48px Arial","#f0ece4",width);
    text("Close " + formatSpotPrice(row.close),x,482,"25px Arial","#f0ece4",width);
    text("Volume " + volumeUSD.format(row.volume),x,514,"25px Arial","#f0ece4",width);
  });
  text(report.closing + "   /   " + report.held + " of " + report.rows.length + " at " + report.label + " or beyond",32,561,"italic bold 40px Arial",acid,1130);
  text(utc + "   /   " + example.interval/60 + " min   /   Solana   /   Data: " + (example.provider || "GeckoTerminal by CoinGecko"),33,601,"24px Arial","#f0ece4",1120);
  const replay = replayURL.replace(/^https:\/\//, "");
  const lines = replay.match(/.{1,105}/g) || [];
  lines.forEach((line,i) => text(line,33,630 + i*18,"17px Consolas, monospace","#e3dfe2",1130));
  // A fixed paper grain keeps the two evidence prints visually consistent.
  const raster = ctx.getImageData(0,0,sheet.width,sheet.height);
  let seed = 41;
  for (let i=0; i<raster.data.length; i+=4) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    const noise = ((seed >>> 24) - 128) / 12;
    for (let j=0; j<3; j++) raster.data[i+j] += noise;
  }
  ctx.putImageData(raster,0,0);
}
