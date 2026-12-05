import { analyzeEvent, volumeShareCaption, volumeShareText } from "./evidence.mjs";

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
  box(30,178,1140,337,paper);
  text(example.symbol + "   /   " + report.movement.toUpperCase(),56,264,'900 62px Arial',ink,1080);
  text(hits + " / " + report.rows.length + " comparable pools touched " + report.label,58,364,"italic 61px Arial",ink,1060);
  report.rows.forEach((row,i) => {
    const x = 60 + 75*i;
    box(x,410,58,58,ink);
    box(x+5,415,48,48,row.touched ? (paper === acid ? violet : acid) : paper);
  });
  text(volumeShareText(report.volume),322,446,"bold 54px Arial",ink,800);
  text(volumeShareCaption(report.label),324,480,"28px Arial",ink,804);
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
