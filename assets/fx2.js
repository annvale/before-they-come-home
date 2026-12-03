
(function (root) {
'use strict';
const ss = (a, b, x) => { x = (x - a) / (b - a); return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
const N1 = Float32Array.from({ length: 256 }, (_, i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); });
const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(N1[i & 255], N1[(i + 1) & 255], u); };
const hash2 = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); };
class Frost {
  constructor(w, h, map, pic) {
    this.w = w; this.h = h; this.pic = pic; const n = w * h;
    this.arr = new Uint8Array(n); this.gl = new Float32Array(n); this.fine = new Float32Array(n); this.t = new Float32Array(n); this.dep = new Float32Array(n); this.edge = new Float32Array(n); this.grit = new Float32Array(n);
    const ix = []; let N = 0;
    for (let i = 0; i < n; i++) {
      this.arr[i] = map[i * 4]; this.gl[i] = map[i * 4 + 1] / 255; this.fine[i] = map[i * 4 + 2] / 255;
      if (this.gl[i] > 0.03) { ix.push(i); N += this.gl[i]; const x = i % w, y = i / w | 0; this.edge[i] = (noise2(x / 5, y / 5) - 0.5) * 0.22 + (noise2(x / 17, y / 17) - 0.5) * 0.26; this.grit[i] = 0.6 * noise2(x / 1.9, y / 1.9) + 0.4 * noise2(x / 5.3 + 9, y / 5.3); }
    }
    this.ix = Int32Array.from(ix); this.N = N; this.C = 0; this.dirty = true; this.bin = new Float64Array(256); this.hi = new Int32Array(n); this.ha = new Float32Array(n);
  }
  grow(f, dt) {
    const D = (f - this.C) * this.N; if (D <= 0.5) return;
    const { ix, t, gl, arr, bin } = this; bin.fill(0);
    for (let j = 0; j < ix.length; j++) { const i = ix[j]; bin[arr[i]] += (1 - t[i]) * gl[i]; }
    const kmax = 1 - Math.exp(-Math.max(dt, 0.004) * 2.2), R = 64; let g = 0, sum = 0;
    while (g < 256 + R && sum * kmax < D) { g += 4; sum = 0; for (let b = 0; b < 256 && b < g; b++) sum += bin[b] * Math.min(1, (g - b) / R); }
    const k = Math.min(1, D / Math.max(sum, 1e-6)); let add = 0;
    for (let j = 0; j < ix.length; j++) { const i = ix[j]; if (arr[i] < g) { const d = (1 - t[i]) * k * Math.min(1, (g - arr[i]) / R); t[i] += d; add += d * gl[i]; } }
    this.C += add / this.N; this.dirty = true;
  }
  wipe(ax, ay, bx, by, f, hand) {
    let need = (this.C - f) * this.N; const out = []; if (need <= 0) return out;
    const { w, h, t, gl, edge, dep, hi, ha } = this, vx = bx - ax, vy = by - ay, L = Math.hypot(vx, vy), L2 = L * L + 1e-6; let r = hand ? 33 : 43;
    for (let pass = 0; pass < 10 && need > 0.5; pass++, r *= 1.38) {
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r * 1.35)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r * 1.35)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - r * 1.35)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + r * 1.35));
      let sum = 0, n = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x; if (t[i] <= 0 && dep[i] < 0.02) continue;
        const u = Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / L2)), ex = x - ax - u * vx, ey = y - ay - u * vy, q = Math.hypot(ex, ey) / r + edge[i];
        if (q < 1.0) {
          let a = 1 - ss(0.80, 1.0, q);
          if (hand && L > 0.5 && pass < 3) a *= 0.22 + 0.78 * (0.5 + 0.5 * Math.cos((ex * vy - ey * vx) / L / r * 11.5));
          if (a > 0 && t[i] > 0) { hi[n] = i; ha[n++] = a; sum += t[i] * a * gl[i]; }
          if (q < 0.84) dep[i] *= hand ? 0.6 : 0.15;
        } else if (pass === 0 && q < 1.22 && t[i] > 0.25) dep[i] = Math.max(dep[i], Math.exp(-(((q - 1.06) / 0.08) ** 2)) * Math.min(1, t[i] * 1.3) * (hand ? 0.55 : 1));
      }
      if (sum <= 0) continue;
      const k = Math.min(1, need / sum); let got = 0;
      for (let j = 0; j < n; j++) { const i = hi[j], d = t[i] * ha[j] * k; t[i] -= d; got += d * gl[i]; if (t[i] < 0.004) t[i] = 0; }
      need -= got; this.C = Math.max(0, this.C - got / this.N);
      if (n && got > 20) for (let m = 0; m < 2; m++) { const i = hi[Math.random() * n | 0]; out.push([i % w, i / w | 0]); }
    }
    if (f <= 0) this.clear(); this.dirty = true; return out;
  }
  clear() { this.t.fill(0); this.dep.fill(0); this.C = 0; this.dirty = true; }
  render(out) {
    const { ix, t, fine, gl, dep, grit, pic } = this;
    for (let j = 0; j < ix.length; j++) {
      const i = ix[j], o = i * 4, T = t[i], d = dep[i];
      if (T <= 0 && d < 0.02) { out[o + 3] = 0; continue; }
      const a = ss(0, 0.34, T * 1.34 - fine[i]) * (0.72 + 0.28 * ss(0, 0.5, T * 1.4 - fine[i])) * gl[i], e = d < 0.02 ? 0 : d * ss(0.50, 0.66, grit[i]) * 0.72 * gl[i], A = a + e - a * e;
      if (A <= 0) { out[o + 3] = 0; continue; }
      const k = e / A; out[o] = pic[o] + (226 - pic[o]) * k; out[o + 1] = pic[o + 1] + (236 - pic[o + 1]) * k; out[o + 2] = pic[o + 2] + (246 - pic[o + 2]) * k; out[o + 3] = A * 255;
    }
    this.dirty = false;
  }
}
const K9 = 1000 / 900, PX = x => x * K9 - 444, PY = y => y * K9 - 156;
const DRIPS = [[548, 530], [566, 528], [557, 531]], FLOOR = 786;
class Win {
  constructor(w, h, m) {
    this.w = w; this.h = h; this.m = m; const n = w * h, W = [], V = [], P = []; this.base = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { if (m.water[i * 4] > 2 || m.water[i * 4 + 1] > 6) W.push(i); if (m.wet[i * 4 + 1] > 5) V.push(i); if (m.putty[i * 4 + 3] > 2) P.push(i); }
    this.W = Int32Array.from(W); this.V = Int32Array.from(V); this.P = Int32Array.from(P); this.lut = Float32Array.from({ length: 512 }, (_, v) => { const a = 0.92 * (1 - Math.exp(-v / 150)), b = 0.92 * (1 - Math.exp(-v * 0.55 / 150)); return 1 - (1 - a) * (1 - b); });
    this.reset();
  }
  reset() {
    Object.assign(this, { clock: 0, flow: 0, str: 0, cut: 0, shown: 0, wet: 0, dry: 1, pd: 0, spray: [], drops: [], bits: [], rip: [], grow: DRIPS.map((_, i) => 0.35 + i * 0.25), baseKey: '', emit: 0, ph: 0, live: false, still: false, done: false });
    this.base.fill(0);
  }
  step(dt, { state, hold = 0, how = '', nails = 0 }) {
    if (!this.live && state !== 'seep' && state !== 'open') return; this.live = true; this.clock += dt;
    const on = state === 'seep' || state === 'open', open = state === 'open';
    this.flow = Math.min(1.15, this.flow + dt * 1.25);
    const want = open ? 1.25 : state === 'seep' ? 1 : how === 'board' && nails < 2 ? (nails ? 0.45 : 1) : 0;
    this.str += (want - this.str) * (1 - Math.exp(-dt * (want ? 6 : 2.4)));
    const p9 = hold * 9, f = p9 - Math.floor(p9), pr = hold >= 1 ? 1 : (Math.floor(p9) + ss(0.15, 0.6, f)) / 9; this.shown = Math.max(this.shown, pr);
    if (how === 'hand' && state === 'sealed') this.shown = 1;
    if (!on && (how !== 'board' || nails >= 2)) this.cut = Math.min(1.05, this.cut + dt * 1.6); this.cut = Math.max(this.cut, this.shown);
    this.ph += dt * (open ? 3.1 : 1.5);
    if (on) this.wet = Math.min(1.12, this.wet + dt * (open ? 0.34 : 0.22)); else if (this.cut >= 1) this.dry = Math.max(0.45, this.dry - dt * 0.03);
    if (on || this.cut < 1) this.pd = Math.min(open ? 1 : Math.max(this.pd, 0.42), this.pd + dt * (open ? 0.13 : 0.085)); else this.pd = Math.max(0, this.pd - dt * 0.022);
    const feed = on ? (open ? 2.6 : 1.15) * (1 - 0.55 * this.shown) : this.cut < 1 ? 0.8 : Math.max(0, 0.55 * (this.dry - 0.82) / 0.18);
    if (this.flow > 0.95) this.grow.forEach((g, i) => { g += dt * feed * (0.8 + 0.4 * i / 2); if (g >= 1) { g = -rnd(0, 0.25); this.drops.push({ x: PX(DRIPS[i][0]), y: PY(DRIPS[i][1]) + 7, v: 10, r: rnd(2.6, 3.5) }); } this.grow[i] = g; });
    const fl = PY(FLOOR);
    this.drops = this.drops.filter(d => { d.v += 3000 * dt; d.y += d.v * dt; if (d.y < fl) return true; const y = fl + rnd(-5, 6); this.rip.push({ x: d.x, y, r: 2, a: 1 }); if (this.rip.length > 6) this.rip.shift(); for (let i = 0; i < 6; i++) this.bits.push({ x: d.x, y, vx: rnd(-85, 85), vy: -rnd(70, 210), r: rnd(0.7, 1.4), y1: y + rnd(0, 5) }); return false; });
    this.bits = this.bits.filter(b => { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.y < b.y1 || b.vy < 0; });
    this.rip = this.rip.filter(r => { r.r += dt * (52 - r.r * 0.35); r.a -= dt * 0.85; return r.a > 0; });
    if (open) {
      const gust = 0.35 + 1.1 * noise1(this.clock * 2.3) * (0.6 + 0.4 * noise1(this.clock * 9)); this.emit += dt * 520 * gust;
      while (this.emit > 1) { this.emit--; const y = rnd(205, 508); if ((y - 186) / 330 < this.shown) continue; const s = rnd(0.35, 1.15); this.spray.push({ x: PX(583 + rnd(-4, 3)), y: PY(y), vx: -(90 + 330 * s * gust), vy: rnd(-40, 60), life: 0, ttl: rnd(0.35, 0.85), a: rnd(0.35, 0.95), w: Math.random() < 0.2 ? 1.5 : 0.95 }); }
    }
    this.spray = this.spray.filter(p => { p.life += dt; p.vy += 620 * dt; p.vx *= 1 - dt * 0.7; p.x += p.vx * dt; p.y += p.vy * dt; return p.life < p.ttl && p.y < fl; });
    if (!on && this.pd <= 0 && !this.drops.length && !this.rip.length) this.still = true; else this.still = false;
  }
  drawBase() {
    const key = [Math.round(this.wet * 90), Math.round(this.dry * 60), Math.round(this.shown * 400)].join(); if (key === this.baseKey) return; this.baseKey = key;
    const { base, m, V, P } = this, wet = this.wet, sh = this.shown; base.fill(0);
    for (let j = 0; j < V.length; j++) { const i = V[j], o = i * 4, a = m.wet[o + 1] / 364 * ss(0, 0.09, wet - m.wet[o + 2] / 255) * this.dry; if (a > 0.004) { base[o] = 9; base[o + 1] = 13; base[o + 2] = 21; base[o + 3] = a * 0.86 * 255; } }
    if (sh > 0) for (let j = 0; j < P.length; j++) {
      const i = P[j], o = i * 4, s = sh * 1.02 - m.puttyS[o] / 255, v = ss(0, 0.010, s); if (v <= 0) continue;
      const lead = sh < 1 ? Math.exp(-((s / 0.022) ** 2)) : 0, k = 1 - 0.22 * lead; this.mix(base, o, m.putty[o] * k, m.putty[o + 1] * k, m.putty[o + 2] * k, m.putty[o + 3] / 255 * v);
    }
  }
  mix(b, o, r, g, bl, a) { const A0 = b[o + 3] / 255, A = a + A0 * (1 - a); if (A <= 0) return; const k = A0 * (1 - a) / A, q = a / A; b[o] = r * q + b[o] * k; b[o + 1] = g * q + b[o + 1] * k; b[o + 2] = bl * q + b[o + 2] * k; b[o + 3] = A * 255; }
  spot(b, x, y, rx, ry, r, g, bl, a, mask) {
    const { w, h, m } = this, x0 = Math.max(0, Math.floor(x - rx * 1.8)), x1 = Math.min(w - 1, Math.ceil(x + rx * 1.8)), y0 = Math.max(0, Math.floor(y - ry * 1.8)), y1 = Math.min(h - 1, Math.ceil(y + ry * 1.8));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = ((i - x) / rx) ** 2 + ((j - y) / ry) ** 2; if (q > 3.2) continue; const o = (j * w + i) * 4; let k = a * Math.exp(-q * 1.3); if (mask) k *= 1 - m.wet[o] / 255; if (k > 0.01) this.mix(b, o, r, g, bl, k); }
  }
  render(out) {
    this.drawBase(); out.set(this.base);
    const { w, h, m, W, lut, clock: t } = this, wt = m.water;
    if (this.str > 0.01 && this.cut < 1.04) {
      const L = 40, p1 = this.ph % 1, p2 = (this.ph + 0.5) % 1, w1 = 1 - Math.abs(2 * p1 - 1), w2 = 1 - w1, o1 = p1 * L, o2 = p2 * L, sy0 = PY(498), sx1 = PX(582), v0 = this.str > 1.1 ? 7.5 : 4.2;
      const at = (x, y) => { if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 0; const i = x | 0, j = y | 0, f = x - i, g = y - j, o = (j * w + i) * 4; return (wt[o] * (1 - f) + wt[o + 4] * f) * (1 - g) + (wt[o + w * 4] * (1 - f) + wt[o + w * 4 + 4] * f) * g; };
      for (let j = 0; j < W.length; j++) {
        const i = W[j], o = i * 4, x = i % w, y = i / w | 0, S = wt[o + 2] / 255, vis = ss(0, 0.06, this.flow - S) * ss(-0.005, 0.02, S - this.cut * 1.02); if (vis <= 0) continue;
        const sill = y > sy0 && x < sx1, film = !sill && x < PX(556), a = film ? 0.35 : 1;
        const s1 = sill ? at(x + o1 * 0.6, y) : at(x + Math.sin(y * 0.05 + t) * 0.6, y - o1 * a), s2 = sill ? at(x + o2 * 0.6, y) : at(x + Math.sin(y * 0.05 + t) * 0.6, y - o2 * a);
        const bead = 0.42 + 1.05 * (sill ? noise1(x * 0.07 + t * v0 * 0.5) : noise1(y * 0.055 - t * v0 + (x >> 3) * 1.7)), v = (s1 * w1 + s2 * w2) * 0.82 * bead + wt[o] * 0.18, al = lut[Math.min(511, v * this.str) | 0] * vis, dk = wt[o + 1] / 510 * vis * Math.min(1, this.str), A = 1 - (1 - dk) * (1 - al);
        if (A > 0.008) { const k = al / A; this.mix(out, o, 172 * k, 208 * k, 244 * k, A); }
      }
    }
    if (this.pd > 0.01) {
      const { pud, pudMap, pudY, pudH } = m, cx = PX(575), cy = PY(784) - pudY, rx = 160 * K9 * Math.sqrt(this.pd), ry = 18 * K9 * Math.sqrt(this.pd);
      for (let y = 0; y < pudH; y++) { const wob = Math.sin(y * 0.75 + t * 2.4) * 1.5; for (let x = 0; x < w; x++) {
        const q0 = y * w + x, po = q0 * 4, own = pudMap[po] / 255; if (own < 0.02) continue;
        const q = Math.hypot((x - cx) / rx, (y - cy) / ry) + pudMap[po + 1] / 255 - 0.5; if (q > 1.03) continue;
        const a = (1 - ss(0.90, 1.02, q)) * own, e = Math.max(0, 1 - Math.abs(q - 0.94) / 0.07) * own * ss(-2, 17, (y - cy) / K9) * pudMap[po + 2] / 255 * 0.6; let hi = 0;
        for (const r of this.rip) { const z = Math.abs(Math.hypot(x - r.x, (y + pudY - r.y) * 5) / r.r - 1) / 0.16; if (z < 1) hi += (1 - z) * r.a * 0.55; const z2 = Math.abs(Math.hypot(x - r.x, (y + pudY - r.y) * 5) / r.r - 0.76) / 0.15; if (z2 < 1) hi -= (1 - z2) * r.a * 0.30; }
        const so = (y * w + Math.min(w - 1, Math.max(0, Math.round(x + wob)))) * 4, o = ((y + pudY) * w + x) * 4; let R = pud[so] * 0.86, G = pud[so + 1] * 0.86, B = pud[so + 2] * 0.84;
        if (hi > 0) { hi = Math.min(0.8, hi); R += (150 - R) * hi; G += (178 - G) * hi; B += (212 - B) * hi; } else if (hi < 0) { const k = 1 + hi; R *= k; G *= k; B *= k; }
        if (a > 0.01) this.mix(out, o, R + (120 - R) * e, G + (146 - G) * e, B + (180 - B) * e, a * 0.95);
      } }
    }
    if (this.flow > 0.95) this.grow.forEach((g, i) => { if (g > 0.08 && (this.str > 0.05 || this.dry > 0.82)) { const r = 1.5 + 2.1 * g, x = PX(DRIPS[i][0]), y = PY(DRIPS[i][1]) + r * 1.5 * g; this.spot(out, x, y, r * 0.8, r * 1.15, 92, 118, 150, 0.6, true); this.spot(out, x + 0.6, y + r * 0.45, r * 0.4, r * 0.4, 205, 224, 244, 0.85, true); } });
    for (const d of this.drops) { const k = Math.min(3.4, 1 + d.v / 420); this.spot(out, d.x, d.y - d.r * k * 0.5, d.r * 0.62, d.r * k, 120, 148, 182, 0.6, true); this.spot(out, d.x + 0.4, d.y, d.r * 0.42, d.r * 0.8, 212, 228, 246, 0.85, true); }
    for (const b of this.bits) this.spot(out, b.x, b.y, b.r, b.r, 186, 208, 234, 0.8, false);
    for (const p of this.spray) { const f = 1 - p.life / p.ttl, n = 4 + (Math.hypot(p.vx, p.vy) * 0.022 | 0); for (let i = 0; i < n; i++) { const k = i / n * Math.min(0.034, p.life); this.spot(out, p.x - p.vx * k, p.y - p.vy * k, p.w, p.w, 182, 205, 232, p.a * Math.sqrt(f) * Math.min(1, p.life / 0.06) * (1 - i / n * 0.7), false); } }
  }
}
const api = { Frost, Win, ss };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FX2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
