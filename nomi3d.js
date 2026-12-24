/* Nomi in 3D. No libraries: the cat is sculpted from simple volumes, meshed once at load,
   bound to a skeleton, and drawn with layered fur shells, a shadow map and a lit wall (WebGL 2).
   Units: the sitting cat is about 3 high. +x right, +y up, +z toward the visitor. The wall is at z = -WALL. */
(function () {
  'use strict';
  const WALL = 3, Y0 = 0.9, HS = 1.13, DIST = 15, PITCH = 0.13, LOOK_Y = 1.6;
  const LIGHT = norm([-0.5, 0.95, 1.15]);

  /* ---------- Small maths kit: vectors are arrays, matrices are 9 numbers by column ---------- */
  function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, k) => a + (b - a) * k, mixV = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
  const app = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  const mm = (a, b) => [...app(a, b.slice(0, 3)), ...app(a, b.slice(3, 6)), ...app(a, b.slice(6, 9))];
  const stretch = (a, k) => { const q = k - 1; return [1 + q * a[0] * a[0], q * a[0] * a[1], q * a[0] * a[2], q * a[0] * a[1], 1 + q * a[1] * a[1], q * a[1] * a[2], q * a[0] * a[2], q * a[1] * a[2], 1 + q * a[2] * a[2]]; };
  function arc(a, b) { /* shortest turn from unit a to unit b */
    const v = cross(a, b), c = dot(a, b), k = 1 / Math.max(1 + c, 0.02);
    return [v[0] * v[0] * k + c, v[0] * v[1] * k + v[2], v[0] * v[2] * k - v[1], v[0] * v[1] * k - v[2], v[1] * v[1] * k + c, v[1] * v[2] * k + v[0], v[0] * v[2] * k + v[1], v[1] * v[2] * k - v[0], v[2] * v[2] * k + c];
  }

  /* ---------- Skeleton in the modelling pose ---------- */
  const HIPS = 0, CHEST = 1, HEAD = 2, ARM = 3, LEG = 7, TAIL = 13, EAR = 20, CLOUD = 22, BONES = 23, TAILS = 7, TSEG = 0.29;
  const J = []; J[CLOUD] = [0, 0, 0];
  J[HIPS] = [0, 0.6, 0]; J[CHEST] = [0, 1.1, 0.05]; J[HEAD] = [0, 1.42, 0.08];
  const ARM_DIR = [], PAW = [], FOOT = [], A1 = 0.55, A2 = 0.53;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, d = norm([0.85 * s, -0.5, 0.15]); ARM_DIR[i] = d;
    J[ARM + i * 2] = [0.4 * s, 1.1, 0.12]; J[ARM + i * 2 + 1] = add(J[ARM + i * 2], mul(d, A1)); PAW[i] = add(J[ARM + i * 2 + 1], mul(d, A2));
    J[LEG + i * 3] = [0.36 * s, 0.52, 0]; J[LEG + i * 3 + 1] = [0.4 * s, 0.12, 0.02]; J[LEG + i * 3 + 2] = [0.42 * s, -0.26, 0.02]; FOOT[i] = J[LEG + i * 3 + 2];
    J[EAR + i] = [0.47 * s, 2.36, 0.1];
  }
  for (let i = 0; i < TAILS; i++) J[TAIL + i] = [0, 0.4, -0.48 - i * TSEG];

  /* ---------- Sculpture: signed distance per bone, blended together ---------- */
  const ell = (p, c, r) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], a = Math.hypot(x / r[0], y / r[1], z / r[2]), b = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2])); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; };
  const cone = (p, a, b, r1, r2, fz = 1) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2];
    const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    return (Math.hypot(x - bx * t, y - by * t, (z - bz * t) * fz) - (r1 + (r2 - r1) * t)) / Math.sqrt(fz);
  };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const PARTS = [
    [HIPS, 0.3, (p) => ell(p, [0, 0.6, -0.03], [0.68, 0.6, 0.6])],
    [CHEST, 0.34, (p) => ell(p, [0, 1.12, 0.05], [0.5, 0.48, 0.46])],
    [HEAD, 0.16, (p) => {
      let d = ell(p, [0, 1.96, 0.12], [0.93, 0.72, 0.75]);
      d = smin(d, ell(p, [0, 1.79, 0.17], [0.98, 0.52, 0.69]), 0.3); /* full cheeks */
      const m = [Math.abs(p[0]), p[1], p[2]];
      return smin(smin(d, ell(m, [0.1, 1.715, 0.8], [0.15, 0.12, 0.13]), 0.13), ell(p, [0, 1.6, 0.74], [0.13, 0.09, 0.12]), 0.12);
    }],
  ];
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, a = ARM + i * 2, l = LEG + i * 3;
    PARTS.push([a, 0.22, (p) => cone(p, J[a], J[a + 1], 0.24, 0.19)]);
    PARTS.push([a + 1, 0.12, (p) => smin(cone(p, J[a + 1], PAW[i], 0.19, 0.18), ell(p, PAW[i], [0.265, 0.25, 0.27]), 0.1)]);
    PARTS.push([l, 0.26, (p) => ell(p, [0.42 * s, 0.4, 0.03], [0.33, 0.4, 0.38])]);
    PARTS.push([l + 1, 0.14, (p) => cone(p, J[l + 1], J[l + 2], 0.23, 0.17)]);
    PARTS.push([l + 2, 0.1, (p) => ell(p, [0.42 * s, -0.29, 0.13], [0.19, 0.155, 0.3])]);
    PARTS.push([EAR + i, 0.1, (p) => -smin(-cone(p, J[EAR + i], [0.71 * s, 2.98, 0.05], 0.395, 0.066, 1.6), ell(p, [0.575 * s, 2.6, 0.34], [0.23, 0.36, 0.19]), 0.05)]);
  }
  for (let i = 0; i < TAILS; i++) PARTS.push([TAIL + i, 0.1, (p) => cone(p, J[TAIL + i], add(J[TAIL + i], [0, 0, -TSEG]), 0.215 + i * 0.006, 0.221 + i * 0.006 + (i === TAILS - 1 ? 0.02 : 0))]);
  const field = (p, parts = PARTS) => { let d = 9; for (const [, k, f] of parts) d = smin(d, f(p), k); return d; };
  /* Only volumes close to p can shape the surface there; skipping the rest makes sculpting much quicker */
  field.near = (p, reach) => { const d = PARTS.map((q) => q[2](p)), lo = Math.min(...d) + reach; return PARTS.filter((q, i) => d[i] < lo); };

  /* The cloud: overlapping puffs with a soft flat underside. Each is centre x, y, z then radius x, y, z */
  const PUFFS = [[-1.52, 0.47, 0.4, 0.84, 0.53, 0.78], [-0.55, 0.4, 0.6, 0.95, 0.49, 0.78], [0.4, 0.42, 0.64, 0.85, 0.53, 0.78], [1.16, 0.62, 0.42, 0.76, 0.7, 0.74], [1.95, 0.42, 0.28, 0.58, 0.45, 0.6], [-0.6, 0.45, -0.3, 1.1, 0.52, 0.7], [0.3, 0.45, -0.45, 1.2, 0.52, 0.65], [1.98, 0.7, -0.45, 0.52, 0.52, 0.5], [-1.2, 0.66, -0.15, 0.5, 0.42, 0.5]];
  const puffs = (list, k) => (p) => { let d = 9; for (const c of list) d = smin(d, ell(p, c, [c[3], c[4], c[5]]), k); return d; }, bank = puffs(PUFFS, 0.26);
  const puff = (p) => -smin(-bank(p), p[1] + 0.03, 0.2);
  /* Its smaller sister, one cat wide: the same puffs around a soft seat whose top is at y = 0 */
  const SEAT = [[0, -0.42, 0, 1.3, 0.43, 1.15], [-1.12, -0.42, 0.42, 0.72, 0.42, 0.66], [-0.36, -0.5, 0.85, 0.78, 0.44, 0.62], [0.55, -0.46, 0.8, 0.74, 0.43, 0.62], [1.24, -0.38, 0.28, 0.68, 0.47, 0.64], [1.02, -0.34, -0.55, 0.66, 0.42, 0.6], [0.1, -0.4, -0.85, 0.85, 0.42, 0.55], [-0.95, -0.32, -0.5, 0.66, 0.44, 0.6]];
  const seat = puffs(SEAT, 0.24), sculptSeat = () => sculpt(seat, 0.075, [-2.1, -1.14, -1.75], [57, 18, 47], true);

  /* ---------- Meshing with surface nets ---------- */
  function sculpt(field, C, O, N, cloud) {
    const [nx, ny, nz] = N, g = new Float32Array(nx * ny * nz).fill(1), at = (x, y, z) => x + nx * (y + ny * z);
    for (let z = 0; z < nz; z += 4) for (let y = 0; y < ny; y += 4) for (let x = 0; x < nx; x += 4) {
      const c = [O[0] + (x + 2) * C, O[1] + (y + 2) * C, O[2] + (z + 2) * C], mid = field(c);
      const skip = Math.abs(mid) > 0.42, parts = skip || !field.near ? undefined : field.near(c, 0.9);
      for (let k = z; k < Math.min(z + 4, nz); k++) for (let j = y; j < Math.min(y + 4, ny); j++) for (let i = x; i < Math.min(x + 4, nx); i++) g[at(i, j, k)] = skip ? mid : field([O[0] + i * C, O[1] + j * C, O[2] + k * C], parts);
    }
    const id = new Int32Array(g.length).fill(-1), pos = [], tri = [];
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const v = []; let inside = 0;
      for (let c = 0; c < 8; c++) { v[c] = g[at(x + (c & 1), y + (c >> 1 & 1), z + (c >> 2))]; if (v[c] < 0) inside++; }
      if (!inside || inside === 8) continue;
      let n = 0; const s = [0, 0, 0];
      for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
        const b = a | bit; if (a === b || v[a] < 0 === v[b] < 0) continue;
        const t = v[a] / (v[a] - v[b]); n++;
        for (let q = 0; q < 3; q++) s[q] += (a >> q & 1) + (bit === 1 << q ? t : 0);
      }
      id[at(x, y, z)] = pos.length;
      pos.push([O[0] + (x + s[0] / n) * C, O[1] + (y + s[1] / n) * C, O[2] + (z + s[2] / n) * C]);
    }
    const step = [1, nx, nx * ny];
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = at(x, y, z);
      for (let a = 0; a < 3; a++) {
        const neg = g[i] < 0; if (neg === g[i + step[a]] < 0) continue;
        const u = step[(a + 1) % 3], w = step[(a + 2) % 3], q = [id[i], id[i - u], id[i - u - w], id[i - w]];
        if (q.some((e) => e < 0)) continue;
        if (neg) tri.push(q[0], q[1], q[2], q[0], q[2], q[3]); else tri.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      }
    }
    const out = [];
    for (const p of pos) {
      const e = 0.012, parts = field.near && field.near(p, 0.5), n = norm([0, 1, 2].map((q) => { const a = p.slice(), b = p.slice(); a[q] += e; b[q] -= e; return field(a, parts) - field(b, parts); }));
      let ao = 1; for (const h of [0.08, 0.2, 0.4]) ao -= Math.max(0, h - field(add(p, mul(n, h)))) * (cloud ? 0.8 : 0.55);
      if (cloud) { out.push(...p, ...n, CLOUD, 0, 0, 0, 1, 0, 0, 0, 0.03, clamp(ao, 0.35, 1)); continue; }
      const d = PARTS.map(([b, , f]) => [b, f(p)]), lo = Math.min(...d.map((x) => x[1]));
      const w = d.map(([b, x]) => [b, Math.exp(-15 * (x - lo))]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, b) => a + b[1], 0);
      /* Fur length: short on the face, paws and ears, long on cheeks, chest and tail */
      const top = w[0][0], eye = Math.min(Math.hypot(Math.abs(p[0]) - 0.38, p[1] - 1.9), Math.hypot(p[0], (p[1] - 1.72) * 1.2)), face = p[2] > 0.4 && p[1] > 1.4 ? 1 - smooth(0.16, 0.62, eye) : 0;
      let fur = top >= EAR ? 0.018 : 0.052;
      for (const i of [0, 1]) { fur = mix(0.024, fur, smooth(0.16, 0.5, len(sub(p, PAW[i])))); fur = mix(0.024, fur, smooth(0.2, 0.5, len(sub(p, FOOT[i])))); }
      fur = mix(fur, 0.014, face);
      out.push(...p, ...n, ...w.map((x) => x[0]), ...w.map((x) => x[1] / sum), fur, clamp(ao, 0.35, 1));
    }
    return { v: new Float32Array(out), i: new Uint32Array(tri) };
  }

  /* Eyes, nose, mouth and whiskers sit on the head surface. kind: 1 eye, 2 nose and mouth, 3 whisker */
  function features(extra) { /* extra: builds other parts (glasses, collar...) with the same tools instead of the face */
    const v = [], t = [], S = 16; let bone = HEAD;
    const front = (x, y) => { let z = 1.4; for (let i = 0; i < 60; i++) { const d = field([x, y, z]); if (d < 0.002) break; z -= d * 0.8; } return z; };
    const vert = (p, n, k) => v.push(...p, ...n, bone, 0, 0, 0, 1, 0, 0, 0, k, 1);
    function ball(c, r, k, m) {
      const b = v.length / 16;
      for (let i = 0; i <= S; i++) for (let j = 0; j <= S; j++) {
        const a = i / S * Math.PI, o = j / S * Math.PI * 2, q = [Math.sin(a) * Math.cos(o), Math.cos(a), Math.sin(a) * Math.sin(o)];
        vert(add(c, app(m, [q[0] * r[0], q[1] * r[1], q[2] * r[2]])), app(m, norm([q[0] / r[0], q[1] / r[1], q[2] / r[2]])), k);
        if (i < S && j < S) { const x = b + i * (S + 1) + j; t.push(x, x + 1, x + S + 1, x + 1, x + S + 2, x + S + 1); }
      }
    }
    function tube(pts, r0, r1, k) {
      const b = v.length / 16, n = 6;
      pts.forEach((p, i) => {
        const d = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), a = norm(cross(d, [0.1, 0.2, 1])), c = cross(d, a), r = k === 4 ? r0 * (0.35 + 0.65 * Math.sin(Math.PI * i / (pts.length - 1)) ** 0.6) : mix(r0, r1, i / (pts.length - 1));
        for (let j = 0; j < n; j++) { const o = j / n * Math.PI * 2, q = add(mul(a, Math.cos(o)), mul(c, Math.sin(o))); vert(add(p, mul(q, r)), q, k); }
        if (i) for (let j = 0; j < n; j++) { const x = b + (i - 1) * n + j, y = b + (i - 1) * n + (j + 1) % n; t.push(x, y, x + n, y, y + n, x + n); }
      });
    }
    if (extra) { extra({ ball, tube, front, vert, tri: t, count: () => v.length / 16, on: (b) => { bone = b; } }); return { v: new Float32Array(v), i: new Uint32Array(t) }; }
    const I = rx(0);
    for (const s of [-1, 1]) {
      const z = front(0.38 * s, 1.9);
      ball([0.38 * s, 1.9, z - 0.005], [0.178, 0.18, 0.075], 1, ry(0.36 * s));
      const arch = []; for (let i = 0; i <= 14; i++) { const a = i / 7 - 1, x = 0.4 * s + a * 0.175, y = 1.82 + (1 - a * a) * 0.1 - a * s * 0.02; arch.push([x, y, front(x, y) + 0.012]); }
      tube(arch, 0.036, 0.036, 4); /* closed, smiling eye */
      const curl = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, x = s * (0.06 - Math.cos(a) * 0.06), y = 1.685 - Math.sin(a) * 0.042; curl.push([x, y, front(x, y) + 0.02]); }
      tube(curl, 0.016, 0.012, 2);
      [[1.83, 0.07], [1.72, 0], [1.61, -0.09]].forEach(([y, up]) => {
        const x = 0.76 * s, z0 = front(x, y) - 0.02, w = []; for (let i = 0; i <= 6; i++) { const k = i / 6; w.push([x + s * k * 0.4, y + up * k * 1.3 - k * k * 0.02, z0 + 0.02 + k * 0.04 - k * k * 0.16]); } tube(w, 0.0145, 0.009, 3);
      });
    }
    ball([0, 1.775, front(0, 1.775) + 0.005], [0.074, 0.05, 0.045], 2, I);
    tube([[0, 1.75, front(0, 1.75) + 0.02], [0, 1.675, front(0, 1.675) + 0.02]], 0.012, 0.012, 2);
    return { v: new Float32Array(v), i: new Uint32Array(t) };
  }

  /* ---------- Shaders ---------- */
  const HEADER = `#version 300 es
  precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
  const float D=${DIST.toFixed(1)}, WALLZ=${(-WALL).toFixed(2)}, LY=${LOOK_Y.toFixed(1)};
  const vec2 PT=vec2(${Math.cos(PITCH).toFixed(5)},${Math.sin(PITCH).toFixed(5)});
  const vec3 L=vec3(${LIGHT.map((x) => x.toFixed(5)).join(',')});
  uniform vec2 uRes,uAt; uniform float uS; uniform vec3 uC;
  const vec3 LX=normalize(cross(vec3(0.,1.,0.),L)); const vec3 LYV=cross(L,LX);
  vec3 toLight(vec3 p){ p-=uC; return vec3(dot(p,LX),dot(p,LYV),-dot(p,L))/vec3(4.2,4.2,12.)*.5+.5; }
  vec4 project(vec3 p){ p.y-=LY; vec3 v=vec3(p.x,PT.x*p.y-PT.y*p.z,PT.y*p.y+PT.x*p.z); float w=(D-v.z)/D;
    return vec4((uAt*w+uS*v.xy)/uRes*2.-w,1.6667*w-1.0667,w); }
  `;
  const SKIN = `
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; layout(location=3) in vec4 aW; layout(location=4) in vec2 aF;
  uniform vec4 uB[${BONES * 3}];
  void skin(vec3 p,vec3 n,out vec3 q,out vec3 m){ q=vec3(0.); m=vec3(0.);
    for(int k=0;k<4;k++){ int b=int(aB[k]+.5)*3; float w=aW[k]; q+=w*vec3(dot(uB[b],vec4(p,1.)),dot(uB[b+1],vec4(p,1.)),dot(uB[b+2],vec4(p,1.))); m+=w*vec3(dot(uB[b].xyz,n),dot(uB[b+1].xyz,n),dot(uB[b+2].xyz,n)); } m=normalize(m); }
  `;
  const SHADOW_FN = `
  uniform sampler2DShadow uShadow;
  float lit(vec3 p,float r,float bias,int n){ vec3 s=toLight(p); if(any(lessThan(s.xy,vec2(.01)))||any(greaterThan(s.xy,vec2(.99)))) return 1.;
    float a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), o=0.;
    for(int i=0;i<n;i++){ float k=sqrt((float(i)+.5)/float(n)), t=a+float(i)*2.39996; o+=texture(uShadow,vec3(s.xy+vec2(cos(t),sin(t))*k*r/8.4,s.z-bias)); } return o/float(n); }
  `;
  /* ---------- The look, shared by every cat and cloud on the site ----------
     Pure white with soft airbrushed grey where a form turns away, overlaps or rests; a fine ink line with small hairs around it. */
  const ax = ARM_DIR[1], g3 = (v) => v.map((x) => x.toFixed(4)).join(',');
  const LOOK = `
  uniform vec3 uToe[6]; uniform float uInk;
  float airbrush(vec3 N,vec3 V,float sh,float ao){ float e=1.-clamp(dot(N,V),0.,1.), d=dot(N,L);
    return 1.045-.31*pow(e,2.2)*mix(1.1,.45,clamp(d*.5+.5,0.,1.))-.17*(1.-sh)*smoothstep(-.3,.35,d)-.13*smoothstep(.25,-.7,d)-.55*(1.-ao)-.10*max(-N.y,0.); }
  /* Drawn details, placed in the modelling pose: ears, blush and toe lines */
  float details(vec3 P,float c){
    float s=P.x<0.?-1.:1., x=P.x*s;
    vec2 e=vec2(x-.60,P.y-2.63); e=vec2(e.x*.94-e.y*.34,e.x*.34+e.y*.94); float wide=.178*(1.-.62*smoothstep(-.12,.34,e.y));
    float in1=smoothstep(1.12,.72,length(vec2(e.x/wide,min(e.y,0.)/.25)))*smoothstep(.33,.24,e.y)*smoothstep(.05,.13,P.z+(P.y-2.6)*.12);
    if(in1>.01){ float hair=texture(uNoise,vec3((e.x*1.+e.y*.35)*3.6,e.y*.35,.4)).r; float g=mix(.56,.86,smoothstep(-.26,.3,e.y+abs(e.x)*.5)); g=mix(g,.95,.75*smoothstep(.54,.74,hair)*smoothstep(.12,-.2,e.y)); c=mix(c,g*mix(.8,1.,c),in1); }
    vec2 b=vec2(x-.6,P.y-1.69)/vec2(.165,.112); c*=1.-.20*exp(-dot(b,b)*1.25)*smoothstep(.2,.45,P.z);
    vec3 q=vec3(x,P.yz)-vec3(${g3(PAW[1])}), X; float k=0.;
    if(dot(q,q)<.13){ int j=s<0.?0:3; float g=dot(q,uToe[j+1]), z=dot(q,uToe[j+2]), a=abs(dot(q,uToe[j])), w=max(fwidth(a),1e-4); a-=.12*max(g,0.)*a;
      k=clamp((.0085-min(a,abs(a-.105)))/w+.5,0.,1.)*smoothstep(.0,.07,z)*smoothstep(-.015,.05,g+a*.25); }
    vec3 f=vec3(x,P.yz)-vec3(.42,-.29,.13); if(abs(f.x)<.2&&f.y<.2&&f.z>.1){ float a=abs(f.x), w=max(fwidth(a),1e-4); k=max(k,clamp((.0085-abs(a-.062))/w+.5,0.,1.)*smoothstep(.15,.21,f.z)*smoothstep(-.1,-.02,f.y)); }
    return mix(c,.14,k*.88); }
  vec3 paper(float c){ c=c<.9?c:.9+(1.-exp(-(c-.9)*9.))*.1; return c*mix(vec3(.985,.985,1.),vec3(1.),smoothstep(.4,.95,c)); }
  `;
  /* The toe lines always sit on the front of a paw, however the arm is turned: this gives the turn for both paws */
  const toes = (uB, yaw = 0) => [0, 1].flatMap((i) => {
    const o = (ARM + 1 + i * 2) * 12, s = i ? 1 : -1, back = (v) => norm([0, 1, 2].map((c) => (uB[o + c] * v[0] + uB[o + 4 + c] * v[1] + uB[o + 8 + c] * v[2]) * (c ? 1 : s)));
    const lift = uB[o + 4] * ax[0] * s + uB[o + 5] * ax[1] + uB[o + 6] * ax[2]; /* a raised paw shows its toes at the top */
    return [[Math.cos(yaw), 0, -Math.sin(yaw)], [0, lift > 0.45 ? 1 : -1, 0], [Math.sin(yaw), 0, Math.cos(yaw)]].flatMap(back);
  });
  /* One strand layer of fur. Hair tips that stand against the edge turn to ink */
  const FUR_BODY = (view, flags, taps = 6) => `
    float n=mix(.5,texture(uNoise,vP*2.6).r*.8+.1+(texture(uNoise,vP*.4).r-.5)*.15,uPlush);
    float th=mix(.12,.78,pow(vH,.8)), a=vH<.01?1.:smoothstep(th-.16,th+.16,n); if(a<.06) discard;
    vec3 V=normalize(${view}-vW), G=normalize(vN), N=normalize(G+(n-.5)*.028*uPlush);
    float sh=lit(vW+G*.07,.36,.005,${taps}), nv=clamp(dot(G,V),0.,1.), c=airbrush(N,V,sh,mix(1.,vAO,.62));
    c=details(vP,c-.015*(1.-vH)*uPlush); c=mix(c,.12,uPlush*smoothstep(.30,.05,nv)*smoothstep(.4,.9,vH)*smoothstep(.62,.86,vAO)*uInk);
    o=vec4(paper(c)*${flags},a);`;
  /* The ink line: the model once more, slightly larger and inside out */
  const LINE_VS = HEADER + SKIN + `
  uniform float uLine,uFur; void main(){ vec3 q,m; skin(aP,aN,q,m); q+=m*(aF.x*uFur+uLine); gl_Position=project(q); }`;
  const LINE_FS = `#version 300 es
  precision highp float; out vec4 o; void main(){ o=vec4(vec3(.085),1.); }`;
  /* Eyes: glossy black, with a soft, slightly lowered lid. e: position on the eye */
  const EYE_VS = `
  vec3 eyeShape(vec3 p,float open,out vec2 e){ vec2 c=vec2(sign(p.x)*.38,1.9); e=(p.xy-c)/vec2(.17,.18); if(open<.14) return vec3(0.,1.9,0.);
    float y=p.y-c.y; y=y>0.?y*.80:.082*tanh(y/.082); y+=.012+.016*e.x*e.x*step(y,0.); /* domed above, pushed up by the cheek below */ float b=1.-smoothstep(.14,.7,open); p.y=c.y-.012+y*mix(.25,1.,(open-.14)/.86)+b*((1.-e.x*e.x)*.08-.055); return p; }`;
  const EYE_FS = `
  float eyeTone(vec2 e,vec2 g,float open){ float show=smoothstep(.22,.5,open), c=.022+.2*show*smoothstep(.1,-1.,e.y)*smoothstep(1.,.62,length(e-g*.2));
    vec2 h=e-g*.55-vec2(-.28,.46); c=mix(c,1.,show*smoothstep(.30,.17,length(h*vec2(1.,1.25)))); h=e-g*.55-vec2(.34,-.05); return mix(c,.62,show*smoothstep(.17,.06,length(h))); }`;
  const FUR_VS = HEADER + SKIN + `
  uniform float uShells,uT; uniform vec3 uWind; out vec3 vP,vN,vW; out float vH,vAO;
  void main(){ float h=float(gl_InstanceID)/(uShells-1.); if(uShells>2.5) h=1.-h; /* outermost layer first: whatever it hides is never shaded */ vec3 q,m; skin(aP,aN,q,m);
    /* Hair leans away from the nose on the head and downward elsewhere, more toward the tips */
    vec3 flow=aP.y>1.45?normalize(vec3(aP.x,(aP.y-1.75)*.7,-.5)):vec3(0.,-1.,-.2); vec3 qf,mf; skin(aP,flow,qf,mf);
    vec3 dir=normalize(m+(mf*.55+uWind)*h);
    q+=dir*aF.x*h; vP=aP; vN=m; vW=q; vH=h; vAO=aF.y; gl_Position=project(q); }`;
  const FUR_FS = HEADER + SHADOW_FN + `
  uniform sampler3D uNoise; uniform float uPlush; in vec3 vP,vN,vW; in float vH,vAO; out vec4 o;` + LOOK + `
  void main(){ ${FUR_BODY('vec3(0.,LY+D*PT.y,D*PT.x)', 'vec3(1.)')} }`;
  /* Clouds are smooth: no strands, grey gathering softly along the lower edge */
  const CLOUD_BODY = (view, taps = 18) => `
    vec3 N=normalize(vN), V=normalize(${view}-vW); float sh=lit(vW+N*.05,.34,.005,${taps}), c=airbrush(N,V,sh,mix(1.,vAO,.5))-.16*(1.-sh)-.17*smoothstep(.15,-.95,N.y); o=vec4(paper(c),1.);`;
  const CLOUD_FS = HEADER + SHADOW_FN + `
  uniform sampler3D uNoise; in vec3 vP,vN,vW; in float vH,vAO; out vec4 o;` + LOOK + `
  void main(){ ${CLOUD_BODY('vec3(0.,LY+D*PT.y,D*PT.x)')} }`;
  const HARD_VS = HEADER + SKIN + EYE_VS + `
  uniform float uOpen; out vec3 vN,vW; out vec2 vE; flat out float vK;
  void main(){ vec3 p=aP; vK=aF.x; vE=vec2(0.);
    if(vK<1.5) p=eyeShape(p,uOpen,vE); /* the eye narrows and bends into the smiling line, which then takes over */
    if(vK>3.5&&uOpen>=.14) p=vec3(0.,1.9,0.);
    vec3 q,m; skin(p,aN,q,m); vN=m; vW=q; gl_Position=project(q); }`;
  const HARD_FS = HEADER + EYE_FS + `
  uniform float uOpen; uniform vec2 uGaze; in vec3 vN,vW; in vec2 vE; flat in float vK; out vec4 o;
  void main(){ vec3 N=normalize(vN),V=normalize(vec3(0.,LY+D*PT.y,D*PT.x)-vW),H=normalize(L+V);
    float c=.03+.05*max(N.y,0.);
    if(vK<1.5) c=eyeTone(vE,uGaze,uOpen);
    else if(vK<2.5||vK>3.5) c+=.4*pow(max(dot(N,H),0.),24.); else c=.07;
    o=vec4(vec3(c),1.); }`;
  const DEPTH_VS = HEADER + SKIN + `void main(){ vec3 q,m; skin(aP,aN,q,m); q+=m*min(aF.x,.14)*.55; vec3 s=toLight(q)*2.-1.; gl_Position=vec4(s,1.); }`;
  const DEPTH_FS = `#version 300 es
  void main(){}`;
  /* The room: wall and floor are found per pixel. Far from the cat it fades into the page colour.
     The scanlines are printed on the wall, so the cat, its cloud and its shadow always sit in front of them. */
  const SCAN = (window.NomiScan || { glsl: '' }).glsl;
  const ROOM_VS = `#version 300 es
  void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,.9999,1.); }`;
  const ROOM_FS = HEADER + SHADOW_FN + SCAN + `
  uniform sampler3D uNoise; uniform float uDpr,uSoft,uTime,uPitch,uTop,uDrift; uniform vec3 uSpot; uniform vec4 uMark[15]; uniform int uMarks; out vec4 o;
  /* depth of one claw groove at p: 0 outside, 1 at the bottom */
  float groove(vec2 p,vec4 m){ float len=.8, t=(m.y-p.y)/len; if(t<0.||t>m.z) return 0.;
    float x=p.x-m.x+t*.13+(texture(uNoise,vec3(p*vec2(.5,.9),m.w)).r-.5)*.035;
    float w=.06*sin(3.1416*pow(clamp(t/max(m.z,.05),0.,1.),.75)); return smoothstep(w,w*.25,abs(x)); }
  /* First page composition, measured from the cloud: a dense block from the upper right that steps away below, lines along the floor, a loose cluster upper left */
  float lines(vec2 s){ s.y-=uDrift; /* the wall is further away than Nomi, so it scrolls more slowly (layers.js) */ vec2 k=(s-uSpot.xy)/uSpot.z; float t=uTime;
    float e=-.12+.56*smoothstep(-.84,-.34,k.y)+.035*sin(k.y*11.+t*.16)+.02*sin(k.y*23.-t*.1);
    float m=smoothstep(e-.2,e+.07,k.x)*(1.-smoothstep(-.42,-.27,k.y)); float fe=-.32+2.6*max(k.y-.03,0.);
    m=max(m,smoothstep(fe-.08,fe+.3,k.x)*smoothstep(-.03,-.005,k.y)*(1.-smoothstep(.075,.12,k.y)));
    vec2 a=(k-vec2(-.33,-.9))/vec2(.13,.07); m=max(m,.4*exp(-dot(a,a))); m*=smoothstep(uTop,uTop+26.,s.y+uDrift+.01);
    for(int i=0;i<uMarks;i++){ vec2 z=(gl_FragCoord.xy/uDpr-uAt)/uS*1.2+vec2(0.,LY)-uMark[i].xy+vec2(0.,.01); m*=1.-.9*exp(-dot(z,z)*2.2); } /* claw marks stay readable */
    float bend=.55*smoothstep(e+.5,e-.1,k.x)+.45, y=s.y+uPitch*bend*(1.1*sin(s.x*.0062+k.y*5.+t*.22)+.55*sin(s.x*.017-t*.15+k.y*9.));
    return scanLine(s.x,y,1.,uPitch,m,t,uDpr); }
  void main(){
    vec2 q=(gl_FragCoord.xy/uDpr-uAt)/uS; vec3 d=vec3(q,-D), e=vec3(0.,0.,D);
    e=vec3(0.,-PT.y*0.+PT.y*e.z,PT.x*e.z); d=vec3(d.x,PT.x*d.y+PT.y*d.z,-PT.y*d.y+PT.x*d.z); e.y+=LY;
    float tw=(WALLZ-e.z)/d.z, tf=d.y<0.?-e.y/d.y:1e5; bool flr=tf<tw; vec3 p=e+d*min(tw,tf);
    float near=exp(-dot((p.xy-vec2(.7,2.6))*vec2(.27,.27),(p.xy-vec2(.7,2.6))*vec2(.27,.27)));
    if(flr) near*=smoothstep(4.2,.2,p.z);
    float c=.9333-.085*near;
    float ink=lines(vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr));
    /* Soft plaster, a pool of light from the upper left, and a rounded join between wall and floor */
    float gr=texture(uNoise,vec3(p.xy*1.6,p.z*1.6)).r+texture(uNoise,vec3(p.xy*.35,.5)).r-1.; c+=gr*.022*near;
    c+=.02*near*exp(-dot(p.xy-vec2(-1.2,3.6),p.xy-vec2(-1.2,3.6))*.35);
    if(near>.02){ float j=flr?smoothstep(1.3,0.,p.z-WALLZ):1., s=1.-lit(p,mix(.16,uSoft,j),.004,12); c*=1.-s*mix(.36,.27,j);
      if(flr){ vec2 k=(p.xz-vec2(.1,.15))*vec2(.4,.85); c*=1.-.26*exp(-pow(dot(k,k),2.)*1.4); } }
    c=mix(c,.045,ink*.9);
    if(!flr) for(int i=0;i<uMarks;i++){ vec4 m=uMark[i]; if(abs(p.x-m.x+.06)>.3||p.y>m.y+.1||p.y<m.y-.95) continue;
      float g=groove(p.xy,m), hi=groove(p.xy+vec2(-.022,.018),m), in2=groove(p.xy+vec2(.02,-.016),m);
      c+=max(hi-g,0.)*.05;                       /* raised lip that catches the light */
      c=mix(c,mix(.3,.1,in2),g*.93); }            /* dark cut, deeper on the shaded side */
    c=mix(.9333,c,smoothstep(0.,36.,gl_FragCoord.y/uDpr));
    c+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
    o=vec4(vec3(c),1.); }`;
  const BIT_VS = HEADER + `layout(location=0) in vec4 aBit; uniform float uDpr; out float vA; void main(){ vA=aBit.w; gl_Position=project(aBit.xyz); gl_PointSize=max(1.,floor(uS*.05*min(1.,aBit.w*2.)))*uDpr; }`;
  const BIT_FS = `#version 300 es
  precision highp float; in float vA; out vec4 o; void main(){ o=vec4(vec3(mix(.72,.5,vA)),1.); }`;

  /* ---------- Poses. Paws and feet are offsets from the hips, x is mirrored for the other side ---------- */
  const POSE = {
    sit: { hy: 0.6, st: 1, pitch: 0.05, neck: 0, shrug: 0, paw: [0.23, -0.41, 0.66], foot: [0.62, -0.45, 0.42], toe: 0.45, fp: 0, tail: [[1, -0.2, -0.25], [1, -0.02, 0.05], [1, 0.1, 0.1], [1, 0.4, 0.1], [0.45, 1, 0.05], [0, 1, 0], [0.6, 0.75, 0]] },
    crouch: { hy: 0.47, st: 0.72, pitch: 0.28, neck: -0.05, shrug: 0, paw: [0.32, -0.28, 0.72], foot: [0.68, -0.32, 0.36], toe: 0.45, fp: 0, tail: [[0.7, 0.05, -0.6], [1, 0.1, -0.2], [1, 0, 0], [0.95, 0.3, 0.1], [0.8, 0.6, 0.1], [0.5, 0.85, 0], [0.9, 0.4, 0]] },
    leap: { hy: 0, st: 1.12, pitch: 0.02, neck: 0, shrug: 0, paw: [0.42, 0.42, 0.62], foot: [0.34, -0.74, -0.12], toe: 0.1, fp: 0.9, tail: [[0.5, 0.1, -0.8], [0.95, 0.25, -0.4], [0.95, 0.3, -0.1], [1, 0, 0], [0.75, -0.6, 0], [0.1, -1, 0], [-0.3, -0.9, 0]] },
    reach: { hy: 0, st: 1.24, pitch: -0.04, neck: -0.08, shrug: 0.12, paw: [0.84, 2.0, 0.42], foot: [0.36, -0.76, 0], toe: 0.1, fp: 0.9, tail: [[0.45, 0.2, -0.8], [0.9, 0.4, -0.3], [1, 0.2, -0.1], [0.85, -0.4, 0], [0.4, -0.9, 0], [0, -1, 0], [-0.4, -0.8, 0]] },
    hang: { hy: 0, st: 1.3, pitch: -0.08, neck: -0.12, shrug: 0.18, paw: [0.84, 2.2, 0.5], foot: [0.44, -0.72, 0.28], toe: 0.15, fp: 0.75, tail: [[0, -0.35, -0.9], [0, -0.9, -0.5], [0, -1, -0.05], [0.05, -1, 0], [0.2, -1, 0], [0.6, -0.8, 0], [1, -0.2, 0]] },
    fall: { hy: 0, st: 1.1, pitch: 0.05, neck: 0, shrug: 0.05, paw: [1.08, 1.05, 0.3], foot: [0.38, -0.74, 0.12], toe: 0.2, fp: 0.6, tail: [[-0.1, 0.1, -1], [-0.1, 0.9, -0.55], [-0.1, 1, 0], [-0.15, 1, 0], [-0.3, 1, 0], [-0.4, 0.9, 0], [-0.7, 0.5, 0]] },
    land: { hy: 0.46, st: 0.7, pitch: 0.24, neck: -0.05, shrug: 0, paw: [0.52, -0.27, 0.6], foot: [0.72, -0.31, 0.3], toe: 0.5, fp: 0, tail: [[0.4, 0.4, -0.8], [0.6, 0.85, -0.2], [0.7, 0.8, 0], [0.95, 0.3, 0], [0.9, -0.4, 0], [0.4, -0.95, 0], [0, -1, 0]] },
  };
  /* Lying on the cloud: the spine points toward the visitor's left, the tail stands up behind. Tail links are given in world directions */
  const LYAW = -1, toLocal = ([x, y, z]) => [Math.cos(LYAW) * x - Math.sin(LYAW) * z, y, Math.sin(LYAW) * x + Math.cos(LYAW) * z];
  POSE.star = { ...POSE.reach, st: 1.2, shrug: 0.14, paw: [0.36, 2.1, 0.8], foot: [0.36, -0.76, -0.2], tail: POSE.reach.tail };
  POSE.lie = { hy: 0.4, st: 1.25, pitch: 1.2, neck: 0, shrug: 0, paw: [0.4, -0.2, 0.8], foot: [0.4, -0.42, -0.6], toe: 0.1, fp: 0.9, tail: [[1, -0.35, 0.1], [1, 0.25, 0.1], [0.45, 1, 0.1], [-0.2, 1, 0], [-0.2, 1, 0], [0.35, 1, 0], [1, 0.35, 0]].map(toLocal) };
  const blend = (a, b, k) => { const o = {}; for (const n in a) o[n] = n === 'tail' ? a.tail.map((d, i) => mixV(d, b.tail[i], k)) : Array.isArray(a[n]) ? mixV(a[n], b[n], k) : mix(a[n], b[n], k); return o; };

  function create(opt) {
    const { canvas, hero, box, still, mood, room, makeStar, onStart, onEnd, onSleep, onCatch } = opt;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const make = (vs, fs) => {
      const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(sh.map((x) => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; }
      return { p, u };
    };
    const set = (pr, vals) => { for (const k in vals) { const e = pr.u[k]; if (!e) continue; const [l, t] = e, v = vals[k];
      if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else gl.uniform1i(l, v); } };
    const P = { fur: make(FUR_VS, FUR_FS), hard: make(HARD_VS, HARD_FS), depth: make(DEPTH_VS, DEPTH_FS), room: make(ROOM_VS, ROOM_FS), bit: make(BIT_VS, BIT_FS), cloud: make(FUR_VS, CLOUD_FS), line: make(LINE_VS, LINE_FS) };
    const mesh = ({ v, i }) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      [[3, 0], [3, 3], [4, 6], [4, 10], [2, 14]].forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 64, o * 4); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      return { a, n: i.length };
    };
    const body = mesh(sculpt(field, 0.044, [-1.85, -0.62, -2.92], [85, 87, 95])), cloud = mesh(sculpt(puff, 0.07, [-2.7, -0.2, -1.5], [79, 25, 46], true)), extra = mesh(features());
    const bitArr = new Float32Array(48 * 4), bitVao = gl.createVertexArray(), bitBuf = gl.createBuffer();
    gl.bindVertexArray(bitVao); gl.bindBuffer(gl.ARRAY_BUFFER, bitBuf); gl.bufferData(gl.ARRAY_BUFFER, bitArr, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    const empty = gl.createVertexArray();

    const noise = new Uint8Array(32 ** 3); let seed = 7; for (let i = 0; i < noise.length; i++) { seed = (seed * 16807) % 2147483647; noise[i] = seed & 255; }
    const nTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, nTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    const SM = 1024, sTex = gl.createTexture(), sFb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    /* ---------- Layout: the sitting cat fills the box the design gives it ---------- */
    let q = 1, shells = 7, V = null;
    function layout() {
      const H = hero.getBoundingClientRect(), B = box.getBoundingClientRect(), w = Math.round(H.width), h = Math.round(H.height), dpr = Math.min(window.devicePixelRatio || 1, 1.5) * q;
      const s = B.width / 5, x = B.left - H.left + B.width / 2, floor = B.bottom - H.top - 0.1 * s;
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const small = w <= 820; V = { H, B, w, h, s, dpr, at: [x, h - (floor - LOOK_Y * s)], spot: [x, floor, B.width], top: small ? room().top - H.top : -40, pitch: small ? 7 : clamp(h / 100, 7.5, 10) };
    }
    /* Page position to a point on the wall */
    function onWall(cx, cy) {
      const H = hero.getBoundingClientRect(), a = (cx - H.left - V.at[0]) / V.s, b = (V.h - (cy - H.top) - V.at[1]) / V.s, C = Math.cos(PITCH), S = Math.sin(PITCH);
      const d = [a, C * b - S * DIST, -S * b - C * DIST], e = [0, S * DIST + LOOK_Y, C * DIST], t = (-WALL - e[2]) / d[2];
      return [e[0] + d[0] * t, e[1] + d[1] * t];
    }

    /* ---------- From a pose to bone matrices ---------- */
    const uB = new Float32Array(BONES * 12), put = (b, m, p) => { const j = J[b], o = b * 12, t = sub(p, app(m, j)); for (let r = 0; r < 3; r++) { uB[o + r * 4] = m[r]; uB[o + r * 4 + 1] = m[r + 3]; uB[o + r * 4 + 2] = m[r + 6]; uB[o + r * 4 + 3] = t[r]; } };
    function limb(b, base, from, target, l1, l2, d1, d2, pole, maxK) {
      let d = sub(target, from), L = len(d); const k = clamp(L / ((l1 + l2) * 0.985), 1, maxK); if (L > (l1 + l2) * k * 0.999) { d = mul(d, (l1 + l2) * k * 0.999 / L); L = len(d); }
      const a = l1 * k, c = l2 * k, n = norm(d), x = clamp((L * L + a * a - c * c) / (2 * L), -a, a), h = Math.sqrt(Math.max(a * a - x * x, 0));
      const side = norm(sub(pole, mul(n, dot(pole, n)))), mid = add(from, add(mul(n, x), mul(side, h))), end = add(from, d);
      put(b, mm(mm(arc(app(base, d1), norm(sub(mid, from))), base), stretch(d1, k)), from);
      put(b + 1, mm(mm(arc(app(base, d2), norm(sub(end, mid))), base), stretch(d2, k)), mid);
      return end;
    }
    const LD = [0, 1].map((i) => [norm(sub(J[LEG + i * 3 + 1], J[LEG + i * 3])), norm(sub(J[LEG + i * 3 + 2], J[LEG + i * 3 + 1])), len(sub(J[LEG + i * 3 + 1], J[LEG + i * 3])), len(sub(J[LEG + i * 3 + 2], J[LEG + i * 3 + 1]))]);
    const tailNow = POSE.sit.tail.map((d) => d.slice());
    let center = [0, 1, 0], headC = [0, 2, 0], parts = [], float = [0, 0, 0], ride = 1, sink = 0; /* float: the cloud's drift and lean. sink: how far it is pressed */
    /* f: hip position, yaw, roll, pose p, head [yaw, pitch, roll], paws and feet as world points with a weight */
    function rig(f, t, dt) {
      const p = f.p, R = mm(rz(-f.roll), mm(ry(f.yaw), rx(p.pitch))), flat = mm(rz(-f.roll), ry(f.yaw)), up = [0, 1, 0];
      const breathe = 1 + Math.sin(t * 2.1) * 0.012, st = p.st * breathe, world = (o) => add(f.hip, app(flat, o));
      const wide = p.st > 1 ? p.st ** -0.3 : p.st ** -0.5, waist = p.st > 1 ? wide - (p.st - 1) * 0.55 : wide, fat = 1 + 0.5 * (f.hk || 0), squash = [wide * fat, 0, 0, 0, st, 0, 0, 0, wide * fat];
      put(HIPS, mm(R, squash), f.hip);
      const cr = mm(R, rx(-p.pitch * 0.7)), chest = add(f.hip, app(R, mul(sub(J[CHEST], J[HIPS]), st))); put(CHEST, mm(cr, [waist * fat, 0, 0, 0, mix(1, st, 0.6), 0, 0, 0, wide * fat]), chest);
      let neck = add(chest, app(cr, add(sub(J[HEAD], J[CHEST]), [0, p.neck + (p.st - 1) * 0.12, 0]))), hr = mm(mm(rz(-f.roll * 0.9), ry(f.yaw + f.head[0])), mm(rx(f.head[1]), rz(f.head[2]))).map((v) => v * HS); if (f.hk) neck = mixV(neck, f.headAt, f.hk); put(HEAD, hr, neck);
      put(CLOUD, [1 + sink * 0.35, 0, 0, 0, 1 - sink, 0, 0, 0, 1 + sink * 0.35], [0, 0, 0]);
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, sh = add(chest, app(cr, add(sub(J[ARM + i * 2], J[CHEST]), [0, p.shrug, 0])));
        let paw = world([p.paw[0] * s, p.paw[1], p.paw[2]]); if (f.paws) paw = mixV(paw, f.paws[i], f.grip);
        limb(ARM + i * 2, cr, sh, paw, A1, A2, ARM_DIR[i], ARM_DIR[i], app(flat, [s * 1, -0.35, -0.5]), f.arm || 1.55);
        const l = LEG + i * 3, hj = add(f.hip, app(R, [J[l][0] - J[HIPS][0], (J[l][1] - J[HIPS][1]) * st, 0])); let ft = world([p.foot[0] * s, p.foot[1] + (f.kick || 0) * s, p.foot[2]]); if (f.feet) ft = mixV(ft, f.feet[i], f.grip);
        const end = limb(l, R, hj, ft, LD[i][2], LD[i][3], LD[i][0], LD[i][1], app(flat, [s * 0.8, 0.7, 0.9]), 1.2);
        put(l + 2, mm(flat, mm(ry(p.toe * s), rx(p.fp))), end);
        const e = f.ear ? f.ear[i] : 0, tall = 1 + (f.perk || 0) * 0.1; put(EAR + i, mm(mm(hr, rz(e * s)), [1, 0, 0, 0, tall, 0, 0, 0, 1]), add(neck, app(hr, sub(J[EAR + i], J[HEAD]))));
      }
      let at = add(f.hip, app(R, sub(J[TAIL], J[HIPS])));
      for (let i = 0; i < TAILS; i++) { /* each link follows a little later than the one before */
        const k = 1 - Math.exp(-dt * (16 - i * 1.6)); tailNow[i] = mixV(tailNow[i], p.tail[i], still ? 1 : k);
        const sw = Math.sin(t * 1.7 - i * 0.55) * (0.05 + i * 0.045) * (f.sway ?? 1), d = norm(app(flat, norm(add(tailNow[i], [sw, 0, sw * 0.4]))));
        put(TAIL + i, mm(arc(app(flat, [0, 0, -1]), d), flat), at); at = add(at, mul(d, TSEG));
      }
      /* Whatever rests on the cloud rides along with it */
      ride = still ? 1 : ride + ((f.air ? 0 : 1) - ride) * (1 - Math.exp(-dt * 14));
      const carry = (b, k) => {
        const c = Math.cos(float[2] * k), s = Math.sin(float[2] * k), o = b * 12;
        for (let j = 0; j < 4; j++) { const x = uB[o + j], y = uB[o + 4 + j] - (j === 3 ? 0.5 : 0); uB[o + j] = c * x - s * y + (j === 3 ? float[0] * k : 0); uB[o + 4 + j] = s * x + c * y + (j === 3 ? 0.5 + float[1] * k : 0); }
      };
      for (let b = 0; b < BONES; b++) carry(b, b === CLOUD ? 1 : ride);
      const at3 = (b, p) => { const o = b * 12; return [0, 4, 8].map((r) => uB[o + r] * p[0] + uB[o + r + 1] * p[1] + uB[o + r + 2] * p[2] + uB[o + r + 3]); };
      headC = at3(HEAD, [0, 1.95, 0.15]);
      parts = [[at3(HIPS, J[HIPS]), 0.85], [at3(CHEST, J[CHEST]), 0.6], [at3(ARM + 1, PAW[0]), 0.32], [at3(ARM + 3, PAW[1]), 0.32], ...[1, 3, 5].map((i) => [at3(TAIL + i, J[TAIL + i]), 0.36]), ...[0, 1].map((i) => [at3(EAR + i, [J[EAR + i][0] * 1.2, 2.65, 0.1]), 0.32])];
      center = [f.hip[0] * 0.5, 1.4 + (f.hip[1] - 1) * 0.45, f.hip[2] * 0.5];
    }

    /* ---------- Behaviour ----------
       One "act" at a time owns the body (a leap for a star, or a climb up the wall). Everything else is layered on top and
       can overlap safely: attention (eyelids, gaze, ears, head tilt), the cloud's springs, and the timers below. */
    const PH = [['notice', 230], ['jump', 420], ['grab', 120], ['scratch', 720], ['hold', 160], ['fall', 430], ['land', 170], ['sitback', 170], ['turn', 360]];
    const T0 = {}; { let a = 0; for (const [n, ms] of PH) { T0[n] = a; a += ms / 1000; } T0.end = a; }
    const HANG = 2.34, GRIP = 1.06, COOL = 250;
    let lie = 1, sinkV = 0;            /* lie: 0 sitting, 1 lying down */
    let sit = 0, greet = 0, jolt = 0, joy = 0, fidget = 0; /* seconds left of: sitting up, greeting, startled, happy eyes, shuffling paws */
    let act = null, queued = null, ready = 0, bits = [], asleep = true, wob = 0, wobV = 0, caught = 0;
    const marks = [], look = [0, 0], ptr = { x: 0, y: 0, on: false, at: -99 };
    const mind = { lid: 0, alert: 0, perk: 0, tilt: 0, lift: 0, gaze: [0, 0], push: [0, 0] };
    const spark = (p, v, life) => { if (bits.length < 48) bits.push({ p: p.slice(), v, life, max: life }); };
    const ease = (from, to, rate, dt) => from + (to - from) * (still ? 1 : 1 - Math.exp(-dt * rate));
    onSleep(true);

    /* World point to hero pixels (y down), plus the size of one unit there */
    function screen(p) {
      const y = p[1] - LOOK_Y, C = Math.cos(PITCH), S = Math.sin(PITCH), w = (DIST - (S * y + C * p[2])) / DIST;
      return [V.at[0] + V.s * p[0] / w, V.h - V.at[1] - V.s * (C * y - S * p[2]) / w, V.s / w];
    }
    const local = (cx, cy) => { const H = hero.getBoundingClientRect(); return [cx - H.left, cy - H.top]; };
    const inside = (q, p, r, ry = r) => { const s = screen(p); return ((q[0] - s[0]) / (r * s[2])) ** 2 + ((q[1] - s[1]) / (ry * s[2])) ** 2 < 1; };
    /* What is under this page position: 'cat', 'cloud' or null */
    function hit(cx, cy) {
      const q = local(cx, cy);
      if (inside(q, headC, 1.08, 0.95) || parts.some(([p, r]) => inside(q, p, r))) return 'cat';
      return PUFFS.some((c) => inside(q, [c[0] + float[0], c[1] + float[1], c[2]], c[3], c[4])) ? 'cloud' : null;
    }

    /* ---------- Stars: small buttons that drift around Nomi, placed from the 3D scene ---------- */
    const stars = []; let nextStar = 2.5;
    const starAt = (s, t) => s.still ? s.p : [s.p[0] + Math.sin(t * 0.7 + s.k) * 0.1, s.p[1] + Math.sin(t * 1.1 + s.k * 2) * 0.09, s.p[2]];
    function addStar() {
      const H = V.H = hero.getBoundingClientRect(), r = room(), b = r.bubble;
      for (let i = 0; i < 30; i++) {
        const side = Math.random(), u = Math.random(), v = Math.random();
        const p = side < 0.45 ? [mix(-2.1, -1.7, u), mix(2.4, 3.7, v), 1.25] : side < 0.7 ? [mix(-1.5, 1.2, u), mix(3.6, 3.85, v), 1.25] : [mix(1.2, 1.8, u), mix(3.1, 3.8, v), 1.25];
        const s = screen(p), x = s[0] + H.left, y = s[1] + H.top;
        const clear = (q) => !q || !q.width || x < q.left - 34 || x > q.right + 34 || y < q.top - 34 || y > q.bottom + 34;
        if (x < r.left + 26 || x > r.right - 34 || y < r.top + 26 || !clear(r.nav) || !clear(b) || stars.some((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 1.2)) continue;
        const star = { p, k: Math.random() * 6, born: clock, el: makeStar() };
        star.el.addEventListener('click', (e) => { e.stopPropagation(); chase(star); });
        stars.push(star); return star;
      }
      return null;
    }
    const scrolled = () => hero.getBoundingClientRect().top;
    function dropStar(star) { const i = stars.indexOf(star); if (i >= 0) stars.splice(i, 1); if (queued === star) queued = null; star.el.remove(); }
    function placeStars(t) {
      const b = greet > 0 && stars.length ? room().bubble : null, H = V.H;
      for (const s of stars.slice()) {
        const age = clock - s.born, left = 14 - age;
        if (!s.held && left <= 0) { dropStar(s); continue; }
        const q = screen(starAt(s, still ? 0 : t));
        s.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
        const covered = b && q[0] > b.left - H.left - 16 && q[0] < b.right - H.left + 16 && q[1] > b.top - scrolled() - 16 && q[1] < b.bottom - scrolled() + 16; /* never half hidden by the speech bubble */
        s.el.style.pointerEvents = covered ? 'none' : ''; s.el.style.opacity = s.held ? 1 : covered ? 0 : still ? 1 : act && act.kind === 'climb' ? 0 : clamp(Math.min(age * 2.5, left), 0, 1);
      }
    }

    /* ---------- Things the visitor can do ---------- */
    function chase(star) {
      if (star.held) return;
      if (still) { caught++; dropStar(star); onCatch(caught); joy = 2; poke(); setTimeout(() => { if (addStar()) placeStars(0); }, 3000); return; }
      star.held = true; if (act) { queued = queued || star; if (queued !== star) star.held = false; return; } /* busy: this one is next */
      const [sx, sy] = star.p = starAt(star, clock); star.k = 0; star.p[0] -= 0; star.p[1] -= 0;
      /* It catches a star in front of its chin, or a little higher for the ones near the top */
      const dir = sx < 0 ? -1 : 1, roll = clamp(sx * 0.17, -0.32, 0.32), up = clamp(sy - 2.3, 0.95, 1.45);
      begin({ kind: 'catch', t: 0, from: smooth(0, 1, lie), star, at: star.p, roll, spin: dir, hip: [clamp(sx - up * Math.sin(roll), -1.3, 1.2), Math.max(1.55, sy - up * Math.cos(roll)), 0.05], hit: {} });
    }
    function begin(a) { act = a; greet = jolt = joy = sit = 0; if (asleep) { asleep = false; onSleep(false); } onStart(a.kind); }
    function finish() { const kind = act.kind; act = null; lie = 0; sit = kind === 'catch' ? 1.9 : 2.6; ready = performance.now() + COOL; look[0] = look[1] = 0; onEnd(kind); if (queued) { const s = queued; queued = null; s.held = false; if (stars.includes(s)) chase(s); } }
    function wake() { if (act) return false; greet = 6; sit = 0; if (still) poke(); return true; }
    function bounce(cx) {
      const side = clamp((local(cx, 0)[0] - V.at[0]) / V.s / 2.2, -1, 1); if (still) { jolt = 2; poke(); return; }
      sinkV += 1.9; wobV -= side * 1.5 + (side < 0 ? -0.5 : 0.5); if (!act) { jolt = 2.4; fidget = 1; }
      for (let i = 0; i < 9; i++) { const o = i / 9 * 6.28 + 0.3; spark([Math.cos(o) * 2.2 + 0.15, 0.55 + Math.random() * 0.3, Math.sin(o) * 0.9 + 0.3], [Math.cos(o) * 0.9, 0.7 + Math.random() * 0.7, Math.sin(o) * 0.5], 0.9); }
    }
    function climb(cx, cy, now) { /* a click on the bare wall above Nomi */
      if (act || still || now < ready || !V) return false;
      layout(); const r = room();
      if (cx < r.left || cx > r.right || cy > V.B.top + V.B.height * 0.1 || cy < V.H.top) return false;
      const lo = onWall(r.left, cy)[0] + GRIP + 0.42, hi = onWall(r.right, cy)[0] - GRIP - 0.42;
      const aim = onWall(cx, cy), gx = lo < hi ? clamp(aim[0], lo, hi) : 0;
      const top = onWall(cx, gx + GRIP + 0.3 > onWall(r.nav.left, r.nav.bottom)[0] ? Math.max(r.top, r.nav.bottom + 8) : r.top)[1] - 0.64; /* the menu only lowers the ceiling where it hangs */
      const gy = Math.min(Math.max(aim[1], 3.7), top);
      begin({ kind: 'climb', t: 0, from: smooth(0, 1, lie), g: [gx, gy], roll: clamp(Math.atan2(gx, gy - 1.9), -0.44, 0.44), spin: gx < 0 ? -1 : 1, aim, cuts: [], hit: {} });
      return true;
    }

    /* ---------- Attention: decides what Nomi cares about, then eases lids, eyes, ears and head toward it ---------- */
    function attend(t, dt) {
      const h = screen(headC), q = local(ptr.x, ptr.y), dx = (q[0] - h[0]) / h[2], dy = (h[1] - q[1]) / h[2], d = Math.hypot(dx, dy);
      const fresh = ptr.on ? 1 - smooth(4.5, 7, t - ptr.at) : 0, near = fresh * (1 - smooth(2, 3.6, d)), close = fresh * (1 - smooth(1, 1.9, d));
      const over = fresh * smooth(0.5, 0.9, dy) * (1 - smooth(1.2, 2.2, Math.abs(dx))) * (1 - smooth(3, 4.5, d));
      if (mood().thinking) greet = Math.max(greet, 1);
      const star = stars.find((s) => !s.held && (t - s.born < 3.5 || Math.hypot(...sub(screen(s.p), [q[0], q[1], 0]).slice(0, 2)) < 90)) || (fresh < 0.2 && stars.find((s) => !s.held && t - s.born < 5)) || null;
      const facing = greet > 3.6; /* the first moments of a greeting are for the visitor */
      let to = [0, 0], want = 0;
      if (star && !facing) { const s = screen(starAt(star, t)); to = [(s[0] - h[0]) / h[2], (h[1] - s[1]) / h[2]]; want = 1; } else if (!facing && fresh > 0.05) { to = [dx, dy]; want = fresh; }
      const lid = joy > 0 ? 0 : greet > 0 || lie < 0.5 ? 1 : Math.max(star ? 0.95 : 0, jolt > 0 ? 0.85 : 0, near, fresh * 0.5);
      const alert = greet > 0 || lie < 0.5 ? 1 : Math.max(star ? 0.8 : 0, jolt > 0 ? 0.6 : 0, near * 0.9, fresh * 0.35);
      mind.lid += still ? lid - mind.lid : clamp(lid - mind.lid, -dt * (joy > 0 ? 7 : 1.1), dt * (jolt > 0 || star ? 3 : 1.5));
      mind.alert = ease(mind.alert, alert, 4, dt); mind.lift = ease(mind.lift, greet > 0 ? 1 : 0, 3.2, dt);
      mind.perk = ease(mind.perk, Math.max(over, star ? 1 : 0, greet > 0 ? 1 : 0, jolt > 0 ? 0.7 : 0), 9, dt);
      mind.tilt = ease(mind.tilt, greet > 0 || star ? 0 : -close * (dx < 0 ? -1 : 1) * 0.2, 4, dt);
      const L = Math.max(1, Math.hypot(...to) / 1.6), g = [to[0] / 1.6 / L * 0.42 * want, to[1] / 1.6 / L * 0.36 * want];
      mind.gaze = mind.gaze.map((v, i) => ease(v, g[i], 11, dt));
      look[0] = ease(look[0], clamp(to[0] * 0.17, -0.45, 0.45) * want, 4.5, dt); look[1] = ease(look[1], clamp(-to[1] * 0.11, -0.3, 0.2) * want, 4.5, dt);
      /* The cloud leans a little toward a pointer moving around it */
      const c = screen([0.15, 0.5, 0.3]), cx = (q[0] - c[0]) / c[2], cy = (q[1] - c[1]) / c[2], by = fresh * (1 - smooth(1.8, 3.6, Math.hypot(cx * 0.7, cy)));
      mind.push = [ease(mind.push[0], clamp(cx, -2.5, 2.5) * 0.045 * by, 3, dt), ease(mind.push[1], clamp(-cy, -1, 1) * 0.05 * by, 3, dt)];
      const nap = !act && lie > 0.8 && mind.lid < 0.12 && joy <= 0; if (nap !== asleep) { asleep = nap; onSleep(asleep); }
    }
    /* Blinks close and open the lids over about a sixth of a second */
    const blinkAt = (t) => { const c = t % 4.4, one = (a) => Math.max(0, 1 - Math.abs(c - a) / 0.085); return still ? 0 : Math.min(1, 1.3 * Math.max(one(0.1), Math.floor(t / 4.4) % 3 === 0 ? one(0.38) : 0)); };

    const mixF = (a, b, k) => ({ ...a, hip: mixV(a.hip, b.hip, k), yaw: mix(a.yaw, b.yaw, k), roll: mix(a.roll, b.roll, k), p: blend(a.p, b.p, k), head: mixV(a.head, b.head, k), headAt: b.headAt, hk: k, paws: b.paws, grip: k });
    function lying(t) {
      const br = Math.sin(t * 1.6), w = mind.alert, g = mind.lift, pad = (i) => Math.sin(clamp((1 - fidget) * 2.2 - i * 0.9, 0, 1) * Math.PI) * (fidget > 0 ? 0.16 : 0);
      return { hip: [0.98, 1.2 + br * 0.012 - sink, -0.3], yaw: LYAW, roll: wob * 0.25, p: { ...POSE.lie, st: 1.25 + br * 0.025 },
        headAt: [-0.42 - wob * 0.25, 1.24 + br * 0.018 + w * 0.1 + g * 0.2 - sink, 0.55],
        head: [0.88 + look[0] * w + g * 0.1, 0.06 - w * 0.1 - g * 0.06 + look[1] * w + br * 0.012, -0.2 + w * 0.09 + g * 0.09 + mind.tilt + wob * 0.6],
        paws: [[-1.0 - pad(0) * 0.4, 1.0 - sink + pad(0), 1.12], [-0.22 + pad(1) * 0.4, 0.98 - sink + pad(1), 1.2]] };
    }

    function animate(t, dt) {
      sinkV += (-sink * 120 - sinkV * 8.5) * dt; sink += sinkV * dt; wobV += (-wob * 75 - wobV * 5.5) * dt; wob += wobV * dt;
      sit = Math.max(0, sit - dt); greet = Math.max(0, greet - dt); jolt = Math.max(0, jolt - dt); joy = Math.max(0, joy - dt); fidget = Math.max(0, fidget - dt / 0.95);
      const drift = still ? 0 : 1; float = [mind.push[0] + Math.sin(t * 0.55) * 0.035 * drift, 0.07 + mind.push[1] + Math.sin(t * 1.05) * 0.05 * drift, -mind.push[0] * 0.22 + Math.sin(t * 0.75) * 0.01 * drift + wob * 0.09];
      const twitch = t % 5.9 < 0.45 ? Math.sin(t * 28) * 0.16 * drift : 0, perk = mind.perk, droop = (1 - mind.alert) * 0.1;
      attend(t, dt);
      const idle = { hip: [Math.sin(t * 0.8) * 0.012, POSE.sit.hy + Y0 - sink, 0], yaw: 0, roll: Math.sin(t * 0.8) * 0.012 + wob * 0.2, p: POSE.sit, head: [look[0], look[1] + Math.sin(t * 2.1 - 0.6) * 0.012, mind.tilt - look[0] * 0.18 + wob * 0.4], air: 0 };
      let f;
      if (act) f = act.kind === 'catch' ? catching(t, dt, idle) : climbing(t, dt, idle, twitch);
      else { if (sit <= 0) lie = Math.min(1, lie + dt / (still ? 0.01 : 0.6)); f = mixF(idle, lying(t), smooth(0, 1, lie)); }
      if (act) { mind.lid = f.happy ? Math.max(0, mind.lid - dt * 7) : Math.min(1, mind.lid + dt * 6); f.open = mind.lid; f.gaze = f.gaze || [0, 0]; f.perk = f.perk || 0; }
      else { f.open = mind.lid * (mind.lid > 0.3 ? 1 - blinkAt(t) : 1); f.gaze = mind.gaze; f.perk = perk; f.ear = [perk * 0.13 - droop, perk * 0.13 - droop + twitch]; }
      return f;
    }

    /* Leaping for a star, always facing the visitor */
    const CATCH = [['spot', 380], ['leap', 360], ['hug', 460], ['drop', 440], ['land', 240]];
    function catching(t, dt, idle) {
      const a = act, S = a.t; a.t += dt; let name = null, k = 1, at = 0;
      for (const [n, ms] of CATCH) { if (S < at + ms / 1000) { name = n; k = (S - at) / (ms / 1000); break; } at += ms / 1000; }
      if (!name) { finish(); return idle; }
      const w = a.at, dir = a.spin, yaw = clamp(w[0] * 0.16, -0.35, 0.35), trail = (p) => (dir > 0 ? { ...p, tail: p.tail.map(([x, y, z]) => [-x, y, z]) } : p);
      const chest = [a.hip[0] + 0.72 * Math.sin(a.roll) + yaw, a.hip[1] + 0.72 * Math.cos(a.roll), 1.02]; /* where the star ends up, held tight */
      const paws = (gap, w = a.at) => [0, 1].map((i) => [w[0] + (i ? 1 : -1) * gap * Math.cos(a.roll), w[1] - (i ? 1 : -1) * gap * Math.sin(a.roll) - 0.05, w[2] - 0.05]);
      const spot = [clamp(w[0] * 0.2, -0.4, 0.4), clamp((w[1] - 2) * 0.13, 0, 0.36)];
      if (name === 'spot') { /* eyes the star, wiggles, presses down */
        const c = smooth(0.3, 0.85, k), p = blend(POSE.sit, POSE.crouch, c), up = a.from * (1 - smooth(0, 0.75, k)), ln = smooth(0, 0.5, k);
        const f = { hip: [Math.sin(k * 26) * 0.035 * c, p.hy + Y0 - sink, -0.04 * c], yaw: yaw * c, roll: a.roll * 0.1 * c, p, head: [spot[0] * ln, -0.36 * ln, 0], gaze: spot, perk: ln, ear: [0.13 * ln, 0.13 * ln], air: 0 };
        return up ? { ...mixF(f, lying(t), up), gaze: spot, perk: ln } : f;
      }
      if (name === 'leap') {
        if (!a.hit.leap) { a.hit.leap = 1; sinkV = 2; }
        const rise = 1 - (1 - k) ** 2.1, p = k < 0.35 ? blend(POSE.crouch, POSE.leap, smooth(0, 0.3, k)) : blend(POSE.leap, POSE.star, smooth(0.35, 0.85, k));
        return { hip: [a.hip[0] * mix(k, smooth(0, 1, k), 0.5), mix(POSE.crouch.hy + Y0, a.hip[1], rise), mix(-0.04, a.hip[2], k)], yaw, roll: a.roll * smooth(0.02, 0.7, k), p: trail(p), head: [spot[0] * 0.5, mix(-0.36, -0.12, k), -a.roll * 0.25], gaze: [spot[0], spot[1] * (1 - k)], perk: 0.6, ear: [0.05, 0.05], paws: paws(mix(1.15, 0.8, smooth(0.5, 1, k))), grip: smooth(0.1, 0.8, k), air: 1, kick: Math.sin(k * Math.PI) * 0.1 };
      }
      if (name === 'hug') {
        const held = mixV(a.at, chest, smooth(0.22, 0.6, k)); if (!a.hit.hug) { a.star.p = held; a.star.k = 0; a.star.still = true; }
        if (k > 0.66 && !a.hit.hug) {
          a.hit.hug = 1; caught++; dropStar(a.star); onCatch(caught);
          for (let i = 0; i < 16; i++) { const o = i / 16 * 6.28; spark([held[0], held[1], held[2] + 0.2], [Math.cos(o) * (0.9 + Math.random() * 0.8), Math.sin(o) * (0.9 + Math.random() * 0.8) + 0.5, 0.3 * Math.random()], 0.75); }
        }
        const hang = Math.sin(k * Math.PI) * 0.07; return { hip: add(a.hip, [0, hang, 0]), yaw, roll: a.roll, p: trail(POSE.star), head: [spot[0] * 0.5, -0.12, -a.roll * 0.25], gaze: [spot[0] * 0.5, -0.2], happy: k > 0.45, ear: [0.1, 0.1], perk: 1, paws: paws(mix(0.8, 0.2, smooth(0, 0.3, k)), held).map((v) => add(v, [0, hang, 0])), grip: 1, air: 1, kick: Math.sin(k * 9) * 0.05 };
      }
      if (name === 'drop') {
        const p = blend(blend(POSE.star, POSE.fall, smooth(0, 0.4, k)), POSE.land, smooth(0.72, 1, k));
        return { hip: [a.hip[0] * (1 - smooth(0, 1, k)), mix(a.hip[1], POSE.land.hy + Y0 + 0.1, k * k), a.hip[2] * (1 - k)], yaw: yaw * (1 - k), roll: a.roll * (1 - smooth(0, 0.75, k)), p: trail(p), head: [0, mix(-0.12, 0.08, smooth(0.2, 0.8, k)), 0], gaze: [0, -0.2], ear: [-0.12, -0.12], paws: paws(0.2, chest).map((v) => add(v, [0, (POSE.land.hy + Y0 - a.hip[1]) * k * k, 0])), grip: 1 - smooth(0.2, 0.7, k), air: 1, kick: Math.sin(k * 14) * 0.08 * (1 - k) };
      }
      if (!a.hit.land) { a.hit.land = 1; joy = 0; sinkV = 2.5; wobV += dir * 0.7; for (let i = 0; i < 12; i++) { const o = i / 12 * 6.28; spark([Math.cos(o) * 0.95, Y0 + 0.12, Math.sin(o) * 0.7], [Math.cos(o) * 1.4, 0.5 + Math.random() * 0.5, Math.sin(o) * 0.8], 0.6); } }
      const p = blend(POSE.land, POSE.sit, smooth(0.35, 1, k)); joy = 1.1;
      return { hip: [0, p.hy + Y0 - sink, 0], yaw: 0, roll: 0, p, head: [0, 0.08 * (1 - k), 0], happy: 1, ear: [0.05, 0.05], air: 0 };
    }

    /* Climbing the wall with the back to the visitor */
    function climbing(t, dt, idle, tw) {
      const a = act, S = a.t, [gx, gy] = a.g, sp = a.spin; a.t += dt;
      let name = null, k = 1; for (const [n, ms] of PH) if (S < T0[n] + ms / 1000) { name = n; k = (S - T0[n]) / (ms / 1000); break; }
      if (!name) { finish(); return idle; }
      const swing = (s) => a.roll * (0.3 + 0.7 * Math.exp(-4.2 * s) * Math.cos(7.5 * s));
      const hangAt = (r) => [gx - HANG * Math.sin(r), gy - HANG * Math.cos(r), -WALL + 0.66], since = Math.max(0, S - T0.grab), back = sp * Math.PI;
      const wallPaw = (i) => [gx + (i ? -1 : 1) * GRIP, gy, -WALL + 0.17], wallFoot = (i, h) => [h[0] + (i ? -1 : 1) * 0.6, h[1] - 0.88, -WALL + 0.36];

      const trail = (p) => (sp < 0 ? { ...p, tail: p.tail.map(([x, y, z]) => [-x, y, z]) } : p); /* the tail swings to the side Nomi came from */
      if (name === 'notice') { /* looks up at the pointer, then presses down */
        const c = smooth(0.3, 0.85, k), p = blend(POSE.sit, POSE.crouch, c), ln = smooth(0, 0.4, k);
        const up = a.from * (1 - smooth(0, 0.75, k)), f = { hip: [0, p.hy + Y0 - sink, -0.06 * c], yaw: 0, roll: a.roll * 0.12 * c, p, head: [mix(look[0], clamp(a.aim[0] * 0.2, -0.5, 0.5), ln), mix(look[1], -0.42, ln), 0], ear: [-0.12 * ln, -0.12 * ln], blink: 0, air: 0 };
        return up ? mixF(f, lying(t), up) : f;
      }
      if (name === 'jump') {
        if (!a.hit.jump) { a.hit.jump = 1; sinkV = 2.2; }
        const e = hangAt(a.roll), rise = 1 - (1 - k) ** 2.1, turn = smooth(0.02, 0.52, k);
        const p = k < 0.35 ? blend(POSE.crouch, POSE.leap, smooth(0, 0.3, k)) : blend(POSE.leap, blend(POSE.reach, POSE.hang, smooth(0.7, 1, k)), smooth(0.35, 0.78, k));
        const hip = [e[0] * mix(k, smooth(0, 1, k), 0.5), mix(POSE.crouch.hy + Y0, e[1], rise) + Math.sin(k * Math.PI) * 0.03, mix(-0.06, e[2], smooth(0, 0.62, k))];
        return { hip, yaw: back * turn, roll: a.roll * smooth(0.02, 0.5, k), p: trail(p), head: [0, -0.42 + 0.17 * smooth(0.4, 1, k), 0], paws: [0, 1].map(wallPaw), feet: [0, 1].map((i) => wallFoot(i, hip)), grip: smooth(0.72, 1, k), kick: Math.sin(k * Math.PI) * 0.12, ear: [-0.1, -0.1], blink: 0, air: 1 };
      }
      if (name === 'grab' || name === 'scratch' || name === 'hold') {
        const r = swing(since), hip = hangAt(r), paws = [0, 1].map(wallPaw); hip[1] -= Math.sin(clamp(since / 0.4, 0, 1) * Math.PI) * 0.12;
        if (name === 'grab' && !a.hit.grab) { a.hit.grab = 1; for (const i of [0, 1]) for (let n = 0; n < 4; n++) spark([paws[i][0], gy + 0.05, -WALL + 0.1], [(Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.9, 0.4 + Math.random() * 0.5], 0.7); }
        let kick = 0;
        if (name === 'scratch') {
          const n = Math.min(2, Math.floor(k * 3)), w = k * 3 - n, i = n % 2 ? 0 : 1; /* world left, right, left */
          const mx = gx + [-0.31, 0.31, 0][n], my = gy + 0.56, lift = smooth(0, 0.3, w), drag = smooth(0.36, 0.72, w), home = smooth(0.78, 1, w);
          const pw = paws[i], y = mix(my - 0.12, my - 0.88, drag);
          paws[i] = [mix(mix(pw[0], mx - drag * 0.13, lift), pw[0], home), mix(mix(pw[1], y, lift), pw[1], home), -WALL + 0.17 + Math.sin(clamp(w / 0.36, 0, 1) * Math.PI) * 0.22 + Math.sin(home * Math.PI) * 0.15];
          a.cuts[n] = [mx, my, drag, n * 0.37 + gx * 0.21];
          if (drag > 0.02 && drag < 0.98 && Math.random() < dt * 34) spark([paws[i][0], paws[i][1] + 0.12, -WALL + 0.06], [(Math.random() - 0.5) * 0.9, Math.random() * 0.4, 0.3 + Math.random() * 0.6], 0.8);
          hip[1] -= drag * (1 - home) * 0.07; hip[0] += (i ? -1 : 1) * 0.05 * lift * (1 - home); kick = Math.sin(k * 20) * 0.05;
        }
        if (name === 'hold' && a.cuts.length) { /* new marks replace older ones in the same place */
          for (let i = marks.length - 1; i >= 0; i--) if (a.cuts.some((c) => Math.abs(c[0] - marks[i][0]) < 0.22 && Math.abs(c[1] - marks[i][1]) < 0.7)) marks.splice(i, 1);
          marks.push(...a.cuts); a.cuts = []; while (marks.length > 9) marks.shift();
        }
        const low = 1 - smooth(2.3, 3.1, hip[1]), tail = low ? POSE.hang.tail.map((d, i) => mixV(d, [[0.4, 0.1, -0.8], [0.9, 0.3, -0.3], [1, 0.2, 0], [0.9, -0.3, 0], [0.5, -0.8, 0], [-0.1, -1, 0], [-0.7, -0.6, 0]][i], low)) : POSE.hang.tail;
        return { hip, yaw: back, roll: r, p: trail({ ...POSE.hang, tail }), head: [Math.sin(since * 6) * 0.05, -0.25, 0], paws, feet: [0, 1].map((i) => wallFoot(i, hip)), grip: 1, kick, ear: [0, tw], blink: 0, air: 1, sway: 1.6 };
      }
      if (name === 'fall') {
        const r = swing(T0.fall - T0.grab), h = hangAt(r), p = blend(blend(POSE.hang, POSE.fall, smooth(0, 0.4, k)), POSE.land, smooth(0.72, 1, k)), hip = [h[0] * (1 - smooth(0, 1, k)), mix(h[1], POSE.land.hy + Y0 + 0.1, k * k), mix(h[2], 0, smooth(0.05, 0.95, k))];
        return { hip, yaw: back, roll: r * (1 - smooth(0, 0.6, k)), p: trail(p), head: [0, mix(-0.25, 0.12, smooth(0.2, 0.8, k)), 0], paws: [0, 1].map(wallPaw), feet: [0, 1].map((i) => wallFoot(i, h)), grip: 1 - smooth(0, 0.22, k), kick: Math.sin(k * 15) * 0.1 * (1 - k), ear: [0.12, 0.12], blink: 0, air: 1 };
      }
      if (name === 'land') {
        if (!a.hit.land) { a.hit.land = 1; sinkV = 3.4; for (let i = 0; i < 14; i++) { const o = i / 14 * 6.28; spark([Math.cos(o) * 0.95, Y0 + 0.12, Math.sin(o) * 0.7], [Math.cos(o) * 1.5, 0.5 + Math.random() * 0.5, Math.sin(o) * 0.9], 0.6); } }
        const p = { ...POSE.land, hy: POSE.land.hy + 0.1 * (1 - smooth(0, 0.25, k)) - 0.03 * Math.sin(k * Math.PI) };
        return { hip: [0, p.hy + Y0 - sink, 0], yaw: back, roll: 0, p, head: [0, 0.12, 0], ear: [0.1, 0.1], blink: 0, air: 0 };
      }
      if (name === 'sitback') { const p = blend(POSE.land, POSE.sit, smooth(0, 0.7, k)); p.st += Math.sin(clamp(k / 0.8, 0, 1) * Math.PI) * 0.05; return { hip: [0, p.hy + Y0 - sink, 0], yaw: back, roll: 0, p, head: [-sp * -0.5 * smooth(0.5, 1, k), 0, 0], ear: [tw, 0], blink: 0, air: 0 }; }
      /* turn: a small hop round to face the visitor */
      const hop = Math.sin(k * Math.PI), p = blend(POSE.sit, POSE.crouch, 0.35 * Math.sin(clamp((k - 0.7) / 0.3, 0, 1) * Math.PI));
      p.paw = [p.paw[0], p.paw[1] + 0.12 * hop, p.paw[2]]; p.foot = [mix(p.foot[0], 0.45, hop * 0.5), p.foot[1] - 0.05 * hop, p.foot[2]];
      return { hip: [0, p.hy + Y0 + 0.3 * hop - sink, 0], yaw: back + sp * Math.PI * smooth(0.05, 0.92, k), roll: 0, p, head: [sp * 0.5 * (1 - smooth(0.3, 0.9, k)), 0, 0], ear: [0, 0], blink: 0, air: hop * 0.5 };
    }

    /* ---------- Drawing ---------- */
    function draw(f) {
      const view = { uRes: [V.w, V.h], uAt: V.at, uS: V.s, uC: center, uDpr: V.dpr, uShadow: 0, uNoise: 1 };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sFb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.depth.p); set(P.depth, { ...view, uB }); gl.bindVertexArray(body.a); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(cloud.a); gl.drawElements(gl.TRIANGLES, cloud.n, gl.UNSIGNED_INT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);

      gl.depthMask(false); gl.useProgram(P.room.p); const all = act && act.cuts ? [...marks, ...act.cuts.filter(Boolean)] : marks, mk = new Float32Array(60); all.forEach((c, i) => mk.set(c, i * 4));
      set(P.room, { ...view, uSoft: mix(0.62, 0.3, f.air), uTime: still ? 4 : clock, uSpot: V.spot, uTop: V.top, uDrift: depth(), uPitch: V.pitch, uMark: mk, uMarks: all.length }); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);

      gl.useProgram(P.hard.p); set(P.hard, { ...view, uB, uOpen: f.open, uGaze: f.gaze }); gl.bindVertexArray(extra.a); gl.drawElements(gl.TRIANGLES, extra.n, gl.UNSIGNED_INT, 0);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(P.fur.p); set(P.fur, { ...view, uB, uToe: toes(uB), uInk: 0.9, uShells: shells, uWind: wind, uPlush: 1 }); gl.bindVertexArray(body.a); gl.drawElementsInstanced(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0, shells);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(P.cloud.p); set(P.cloud, { ...view, uB, uShells: 2, uWind: [0, 0, 0] }); gl.bindVertexArray(cloud.a); gl.drawElementsInstanced(gl.TRIANGLES, cloud.n, gl.UNSIGNED_INT, 0, 1);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.useProgram(P.line.p); set(P.line, { ...view, uB, uLine: 1.3 / V.s, uFur: 0.6 }); gl.bindVertexArray(body.a); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0);
      set(P.line, { uFur: 0, uLine: 1.35 / V.s }); gl.bindVertexArray(cloud.a); gl.drawElements(gl.TRIANGLES, cloud.n, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE);
      if (bits.length) { bits.forEach((b, i) => bitArr.set([...b.p, b.life / b.max], i * 4)); gl.useProgram(P.bit.p); set(P.bit, view); gl.bindVertexArray(bitVao); gl.bindBuffer(gl.ARRAY_BUFFER, bitBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bitArr); gl.drawArrays(gl.POINTS, 0, bits.length); }
    }

    const depth = () => (window.NomiLayers ? window.NomiLayers.home.wall : 0); let drawn = 0;
    let last = 0, was = null, wind = [0, 0, 0], slow = 0, seen = 0, visible = true, clock = 0;
    function step(dt) {
      clock += dt; const f = animate(still ? 1 : clock, dt); rig(f, still ? 1 : clock, dt);
      /* Fur trails behind fast movement */
      if (was && dt > 0) wind = still ? [0, 0, 0] : mixV(wind, mul(sub(was, f.hip), clamp(0.12 / dt, 0, 8)).map((v) => clamp(v, -0.9, 0.9)), 1 - Math.exp(-dt * 12)); was = f.hip;
      for (const b of bits) { b.life -= dt; b.v[1] -= 4.5 * dt; b.p = add(b.p, mul(b.v, dt)); if (b.p[1] < 0.03) { b.p[1] = 0.03; b.v = mul(b.v, 0.5); b.v[1] = 0; } } bits = bits.filter((b) => b.life > 0);
      if (!still) { nextStar -= dt; if (nextStar <= 0) { nextStar = stars.length < 2 && !act && addStar() ? (clock - ptr.at < 8 ? 8 : 15) + Math.random() * 5 : 1.5; } /* rarer when nobody is around, so Nomi gets some sleep */ placeStars(clock); }
      return f;
    }
    const frame = (dt) => draw(step(dt));
    /* Reduced motion: no loop. Jump straight to the settled pose whenever something changes */
    let relax; function poke() { if (!V) return; ptr.at = clock; const hold = greet, g2 = jolt, j2 = joy; for (let i = 0; i < 6; i++) { greet = hold; jolt = g2; joy = j2; frame(0.016); } placeStars(0); clearTimeout(relax); relax = setTimeout(() => { greet = jolt = joy = 0; ptr.on = false; for (let i = 0; i < 6; i++) frame(0.016); placeStars(0); }, 7000); }
    function loop(now) {
      requestAnimationFrame(loop);
      const gap = now - last, busy = act || bits.length || Math.abs(sinkV) > 0.02 || (depth() !== drawn && hero.clientWidth > 820); if (!visible || document.hidden || (!busy && gap < 30)) return; /* full speed only while moving */
      last = now; drawn = depth(); frame(Math.min(gap, 50) / 1000);
      /* Step quality down on slow graphics, judged while the cat is moving */
      if (act && gap < 400) { slow += gap; if (++seen === 40) { if (slow / 40 > 21 && q > 0.65) { q -= 0.2; shells = Math.max(5, shells - 1); layout(); frame(0); } slow = seen = 0; } }
    }
    layout(); frame(0.016); canvas.classList.add('ready'); if (still && addStar()) placeStars(0);
    new ResizeObserver(() => { if (hero.clientWidth === Math.round(V.w) && hero.clientHeight === Math.round(V.h)) return; stars.slice().forEach(dropStar); if (act) { const kind = act.kind; act = null; lie = 1; onEnd(kind); } layout(); frame(0.016); if (still && addStar()) placeStars(0); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "-2px" }).observe(hero);
    if (!still) requestAnimationFrame(loop);
    return window.Nomi3D.cat = {
      point(x, y) { ptr.x = x; ptr.y = y; ptr.on = true; ptr.at = clock; }, leave() { ptr.at = Math.min(ptr.at, clock - 4.5); },
      stay(sec) { if (!act) greet = Math.min(3.5, Math.max(greet, sec)); },
      /* A click close to a star counts as a click on it */
      grab(x, y) { const p = local(x, y), s = stars.find((o) => { const c = screen(starAt(o, still ? 0 : clock)); return o.el.style.opacity > 0 && Math.hypot(c[0] - p[0], c[1] - p[1]) < 72; }); if (s) chase(s); return !!s; },
      hit, wake, bounce, climb: (x, y) => climb(x, y, performance.now()),
      get busy() { return !!act; }, get asleep() { return asleep; },
      /* Where a speech bubble should point: just above the head, in hero pixels */
      get mouth() { return screen([-0.42, 3.42, 0.5]); },
      /* For checks: hold a pose, or read the state */
      test: { step(sec, d = 0.02) { for (let i = 0; i < sec / d; i++) step(d); frame(0.001); }, star(p) { const s = addStar(); if (s) { s.p = p || s.p; } return s && s.p; }, chase() { if (stars[0]) chase(stars[0]); } },
      get info() { return { q, shells, s: V.s, act: act && act.kind, lie, asleep, greet, stars: stars.length, caught, queued: !!queued, ...mind, sink, wob }; },
    };
  }
  /* The same cat, meshed a little coarser, for other sections */
  const even = (p, parts = PARTS) => { let d = 9, t = 9; for (const [b, k, f] of parts) if (b >= TAIL && b < EAR) t = Math.min(t, f(p)); else d = smin(d, f(p), k); return smin(d, t, 0.1); }; even.near = field.near; /* an even tail, seen from the side there */
  const sculptLite = () => sculpt(even, 0.055, [-1.85, -0.62, -2.92], [69, 70, 77]);
  const sculptFine = () => sculpt(even, 0.045, [-1.85, -0.62, -2.92], [84, 86, 94]); /* for close views */
  const sculptBank = () => sculpt(puff, 0.08, [-2.7, -0.2, -1.5], [70, 23, 40], true);
  window.Nomi3D = { create, kit: { sculptBank, sculptFine, norm, add, sub, mul, dot, cross, len, clamp, mix, mixV, smooth, rx, ry, rz, app, mm, stretch, arc, HS, DIST, PITCH, LOOK_Y, HIPS, CHEST, HEAD, ARM, LEG, TAIL, EAR, CLOUD, BONES, TAILS, TSEG, J, ARM_DIR, PAW, A1, A2, POSE, blend, features, sculptLite, sculptSeat, toes, LOOK, FUR_BODY, CLOUD_BODY, LINE_VS, LINE_FS, EYE_VS, EYE_FS, HEADER, SKIN, SHADOW_FN, FUR_VS, DEPTH_VS, DEPTH_FS } };
})();
