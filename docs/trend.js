import {hostLabel} from "./share.js";

const DAY = 86_400_000;
const FONT = '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const ink = "#142353";
const cobalt = "#293FA7";
const paper = "#F0F5FF";
const mint = "#A9F0D3";
const words = {
  zh: {
    title: "CKB 抗量子签名采用趋势", network: "CKB 主网",
    share: "占 CKB 流通量", capacity: "使用 SPHINCS+ 的金额", addresses: "持有余额的地址数",
    held: "使用 SPHINCS+ 的 CKB", total: "全网流通 CKB",
    metric: "使用 SPHINCS+ 抗量子签名锁的 CKB 占流通量的比例",
    source: "来源  CKB 主网索引器 / CKB Explorer 流通量口径", block: "区块",
    archived: "历史快照", cached: "缓存快照", timeUnknown: "时间待核验", noData: "尚无可展示的历史数据",
  },
  en: {
    title: "CKB post-quantum adoption over time", network: "CKB mainnet",
    share: "Share of circulating CKB", capacity: "CKB held under SPHINCS+", addresses: "Funded addresses",
    held: "CKB held under SPHINCS+", total: "Total circulating CKB",
    metric: "Share of circulating CKB held under the SPHINCS+ post-quantum signature lock",
    source: "Sources  CKB mainnet indexer / CKB Explorer supply methodology", block: "Block",
    archived: "Archived snapshot", cached: "Cached snapshot", timeUnknown: "Time unavailable", noData: "No historical data available",
  },
};
const lightTheme = { label: "#485878", grid: "#D8E2F2", line: cobalt, fill: "rgba(60,85,194,0.085)", pointBorder: "#FFFFFF", guide: "#7183AB" };
const darkTheme = { label: "#DEE9FF", grid: "#405595", line: mint, fill: "rgba(169,240,211,0.10)", pointBorder: "#182D71", guide: "#BED0F4" };

function finite(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function display(ctx, value, x, y, size, color, weight = 400, align = "left", width = Infinity) {
  ctx.font = weight + " " + size + "px " + FONT;
  const extent = ctx.measureText(value).width;
  if (extent > width && width > 0) ctx.font = weight + " " + (size * width / extent) + "px " + FONT;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function getMetric(row, type) {
  const held = finite(row[1]);
  if (type === "capacity") return held;
  if (type === "addresses") return finite(row[3]);
  const supply = finite(row[2]);
  return held !== null && supply > 0 ? 100 * held / supply : null;
}

function dayMs(value) {
  return Date.parse(value + "T00:00:00Z");
}

function selectRows(rows = [], range = "all") {
  const days = new Map();
  for (const row of rows) {
    if (Array.isArray(row) && /^\d{4}-\d{2}-\d{2}$/.test(row[0]) && Number.isFinite(dayMs(row[0]))) {
      days.set(row[0], row);
    }
  }
  const all = [...days.values()].sort((a, b) => a[0].localeCompare(b[0]));
  const length = range === "30d" ? 30 : range === "90d" ? 90 : null;
  if (!length || !all.length) return all;
  const cutoff = dayMs(all[all.length - 1][0]) - (length - 1) * DAY;
  return all.filter(row => dayMs(row[0]) >= cutoff);
}

function axisFor(rows, metric, lang) {
  const raw = rows.map(row => getMetric(row, metric));
  const largest = raw.reduce((max, value) => value === null ? max : Math.max(max, value), 0);
  let unit = 1;
  let suffix = "";
  if (metric === "capacity") {
    const units = lang === "zh" ? [[1e8, "亿 CKB"], [1e4, "万 CKB"]] : [[1e9, "B CKB"], [1e6, "M CKB"], [1e3, "K CKB"]];
    const picked = units.find(([m]) => largest >= m);
    [unit, suffix] = picked || [1, "CKB"];
  }
  const upper = largest / unit || (metric === "percent" ? 0.01 : 1);
  const proposed = upper / 4;
  const mag = 10 ** Math.floor(Math.log10(proposed));
  const factor = [1, 2, 2.5, 5, 10].find(n => n >= proposed / mag - 1e-12) || 10;
  let step = factor * mag;
  if (metric === "addresses") step = Math.max(1, Math.ceil(step));
  const intervals = Math.max(1, Math.ceil(upper / step - 1e-10));
  const digits = Math.min(12, Math.max(0, Math.ceil(-Math.log10(step)) + 1));
  const format = v => v.toLocaleString("en-US", { maximumFractionDigits: digits }) + (metric === "percent" ? "%" : "");
  const title = metric === "percent" ? words[lang].share : metric === "addresses" ? words[lang].addresses :
    words[lang].capacity + (lang === "zh" ? "（" + suffix + "）" : " (" + suffix + ")");
  return { raw, step, intervals, max: intervals * step, title, format, unit };
}

function dateTick(day, lang, long) {
  if (lang === "zh") return long ? day : Number(day.slice(5, 7)) + "/" + Number(day.slice(8));
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", ...(long ? { year: "2-digit" } : {}), timeZone: "UTC" }).format(dayMs(day));
}

function rounded(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

function nearest(times, target) {
  if (!times.length) return -1;
  let low = 0;
  let high = times.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (times[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low > 0 && target - times[low - 1] < times[low] - target ? low - 1 : low;
}

function dateTicks(times, budget) {
  if (times.length < 2) return times.length ? [0] : [];
  const first = times[0];
  const last = times.at(-1);
  const days = (last - first) / DAY;
  const targetStep = days / Math.max(1, budget - 1);
  const chosen = new Set([0, times.length - 1]);
  if (days >= 58) {
    const every = [1, 2, 3, 6, 12, 24, 48, 96].find(n => n >= targetStep / 30.5) || 120;
    const start = new Date(first);
    let month = start.getUTCFullYear() * 12 + start.getUTCMonth() + 1;
    month += (every - month % every) % every;
    const finish = new Date(last);
    const lastMonth = finish.getUTCFullYear() * 12 + finish.getUTCMonth();
    for (let m = month; m <= lastMonth; m += every) {
      const tick = Date.UTC(Math.floor(m / 12), m % 12, 1);
      if (tick < last) chosen.add(nearest(times, tick));
    }
  } else {
    const every = [1, 2, 3, 7, 14, 28, 56].find(n => n >= targetStep) || 56;
    // Week-long intervals align to Mondays (1970-01-05).
    const anchor = every % 7 === 0 ? 4 * DAY : 0;
    const start = anchor + (Math.floor((first - anchor) / (every * DAY)) + 1) * every * DAY;
    for (let t = start; t < last; t += every * DAY) chosen.add(nearest(times, t));
  }
  return [...chosen].sort((a, b) => a - b);
}

function drawPlot(ctx, box, { rows, lang, metric, focusIndex, scale = 1, theme = lightTheme }) {
  const { x, y, w, h } = box;
  ctx.save();
  const axis = axisFor(rows, metric, lang);
  const fontSize = 12.5 * scale;
  const times = rows.map(row => dayMs(row[0]));
  const first = times[0];
  const last = times[times.length - 1];
  ctx.font = "450 " + fontSize + "px " + FONT;
  const ticks = Array.from({ length: axis.intervals + 1 }, (_, i) => axis.format(i * axis.step));
  const labelWidth = ticks.reduce((m, str) => Math.max(m, ctx.measureText(str).width), 0);
  const left = x + labelWidth + 12 * scale;
  const right = x + w - 8 * scale;
  const top = y + 31 * scale;
  const bottom = y + h - 29 * scale;
  const xAt = t => times.length < 2 ? (left + right) / 2 : left + (t - first) / (last - first) * (right - left);
  const yAt = v => bottom - v / axis.unit / axis.max * (bottom - top);
  display(ctx, axis.title, x, y + 12 * scale, fontSize, theme.label, 550);
  for (let i = 0; i < ticks.length; i++) {
    const ty = bottom - (i / axis.intervals) * (bottom - top);
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 0.85 * scale;
    ctx.beginPath(); ctx.moveTo(left, ty); ctx.lineTo(right, ty); ctx.stroke();
    display(ctx, ticks[i], left - 8 * scale, ty + 4 * scale, fontSize, theme.label, 450, "right");
  }
  const span = last - first;
  const long = span > 360 * DAY && w / scale >= 450;
  const count = Math.max(2, Math.min(7, Math.floor((right - left) / ((long ? 95 : 74) * scale)) + 1));
  const chosen = dateTicks(times, count);
  let previousLabelEnd = -Infinity;
  ctx.font = "450 " + fontSize + "px " + FONT;
  const rightLabel = rows.length ? dateTick(rows.at(-1)[0], lang, long) : "";
  const lastLabelStart = right - ctx.measureText(rightLabel).width;
  for (const i of chosen) {
    const tx = xAt(times[i]);
    const label = dateTick(rows[i][0], lang, long);
    const single = times.length === 1;
    const align = single ? "center" : i === 0 ? "left" : i === times.length - 1 ? "right" : "center";
    const width = ctx.measureText(label).width;
    const from = tx - (align === "right" ? width : align === "center" ? width / 2 : 0);
    const to = from + width;
    if (i !== 0 && i !== times.length - 1 && (from < previousLabelEnd + 9 * scale || to + 9 * scale > lastLabelStart)) continue;
    display(ctx, label, tx, bottom + 22 * scale, fontSize, theme.label, 450, align);
    previousLabelEnd = to;
  }
  // A missing day leaves a gap in the trace. The horizontal baseline always represents zero.
  const segments = [];
  let run = [];
  for (let i = 0; i < times.length; i++) {
    if (axis.raw[i] === null || (i && times[i] - times[i - 1] > DAY)) {
      if (run.length) segments.push(run);
      run = [];
    }
    if (axis.raw[i] !== null) run.push([xAt(times[i]), yAt(axis.raw[i])]);
  }
  if (run.length) segments.push(run);
  for (const segment of segments) {
    const trace = () => {
      ctx.moveTo(...segment[0]);
      for (let i = 1; i < segment.length; i++) {
        if (metric === "addresses") ctx.lineTo(segment[i][0], segment[i - 1][1]);
        ctx.lineTo(...segment[i]);
      }
    };
    if (segment.length === 1) {
      ctx.fillStyle = theme.line; ctx.beginPath(); ctx.arc(...segment[0], 2.8 * scale, 0, 2 * Math.PI); ctx.fill();
      continue;
    }
    ctx.beginPath(); trace();
    ctx.lineTo(segment.at(-1)[0], bottom); ctx.lineTo(segment[0][0], bottom); ctx.closePath();
    ctx.fillStyle = theme.fill; ctx.fill();
    ctx.beginPath(); trace();
    ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = theme.line; ctx.lineWidth = 2.65 * scale; ctx.stroke();
  }
  if (segments.length) {
    const focused = Number.isInteger(focusIndex) && focusIndex >= 0 && focusIndex < times.length && axis.raw[focusIndex] !== null;
    const [px, py] = focused ? [xAt(times[focusIndex]), yAt(axis.raw[focusIndex])] : segments.at(-1).at(-1);
    if (focused) {
      ctx.strokeStyle = theme.guide; ctx.lineWidth = 1.15 * scale; ctx.setLineDash([3 * scale, 4 * scale]);
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bottom); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.arc(px, py, (focused ? 4.5 : 3.7) * scale, 0, 2 * Math.PI);
    ctx.fillStyle = theme.line; ctx.fill(); ctx.lineWidth = 1.7 * scale; ctx.strokeStyle = theme.pointBorder; ctx.stroke();
  } else {
    display(ctx, words[lang].noData, (left + right) / 2, (top + bottom) / 2, 15 * scale, theme.label, 550, "center");
  }
  ctx.restore();
  return localX => nearest(times, first + (Math.min(right, Math.max(left, localX)) - left) / Math.max(1, right - left) * (last - first));
}

/** Draw in the canvas's CSS box, preserving one chart pixel per CSS pixel on HiDPI displays. */
export function renderTrend(canvas, options = {}) {
  const rows = selectRows(options.rows, options.range);
  const lang = options.lang === "zh" ? "zh" : "en";
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(120, rect.width || canvas.clientWidth || 640);
  const h = rect.height >= 110 ? rect.height : 275;
  const dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  const physicalWidth = Math.round(w * dpr);
  const physicalHeight = Math.round(h * dpr);
  if (canvas.width !== physicalWidth) canvas.width = physicalWidth;
  if (canvas.height !== physicalHeight) canvas.height = physicalHeight;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(physicalWidth / w, 0, 0, physicalHeight / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const find = drawPlot(ctx, { x: 2, y: 5, w: w - 4, h: h - 7 }, { rows, lang, metric: options.metric || "percent", focusIndex: options.focusIndex });
  return { rows, indexAt(clientX) { const bounds = canvas.getBoundingClientRect(); return find((clientX - bounds.left) * w / (bounds.width || w)); } };
}

function snapshotDate(value) {
  if (!value) return "";
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? new Date(ms + 8 * 3_600_000).toISOString().slice(0, 16).replace("T", " ") + " UTC+8" : "";
}

function amount(value) {
  const n = finite(value);
  return n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: n > 0 && n < 1 ? 8 : 0 });
}

function fullRange(rows, lang) {
  if (!rows.length) return "";
  const format = day => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", { year: "numeric", month: lang === "zh" ? "numeric" : "short", day: "numeric", timeZone: "UTC" }).format(dayMs(day));
  const start = format(rows[0][0]);
  const end = format(rows.at(-1)[0]);
  return (start === end ? start : start + (lang === "zh" ? " 至 " : " – ") + end) + "  ·  UTC+8";
}

/** A self-contained 16:9 or square poster. The plotted series uses each date's own circulating supply. */
export function renderTrendCard(canvas, options = {}) {
  const lang = options.lang === "zh" ? "zh" : "en";
  const t = words[lang];
  const square = options.shape === "square";
  const w = square ? 1200 : 1600;
  const h = square ? 1200 : 900;
  const pad = square ? 62 : 72;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  const s = options.snapshot || {};
  const rows = selectRows(options.rows, options.range);
  const cap = finite(s.capacity);
  const sup = finite(s.supply);
  const pct = cap !== null && sup > 0 ? cap * 100 / sup : null;
  const pctLabel = pct === null || pct > 100 ? "—" : (pct > 0 && pct < .005 ? "<0.01" : pct.toFixed(2)) + "%";
  ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h);
  const headerY = square ? 81 : 72;
  for (let i = 0; i < 4; i++) {
    rounded(ctx, pad + i % 2 * 19, headerY - 26 + Math.floor(i / 2) * 19, 15, 15, 3, i === 1 ? "#86C6B6" : cobalt);
  }
  display(ctx, "CKB Quantum Tracker", pad + 50, headerY + 1, 29, ink, 650);
  display(ctx, t.network, w - pad, headerY, 27, cobalt, 600, "right");
  ctx.fillStyle = "#C7D3E9"; ctx.fillRect(pad, headerY + 32, w - 2 * pad, 2);
  display(ctx, t.title, pad, square ? 208 : 181, square ? 57 : 60, ink, 650, "left", w - 2 * pad);
  display(ctx, t.metric, pad, square ? 266 : 230, square ? 29 : 31, "#465678", 450, "left", w - 2 * pad);
  const heroY = square ? 398 : 350;
  display(ctx, pctLabel, pad - 3, heroY, square ? 111 : 105, cobalt, 700, "left", square ? w * .36 : w * .35);
  const numX = square ? 495 : 675;
  const denX = square ? numX : 1128;
  const numY = square ? 345 : 316;
  const denY = square ? 431 : numY;
  display(ctx, t.held, numX, numY - 34, square ? 23 : 24, "#465678", 500, "left", square ? w - pad - numX : denX - numX - 30);
  display(ctx, amount(cap) + " CKB", numX, numY + 8, square ? 38 : 36, ink, 650, "left", square ? w - pad - numX : denX - numX - 30);
  display(ctx, t.total, denX, denY - 34, square ? 23 : 24, "#465678", 500, "left", w - pad - denX);
  display(ctx, amount(sup) + " CKB", denX, denY + 8, square ? 38 : 36, ink, 650, "left", w - pad - denX);
  const chartTop = square ? 508 : 394;
  const chartHeight = square ? 476 : 338;
  rounded(ctx, pad, chartTop, w - 2 * pad, chartHeight, 27, "#182D71");
  const inset = square ? 32 : 34;
  display(ctx, fullRange(rows, lang), w - pad - inset, chartTop + 46, square ? 22 : 23, "#DEE9FF", 500, "right", (w - 2 * pad) * .59);
  drawPlot(ctx, { x: pad + inset, y: chartTop + 24, w: w - 2 * (pad + inset), h: chartHeight - 39 }, { rows, lang, metric: "percent", scale: square ? 1.85 : 1.73, theme: darkTheme });
  const foot = square ? 1033 : 767;
  ctx.fillStyle = "#C7D3E9"; ctx.fillRect(pad, foot, w - 2 * pad, 2);
  const stateWord = options.state === "snapshot" ? t.archived : options.state === "cached" ? t.cached : "";
  const info = [snapshotDate(s.timestamp) || t.timeUnknown, t.block + " " + amount(s.block), stateWord].filter(Boolean).join("  ·  ");
  display(ctx, info, pad, foot + 46, square ? 25 : 25, ink, 550, "left", w - 2 * pad);
  const host = hostLabel(options.sourceHost);
  const sourceWidth = square || !host ? w - 2 * pad : (w - 2 * pad) * .64;
  display(ctx, t.source, pad, foot + 84, square ? 24 : 22, "#465678", 450, "left", sourceWidth);
  if (host) {
    if (square) display(ctx, host, pad, foot + 124, 23, cobalt, 600, "left", w - 2 * pad);
    else display(ctx, host, w - pad, foot + 84, 23, cobalt, 600, "right", w - 2 * pad - sourceWidth - 24);
  }
  return canvas;
}
