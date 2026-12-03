

(() => {
  const N = 512;
  function bake(seed) {                                             
    let s = seed; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const out = new Float32Array(N * N); let amp = 1, lo = 1e9, hi = -1e9;
    for (let o = 0; o < 6; o++, amp *= .52) {
      const n = 4 << o, g = Float32Array.from({ length: n * n }, rnd), I = new Int32Array(N), J = new Int32Array(N), F = new Float32Array(N);
      for (let i = 0; i < N; i++) { const u = (i + .5) / N * n, k = Math.floor(u), f = u - k; I[i] = k % n; J[i] = (k + 1) % n; F[i] = f * f * f * (f * (f * 6 - 15) + 10); }
      for (let y = 0; y < N; y++) { const a = I[y] * n, b = J[y] * n, v = F[y]; for (let x = 0; x < N; x++) { const i = I[x], j = J[x], u = F[x], p = g[a + i] + (g[a + j] - g[a + i]) * u, q = g[b + i] + (g[b + j] - g[b + i]) * u; out[y * N + x] += amp * (p + (q - p) * v); } }
    }
    for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return out.map(v => (v - lo) / (hi - lo));
  }
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D NZ, MK; uniform float T, fog, spot, op, half_, ang, frost, thick, pass_; uniform vec2 lens; uniform vec4 S0, S1, S2;
float n0(vec2 p) { return texture2D(NZ, p).r; }
float n1(vec2 p) { return texture2D(NZ, p).g; }
float hole(vec4 s, vec2 p) { vec2 d = vec2((p.x - s.x) / (s.z * .85 + .0001), (p.y - s.y) / (s.z * .75 + .0001)); return s.z > 0. ? exp(-dot(d, d)) : 0.; }
float flare(vec4 s, vec2 p) { vec2 d = p - s.xy + vec2(0., s.z * .35); return s.w * exp(-length(d) * 46.); }
void main() {
  float x = v.x, y = v.y; vec2 p = vec2(x, y * .5625), r = p - vec2(lens.x, lens.y * .5625);
  float L = length(r), th = L > 1e-5 ? atan(r.y, r.x) - ang : 0.; th = atan(sin(th), cos(th)); float q = th / half_, aq = abs(q);
  float sh = .5955 + .0175 * smoothstep(.62, .95, x), d = clamp((y - sh) / (1. - sh), 0., 1.), mk = texture2D(MK, v).r;
  float edge = 1. - smoothstep(.42, 1.12, aq), core = exp(-q * q * 3.2);
  float hz = smoothstep(.28, .78, n1(vec2((p.x + T * .030) * 1.5, (p.y - T * .006) * 2.4)) * .55 + n0(vec2((p.x + T * .030) * 3.7 + .3, (p.y - T * .006) * 5.2 + .1)) * .45);   // 光里的盐雾，一团团被风带过去
  float reach = exp(-L * mix(mix(1.25, 5.2, fog), 1.25, spot)) / (1. + L * 1.4);
  if (pass_ < .5) {
    float st = smoothstep(.25, .75, n0(vec2(q * .17 + .5, .13 + T * .004)) * .6 + n1(vec2(q * .46 + .2, .71 - T * .006)) * .4);   // 透镜的棱：顺着光走的一道道细纹
    float b = (edge * .42 + core * .5) * (.62 + .55 * st) * (.5 + .95 * hz);   // 光柱里的雨丝不在这里画，页面的雨经过光柱自己会亮
    float I = b * reach * smoothstep(.012, .05, L) * (1. + .5 * spot) * (1. - .45 * d), f1 = fog * (1. - spot);
    I = I * (1. - .35 * f1) + f1 * .22 * exp(-L * 4.2) * (1. - smoothstep(.6, 3.4, aq));                 // 普通光在雾里散成一团
    I += .16 * exp(-L * 13.) + .05 * exp(-L * 4.5);
    I *= mix(1., .46, mk * smoothstep(.06, .15, L)) * (1. + .03 * sin(T * 7.3) * sin(T * 3.1 + 1.));      // 光是往塔后面的海上去的，塔身前面只留淡淡一层
    vec3 c = mix(mix(vec3(1., .885, .68), vec3(.80, .86, .88), clamp(L * .85, 0., 1.)), vec3(.80, .90, 1.), frost * .7);
    float dz = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    c = clamp(I * op * 1.05 * c + dz, 0., 1.); gl_FragColor = vec4(c, max(c.r, max(c.g, c.b))); return;
  }
  float z = 1. / (d + .16), gx = (x - .5) * z * .55, wx = n0(vec2(x * .9 + T * .006, p.y * 1.5 - T * .003)) - .5;               // 海面上的雾按透视铺开，上面再压一层立着的
  float a = n1(vec2(gx * .55 + T * .012 + wx * .12, z * .16 + wx * .1)), b = n0(vec2(x * .8 + T * .009 + wx * .16, p.y * 2.6 + wx * .2 - T * .002)), c2 = n1(vec2(x * 1.9 + T * .021 + wx * .2, p.y * 4.6 + .37 + wx * .18)), n = a * .4 + b * .4 + c2 * .2;
  float top = .555 - .105 * (n0(vec2(x * .55 + T * .004, .21 + T * .001)) - .35) - .02 * wx;                                     // 雾顶一团高一团低，不是一条线
  float body = smoothstep(top - .035, top + .115, y) * (1. - .2 * smoothstep(.74, 1.02, y)), roll = smoothstep(0., .55, fog * 1.55 - (1. - x) * .55 - (1. - n) * .3);   // 从外海那边漫过来
  float m = body * roll * clamp(.36 + .86 * smoothstep(.3, .84, n) + .34 * (c2 - .5), 0., 1.12);
  float h = max(hole(S0, p), max(hole(S1, p), hole(S2, p))), lit = op * edge * reach * smoothstep(.02, .1, L) * mix(.9, 3., spot);
  float al = clamp(m * .88 * thick * (1. - .36 * h) * (1. - .6 * spot * op * (1. - smoothstep(.45, 1.1, aq)) * smoothstep(.1, .2, L)), 0., .93) * (1. - mk);   // 船那里薄一点，认得出；聚光照到的地方被照透
  float g2 = n0(vec2(x * 2.3 + T * .017 + wx * .3, p.y * 6.2 - T * .004 + wx * .24)); vec3 c = mix(vec3(.165, .225, .305), vec3(.335, .405, .49), smoothstep(.25, 1.05, m * (.55 + .9 * g2)) * (1. - .3 * d)) * (.82 + .36 * g2);   // 雾自己也有明暗，不是一片平灰
  c += vec3(1., .85, .62) * clamp(lit * (.35 + .8 * hz), 0., 1.2) * .62 + vec3(1., .86, .64) * .10 * op * exp(-L * 3.4);
  c += vec3(1., .22, .14) * (flare(S0, p) + flare(S1, p) + flare(S2, p)) * .62;                                                  // 求救的红光在雾里晕开
  float dz = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  gl_FragColor = vec4((clamp(c, 0., 1.) + dz) * al, al);
}`;
  const VS = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
  const UN = ['T', 'fog', 'spot', 'op', 'half_', 'ang', 'frost', 'thick', 'pass_'];
  function make(mask) {
    const cv = document.createElement('canvas'); cv.width = 1254; cv.height = 706;
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null;
    const sh = (k, src) => { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const tex = (i, name, up, min, wrap) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); up(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.uniform1i(gl.getUniformLocation(P, name), i); };
    const A = bake(3), B = bake(8), px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { px[i * 4] = A[i] * 255; px[i * 4 + 1] = B[i] * 255; px[i * 4 + 3] = 255; }
    tex(0, 'NZ', () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); }, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    tex(1, 'MK', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask), gl.LINEAR, gl.CLAMP_TO_EDGE);
    const U = Object.fromEntries([...UN, 'lens', 'S0', 'S1', 'S2'].map(n => [n, gl.getUniformLocation(P, n)])); let dead = false; cv.addEventListener('webglcontextlost', () => { dead = true; });
    return {
      cv, get dead() { return dead; },
      size(w, h) { if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } },
      draw(pass, o) {                                                
        gl.viewport(0, 0, cv.width, cv.height); const m = { ...o, half_: o.half, pass_: pass === 'fog' ? 1 : 0 }; for (const n of UN) gl.uniform1f(U[n], m[n] || 0);
        gl.uniform2f(U.lens, o.lens[0], o.lens[1]); for (let i = 0; i < 3; i++) gl.uniform4f(U['S' + i], ...((o.ships && o.ships[i]) || [0, 0, 0, 0])); gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }
  window.MIST = { make, FS, VS, bake };
})();
