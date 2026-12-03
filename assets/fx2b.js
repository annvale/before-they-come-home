
(function (root) {
'use strict';
const ss = (a, b, x) => { x = (x - a) / (b - a); return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const hash2 = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); };
const tile = (cells, seed) => {
  const t = new Float32Array(65536), k = 256 / cells, h = (i, j) => hash2((i % cells) + seed, (j % cells) + seed * 1.7);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const X = x / k, Y = y / k, i = X | 0, j = Y | 0, f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); t[y * 256 + x] = lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); }
  return t;
};
const TA = tile(11, 3.1), TB = tile(27, 8.4), TC = tile(64, 5.2);
const at = (T, x, y) => T[((y | 0) & 255) * 256 + ((x | 0) & 255)];
const mix = (b, o, r, g, bl, a) => { if (a <= 0) return; const A0 = b[o + 3] / 255, A = a + A0 * (1 - a), k = A0 * (1 - a) / A, q = a / A; b[o] = r * q + b[o] * k; b[o + 1] = g * q + b[o + 1] * k; b[o + 2] = bl * q + b[o + 2] * k; b[o + 3] = A * 255; };
const spot = (b, w, h, x, y, rx, ry, r, g, bl, a) => {
  const x0 = Math.max(0, Math.floor(x - rx * 1.8)), x1 = Math.min(w - 1, Math.ceil(x + rx * 1.8)), y0 = Math.max(0, Math.floor(y - ry * 1.8)), y1 = Math.min(h - 1, Math.ceil(y + ry * 1.8));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = ((i - x) / rx) ** 2 + ((j - y) / ry) ** 2; if (q < 3.2) mix(b, (j * w + i) * 4, r, g, bl, a * Math.exp(-q * 1.3)); }
};
const chip = (b, w, h, c) => {
  const R = c.s * 1.5 + 1, x0 = Math.max(0, Math.floor(c.x - R)), x1 = Math.min(w - 1, Math.ceil(c.x + R)), y0 = Math.max(0, Math.floor(c.y - R)), y1 = Math.min(h - 1, Math.ceil(c.y + R)), C = Math.cos(c.a), S = Math.sin(c.a);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const X = i - c.x, Y = j - c.y, u = X * C + Y * S, v = Y * C - X * S, q = Math.max(Math.abs(u) / c.s, Math.abs(v) / (c.s * c.k), (Math.abs(u) + Math.abs(v) * 1.2) / (c.s * 1.75)), a = cl((1 - q) * c.s + 0.5) * c.o;
    if (a > 0) { const l = 1 + cl(-(X + Y) / c.s * 0.35, -0.3, 0.35); mix(b, (j * w + i) * 4, c.c[0] * l, c.c[1] * l, c.c[2] * l, a); }
  }
};
const STEP = [[0, 0.30], [0.17, 0.45], [0.52, 0.64], [0.94, 0.82], [1.55, 1]], K = 920 / 600, WX = u => u * K - 286, WY = v => v * K - 196;
const AX = [[262, 226], [276, 272], [292, 318], [304, 360], [317, 402]].map(([x, y]) => [WX(x), WY(y)]);
const along = k => { const p = cl(k) * 4, i = Math.min(3, p | 0), f = p - i; return [lerp(AX[i][0], AX[i + 1][0], f), lerp(AX[i][1], AX[i + 1][1], f)]; };
const STONE = [98, 118, 156], MUD = [84, 99, 130];
class Wall {
  constructor(w, h, m) {
    this.w = w; this.h = h; this.m = m; const n = w * h, C = [], M = [], H = []; this.base = new Uint8ClampedArray(n * 4); this.pass = new Float32Array(256);
    for (let i = 0; i < n; i++) { const o = i * 4; if (m.crack[o + 3] > 2) C.push(i); if (m.morA[o + 1] > 1 || m.morB[o + 2] > 3) M.push(i); if (m.hole[o + 3] > 2) H.push(i); }
    this.C = Int32Array.from(C); this.M = Int32Array.from(M); this.H = Int32Array.from(H); this.reset();
  }
  reset() { Object.assign(this, { clock: 0, st: 'idle', rev: 0, revT: 0, mud: 0, done: 0, chips: [], shards: [], specks: [], rain: [], emit: 0, next: 0.5, key: '', live: false, fast: true, moved: true }); this.pass.fill(-1); this.base.fill(0); }
  still(broken) { this.reset(); if (broken) { this.st = 'broken'; this.live = true; this.fast = false; } }
  drop(x, y, n, c = STONE, pow = 1) { for (let i = 0; i < n; i++) { const l = rnd(0.5, 1.1); this.chips.push({ x: x + rnd(-7, 7), y: y + rnd(-9, 9), vx: rnd(-46, 46) * pow, vy: rnd(-70, 20) * pow, a: rnd(0, 6.3), w: rnd(-9, 9), s: rnd(1.5, 4.6) * (pow > 1 ? 1.3 : 1), k: rnd(0.55, 0.95), o: 0.96, c: c.map(v => v * l) }); } }
  dust(x, y, n, sp = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(6, 74) * sp; this.specks.push({ x: x + rnd(-9, 9), y: y + rnd(-14, 14), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12, r: rnd(0.6, 1.5), l: 0, t: rnd(0.7, 1.7), o: rnd(0.25, 0.7) }); } }
  step(dt, { state, hold = 0, how = '', left = 1 }) {
    if (!this.live && state !== 'open' && state !== 'broken') return; this.live = true; this.clock += dt; this.moved = true;
    if (state === 'broken' && this.st !== 'broken') this.burst(); this.st = state;
    if (state === 'open' || (state === 'sealed' && this.rev < 1)) {
      this.revT += dt; const was = this.rev; let r = 0; for (let i = 0; i < STEP.length; i++) { const [t, v] = STEP[i], p = i ? STEP[i - 1][1] : 0; r += (v - p) * ss(0, 0.075, this.revT - t); } this.rev = r;
      for (const [t, v] of STEP) if (this.revT >= t + 0.05 && this.revT - dt < t + 0.05) { const [x, y] = along(v); this.drop(x, y, 3); this.dust(x, y, 9); } if (r > was) this.key = '';
    }
    if (state === 'open' || (state === 'sealed' && how === 'hand')) {
      const p = hold * 7, f = p - Math.floor(p), k = state === 'sealed' ? 1 : (Math.floor(p) + ss(0.08, 0.72, f)) / 7;
      if (k > this.mud) { if ((k * 7 | 0) > (this.mud * 7 | 0)) { const [x, y] = along(k); this.drop(x, y + 8, 2, MUD, 0.6); } this.mud = k; for (let i = 0; i < 256; i++) if (this.pass[i] < 0 && i / 255 * this.m.TM - 12 < this.m.T * k + 9) this.pass[i] = this.clock; }
    }
    if (state === 'open' && (this.next -= dt) <= 0) {
      this.next = rnd(0.16, 0.42) * (0.45 + 0.75 * left); const k = rnd(this.mud, 1) * this.rev; if (k >= this.mud) { const [x, y] = along(k); this.drop(x, y, 1 + (Math.random() < 0.35)); if (Math.random() < 0.5) this.dust(x, y, 3, 0.5); }
    }
    for (const c of this.chips) { c.vy += 880 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt; if (c.y > this.h - 60) c.o -= dt * 7; } this.chips = this.chips.filter(c => c.o > 0);
    for (const s of this.shards) { if ((s.wait -= dt) > 0) continue; s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt; if (s.y > this.h - 70) s.o -= dt * 7; } this.shards = this.shards.filter(s => s.o > 0);
    for (const p of this.specks) { p.l += dt; const d = 1 - 2.2 * dt; p.vx = p.vx * d + (noise2(p.y * 0.03, this.clock * 2) - 0.6) * 60 * dt; p.vy = p.vy * d + 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.specks = this.specks.filter(p => p.l < p.t);
    if (state === 'broken') {
      const g = 0.25 + 1.1 * noise2(this.clock * 1.9, 4.2) * (0.6 + 0.5 * noise2(this.clock * 8, 1)); this.emit += dt * (this.fast ? 420 : 170) * g;
      while (this.emit > 1) { this.emit--; const s = rnd(0.35, 1.1), k = rnd(0.28, 0.72), [x, y] = along(k); this.rain.push({ x: x - rnd(0, 12), y: y + rnd(-12, 12), vx: -(70 + 250 * s * g), vy: rnd(10, 60), l: 0, t: rnd(0.26, 0.58), r: rnd(0.65, 1.1), a: rnd(0.35, 0.9) }); }
    }
    for (const p of this.rain) { p.l += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.rain = this.rain.filter(p => p.l < p.t && p.x > 2);
  }
  burst() {
    const { w, h, m, H, M, base } = this; this.drawBase(); const own = new Int8Array(w * h).fill(-1), seeds = [];
    const put = (x, y, v) => seeds.push([x, y, v]); for (const [u, v] of [[277, 291], [291, 294], [282, 309], [299, 331], [303, 350]]) put(WX(u + rnd(-3, 3)), WY(v + rnd(-3, 3)), 1);
    const nMud = Math.round(this.mud * 9); for (let i = 0; i < nMud; i++) for (const d of [-1, 1]) { const [x, y] = along((i + 0.5) / 9 * this.mud / (nMud / 9)); put(x + d * rnd(9, 21), y + rnd(-9, 9), 0.6); }
    const take = i => { if (own[i] >= 0) return; const x = i % w, y = i / w | 0; let b = 1e9, k = 0; for (let j = 0; j < seeds.length; j++) { const d = (x - seeds[j][0]) ** 2 * 1.15 + (y - seeds[j][1]) ** 2 + (noise2(x * 0.07, y * 0.07) - 0.5) * 420; if (d < b) { b = d; k = j; } } own[i] = k; };
    for (const i of H) { const X = i % w, Y = i / w | 0; if (m.hole[i * 4 + 3] > 190 && m.hole[i * 4] < 40 && m.wallMap[i * 4 + 1] < 90 && Math.min(Math.hypot((X - WX(283)) / (17 * K), (Y - WY(300)) / (23 * K)), Math.hypot((X - WX(301)) / (13 * K), (Y - WY(345)) / (17 * K))) < 1) take(i); } if (this.mud > 0) for (const i of M) if (base[i * 4 + 3] > 190 && m.morA[i * 4 + 1] > 128 && m.morA[i * 4 + 2] / 255 * m.TM - 12 < m.T * this.mud + 6) take(i);
    const bx = seeds.map(() => [1e9, 1e9, -1, -1]); for (let i = 0; i < own.length; i++) if (own[i] >= 0) { const b = bx[own[i]], x = i % w, y = i / w | 0; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
    bx.forEach(([x0, y0, x1, y1], j) => {
      if (x1 < 0) return; const W = x1 - x0 + 1, Q = y1 - y0 + 1, px = new Uint8ClampedArray(W * Q * 4);
      for (let y = 0; y < Q; y++) for (let x = 0; x < W; x++) { const i = (y + y0) * w + x + x0, o = i * 4, p = (y * W + x) * 4, a = base[o + 3] / 255; if (own[i] !== j) continue; for (let c = 0; c < 3; c++) px[p + c] = m.stone[o + c] * (1 - a) + base[o + c] * a; px[p + 3] = 255; }
      { const on = (x, y) => x >= 0 && y >= 0 && x < W && y < Q && px[(y * W + x) * 4 + 3] > 0, sh = new Float32Array(W * Q); for (let y = 0; y < Q; y++) for (let x = 0; x < W; x++) if (on(x, y)) sh[y * W + x] = !on(x + 3, y + 3) ? 0.46 : !on(x + 5, y + 5) ? 0.7 : !on(x - 2, y - 2) ? 1.28 : 1; for (let i = 0; i < sh.length; i++) if (sh[i]) for (let c = 0; c < 3; c++) px[i * 4 + c] *= sh[i]; }
      let cnt = 0; for (let p = 3; p < px.length; p += 4) if (px[p]) cnt++; if (cnt < 60) return; const v = seeds[j][2]; this.shards.push({ W, Q, px, x: x0 + W / 2, y: y0 + Q / 2, vx: rnd(-150, 70) * v, vy: rnd(-170, -10) * v, a: 0, w: rnd(-4.5, 4.5), o: 1, wait: v < 1 ? rnd(0, 0.2) : rnd(0, 0.06) });
    });
    for (let i = 0; i < 4; i++) { const [x, y] = along(0.3 + i * 0.13); this.drop(x, y, 7, STONE, 2.2); this.dust(x, y, 42, 2); }
    this.mud = 0; this.key = '';
  }
  drawBase() {
    const drying = this.mud > 0 && this.clock - Math.max(...this.pass) < 13, key = [this.st === 'broken' ? 1 : 0, Math.round(this.rev * 300), Math.round(this.mud * 420), drying ? this.clock * 5 | 0 : -1].join(); if (key === this.key) return false; this.key = key;
    const { base, m, C, M, H, mud } = this; base.fill(0);
    if (this.st === 'broken') { for (let j = 0; j < H.length; j++) { const o = H[j] * 4; base[o] = m.hole[o]; base[o + 1] = m.hole[o + 1]; base[o + 2] = m.hole[o + 2]; base[o + 3] = m.hole[o + 3]; } return true; }
    for (let j = 0; j < C.length; j++) { const o = C[j] * 4, a = m.crack[o + 3] * ss(0, 0.022, this.rev * 1.02 - m.wallMap[o] / 255); if (a > 1) { base[o] = m.crack[o]; base[o + 1] = m.crack[o + 1]; base[o + 2] = m.crack[o + 2]; base[o + 3] = a; } }
    if (mud > 0) for (let j = 0; j < M.length; j++) {
      const i = M[j], o = i * 4, t = m.morA[o + 2] / 255 * m.TM - 12, s = m.morB[o] / 2 - 64, n3 = (m.morB[o + 1] - 128) / 36, e = m.T * mud + (mud >= 1 ? 9 : 4) - t + 3.5 * n3 - (mud < 1 ? s * s * 0.010 : 0), f = ss(0, 5, e); if (f <= 0) continue;
      const sh = m.morB[o + 2] / 255 * 0.4 * f; if (sh > 0.01) mix(base, o, 8, 11, 18, sh); const a = m.morA[o + 1] / 255 * f * 0.97; if (a < 0.01) continue;
      const dry = cl((this.clock - this.pass[Math.min(255, m.morA[o + 2])]) / 12) ** 0.8, l0 = m.morA[o] / 255 * 1.7; let L = l0;
      if (mud < 1 && e < 24) { const z = (e - 7) / 6; L += 0.45 * Math.exp(-z * z) * z / 3 * 3.4; }
      const sp = cl((L - 1) / 6.5 * 8 - 0.12, 0, 0.45) * (1 - dry); mix(base, o, lerp(62, 88, dry) * L + sp * 80, lerp(75, 104, dry) * L + sp * 100, lerp(101, 137, dry) * L + sp * 130, a);
    }
    return true;
  }
  render(out) {
    const ch = this.drawBase(), { w, h } = this; if (!ch && !this.chips.length && !this.shards.length && !this.specks.length && !this.rain.length && this.clean) return false;
    out.set(this.base);
    for (const p of this.rain) { const f = 1 - p.l / p.t, v = Math.hypot(p.vx, p.vy), n = 3 + (v * 0.02 | 0); for (let i = 0; i < n; i++) { const k = i / n * Math.min(0.032, p.l); spot(out, w, h, p.x - p.vx * k, p.y - p.vy * k, p.r, p.r, 172, 198, 228, p.a * f * 0.62); } }
    for (const p of this.specks) spot(out, w, h, p.x, p.y, p.r, p.r, 138, 150, 174, p.o * (1 - p.l / p.t));
    for (const s of this.shards) {
      const C = Math.cos(s.a), S = Math.sin(s.a), R = Math.hypot(s.W, s.Q) / 2 + 1, x0 = Math.max(0, Math.floor(s.x - R)), x1 = Math.min(w - 1, Math.ceil(s.x + R)), y0 = Math.max(0, Math.floor(s.y - R)), y1 = Math.min(h - 1, Math.ceil(s.y + R));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const X = i - s.x, Y = j - s.y, u = X * C + Y * S + s.W / 2, v = Y * C - X * S + s.Q / 2; if (u < 0 || v < 0 || u >= s.W || v >= s.Q) continue; const ui = u | 0, vi = v | 0, p = (vi * s.W + ui) * 4; if (!s.px[p + 3]) continue; const q = (X, Y) => X >= 0 && Y >= 0 && X < s.W && Y < s.Q && s.px[(Y * s.W + X) * 4 + 3] ? 0.25 : 0; mix(out, (j * w + i) * 4, s.px[p], s.px[p + 1], s.px[p + 2], s.o * (0.25 + 0.75 * (q(ui - 1, vi) + q(ui + 1, vi) + q(ui, vi - 1) + q(ui, vi + 1)))); }
    }
    for (const c of this.chips) chip(out, w, h, c);
    this.clean = !this.chips.length && !this.shards.length && !this.specks.length && !this.rain.length; return true;
  }
}
class Surge {
  constructor(w, h, m) {
    this.w = w; this.h = h; this.m = m; const R = [], V = [], n = w * h; this.ord = new Float32Array(n); this.fing = new Float32Array(w);
    for (let i = 0; i < n; i++) { const o = i * 4, x = i % w, y = i / w | 0; if (m.wetMap[o] > 2) { V.push(i); const X = x * 0.82 + y * 0.31, Y = y * 0.74 - x * 0.42; this.ord[i] = 0.34 * y / h + 0.36 * noise2(X / 46, Y / 60) + 0.20 * noise2(X / 19 + 7, Y / 25) + 0.10 * noise2(X / 7, Y / 9 + 3); } if (y > 12 && y < h - 12 && (m.rope[o + 3] > 2 || m.ropeMap[o + 1] > 3 || m.rope[(i - 9 * w) * 4 + 3] > 2 || m.rope[(i + 9 * w) * 4 + 3] > 2)) R.push(i); }
    for (let x = 0; x < w; x++) this.fing[x] = (noise2(x / 24, 3) - 0.5) * 46 + (noise2(x / 8, 9) - 0.5) * 12; for (let k = 0; k < 17; k++) { const c = hash2(k, 5) * w, r = 2 + hash2(k, 8) * 3.6, L = 40 + hash2(k, 11) * 190; for (let x = Math.max(0, Math.ceil(c - r)); x < Math.min(w, c + r); x++) this.fing[x] = Math.max(this.fing[x], L * Math.sqrt(1 - ((x - c) / r) ** 2) ** 0.35); } this.R = Int32Array.from(R); this.V = Int32Array.from(V); this.reset();
  }
  reset() { Object.assign(this, { clock: 0, on: false, wait: 0, wrap: 0, set: 0, hitT: -1, jerk: -1, lag: 0, drops: [], live: false, last: -1, idle: false }); }
  tie() { if (this.on) return; this.on = true; this.live = true; this.wait = 0.34; }
  hit(roped) {
    this.live = true; this.hitT = 0; if (!roped) return; this.wait = 0; this.wrap = Math.max(this.wrap, 0.999); this.lag = 0.14;
  }
  snap() {
    this.jerk = 0; const [x0, x1] = this.m.ropeX;
    for (let i = 0; i < 34; i++) { const y = this.m.ropeRows[i % this.m.ropeRows.length], x = rnd(x0, x1); this.drops.push({ x, y: y + rnd(-6, 6), vx: (x - (x0 + x1) / 2) * rnd(0.4, 2.2) + rnd(-40, 40), vy: rnd(-230, -40), r: rnd(0.8, 1.9), l: 0 }); }
  }
  step(dt) {
    if (!this.live || dt <= 0) return; this.clock += dt;
    if (this.on && (this.wait -= dt) <= 0) { this.wrap = Math.min(1, this.wrap + dt / 0.95); if (this.wrap >= 1) this.set += dt; }
    if (this.hitT >= 0) this.hitT += dt; if (this.jerk >= 0) this.jerk += dt; if (this.lag > 0 && (this.lag -= dt) <= 0) this.snap();
    if (this.hitT > 0.4 && this.hitT < 7 && this.on && Math.random() < dt * (5 - this.hitT * 0.6)) this.drops.push({ x: rnd(...this.m.ropeX), y: this.m.ropeRows[3] + 14, vx: 0, vy: 5, r: rnd(1, 1.8), l: 0 });
    for (const d of this.drops) { d.l += dt; d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } this.drops = this.drops.filter(d => d.y < this.h && d.l < 1.6);
  }
  get busy() { return this.drops.length > 0 || this.lag > 0 || (this.on && this.set < 0.7) || (this.jerk >= 0 && this.jerk < 1.1) || (this.hitT >= 0 && this.hitT < 8); }
  get dried() { return cl((this.hitT - 4.5) / 18); }
  render(out) {
    if (!this.live) return false; const slow = this.clock * 10 | 0; if (!this.busy && (slow === this.last || (this.idle && (this.hitT < 0 || this.hitT > 24)))) return false; this.last = slow; this.idle = !this.busy;
    const { w, h, m, R, V, hitT: T, ord, fing } = this, dp = this.dried; out.fill(0);
    if (T >= 0 && dp < 1) {
      const F = 235 + 640 * (1 - Math.exp(-T / 1.15)), run = ss(0, 0.3, T) * (1 - ss(2.5, 7.5, T)), sy = T * 120;
      const wob = this.wob || (this.wob = Float32Array.from({ length: h }, (_, y) => (noise2(y / 41, 2) - 0.5) * 11 + (noise2(y / 13, 6) - 0.5) * 3.5));
      for (let j = 0; j < V.length; j++) {
        const i = V[j], o = i * 4, x = i % w, y = i / w | 0, X = x + wob[y], xi = cl(X | 0, 0, w - 2), xf = cl(X - xi), vis = ss(0, 34, F + fing[xi] * (1 - xf) + fing[xi + 1] * xf - y); if (vis <= 0) continue; const top = ss(-40, 48, y - 62 + (m.wetMap[o + 1] - 128) / 36 * 34); if (top <= 0) continue;
        const M = m.wetMap[o] / 255 * top * vis, d = dp > 0 ? ss(-0.08, 0.13, ord[i] - dp * 1.02 + 0.08) : 1; if (d > 0) mix(out, o, 4, 9, 16, 0.46 * M * d);
        if (run > 0) { const y2 = Math.round(y - sy) % h, p = ((y2 < 0 ? y2 + h : y2) * w + x) * 4, s = (m.wetMap[p + 2] * 0.75 + m.wetMap[o + 2] * 0.25) / 255; if (s > 0.02) mix(out, o, 146, 172, 204, s * s * 0.34 * run * M); }
      }
    }
    if (this.on && this.wrap > 0) {
      const [x0, x1] = m.ropeX, u = this.set, sag = this.wrap < 1 ? 6 : 6 * Math.exp(-u * 9) * Math.cos(u * 20), J = this.jerk, jk = J >= 0 ? -4.5 * Math.exp(-J * 4.2) * Math.cos(J * 30) : 0, wet = T >= 0 ? 1 - dp : 0, dim = 1 - 0.25 * wet;
      for (let j = 0; j < R.length; j++) {
        const i = R[j], o = i * 4, x = i % w, y = i / w | 0, q = cl((x - x0) / (x1 - x0)), dy = (sag + jk) * Math.sin(q * Math.PI) + (J >= 0 ? 1.4 * Math.exp(-J * 5) * Math.sin(J * 46 + x * 0.12) : 0), Y = y - dy, yi = Math.floor(Y), f = Y - yi; if (yi < 1 || yi >= h - 2) continue;
        const a = (yi * w + x) * 4, b = a + w * 4, vis = ss(0, 0.012, this.wrap * 1.02 - m.ropeMap[(m.rope[b + 3] > m.rope[a + 3] ? b : a)] / 255); if (vis <= 0) continue;
        const s = m.ropeMap[o + 1] / 255 * 0.55 * vis; if (s > 0.02) mix(out, o, 5, 8, 14, s); const A = (m.rope[a + 3] * (1 - f) + m.rope[b + 3] * f) / 255 * vis; if (A < 0.01) continue;
        const A1 = m.rope[a + 3] * (1 - f), B1 = m.rope[b + 3] * f, z = 1 / Math.max(1, A1 + B1), c = k => (m.rope[a + k] * A1 + m.rope[b + k] * B1) * z * dim; mix(out, o, c(0), c(1), c(2), A);
      }
    }
    for (const d of this.drops) { const k = Math.min(3, 1 + Math.hypot(d.vx, d.vy) / 260); spot(out, w, h, d.x, d.y, d.r * 0.75, d.r * k, 190, 211, 236, 0.75 * (1 - ss(1.1, 1.6, d.l))); }
    return true;
  }
}
class Dust {
  constructor(w, h, src) { this.w = w; this.h = h; this.src = src; this.reset(); }
  reset() { this.p = []; this.rate = [0, 0, 0]; this.emit = [0, 0, 0]; this.kick = [0, 0, 0]; this.clock = 0; this.box = null; }
  burst(i, sec) { this.kick[i] = sec; }
  step(dt) {
    if (dt <= 0) return; this.clock += dt;
    this.src.forEach(([x0, x1, y, D], i) => {
      this.kick[i] = Math.max(0, this.kick[i] - dt); this.emit[i] += dt * (this.rate[i] + 1500 * ss(0, 0.9, this.kick[i])) * (0.5 + noise2(this.clock * 5, i * 7));
      while (this.emit[i] > 1) { this.emit[i]--; const k = Math.random() ** 1.4 * 7 | 0, x = x0 + [0.30, 0.86, 0.12, 0.62, 0.41, 0.72, 0.97][k] * (x1 - x0) + (rnd(-1, 1) + rnd(-1, 1)) * (1.2 + k * 0.5); if (this.p.length < 1400) this.p.push({ x, y, y0: y, D: D * rnd(0.45, 1.1), vx: rnd(-7, 7), vy: rnd(8, 90), z: Math.random() < 0.16, r: rnd(1.5, 3.3), a: rnd(0.11, 0.3), m: rnd(0.7, 1.15) }); }
    });
    for (const p of this.p) { p.vy += (210 * p.m - p.vy) * 2.4 * dt; const k = (p.y - p.y0) / p.D; p.vx += (noise2(p.y * 0.02 + p.m * 9, this.clock * 1.4) - 0.5) * 120 * k * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.p = this.p.filter(p => p.y - p.y0 < p.D);
  }
  render(out) {
    const { w, h } = this, b = this.box; if (!b && !this.p.length) return null; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    if (b) for (let y = b[1]; y < b[3]; y++) out.fill(0, (y * w + b[0]) * 4, (y * w + b[2]) * 4);
    for (const p of this.p) { const q = (p.y - p.y0) / p.D, k = ss(0, 0.03, q) * (1 - q) ** 0.7, g = p.z ? 0.62 : 1 + 1.5 * q, R = p.r * g * 1.8 + 2, RY = p.r * g * (1.2 + p.vy * 0.004) * 1.8 + 2; if (p.z) spot(out, w, h, p.x, p.y, p.r * 0.45, p.r * 0.5, 166 * p.m, 158 * p.m, 146 * p.m, 0.55 * k); else spot(out, w, h, p.x, p.y, p.r * g, p.r * g * (1.2 + p.vy * 0.004), 152 * p.m, 145 * p.m, 134 * p.m, p.a * k); if (p.x - R < x0) x0 = p.x - R; if (p.x + R > x1) x1 = p.x + R; if (p.y - RY < y0) y0 = p.y - RY; if (p.y + RY > y1) y1 = p.y + RY; }
    const n = this.p.length ? [Math.max(0, x0 | 0), Math.max(0, y0 | 0), Math.min(w, Math.ceil(x1) + 1), Math.min(h, Math.ceil(y1) + 1)] : null; this.box = n;
    return !b ? n : !n ? b : [Math.min(b[0], n[0]), Math.min(b[1], n[1]), Math.max(b[2], n[2]), Math.max(b[3], n[3])];
  }
}
const FB = 388, FX = 150;
class Fire {
  constructor(w, h, m) {
    this.w = w; this.h = h; this.m = m; this.ox = FX - (m.tw >> 1); this.oy = FB - m.th; this.by = this.oy + m.base; this.f = new Float32Array(w * h * 4); this.set(0);
  }
  set(h) { const L = [1, 0.52, 0][h]; Object.assign(this, { clock: rnd(0, 60), L, want: L, glow: h === 2 ? 0 : 1, coal: h === 2 ? 0 : 1, logs: [], sparks: [], smoke: -1, roar: 0, run: 1, emit: 0 }); }
  log(i) { if (!this.logs.some(l => l.i === i)) this.logs.push({ i, t: 0, gone: 0, hit: false }); }
  flare(oil) { this.want = 1; this.coal = 1; this.roar = 1; if (oil) { this.run = 0; this.L = Math.max(this.L, 0.5); } this.spray(oil ? 34 : 24, 60); }
  out() { this.want = 0; this.coal = 0; this.smoke = 0; }
  spray(n, sp) { for (let i = 0; i < n; i++) this.sparks.push({ x: FX + rnd(-sp, sp), y: FB - rnd(26, 62), vx: rnd(-34, 34), vy: rnd(-230, -70), l: 0, t: rnd(0.4, 1.15), r: rnd(0.7, 1.35), s: rnd(0, 9) }); }
  step(dt) {
    if (dt <= 0) return; this.clock += dt; this.roar = Math.max(0, this.roar - dt / 1.25); this.run = Math.min(1, this.run + dt / 0.38);
    const to = this.want + 0.32 * ss(0, 0.5, this.roar) * this.want; this.L += (to - this.L) * (1 - Math.exp(-dt * (to > this.L ? 5 : this.want === 0 ? 1.6 : 2.1)));
    this.glow += (this.coal - this.glow) * (1 - Math.exp(-dt * (this.coal > this.glow ? 4 : 0.75))); if (this.coal === 0 && this.glow < 0.012) this.glow = 0; if (this.want === 0 && this.L < 0.012) this.L = 0;
    for (const l of this.logs) { l.t += dt; if (!l.hit && l.t > 0.24) { l.hit = true; this.spray(9, 34); } if (this.roar > 0 || (this.want >= 1 && l.t > 1)) l.gone = Math.min(1, l.gone + dt / 1.7); } this.logs = this.logs.filter(l => l.gone < 1);
    if (this.L > 0.3 && (this.emit += dt * 1.6 * this.L) > 1) { this.emit = 0; this.spray(1, 40); }
    for (const p of this.sparks) { p.l += dt; p.vy += 46 * dt; p.vx += (noise2(p.s, p.l * 5) - 0.5) * 320 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.sparks = this.sparks.filter(p => p.l < p.t && p.y > 4);
    if (this.smoke >= 0 && (this.smoke += dt) > 8.5) this.smoke = -1;
  }
  get warm() { const L = this.L; return L >= 1 ? 1 + (L - 1) * 0.55 : L > 0.52 ? lerp(0.55, 1, (L - 0.52) / 0.48) : lerp(0.17 * this.glow, 0.55, L / 0.52); }
  render(out) {
    const { w, h, m, f, ox, oy, by, clock: t, L, glow } = this, tw = m.tw, th = m.th; f.fill(0);
    const ov = (o, r, g, b, a) => { const k = 1 - a; f[o] = r * a + f[o] * k; f[o + 1] = g * a + f[o + 1] * k; f[o + 2] = b * a + f[o + 2] * k; f[o + 3] = a + f[o + 3] * k; };
    const lit = cl(L) * (0.9 + 0.14 * at(TA, t * 70, t * 23)), cold = 1 - glow;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const p = (y * tw + x) * 4, a = m.emb[p + 3] / 255; if (a < 0.01) continue; const g = m.embMap[p] / 255, n = at(TA, x * 1.6 + t * 9, y * 1.6 - t * 6), q = ss(0, 0.28, glow * 1.28 - at(TB, x * 2, y * 2)), fl = 1 + g * ((n - 0.5) * 0.85) * (1 - lit * 0.6), k = (1 - 0.36 * cold * (1 - g)) * (g > 0.02 ? lerp(1, lerp(0.22, fl, q), cl(g * 1.6)) : 1), o = ((y + oy) * w + x + ox) * 4;
      const c = i => lerp(m.emb[p + i], m.embLit[p + i], lit) * k, r = c(0), gr = c(1), b = c(2), gy = (r + gr + b) / 3 * cold * 0.75; ov(o, lerp(r, gy * 0.80, cold * 0.75), lerp(gr, gy * 0.92, cold * 0.75), lerp(b, gy * 1.15, cold * 0.75), a);
    }
    for (const l of this.logs) {
      const T = m['log' + l.i], [dx, dy] = m.logAt[l.i], k = cl(l.t / 0.24), b = l.t > 0.24 ? Math.max(0, Math.sin((l.t - 0.24) * 26)) * 4 * Math.exp(-(l.t - 0.24) * 9) : 0, X = Math.round((l.i ? FX + 12 : FX - 8) + dx + (1 - k) * 26), Y = Math.round((l.i ? FB - 40 : FB - 26) + dy - (1 - k * k) * 74 - b), fire = cl((l.t - 0.3) / 2.6) * (this.want > 0 ? 1 : 0.6);
      for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
        const p = (y * T.w + x) * 4; let a = T.d[p + 3] / 255; const X2 = X + x, Y2 = Y + y; if (a < 0.02 || X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) continue; a *= 1 - ss(FB - 14, FB - 5, Y2); if (a <= 0) continue;
        const n = at(TA, x * 1.5 + l.i * 90, y * 1.5) * 0.74 + at(TB, x * 1.4, y * 1.4 + l.i * 40) * 0.26, low = y / T.h, e = n * 0.75 + (1 - low) * 0.35, ch = ss(-0.02, 0.4, fire * 1.1 - e), rim = Math.exp(-(((fire * 1.1 - e) / 0.10) ** 2)) * fire * (0.45 + 0.5 * at(TA, x * 2 + t * 26, y * 2 - t * 18)), z = l.gone * 1.15 - n; if (z > 0) continue; const er = l.gone > 0 ? Math.exp(-((z / 0.07) ** 2)) : 0;
        const s = (0.55 + 0.5 * lit) * (1 - 0.62 * ch), hot = cl((rim * 0.9 + er + ch * 0.16 * at(TA, x * 2 + t * 30, y * 2)) * glow); ov((Y2 * w + X2) * 4, T.d[p] * s + hot * 235, T.d[p + 1] * s * 0.95 + hot * 96, T.d[p + 2] * s * 0.9 + hot * 18, a);
      }
    }
    if (L > 0.015) {
      const hy = 0.16 + 0.84 * L, top = Math.max(2, Math.floor(by - m.base * hy * 1.24)), lo = 1 - cl(L), red = lerp(0.70, 1, cl(L * 1.1)), pow = 0.94 + 0.1 * at(TA, t * 95, 60);
      for (let y = top; y < by + 2; y++) {
        const v = by - y, up = cl(v / (m.base * hy)), sway = Math.sin(t * 1.9 + v * 0.035) * 3.2 * up + Math.sin(t * 4.3 - v * 0.06) * 1.6 * up, amp = (4 + 17 * up) * up * 1.15, y1 = y * 1.35 + t * 205, y2 = y * 1.5 + t * 310;
        for (let x = Math.max(1, ox); x < Math.min(w - 1, ox + tw); x++) {
          const nA = at(TA, x * 1.35 + 31, y1), nB = at(TB, x * 1.25, y2), sx = x - ox + sway + (nA - 0.5) * amp * 1.7 + (nB - 0.5) * amp * 0.55, sy = m.base - v / hy + (at(TA, x * 1.35 + 140, y1 + 77) - 0.5) * amp * 1.5; if (sx < 1 || sy < 1 || sx >= tw - 2 || sy >= th - 2) continue;
          const i = sx | 0, j = sy | 0, fx = sx - i, fy = sy - j, p = (j * tw + i) * 4, q = p + tw * 4, F = m.flame, S = k => (F[p + k] * (1 - fx) + F[p + 4 + k] * fx) * (1 - fy) + (F[q + k] * (1 - fx) + F[q + 4 + k] * fx) * fy, r = S(0); if (r < 5) continue; const g = S(1), b = S(2);
          let a = cl(Math.max(r, g) / 232); const thr = up * 0.30 + lo * (0.42 + 0.30 * Math.abs(x - FX) / 70), er = ss(thr - 0.1, thr + 0.2, a * 0.86 + (nB - 0.5) * (0.24 + 0.52 * up) + g / 900); a *= lerp(1, er, cl(0.55 * lo + up * 1.6)); if (this.run < 1) a *= ss(0, 0.10, this.run * 1.1 - (x - ox) / tw); if (a < 0.01) continue;
          const u = x - ox, w0 = y - oy, oc = w0 >= 0 && w0 < th ? m.embMap[(w0 * tw + u) * 4 + 1] / 255 : 0; a *= 1 - oc; if (a < 0.01) continue; const z = pow / Math.max(cl(Math.max(r, g) / 232), 0.12); ov((y * w + x) * 4, Math.min(255, r * z), Math.min(255, g * z * red), Math.min(255, b * z * red * red), a);
        }
      }
    }
    for (const p of this.sparks) { const k = 1 - p.l / p.t, n = 3; for (let s = 0; s < n; s++) { const X = p.x - p.vx * s * 0.009, Y = p.y - p.vy * s * 0.009, x0 = X | 0, y0 = Y | 0; for (let y = y0 - 3; y <= y0 + 3; y++) for (let x = x0 - 3; x <= x0 + 3; x++) { if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = ((x - X) ** 2 + (y - Y) ** 2) / (p.r * p.r), a = (Math.exp(-q * 1.2) * 0.9 + Math.exp(-q / 7) * 0.13) * k * (1 - s * 0.3); if (a > 0.01) ov((y * w + x) * 4, 255, 178 + 50 * Math.exp(-q * 2), 78, Math.min(1, a)); } } }
    if (this.smoke >= 0) {
      const s = this.smoke, head = s * 92, on = 1 - ss(4.2, 8.2, s);
      for (let y = 0; y < FB - 48; y++) { const v = FB - 48 - y; if (v > head) continue; const k = v / 330, edge = ss(0, 46, head - v); for (let j = 0; j < 2; j++) {
        const c = FX + (j ? 5 : -2) + (at(TA, 20 + j * 90, v * 0.55 - t * 30) - 0.5) * (14 + 120 * k) + Math.sin(v * 0.028 - t * 1.5 + j * 2.2) * (3 + 22 * k), wd = 1.5 + 11 * k * (0.6 + at(TA, 200 + j * 30, v * 0.8 - t * 40)), d = edge * on * (1 - ss(0.55, 1, k)) * (0.42 + 0.6 * at(TB, 90 + j * 50, v * 0.7 - t * 52)) * (j ? 0.55 : 0.9) / (1 + k * 2.6); if (d < 0.01) continue;
        for (let x = Math.max(0, Math.floor(c - wd * 2.4)); x <= Math.min(w - 1, Math.ceil(c + wd * 2.4)); x++) { const q = (x - c) / wd, a = d * Math.exp(-q * q); if (a > 0.006) ov((y * w + x) * 4, 142, 152, 170, a); }
      } }
    }
    for (let i = 0; i < w * h * 4; i += 4) { const a = f[i + 3]; if (a < 0.004) { out[i + 3] = 0; continue; } out[i] = f[i] / a; out[i + 1] = f[i + 1] / a; out[i + 2] = f[i + 2] / a; out[i + 3] = a * 255; }
  }
}
const api = { Wall, Surge, Dust, Fire };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FX2B = api;
})(typeof window !== 'undefined' ? window : globalThis);
