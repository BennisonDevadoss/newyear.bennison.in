/*
 * The last train of the year. The scroll position is the journey: t = 0 is the
 * platform on the evening of 31 December, t = 1 is the first morning.
 * The train stays in view and the world moves past it.
 */
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const sections = [...document.querySelectorAll("#log section")].map((el) => ({
  el,
  from: Number(el.dataset.from),
  to: Number(el.dataset.to),
  links: [...el.querySelectorAll("a, button")],
}));
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

/* When the link carries a name (see "Letters" below), a seat on this train is theirs. */
let guest = null;
let friendAt = null; // where the one waiting on the platform can be tapped

/* ── The year: always from the visitor's own date. Preview with ?date=YYYY-MM-DD ── */
function today() {
  const preview = new URLSearchParams(window.location.search).get("date");
  if (preview && /^\d{4}-\d{2}-\d{2}$/.test(preview)) {
    const [y, m, d] = preview.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date();
}
/** The year being welcomed: next year, or in January the one that has just begun. */
const NEW_YEAR = today().getFullYear() + (today().getMonth() === 0 ? 0 : 1);

/* ── Helpers ── */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** A fixed pseudo-random number in 0..1 for item i, so the land never changes. */
const hash = (i, salt = 0) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const hex = (h) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const css = (c, a = 1) => `rgb(${c.map(Math.round).join(" ")} / ${a})`;

const WARM = hex("#ffcb7d");
const CREAM = hex("#f7ead2");

/* ── Timetable ── */
const MIDNIGHT = 0.87;
const LEAVES = 0.905; // the train pulls out again, into the new year
const speedAt = (t) => smooth(0.03, 0.1, t) * (1 - smooth(0.74, 0.84, t));
const STEPS = 2000;
const travelled = [0];
for (let i = 1; i <= STEPS; i++) travelled.push(travelled[i - 1] + speedAt((i - 0.5) / STEPS));
/** How much of the line is behind us, 0..1. */
function progress(t) {
  const x = clamp(t) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(x));
  return lerp(travelled[i], travelled[i + 1], x - i) / travelled[STEPS];
}

/* ── The year along the line: one row per month, then midnight and morning ── */
const MONTH = (i) => 0.07 + 0.0605 * i; // when month i (0 = January) begins
const YEAR = [
  // t, [sky top, middle, horizon, land, trunks, leaves], stars, how full the trees are, blossom, mangoes
  [0, "#12303a #4b7274 #efb878 #3c5a58 #17343a #17343a", 0, 1, 0, 0],
  [0.0942, "#16313c #47636b #a9b3ad #5c7474 #29444b #55726f", 0.3, 0.75, 0, 0],
  [0.1547, "#17303f #49607a #d2a99c #5a7069 #274048 #688a70", 0.45, 0.8, 0, 0],
  [0.2152, "#2a2f4a #6d5a77 #f0ab9b #5f7560 #34404a #eeb0b3", 0.25, 0.95, 0.9, 0],
  [0.2757, "#2b3347 #7d6470 #f6b98a #8c8455 #3d4a41 #97a05a", 0.12, 0.9, 0, 0],
  [0.3362, "#33333f #84604f #f7b35e #b08a47 #3c4a35 #54753f", 0, 1.05, 0, 1],
  [0.3967, "#263646 #66675f #eda963 #8f8a4e #2f4638 #47703f", 0.1, 1.05, 0, 0],
  [0.4572, "#17262d #34494d #66807a #2f5a45 #143329 #2c6b48", 0, 1.12, 0, 0],
  [0.5177, "#142a33 #33565a #7fa394 #35684b #16392c #33784f", 0.05, 1.12, 0, 0],
  [0.5782, "#182c3c #46606c #d9b184 #55704f #213d35 #72844a", 0.4, 1, 0, 0],
  [0.6387, "#14172f #332f52 #a56a62 #3b3f4c #1a2033 #c07a43", 0.8, 0.85, 0, 0],
  [0.6992, "#070f1c #14263a #3d5a6a #1f3440 #0b1a26 #5a5248", 1, 0.0, 0, 0],
  [0.7597, "#0a1826 #1d3a4c #6a8a98 #7f9aa6 #1a333f #dfe9ea", 0.7, 0.0, 0, 0],
  [0.86, "#07141c #102a35 #335560 #3a5560 #0a1b23 #dfe9ea", 1, 0.0, 0, 0],
  [0.91, "#0d2430 #2b5360 #87918a #3c5a5c #122a33 #8fb08a", 0.6, 0.25, 0, 0],
  [0.95, "#5e97a0 #adcbc4 #f9cf9c #7f9d8d #3b5f60 #7fa77c", 0, 0.7, 0, 0],
  [1, "#7fb7bb #d3e6da #ffe2b2 #a3bb9d #4f7670 #6f9f74", 0, 1, 0, 0],
].map(([t, colours, ...rest]) => [t, colours.split(" ").map(hex), rest]);

function lightAt(t) {
  let i = 0;
  while (i < YEAR.length - 2 && t > YEAR[i + 1][0]) i++;
  const [t0, a, p] = YEAR[i];
  const [t1, b, q] = YEAR[i + 1];
  const k = clamp((t - t0) / (t1 - t0));
  const [top, mid, horizon, land, trees, leaves] = a.map((c, j) => mix(c, b[j], k));
  const [stars, full, blossom, mango] = p.map((v, j) => lerp(v, q[j], k));
  return { top, mid, horizon, land, trees, leaves, stars, full, blossom, mango, day: smooth(0.9, 0.99, t), dim: during(t, 9, 10) };
}
/** 0..1 while a month is passing, with soft edges. */
const during = (t, from, to) => smooth(MONTH(from) - 0.02, MONTH(from) + 0.015, t) * (1 - smooth(MONTH(to) - 0.02, MONTH(to) + 0.015, t));
/** An object's own colour, sunk into the night around it. */
const shade = (color, L) => mix(mix(color, L.top, 0.42), color, L.day);

/* ── The view ── */
let W = 0;
let H = 0;
let u = 1; // one drawing unit in px; the carriages are 56 units tall
let rail = 0;
let nose = 0; // where the front of the engine sits on screen
let line = 0; // length of the whole track in px
let stars = [];

function build() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const wide = W > H * 0.95;
  u = clamp(H / 710, 0.8, 1.6) * (wide ? 1 : 0.82);
  rail = H * 0.835;
  nose = wide ? W * 0.5 + 330 * u : W * 0.9;
  line = H * 15;
  stars = Array.from({ length: Math.round(clamp((W * H) / 5200, 70, 300)) }, (_, i) => ({
    x: hash(i, 1) * W,
    y: hash(i, 2) ** 1.3 * H * 0.66,
    r: 0.4 + hash(i, 3) ** 3 * 1.1,
    a: 0.2 + hash(i, 4) * 0.65,
    p: hash(i, 5) * 7,
  }));
}

/* ── Drawing: sky ── */
function glow(x, y, r, color, a) {
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, a));
  g.addColorStop(0.4, css(color, a * 0.32));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function dot(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

function drawSky(t, now, L) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.74);
  sky.addColorStop(0, css(L.top));
  sky.addColorStop(0.55, css(L.mid));
  sky.addColorStop(1, css(L.horizon));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const night = L.stars;
  if (night > 0) {
    ctx.fillStyle = css(CREAM);
    for (const s of stars) {
      ctx.globalAlpha = night * s.a * (0.8 + 0.2 * Math.sin(now * 0.7 + s.p));
      dot(s.x, s.y, s.r);
    }
    ctx.globalAlpha = 1;

    // A thin crescent, once the sky is dark enough
    const moon = smooth(0.3, 0.8, night);
    const x = W * 0.8;
    const y = H * (W > H * 0.95 ? 0.2 : 0.47); // on phones, below the words
    const r = Math.min(W, H) * 0.042;
    glow(x, y, r * 5, hex("#a8c8c8"), 0.2 * moon);
    ctx.fillStyle = css(CREAM, moon);
    ctx.beginPath();
    // Two circles; the arcs meet exactly where they cross, so the tips are sharp
    const tilt = Math.PI + 0.42;
    const d = r * 0.45;
    const r2 = r * 0.86;
    const outer = Math.acos((r * r + d * d - r2 * r2) / (2 * r * d));
    const inner = Math.acos((r * Math.cos(outer) - d) / r2);
    ctx.arc(x, y, r, tilt + outer, tilt - outer + Math.PI * 2);
    ctx.arc(x + d * Math.cos(tilt), y + d * Math.sin(tilt), r2, tilt - inner + Math.PI * 2, tilt + inner, true);
    ctx.fill();
  }

  const dawn = smooth(0.925, 1, t);
  if (dawn > 0) {
    const x = W * 0.66;
    const y = H * lerp(0.74, 0.55, dawn);
    glow(x, y, H * 0.55, hex("#ffd892"), dawn * 0.75);
    ctx.fillStyle = css(hex("#fff6df"), dawn);
    dot(x, y, H * 0.04);
  }
}

/* A few small, far-off fireworks. They only play around midnight. */
function drawFireworks(t, now) {
  const on = smooth(MIDNIGHT + 0.003, MIDNIGHT + 0.012, t) * (1 - smooth(0.905, 0.92, t));
  if (on <= 0) return;
  const colours = [WARM, CREAM, hex("#f0967c")];
  for (let i = 0; i < 4; i++) {
    const clockwork = now / 3.4 + i * 0.27;
    const round = Math.floor(clockwork);
    const age = calm.matches ? 0.4 : clockwork - round;
    const n = round * 4 + i;
    const x = W * (0.12 + 0.76 * hash(n, 8));
    const y = H * (0.44 + 0.12 * hash(n, 9));
    const size = H * (0.03 + 0.026 * hash(n, 10));
    const open = 1 - (1 - age) ** 3;
    ctx.fillStyle = css(colours[Math.floor(hash(n, 11) * 3)], on * (1 - age) ** 1.3 * 0.9);
    for (let k = 0; k < 18; k++) {
      const ring = k % 3 === 0 ? 0.55 : 1;
      const a = (k / 18) * Math.PI * 2 + hash(n, 12);
      dot(x + Math.cos(a) * size * open * ring, y + Math.sin(a) * size * open * ring + age * age * size * 0.5, 1.15);
    }
  }
}

/* ── Drawing: land ── */
const hillY = (x, base, height, wave, phase) =>
  H * (base - height * (Math.sin((x / H) * wave + phase) * 0.6 + Math.sin((x / H) * wave * 2.3 + phase * 2) * 0.4));

function drawHill(shift, y, colour, foot) {
  const g = ctx.createLinearGradient(0, H * 0.58, 0, H);
  g.addColorStop(0, css(colour));
  g.addColorStop(1, css(foot));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, y(x + shift));
  ctx.lineTo(W + 12, H);
  ctx.fill();
}

/** Calls draw(screenX, index) for every item of an endless row that is in view. */
function along(shift, gap, margin, draw) {
  for (let i = Math.floor((shift - margin) / gap); i * gap < shift + W + margin; i++) draw(i * gap - shift, i);
}

/** The same tree all year: it blossoms, fruits, turns, drops its leaves and takes the snow. */
function drawTree(x, y, h, i, L, snow, haze) {
  const wood = css(mix(L.trees, L.horizon, haze));
  ctx.fillStyle = ctx.strokeStyle = wood;
  ctx.lineCap = "round";
  ctx.fillRect(x - h * 0.022, y - h * 0.5, h * 0.044, h * 0.54);
  if (L.full < 0.7) {
    ctx.lineWidth = Math.max(0.8, h * 0.022);
    ctx.beginPath();
    for (const [from, dx, dy] of [[0.36, -0.2, 0.68], [0.42, 0.21, 0.74], [0.5, -0.13, 0.88], [0.5, 0.1, 0.94], [0.55, -0.24, 0.8]]) {
      ctx.moveTo(x, y - h * from);
      ctx.quadraticCurveTo(x + h * dx * 0.4, y - h * lerp(from, dy, 0.6), x + h * dx, y - h * dy);
    }
    ctx.stroke();
  }
  if (snow > 0) {
    ctx.strokeStyle = css(mix(CREAM, L.mid, 0.25), snow);
    ctx.lineWidth = Math.max(1, h * 0.03);
    ctx.beginPath();
    for (const [dx, dy] of [[-0.2, 0.69], [0.21, 0.75], [-0.13, 0.89], [0.1, 0.95]]) {
      ctx.moveTo(x + h * dx * 0.55, y - h * (dy - 0.05));
      ctx.lineTo(x + h * dx, y - h * dy);
    }
    ctx.stroke();
  }
  if (L.full <= 0.02) return;
  const size = h * smooth(0, 1.1, L.full);
  const leaf = mix(mix(L.leaves, L.trees, 0.42 * (1 - L.day * 0.6)), L.horizon, haze);
  const cy = y - h * 0.66;
  ctx.fillStyle = css(leaf, smooth(0, 0.35, L.full));
  for (const [dx, dy, r] of [[0, -0.1, 0.24], [-0.17, 0.04, 0.19], [0.17, 0.03, 0.2], [0, 0.08, 0.22]]) {
    dot(x + dx * size, cy + dy * size, r * size);
  }
  ctx.fillStyle = css(mix(leaf, L.horizon, 0.22), smooth(0.3, 0.8, L.full) * 0.7);
  dot(x + 0.06 * size, cy - 0.14 * size, 0.15 * size); // the side the light catches
  if (haze > 0.2) return;
  const dots = Math.max(L.blossom, L.mango);
  if (dots <= 0.05) return;
  ctx.fillStyle = css(L.blossom > L.mango ? hex("#fbdcd8") : hex("#f3a13c"), dots);
  for (let n = 0; n < 9; n++) {
    const a = hash(i * 9 + n, 50) * Math.PI * 2;
    const d = Math.sqrt(hash(i * 9 + n, 51)) * 0.27 * size;
    dot(x + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(1.2, h * 0.021));
  }
}

function drawCottage(x, y, s, i, L, lamps) {
  ctx.fillStyle = css(mix(mix(hex("#8a5a48"), L.trees, 0.6), L.horizon, 0.16));
  ctx.fillRect(x - s, y - s * 0.95, s * 2, s * 1.1);
  ctx.fillStyle = css(mix(L.trees, L.horizon, 0.12));
  ctx.beginPath();
  ctx.moveTo(x - s * 1.25, y - s * 0.9);
  ctx.lineTo(x - s * 0.65, y - s * 1.65);
  ctx.lineTo(x + s * 0.65, y - s * 1.65);
  ctx.lineTo(x + s * 1.25, y - s * 0.9);
  ctx.fill();
  const lit = (1 - L.day) * (0.55 + 0.45 * lamps);
  glow(x, y - s * 0.3, s * 3.4, WARM, 0.42 * lamps);
  ctx.fillStyle = css(mix(mix(L.trees, L.mid, 0.4), WARM, lit));
  for (const dx of [-0.55, 0.25]) ctx.fillRect(x + dx * s, y - s * 0.65, s * 0.32, s * 0.38);
  if (lamps <= 0) return;
  // October: a row of small lamps along the wall and the roof
  ctx.fillStyle = css(mix(WARM, CREAM, 0.4), lamps);
  for (let n = -3; n <= 3; n++) {
    dot(x + n * s * 0.4, y + s * 0.02, Math.max(0.9, s * 0.075));
    if (Math.abs(n) < 2) dot(x + n * s * 0.55, y - s * 1.72, Math.max(0.8, s * 0.06));
  }
}

function drawLand(X, L, t) {
  const far = (x) => hillY(x, 0.69, 0.05, 3.1, 0.6);
  const middle = (x) => hillY(x, 0.755, 0.026, 2.6, 2.2);
  const near = (x) => hillY(x, 0.81, 0.012, 2.1, 1.1);
  const snow = smooth(MONTH(11) - 0.01, MONTH(11) + 0.025, t) * (1 - smooth(0.88, 0.92, t));
  const lamps = during(t, 9, 10);
  drawHill(X * 0.05, far, mix(L.land, L.horizon, 0.6), mix(L.land, L.mid, 0.4));
  drawHill(X * 0.16, middle, mix(L.land, L.horizon, 0.34), mix(L.land, L.mid, 0.2));
  along(X * 0.16, H * 0.035, 40, (x, i) => {
    const y = middle(x + X * 0.16);
    if (i % 5 === 0) drawCottage(x, y + H * 0.004, H * (0.012 + 0.004 * hash(i, 24)), i, L, lamps);
    else if (hash(i, 20) < 0.5) drawTree(x, y, H * (0.036 + 0.024 * hash(i, 21)), i, L, snow, 0.26);
  });
  drawHill(X * 0.45, near, mix(L.land, L.horizon, 0.1), mix(L.land, L.top, 0.35));
  const river = riverAt(X);
  along(X * 0.45, H * 0.13, 90, (x, i) => {
    if (hash(i, 22) > 0.55 || (x > river.from - 20 && x < river.to + 20)) return;
    drawTree(x, near(x + X * 0.45) + H * 0.006, H * (0.1 + 0.045 * hash(i, 23)), i, L, snow, 0.06);
  });
}

/* August: a river, and the long bridge over it */
const SPAN = 165;
const SPANS = 4;
function riverAt(X) {
  const centre = progress(MONTH(7.45)) * line + W * 0.5 - X;
  return { from: centre - (SPAN * SPANS * u) / 2, to: centre + (SPAN * SPANS * u) / 2 };
}
function drawRiver(X, now, L) {
  const { from, to } = riverAt(X);
  if (to < -60 * u || from > W + 60 * u) return;
  const top = H * 0.8;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, css(mix(L.horizon, L.mid, 0.35)));
  g.addColorStop(1, css(mix(L.mid, L.top, 0.7)));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(from + 34 * u, top);
  ctx.lineTo(to - 34 * u, top);
  ctx.quadraticCurveTo(to - 8 * u, rail + 6 * u, to + 26 * u, H);
  ctx.lineTo(from - 26 * u, H);
  ctx.quadraticCurveTo(from + 8 * u, rail + 6 * u, from + 34 * u, top);
  ctx.fill();
  ctx.fillStyle = css(mix(L.horizon, CREAM, 0.4), 0.32);
  for (let i = 0; i < 34; i++) {
    const depth = hash(i, 61);
    const y = lerp(rail + 14 * u, H, depth);
    const w = (10 + 34 * hash(i, 62)) * u * (0.5 + depth);
    const x = lerp(from + 20 * u, to - 20 * u - w, hash(i, 60)) + Math.sin(now * 0.6 + i) * 5;
    ctx.fillRect(x, y, w, 1.1);
  }
  const iron = css(mix(shade(hex("#7d4a3c"), L), L.trees, 0.35));
  const stone = css(mix(shade(hex("#8b8a78"), L), L.trees, 0.35));
  ctx.fillStyle = stone;
  for (let i = 0; i <= SPANS; i++) ctx.fillRect(from + (i * SPAN - 7) * u, rail + 8 * u, 14 * u, H);
  ctx.fillStyle = iron;
  ctx.fillRect(from - 6 * u, rail + 1.7 * u, to - from + 12 * u, 8 * u);
  ctx.strokeStyle = iron;
  ctx.lineCap = "butt";
  for (let i = 0; i < SPANS; i++) {
    const x = from + i * SPAN * u;
    const arch = (k) => rail - 4 * 98 * u * k * (1 - k);
    ctx.lineWidth = 4.5 * u;
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) ctx.lineTo(x + (k / 20) * SPAN * u, arch(k / 20));
    ctx.stroke();
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    for (let k = 1; k < 10; k++) {
      ctx.moveTo(x + (k / 10) * SPAN * u, arch(k / 10));
      ctx.lineTo(x + (k / 10) * SPAN * u, rail);
    }
    ctx.stroke();
  }
}

/* September: a halt so small it has one bench and one lamp */
function drawHalt(X, L) {
  const x = progress(MONTH(8.45)) * line + W * 0.5 - X;
  if (x < -120 * u || x > W + 120 * u) return;
  const dark = css(mix(L.trees, L.land, 0.12));
  ctx.save();
  ctx.translate(x, rail);
  ctx.scale(u, u);
  ctx.fillStyle = css(mix(shade(hex("#8b8a78"), L), L.trees, 0.3));
  ctx.fillRect(-95, -9, 190, 11);
  ctx.fillStyle = dark;
  ctx.fillRect(-52, -88, 3.5, 80);
  ctx.fillRect(28, -88, 3.5, 80);
  ctx.beginPath();
  ctx.moveTo(-68, -84);
  ctx.lineTo(-56, -99);
  ctx.lineTo(36, -99);
  ctx.lineTo(48, -84);
  ctx.fill();
  ctx.fillRect(-36, -22, 50, 3);
  ctx.fillRect(-36, -34, 50, 2.5);
  ctx.fillRect(-32, -34, 2.5, 26);
  ctx.fillRect(8, -34, 2.5, 26);
  ctx.fillRect(70, -106, 2.6, 98);
  ctx.fillRect(58, -106, 14, 2.4);
  glow(59, -98, 60, WARM, 0.7);
  ctx.fillStyle = css(mix(WARM, CREAM, 0.4));
  dot(59, -100, 4);
  ctx.restore();
}

/* January: kites */
function drawKites(t, now, L) {
  const a = during(t, 0, 1);
  if (a <= 0) return;
  const colours = ["#e2694a", "#f0c069", "#ecd9b8", "#5fa39a"];
  for (let i = 0; i < 4; i++) {
    const x = W * [0.52, 0.66, 0.79, 0.91][i] + Math.sin(now * 0.5 + i * 2) * 14 * u;
    const y = H * [0.36, 0.2, 0.42, 0.27][i] + Math.sin(now * 0.8 + i) * 9 * u;
    const s = (i % 2 ? 11 : 14) * u;
    ctx.strokeStyle = css(CREAM, 0.35 * a);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 40 * u, y + H * 0.2, x - 95 * u, H * 0.75);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.25 + Math.sin(now * 0.7 + i) * 0.14);
    ctx.fillStyle = css(mix(hex(colours[i]), L.top, 0.15), a);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.85, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.85, 0);
    ctx.fill();
    ctx.strokeStyle = css(L.top, 0.45 * a);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s);
    ctx.moveTo(-s * 0.85, 0);
    ctx.quadraticCurveTo(0, -s * 0.5, s * 0.85, 0);
    ctx.stroke();
    ctx.fillStyle = css(mix(hex(colours[i]), L.top, 0.15), a);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.lineTo(s * 0.28, s * 1.4);
    ctx.lineTo(-s * 0.28, s * 1.4);
    ctx.fill();
    ctx.restore();
  }
}

/* December: something crosses the sky, far away. (See santa.bennison.in.) */
/* One reindeer about 20 units long, facing right; `run` is the gallop phase. */
function reindeer(x, run) {
  const y = Math.sin(run) * 0.9;
  ctx.beginPath();
  ctx.ellipse(x, y, 6, 2.5, -0.08, 0, 7);
  ctx.fill();
  ctx.beginPath(); // neck and head
  ctx.moveTo(x + 3.4, y + 0.6);
  ctx.lineTo(x + 7.6, y - 6);
  ctx.lineTo(x + 11.4, y - 5);
  ctx.lineTo(x + 11, y - 3.7);
  ctx.lineTo(x + 8.4, y - 3.4);
  ctx.lineTo(x + 6, y + 1);
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const swing = Math.sin(run) * 2.4;
  for (const [hip, dir] of [[4.4, 1], [3.4, 0.6], [-4.6, -1], [-3.8, -0.6]]) {
    ctx.moveTo(x + hip, y + 1);
    ctx.lineTo(x + hip + dir * (2.2 + swing * 0.5), y + 4.6);
    ctx.lineTo(x + hip + dir * (3.4 + swing), y + 7.6);
  }
  ctx.moveTo(x + 8, y - 5.6); // antlers
  ctx.quadraticCurveTo(x + 5.6, y - 8, x + 6.6, y - 11.4);
  ctx.moveTo(x + 6.4, y - 8.6);
  ctx.lineTo(x + 4.2, y - 10.4);
  ctx.moveTo(x + 8.4, y - 5.8);
  ctx.quadraticCurveTo(x + 8, y - 8.4, x + 9.8, y - 11);
  ctx.moveTo(x - 5.6, y - 1); // tail
  ctx.lineTo(x - 7.4, y - 2);
  ctx.stroke();
}

function sleighShape(run) {
  ctx.lineCap = ctx.lineJoin = "round";
  for (let i = 0; i < 4; i++) reindeer(20 + i * 21, run + i * 1.3);
  ctx.lineWidth = 0.6; // reins
  ctx.beginPath();
  ctx.moveTo(-17, -5);
  ctx.quadraticCurveTo(8, 1, 22, -2);
  ctx.lineTo(86, -2);
  ctx.stroke();
  ctx.beginPath(); // sleigh body
  ctx.moveTo(-38, -9);
  ctx.quadraticCurveTo(-37, 4, -30, 4);
  ctx.lineTo(-14, 4);
  ctx.quadraticCurveTo(-6, 3, -6, -6);
  ctx.quadraticCurveTo(-10, -1, -16, -2);
  ctx.lineTo(-27, -2);
  ctx.quadraticCurveTo(-32, -3, -33, -10);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.1; // runner
  ctx.beginPath();
  ctx.moveTo(-38, 8.5);
  ctx.lineTo(-10, 8.5);
  ctx.quadraticCurveTo(-3, 8, -3.5, 2.5);
  ctx.moveTo(-31, 4);
  ctx.lineTo(-31, 8.5);
  ctx.moveTo(-15, 4);
  ctx.lineTo(-15, 8.5);
  ctx.stroke();
  ctx.beginPath(); // sack
  ctx.ellipse(-30, -7, 6, 7, -0.2, 0, 7);
  ctx.fill();
  ctx.beginPath(); // Santa
  ctx.ellipse(-19, -5, 4.2, 5.6, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-18.4, -12, 2.6, 0, 7);
  ctx.fill();
  ctx.beginPath(); // hat, blown back
  ctx.moveTo(-15.6, -13);
  ctx.quadraticCurveTo(-18, -18, -25, -16);
  ctx.quadraticCurveTo(-21.5, -15, -21, -12.4);
  ctx.closePath();
  ctx.fill();
}

function drawSleigh(t, now) {
  const k = (t - MONTH(11.2)) / 0.055;
  if (k <= 0 || k >= 1) return;
  ctx.save();
  ctx.translate(lerp(W * 0.42, W * 1.06, k), H * (0.5 - 0.2 * k) - Math.sin(k * Math.PI) * H * 0.03);
  ctx.rotate(-0.2);
  ctx.scale(0.42 * u, 0.42 * u);
  ctx.fillStyle = ctx.strokeStyle = css(CREAM, 0.9 * Math.min(1, k * 8, (1 - k) * 8));
  sleighShape(calm.matches ? k * 40 : now * 3.2);
  ctx.restore();
}

/* Weather in front of the train: petals, rain, snow */
function drawWeather(t, now, L) {
  const petals = during(t, 2, 3);
  const rain = smooth(MONTH(6) - 0.012, MONTH(6) + 0.015, t) * (1 - smooth(MONTH(7) - 0.01, MONTH(7) + 0.025, t));
  const snow = smooth(MONTH(11) - 0.02, MONTH(11) + 0.02, t) * (1 - smooth(0.87, 0.915, t));
  const drift = clamp(speed, 0, 200) * 0.35;
  const count = Math.round(clamp((W * H) / 9000, 50, 150));
  if (rain > 0) {
    ctx.strokeStyle = css(mix(CREAM, L.horizon, 0.4), 0.3 * rain);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const v = 620 + hash(i, 72) * 300;
      const y = ((hash(i, 71) * H + now * v) % (H + 40)) - 20;
      const x = (((hash(i, 70) * W - now * (90 + drift)) % (W + 40)) + W + 40) % (W + 40);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3.4, y - 17);
    }
    ctx.stroke();
  }
  for (const [amount, colour, fall, size, share] of [
    [petals, hex("#f8cfcd"), 24, 2.1, 0.4],
    [snow, CREAM, 26, 1.7, 1],
  ]) {
    if (amount <= 0) continue;
    ctx.fillStyle = css(colour);
    for (let i = 0; i < count * share; i++) {
      const depth = 0.4 + hash(i, 82) * 0.8;
      const y = ((hash(i, 81) * H + now * fall * depth) % (H + 10)) - 5;
      const across = hash(i, 80) * W - now * (8 + drift * 0.5) * depth + Math.sin(now * 0.7 + i) * 12;
      const x = (((across % (W + 20)) + W + 20) % (W + 20)) - 10;
      ctx.globalAlpha = amount * (0.35 + 0.4 * hash(i, 83));
      ctx.beginPath();
      ctx.ellipse(x, y, size * depth, size * depth * (share < 1 ? 0.55 : 1), now + i, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/* ── Drawing: the line ── */
function drawTrack(X, L) {
  // Telegraph poles and their wires, behind the train
  const gap = 260 * u;
  const pole = css(mix(L.trees, L.land, 0.15));
  ctx.strokeStyle = css(mix(L.trees, L.mid, 0.2), 0.75);
  ctx.lineWidth = Math.max(0.7, 0.6 * u);
  along(X, gap, gap, (x) => {
    for (const dy of [0, 7]) {
      ctx.beginPath();
      ctx.moveTo(x, rail - (112 - dy) * u);
      ctx.quadraticCurveTo(x + gap / 2, rail - (94 - dy) * u, x + gap, rail - (112 - dy) * u);
      ctx.stroke();
    }
  });
  ctx.fillStyle = pole;
  along(X, gap, gap, (x) => {
    ctx.fillRect(x - 1.4 * u, rail - 118 * u, 2.8 * u, 118 * u);
    ctx.fillRect(x - 9 * u, rail - 113 * u, 18 * u, 1.8 * u);
    ctx.fillRect(x - 7 * u, rail - 106 * u, 14 * u, 1.8 * u);
  });

  // Embankment, sleepers, rails
  const bank = ctx.createLinearGradient(0, rail, 0, H);
  bank.addColorStop(0, css(mix(L.trees, L.land, 0.4)));
  bank.addColorStop(1, css(mix(L.trees, L.top, 0.4)));
  ctx.fillStyle = bank;
  ctx.fillRect(0, rail + 1.5 * u, W, H);
  ctx.fillStyle = css(mix(L.trees, L.top, 0.45));
  along(X, 15 * u, 20, (x) => ctx.fillRect(x, rail + 2.5 * u, 9 * u, 3 * u));
  ctx.fillStyle = css(mix(L.horizon, CREAM, 0.25), 0.85);
  ctx.fillRect(0, rail, W, 1.7 * u);
}

/* ── Drawing: stations ── */
const HALL = 330; // half the length of the platform roof, in units

function digits(before, after, k, L, open = 1) {
  // A split-flap board: each digit that changes folds away and the new one opens.
  const a = String(before);
  const b = String(after);
  const w = 25;
  ctx.font = "400 38px Jost, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < b.length; i++) {
    const x = (i - (b.length - 1) / 2) * w;
    const own = a[i] === b[i] ? 1 : clamp(k * 1.6 - (b.length - 1 - i) * 0.2);
    ctx.fillStyle = css(shade(hex("#0c222b"), L));
    ctx.fillRect(x - w / 2 + 1, -20, w - 2, 40);
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(1, Math.max(0.02, Math.abs(1 - own * 2) * open));
    ctx.fillStyle = css(CREAM);
    ctx.fillText(own < 0.5 ? a[i] : b[i], 0, 2);
    ctx.restore();
    ctx.fillStyle = css(hex("#07161c"), 0.55); // the fold
    ctx.fillRect(x - w / 2 + 1, -0.5, w - 2, 1);
  }
}

/** The same board as one long flap: the guest's name, on its way to the new year. */
function nameBoard(name, L, open) {
  const text = ([...name].length > 12 ? name.split(/\s+/)[0] : name).toLocaleUpperCase();
  ctx.fillStyle = css(shade(hex("#0c222b"), L));
  ctx.fillRect(-52, -20, 104, 40);
  ctx.font = "400 30px Jost, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fit = Math.min(1, 96 / ctx.measureText(text).width);
  ctx.save();
  ctx.scale(fit, fit * Math.max(0.02, open));
  ctx.fillStyle = css(CREAM);
  ctx.fillText(text, 0, 2);
  ctx.restore();
  ctx.fillStyle = css(hex("#07161c"), 0.55);
  ctx.fillRect(-52, -0.5, 104, 1);
}

/** Whoever sent the link, waiting on the platform with a lantern. Uncovered when the train leaves. */
function drawFriend(centre, now, L) {
  const x = 76;
  friendAt = t > 0.95 ? { x: centre + x * u, y: rail - 30 * u, r: Math.max(32, 26 * u) } : null;
  const coat = css(shade(hex("#1d3d49"), L));
  const swing = Math.sin(now * 1.3) * 0.12;
  ctx.save();
  ctx.translate(x, -10);
  ctx.fillStyle = coat;
  ctx.fillRect(-4.2, -8, 3.2, 8);
  ctx.fillRect(1, -8, 3.2, 8);
  ctx.beginPath(); // coat
  ctx.moveTo(-4.5, -31);
  ctx.quadraticCurveTo(0, -34, 4.5, -31);
  ctx.lineTo(7.2, -6);
  ctx.lineTo(-7.2, -6);
  ctx.fill();
  ctx.fillStyle = css(shade(hex("#c98f67"), L));
  dot(0, -37, 4.3);
  ctx.fillStyle = coat; // hat
  ctx.beginPath();
  ctx.arc(0, -38.2, 4.7, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-6.2, -39, 12.4, 1.6);
  ctx.fillStyle = css(shade(hex("#d8553c"), L)); // scarf
  ctx.beginPath();
  ctx.roundRect(-4.8, -33.4, 9.6, 3.4, 1.6);
  ctx.fill();
  ctx.fillRect(-4.2, -32, 2.8, 9);
  ctx.strokeStyle = coat; // the raised arm
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(3.6, -28);
  ctx.lineTo(13, -31);
  ctx.stroke();
  ctx.translate(13.5, -31); // lantern
  ctx.rotate(swing);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 4);
  ctx.stroke();
  glow(0, 9, 30, hex("#ffb648"), 0.75);
  ctx.fillStyle = css(hex("#ffe2a3"));
  ctx.fillRect(-2.6, 5, 5.2, 8);
  ctx.fillStyle = coat;
  ctx.fillRect(-3.4, 3.8, 6.8, 1.8);
  ctx.fillRect(-3.4, 12.6, 6.8, 1.6);
  ctx.restore();
}

/** centre: screen x of the station; hours: what its clock says; lamps: 0..1 */
function drawStation(centre, before, after, flip, hours, now, L) {
  if (Math.abs(centre - W / 2) > W / 2 + (HALL + 60) * u) return;
  const lamps = 1 - L.day;
  const wall = css(shade(hex("#a5634a"), L));
  const wallDark = css(shade(hex("#7f4738"), L));
  const roof = css(shade(hex("#27474d"), L));
  const wood = css(shade(hex("#e9d3ab"), L));
  const iron = css(shade(hex("#1f3a40"), L));

  ctx.save();
  ctx.translate(centre, rail);
  ctx.scale(u, u);

  glow(0, -70, 300, WARM, 0.16 * lamps);

  // The hall, with a gable for the clock
  ctx.fillStyle = wall;
  ctx.fillRect(-150, -122, 300, 122);
  ctx.beginPath();
  ctx.moveTo(-52, -120);
  ctx.lineTo(-52, -160);
  ctx.lineTo(0, -196);
  ctx.lineTo(52, -160);
  ctx.lineTo(52, -120);
  ctx.fill();
  ctx.fillStyle = roof;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 52, -118);
    ctx.lineTo(side * 52, -146);
    ctx.lineTo(side * 142, -146);
    ctx.lineTo(side * 162, -118);
    ctx.fill();
    ctx.fillRect(side * 112 - 6, -166, 12, 24); // chimneys
  }
  ctx.strokeStyle = roof;
  ctx.lineWidth = 6;
  ctx.lineJoin = "miter";
  ctx.beginPath();
  ctx.moveTo(-60, -156);
  ctx.lineTo(0, -198);
  ctx.lineTo(60, -156);
  ctx.stroke();
  // Doors and windows glow behind the train
  for (let i = -4; i <= 4; i++) {
    ctx.fillStyle = wallDark;
    ctx.fillRect(i * 32 - 10, -80, 20, 80);
    ctx.fillStyle = css(mix(shade(hex("#4b6a68"), L), WARM, 0.25 + 0.75 * lamps));
    ctx.fillRect(i * 32 - 7, -77, 14, 66);
  }

  // Platform and its roof
  ctx.fillStyle = css(shade(hex("#8b8a78"), L));
  ctx.fillRect(-HALL - 30, -9, (HALL + 30) * 2, 11);
  ctx.fillStyle = css(shade(hex("#d8cba6"), L));
  ctx.fillRect(-HALL - 30, -10.5, (HALL + 30) * 2, 2);
  ctx.fillStyle = iron;
  for (let x = -HALL + 20; x <= HALL - 20; x += (HALL * 2 - 40) / 6) {
    ctx.fillRect(x - 2, -92, 4, 83);
    ctx.fillRect(x - 4, -14, 8, 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = iron;
    ctx.beginPath();
    ctx.moveTo(x - 17, -92);
    ctx.quadraticCurveTo(x - 2, -90, x, -74);
    ctx.quadraticCurveTo(x + 2, -90, x + 17, -92);
    ctx.stroke();
  }
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(-HALL, -94);
  ctx.lineTo(-HALL + 22, -110);
  ctx.lineTo(HALL - 22, -110);
  ctx.lineTo(HALL, -94);
  ctx.fill();
  ctx.fillStyle = wood; // the scalloped edge
  ctx.beginPath();
  ctx.moveTo(-HALL, -95);
  ctx.lineTo(HALL, -95);
  for (let x = HALL; x > -HALL + 1; x -= 10) ctx.quadraticCurveTo(x - 5, -84, x - 10, -90);
  ctx.fill();

  // Lamps between the posts
  for (const x of [-250, -145, 145, 250]) {
    ctx.fillStyle = iron;
    ctx.fillRect(x - 0.7, -90, 1.4, 9);
    ctx.beginPath();
    ctx.arc(x, -76, 6, Math.PI, 0);
    ctx.fill();
    glow(x, -74, 46, WARM, 0.6 * lamps);
    ctx.fillStyle = css(mix(WARM, [255, 255, 255], 0.35));
    dot(x, -75, 2.8);
  }

  // Clock
  ctx.fillStyle = iron;
  dot(0, -156, 19.5);
  glow(0, -156, 44, WARM, 0.45 * lamps);
  ctx.fillStyle = css(mix(CREAM, WARM, 0.18 * lamps));
  dot(0, -156, 16.5);
  ctx.strokeStyle = css(hex("#12303a"));
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 ? 0.8 : 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * 13, -156 - Math.cos(a) * 13);
    ctx.lineTo(Math.sin(a) * 15, -156 - Math.cos(a) * 15);
    ctx.stroke();
  }
  for (const [turn, length, width] of [[hours / 12, 8, 2.2], [hours % 1, 12, 1.5]]) {
    const a = turn * Math.PI * 2;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, -156);
    ctx.lineTo(Math.sin(a) * length, -156 - Math.cos(a) * length);
    ctx.stroke();
  }

  // The sign, on the front of the roof
  ctx.save();
  ctx.translate(0, -105);
  ctx.fillStyle = css(shade(hex("#e9d3ab"), L));
  ctx.beginPath();
  ctx.roundRect(-59, -25, 118, 50, 4);
  ctx.fill();
  ctx.fillStyle = css(shade(hex("#143640"), L));
  ctx.beginPath();
  ctx.roundRect(-56, -22, 112, 44, 2.5);
  ctx.fill();
  const arriving = before !== after;
  if (guest && arriving) {
    // Old year, then their name, then the new year
    const turn = smooth(MIDNIGHT - 0.003, MIDNIGHT + 0.006, t) + smooth(0.891, 0.901, t);
    const open = Math.abs(Math.cos(turn * Math.PI));
    if (turn > 0.5 && turn < 1.5) nameBoard(guest, L, open);
    else digits(turn < 1 ? before : after, turn < 1 ? before : after, 0, L, open);
  } else {
    digits(before, after, flip, L);
  }
  ctx.restore();
  if (guest && arriving && t > 0.88) drawFriend(centre, now, L);
  ctx.restore();
}

/* ── Drawing: the train. Units: x = 0 is the front buffer, the rail is y = 0. ── */
const CAR = 152;

function wheel(x, r, turn, spokes, tyre, hub) {
  ctx.fillStyle = tyre;
  dot(x, -r, r);
  ctx.strokeStyle = hub;
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.arc(x, -r, r * 0.78, 0, 7);
  for (let i = 0; i < spokes; i++) {
    const a = turn / r + (i / spokes) * Math.PI * 2;
    ctx.moveTo(x, -r);
    ctx.lineTo(x + Math.cos(a) * r * 0.78, -r + Math.sin(a) * r * 0.78);
  }
  ctx.stroke();
}

function drawCarriage(x0, n, turn, C, L) {
  const lamps = (1 - L.day * 0.8) * (1 - L.dim * 0.62); // turned down in October
  ctx.fillStyle = C.iron;
  ctx.fillRect(x0 - 5, -14, CAR + 6, 3); // frame and coupling
  for (const x of [20, 36, CAR - 42, CAR - 26]) wheel(x0 + x, 6.5, turn, 5, C.iron, C.steel);
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.roundRect(x0, -54, CAR - 6, 41, [5, 5, 2, 2]);
  ctx.fill();
  ctx.fillStyle = C.roof;
  ctx.beginPath();
  ctx.moveTo(x0 - 2, -52);
  ctx.quadraticCurveTo(x0 + 2, -60, x0 + 14, -60.5);
  ctx.lineTo(x0 + CAR - 20, -60.5);
  ctx.quadraticCurveTo(x0 + CAR - 8, -60, x0 + CAR - 4, -52);
  ctx.fill();
  ctx.fillStyle = C.cream;
  ctx.fillRect(x0 + 1, -28, CAR - 8, 1.6);
  ctx.fillRect(x0 + 1, -50.5, CAR - 8, 1);
  for (let i = 0; i < 7; i++) {
    const x = x0 + 8 + i * 19;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, -47, 14, 16, 2);
    ctx.clip();
    ctx.fillStyle = css(mix(shade(hex("#6f8d88"), L), WARM, lamps));
    ctx.fillRect(x, -47, 14, 16);
    const who = hash(n * 7 + i, 30);
    if (who < 0.55) {
      // Someone on their way
      ctx.fillStyle = css(mix(hex("#7a4a33"), hex("#3e2a2a"), hash(n * 7 + i, 31)));
      const px = x + 4.5 + who * 9;
      dot(px, -37.5, 2.7);
      ctx.beginPath();
      ctx.ellipse(px, -29.5, 4.6, 5.6, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  // Light from the windows on the ground beside the line
  ctx.save();
  ctx.scale(1, 0.16);
  glow(x0 + CAR / 2, 60, 92, WARM, 0.34 * (1 - L.day) * (1 - L.dim * 0.7));
  ctx.restore();
}

function drawEngine(turn, C, L) {
  // Tender
  ctx.fillStyle = C.iron;
  ctx.fillRect(-190, -14, 190, 3.5);
  for (const x of [-176, -158, -140]) wheel(x, 7, turn, 5, C.iron, C.steel);
  ctx.fillStyle = C.green;
  ctx.beginPath();
  ctx.roundRect(-188, -40, 58, 27, 2);
  ctx.fill();
  ctx.fillStyle = C.cream;
  ctx.fillRect(-184, -36, 50, 1);
  ctx.fillRect(-184, -18, 50, 1);
  ctx.fillStyle = C.iron;
  ctx.beginPath();
  ctx.moveTo(-186, -40);
  ctx.quadraticCurveTo(-172, -50, -160, -46);
  ctx.quadraticCurveTo(-146, -51, -132, -40);
  ctx.fill();

  // Boiler, smokebox, chimney, dome
  ctx.fillStyle = C.green;
  ctx.fillRect(-98, -47, 70, 27);
  ctx.fillStyle = css(mix(C.greenRaw, CREAM, 0.16));
  ctx.fillRect(-98, -44, 70, 3);
  ctx.fillStyle = C.brass;
  for (const x of [-78, -56, -34]) ctx.fillRect(x, -47, 1.6, 27);
  ctx.fillStyle = C.iron;
  ctx.beginPath();
  ctx.roundRect(-30, -48.5, 21, 30, [2, 5, 5, 2]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -47);
  ctx.lineTo(-25.5, -64);
  ctx.lineTo(-28, -68);
  ctx.lineTo(-11, -68);
  ctx.lineTo(-13.5, -64);
  ctx.lineTo(-15, -47);
  ctx.fill();
  ctx.fillStyle = C.brass;
  ctx.fillRect(-28.5, -69, 18, 2);
  ctx.beginPath();
  ctx.moveTo(-70, -46);
  ctx.quadraticCurveTo(-69, -59, -62, -59);
  ctx.quadraticCurveTo(-55, -59, -54, -46);
  ctx.fill();

  // Cab
  ctx.fillStyle = C.green;
  ctx.fillRect(-126, -58, 30, 44);
  ctx.fillStyle = css(mix(shade(hex("#6f8d88"), L), WARM, 1 - L.day * 0.8));
  ctx.beginPath();
  ctx.roundRect(-120, -52, 17, 15, 2);
  ctx.fill();
  ctx.fillStyle = css(hex("#3e2a2a")); // the driver
  dot(-110, -43.5, 2.8);
  ctx.fillRect(-114, -47.4, 7.4, 1.8);
  ctx.fillRect(-113.6, -41, 7, 4);
  ctx.fillStyle = C.roof;
  ctx.beginPath();
  ctx.moveTo(-131, -57);
  ctx.quadraticCurveTo(-111, -67, -91, -57);
  ctx.fill();

  // Running board, buffer beam, cylinder
  ctx.fillStyle = C.redPlain;
  ctx.fillRect(-126, -21, 122, 2.6);
  ctx.fillRect(-7, -22, 4, 12);
  ctx.fillStyle = C.iron;
  ctx.fillRect(-3, -18, 3.5, 4);
  ctx.beginPath();
  ctx.roundRect(-33, -18, 19, 9, 2);
  ctx.fill();

  // Wheels and the rod that joins them
  wheel(-13, 6.5, turn, 5, C.iron, C.steel);
  for (const x of [-104, -78, -52]) wheel(x, 11.5, turn, 8, C.iron, C.redPlain);
  const a = turn / 11.5;
  const rx = Math.cos(a) * 6;
  const ry = -11.5 + Math.sin(a) * 6;
  ctx.strokeStyle = C.steel;
  ctx.lineCap = "round";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-104 + rx, ry);
  ctx.lineTo(-52 + rx, ry);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-52 + rx, ry);
  ctx.lineTo(-24, -13.5);
  ctx.stroke();

  // Headlamp
  ctx.fillStyle = C.brass;
  ctx.fillRect(-9, -40, 5, 7);
  const lamp = 1 - L.day;
  if (lamp > 0) {
    const beam = ctx.createLinearGradient(-4, 0, 250, 0);
    beam.addColorStop(0, css(WARM, 0.34 * lamp));
    beam.addColorStop(1, css(WARM, 0));
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-4, -38.5);
    ctx.lineTo(250, -64);
    ctx.lineTo(250, 4);
    ctx.lineTo(-4, -34.5);
    ctx.fill();
    glow(-3, -36.5, 26, WARM, 0.85 * lamp);
  }
  ctx.fillStyle = css(mix(WARM, [255, 255, 255], 0.5));
  dot(-4, -36.5, 2.4);
}

/** Steam trails behind when the train moves, and rises straight up when it waits. */
function drawSteam(x, y, speed, now, L) {
  const life = 4.6;
  const count = 22;
  const colour = mix(mix(CREAM, L.mid, 0.45), [255, 255, 255], L.day * 0.6);
  for (let i = 0; i < count; i++) {
    const age = (now + (i / count) * life) % life;
    const k = age / life;
    const born = Math.floor((now + (i / count) * life) / life) * count + i;
    ctx.fillStyle = css(colour, 0.24 * (1 - k) ** 1.4 * smooth(0, 0.05, k));
    dot(
      x - age * speed * 0.72 + (hash(born, 40) - 0.5) * 16 * k * u + Math.sin(age * 1.4 + i) * 3 * u * k,
      y - (1 - (1 - k) ** 1.7) * 66 * u * (1 - 0.35 * clamp(speed / 160)),
      (4 + 19 * k ** 0.7) * u,
    );
  }
}

function drawTrain(x, turn, speed, now, L) {
  if (x - 700 * u > W) return;
  const green = shade(hex("#1f5a50"), L);
  const C = {
    iron: css(shade(hex("#16262b"), L)),
    steel: css(shade(hex("#9fb0ab"), L)),
    red: css(shade(hex("#a03a30"), L)),
    redPlain: css(shade(hex("#b8432f"), L)),
    green: css(green),
    greenRaw: green,
    roof: css(shade(hex("#2a3f43"), L)),
    cream: css(shade(hex("#ecd6a8"), L)),
    brass: css(shade(hex("#d9a54c"), L)),
  };
  drawSteam(x - 19.5 * u, rail - 71 * u, speed, now, L);
  ctx.save();
  ctx.translate(x, rail);
  ctx.scale(u, u);
  for (let n = 0; n < 3; n++) drawCarriage(-190 - (n + 1) * CAR, n, turn, C, L);
  drawEngine(turn, C, L);
  ctx.restore();
}

/* ── One picture ── */
let t = 0; // where we are on the journey, 0..1
let lastRoll = null;
let speed = 0; // px per second, smoothed: the train really does stop when you do

function draw(t, now, dt) {
  friendAt = null;
  const L = lightAt(t);
  const X = progress(t) * line;
  const away = clamp((t - LEAVES) / (0.985 - LEAVES)) ** 2.1 * (W + 720 * u);
  const roll = X + away;
  if (dt > 0) {
    const v = lastRoll === null ? 0 : (roll - lastRoll) / dt;
    speed += (clamp(v, -400, 400) - speed) * (1 - Math.exp(-dt * 2.5));
  }
  lastRoll = roll;

  drawSky(t, now, L);
  drawFireworks(t, now);
  drawKites(t, now, L);
  drawSleigh(t, now);
  drawLand(X, L, t);
  drawTrack(X, L);
  drawRiver(X, now, L);
  drawHalt(X, L);

  const middle = W > H * 0.95 ? W * 0.5 : W * 0.5;
  drawStation(middle - X, NEW_YEAR - 1, NEW_YEAR - 1, 0, 18 + t * 10, now, L);
  // Its clock reaches twelve at MIDNIGHT, then runs on to morning.
  const hours = t < MIDNIGHT ? 24 - (MIDNIGHT - t) * 2.2 : 24 + smooth(0.89, 1, t) * 6.75;
  const flip = smooth(MIDNIGHT, MIDNIGHT + 0.014, t);
  drawStation(middle + line - X, NEW_YEAR - 1, NEW_YEAR, flip, hours, now, L);

  drawTrain(nose + away, roll / u, Math.max(0, speed), now, L);
  drawWeather(t, now, L);
  wheelSound?.(Math.abs(speed));
}

/* ── Time ── */
const NIGHT_INK = "#f7ead2";
const DAY_INK = "#12303a";
let last = 0;
let ticking = false;

const distance = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
const target = () => clamp(window.scrollY / distance());

function updateText() {
  document.documentElement.style.setProperty("--ink", t > 0.94 ? DAY_INK : NIGHT_INK);
  for (const s of sections) {
    const o = smooth(s.from - 0.01, s.from, t) * (1 - smooth(s.to, s.to + 0.01, t));
    s.el.style.opacity = o;
    s.el.style.transform = calm.matches ? "" : `translateY(${(1 - o) * (t < s.from ? 10 : -10)}px)`;
    s.el.classList.toggle("on", o > 0.5);
    for (const link of s.links) link.inert = o <= 0.5; // not reachable while invisible
  }
  updateLeave();
  labelRun();
}

function frame(ms) {
  const now = ms / 1000;
  const dt = Math.min(0.05, now - (last || now));
  last = now;
  const goal = target();
  if (calm.matches) {
    // Reduced motion: only what the visitor's own scrolling changes.
    t = goal;
    draw(t, 0, 0);
    updateText();
    ticking = false;
    return;
  }
  run(dt);
  t += (goal - t) * (1 - Math.exp(-dt * 4)); // ease towards the scroll position
  if (Math.abs(goal - t) < 0.00005) t = goal;
  draw(t, now, dt);
  updateText();
  requestAnimationFrame(frame);
}
function wake() {
  if (ticking) return;
  ticking = true;
  last = 0;
  requestAnimationFrame(frame);
}

/* ── "Let the train run": the page scrolls itself ── */
const JOURNEY = 95; // seconds, end to end
const runButton = document.getElementById("run");
let running = false;
let position = 0;

function labelRun() {
  const text = running ? "Pause the train" : t > 0.985 ? "Ride again" : "Let the train run";
  if (runButton.textContent !== text) runButton.textContent = text;
}
function setRunning(on) {
  running = on;
  labelRun();
  if (!on) return;
  if (target() > 0.995) window.scrollTo(0, 0);
  position = window.scrollY;
}
function run(dt) {
  if (!running) return;
  position = Math.min(distance(), position + (distance() / JOURNEY) * dt);
  window.scrollTo(0, position);
  if (position >= distance()) setRunning(false);
}
runButton.addEventListener("click", () => setRunning(!running));
for (const type of ["wheel", "touchmove"]) {
  window.addEventListener(type, () => running && setRunning(false), { passive: true });
}
window.addEventListener("keydown", (e) => {
  if (running && /^(Arrow|Page|Home|End)/.test(e.key)) setRunning(false);
});

/* ── Lost property: type something, leave it on the train. It never leaves this page. ── */
const leave = document.getElementById("leave");
const thing = document.getElementById("thing");
const left = document.getElementById("left");
let resume = false; // carry on by itself afterwards, if it was running before

/** The train waits while someone is writing. */
function waitForWords() {
  if (!running) return;
  resume = true;
  setRunning(false);
}
thing.addEventListener("focus", waitForWords);
thing.addEventListener("input", waitForWords);
leave.addEventListener("submit", (e) => {
  e.preventDefault();
  const words = thing.value.trim();
  if (!words) return thing.focus();
  const going = document.createElement("span");
  going.className = "going";
  going.setAttribute("aria-hidden", "true");
  going.textContent = words;
  going.addEventListener("animationend", () => going.remove());
  leave.parentElement.append(going);
  thing.value = "";
  thing.blur();
  leave.hidden = true;
  left.textContent = "It stays on this train. You don’t have to.";
  setTimeout(() => {
    if (resume && !running && t < MIDNIGHT) setRunning(true);
    resume = false;
  }, 3500);
});
/** The form can only be reached while it is on screen, and starts afresh on a new ride. */
function updateLeave() {
  leave.inert = !leave.parentElement.classList.contains("on");
  if (t < 0.5 && leave.hidden) {
    leave.hidden = false;
    left.textContent = "";
  }
}

/* ── Music: "Auld Lang Syne" (traditional) as a slow music box ── */
const PITCH = { C4: 261.63, D4: 293.66, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33 };
const MELODY = `C4 1,F4 1.5,F4 .5,F4 1,A4 1,G4 1.5,F4 .5,G4 1,A4 1,F4 1.5,F4 .5,A4 1,C5 1,D5 3,
D5 1,C5 1.5,A4 .5,A4 1,F4 1,G4 1.5,F4 .5,G4 1,A4 1,F4 1.5,D4 .5,D4 1,C4 1,F4 3,
D5 1,C5 1.5,A4 .5,A4 1,F4 1,G4 1.5,F4 .5,G4 1,D5 1,C5 1.5,A4 .5,A4 1,C5 1,D5 3,
D5 1,C5 1.5,A4 .5,A4 1,F4 1,G4 1.5,F4 .5,G4 1,A4 1,F4 1.5,D4 .5,D4 1,C4 1,F4 3`
  .split(",")
  .map((n) => n.trim().split(" "));
const CHORDS = "F C F B F C B F F C F B F C B F".split(" "); // one per bar, after the upbeat
const TRIADS = { F: [87.31, 174.61, 220], C: [130.81, 196, 329.63], B: [116.54, 174.61, 293.66] };
const BEAT = 0.7;
const SONG_BEATS = MELODY.reduce((n, [, beats]) => n + Number(beats), 0) + 5; // then a breath

let wheelSound = null; // set while music plays: the wheels are heard only when the train moves

function playMusic() {
  const audio = new (window.AudioContext || window.webkitAudioContext)();
  void audio.resume();
  const out = audio.createGain();
  out.gain.setValueAtTime(0.0001, audio.currentTime);
  out.gain.exponentialRampToValueAtTime(0.5, audio.currentTime + 1.5);
  out.connect(audio.destination);

  const noise = (seconds, decay) => {
    const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** decay;
    return buffer;
  };
  const room = audio.createConvolver();
  room.buffer = noise(2.2, 3);
  const wet = audio.createGain();
  wet.gain.value = 0.3;
  room.connect(wet).connect(out);

  const wheels = audio.createGain();
  wheels.gain.value = 0;
  const muffle = audio.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 420;
  wheels.connect(muffle).connect(out);
  const clack = noise(0.12, 4);
  wheelSound = (v) => wheels.gain.setTargetAtTime(clamp(v / 150) * 0.16, audio.currentTime, 0.4);

  const tone = (freq, at, level, ring) => {
    for (const [ratio, part] of [[1, 1], [3, 0.09]]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = freq * ratio;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level * part, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + ring / ratio);
      o.connect(g);
      g.connect(out);
      g.connect(room);
      o.start(at);
      o.stop(at + ring);
    }
  };
  const verse = (start) => {
    let at = start;
    for (const [name, beats] of MELODY) {
      tone(PITCH[name] * 2, at, 0.2, 2.4);
      at += Number(beats) * BEAT;
    }
    CHORDS.forEach((chord, bar) => {
      const [root, fifth, third] = TRIADS[chord];
      [root, fifth, third, fifth].forEach((freq, i) => tone(freq, start + (1 + bar * 4 + i) * BEAT, i ? 0.07 : 0.11, 2.4));
    });
    for (let beat = 0; beat < SONG_BEATS; beat += 2) {
      for (const [offset, level] of [[0, 1], [0.22, 0.7]]) {
        const hit = audio.createBufferSource();
        const g = audio.createGain();
        hit.buffer = clack;
        g.gain.value = level;
        hit.connect(g).connect(wheels);
        hit.start(start + beat * BEAT + offset);
      }
    }
  };
  let next = audio.currentTime + 0.6;
  const schedule = () => {
    if (audio.currentTime < next - 3) return;
    verse(next);
    next += SONG_BEATS * BEAT;
  };
  schedule();
  const timer = setInterval(schedule, 1000);
  const onVisibility = () => (document.hidden ? audio.suspend() : audio.resume());
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    wheelSound = null;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    out.gain.cancelScheduledValues(audio.currentTime);
    out.gain.setTargetAtTime(0, audio.currentTime, 0.4);
    setTimeout(() => audio.close(), 2000);
  };
}

const musicButton = document.getElementById("music");
let stopMusic = null;
musicButton.addEventListener("click", () => {
  if (stopMusic) {
    stopMusic();
    stopMusic = null;
  } else {
    stopMusic = playMusic();
  }
  musicButton.textContent = stopMusic ? "Stop the music" : "Play music";
});

/* ── Letters: "Send this to someone", and what the sender left ── */
const send = document.getElementById("send");
const gift = document.getElementById("gift");
for (const button of document.querySelectorAll(".open-send")) {
  button.addEventListener("click", () => {
    setRunning(false);
    send.showModal();
    to.focus();
  });
}
for (const letter of [send, gift]) {
  letter.addEventListener("click", (e) => {
    // The padding belongs to the dialog too, so check that the click was really outside it.
    const box = letter.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === letter && !inside) letter.close();
  });
}

document.querySelector(".open-gift").addEventListener("click", openGift);
function openGift() {
  setRunning(false);
  if (!gift.open) gift.showModal();
}

/* The ticket: punch it, and the train leaves. */
const ticket = document.getElementById("ticket");
ticket.addEventListener("click", () => {
  ticket.classList.add("punched");
  if (calm.matches) document.getElementById("hint").textContent = "Punched. Now scroll slowly.";
  else setTimeout(() => t < 0.05 && !document.querySelector("dialog[open]") && setRunning(true), 900);
});

/* The names travel in the link after "#", which browsers never send to the server. */
const to = document.getElementById("to");
const from = document.getElementById("from");
const message = document.getElementById("message");
const preview = document.getElementById("preview");
const sendStatus = document.getElementById("sendstatus");
const shareButton = document.getElementById("share");

/** Names only: letters of any script, spaces and simple punctuation. */
const cut = (s, max) => [...s].slice(0, max).join("").trim();
/** "example.com" becomes "example. com": nothing shown here can pass for a web address. */
const noAddress = (s) => s.replace(/\b(?:https?:|www\.)\S*/giu, "").replace(/\.(?=[\p{L}\p{N}])/gu, ". ");
const cleanName = (s) => cut(noAddress((s ?? "").replace(/[^\p{L}\p{M}\u200c\u200d .'’&-]/gu, "")), 30);
/** A message is plain text on one line, without invisible control characters. */
const cleanMessage = (s) => cut(noAddress((s ?? "").replace(/(?![\u200c\u200d])\p{C}/gu, " ")), 100);
const greeting = (a, b) => `For ${a}${b ? `, from ${b}` : ""}`;

/* With names in the link, some lines become about them: see data-sent in index.html. */
const personal = [...document.querySelectorAll("[data-sent]")].map((el) => ({ el, own: el.innerHTML }));
/** Writes a line with the names in it; the guest's own name is underlined. Text only, never HTML. */
function fill(el, line, a, b) {
  el.replaceChildren(
    ...line.split(/(\{to\}|\{from\})/).map((part) => {
      if (part !== "{to}") return part === "{from}" ? b : part;
      const name = document.createElement("span");
      name.className = "guest-name";
      name.textContent = a;
      return name;
    }),
  );
}
function greet() {
  const link = new URLSearchParams(window.location.hash.slice(1));
  const a = cleanName(link.get("to"));
  const b = cleanName(link.get("from"));
  guest = a || null;
  document.documentElement.classList.toggle("guest", !!guest);
  for (const el of document.querySelectorAll(".sent")) el.hidden = !guest;
  for (const { el, own } of personal) {
    if (guest) {
      fill(el, el.dataset.sent, a, b || "Someone");
    } else {
      el.innerHTML = own;
    }
  }
  document.getElementById("gift-message").textContent = cleanMessage(link.get("note")) || "No words, only a lantern to see you in. Welcome to the new year.";
  ticket.classList.remove("punched");
  if (calm.matches) wake();
}
function linkFor() {
  const names = new URLSearchParams({ to: cleanName(to.value) });
  if (cleanName(from.value)) names.set("from", cleanName(from.value));
  if (cleanMessage(message.value)) names.set("note", cleanMessage(message.value));
  return `${window.location.origin}${window.location.pathname}#${names}`;
}
function updatePreview() {
  const a = cleanName(to.value);
  to.setCustomValidity(to.value && !a ? "Please use letters for the name." : "");
  const words = cleanMessage(message.value);
  preview.textContent = a ? `It will say: “${greeting(a, cleanName(from.value))}”${words ? ` and “${words}”` : ""}` : "";
  sendStatus.textContent = "";
}
to.addEventListener("input", updatePreview);
from.addEventListener("input", updatePreview);
message.addEventListener("input", updatePreview);
document.getElementById("names").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!cleanName(to.value)) return;
  const link = linkFor();
  try {
    await navigator.clipboard.writeText(link);
    sendStatus.textContent = "Link copied. Paste it into a message.";
  } catch {
    sendStatus.textContent = link; // copying is blocked: show it, to copy by hand
  }
});
shareButton.hidden = !navigator.share;
shareButton.addEventListener("click", async () => {
  if (!document.getElementById("names").reportValidity() || !cleanName(to.value)) return;
  try {
    await navigator.share({ title: "The last train of the year", text: `A train ride for you, ${cleanName(to.value)}`, url: linkFor() });
  } catch {
    // closed without sharing
  }
});
window.addEventListener("hashchange", greet);
greet();

/* ── Start ── */
const onFriend = (e) => friendAt && Math.hypot(e.clientX - friendAt.x, e.clientY - friendAt.y) < friendAt.r;
canvas.addEventListener("pointermove", (e) => {
  canvas.style.cursor = onFriend(e) ? "pointer" : "";
});
canvas.addEventListener("click", (e) => onFriend(e) && openGift());
let builtW = 0;
function start() {
  build();
  builtW = W;
  t = target();
  lastRoll = null;
  wake();
}
window.addEventListener("resize", () => {
  // Phones resize as the address bar hides; a small height change isn't worth a jump.
  // The same goes for the on-screen keyboard.
  if (window.innerWidth === builtW && (document.activeElement === thing || Math.abs(window.innerHeight - H) < 120)) return;
  start();
});
window.addEventListener("scroll", () => calm.matches && wake(), { passive: true });
calm.addEventListener("change", () => {
  setRunning(false);
  runButton.hidden = calm.matches;
  wake();
});
runButton.hidden = calm.matches;
document.fonts?.ready.then(() => calm.matches && wake()); // redraw the sign in its own font
start();
