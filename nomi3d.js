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
    PARTS.push([EAR + i, 0.1, (p) => -smin(-cone(p, J[EAR + i], [0.68 * s, 2.88, 0.06], 0.38, 0.115, 1.6), ell(p, [0.56 * s, 2.56, 0.34], [0.22, 0.3, 0.19]), 0.05)]);
  }
  for (let i = 0; i < TAILS; i++) PARTS.push([TAIL + i, 0.1, (p) => cone(p, J[TAIL + i], add(J[TAIL + i], [0, 0, -TSEG]), 0.215 + i * 0.006, 0.221 + i * 0.006 + (i === TAILS - 1 ? 0.02 : 0))]);
  const field = (p, parts = PARTS) => { let d = 9; for (const [, k, f] of parts) d = smin(d, f(p), k); return d; };
  /* Only volumes close to p can shape the surface there; skipping the rest makes sculpting much quicker */
  field.near = (p, reach) => { const d = PARTS.map((q) => q[2](p)), lo = Math.min(...d) + reach; return PARTS.filter((q, i) => d[i] < lo); };

  /* The cloud: overlapping puffs with a soft flat underside. Each is centre x, y, z then radius x, y, z */
  const PUFFS = [[-1.62, 0.46, 0.35, 0.78, 0.55, 0.75], [-0.62, 0.42, 0.62, 0.85, 0.53, 0.78], [0.35, 0.42, 0.66, 0.85, 0.56, 0.78], [1.2, 0.62, 0.35, 0.78, 0.62, 0.72], [1.95, 0.38, 0.25, 0.55, 0.42, 0.6], [-0.6, 0.45, -0.3, 1.1, 0.52, 0.7], [0.3, 0.45, -0.45, 1.2, 0.52, 0.65], [2.05, 0.62, -0.45, 0.5, 0.52, 0.5]];
  const puff = (p) => { let d = 9; for (const c of PUFFS) d = smin(d, ell(p, c, [c[3], c[4], c[5]]), 0.2); return -smin(-d, p[1] - 0.02, 0.36); };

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
      let fur = top >= EAR ? 0.01 : 0.03;
      for (const i of [0, 1]) { fur = mix(0.024, fur, smooth(0.16, 0.5, len(sub(p, PAW[i])))); fur = mix(0.024, fur, smooth(0.2, 0.5, len(sub(p, FOOT[i])))); }
      fur = mix(fur, 0.014, face);
      out.push(...p, ...n, ...w.map((x) => x[0]), ...w.map((x) => x[1] / sum), fur, clamp(ao, 0.35, 1));
    }
    return { v: new Float32Array(out), i: new Uint32Array(tri) };
  }

  /* Eyes, nose, mouth and whiskers sit on the head surface. kind: 1 eye, 2 nose and mouth, 3 whisker */
  function features() {
    const v = [], t = [], S = 16;
    const front = (x, y) => { let z = 1.4; for (let i = 0; i < 60; i++) { const d = field([x, y, z]); if (d < 0.002) break; z -= d * 0.8; } return z; };
    const vert = (p, n, k) => v.push(...p, ...n, HEAD, 0, 0, 0, 1, 0, 0, 0, k, 1);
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
    const I = rx(0);
    for (const s of [-1, 1]) {
      const z = front(0.38 * s, 1.9);
      ball([0.38 * s, 1.9, z - 0.005], [0.165, 0.18, 0.075], 1, ry(0.36 * s));
      const arch = []; for (let i = 0; i <= 14; i++) { const a = i / 7 - 1, x = 0.4 * s + a * 0.175, y = 1.82 + (1 - a * a) * 0.1 - a * s * 0.02; arch.push([x, y, front(x, y) + 0.012]); }
      tube(arch, 0.036, 0.036, 4); /* closed, smiling eye */
      const curl = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, x = s * (0.06 - Math.cos(a) * 0.06), y = 1.685 - Math.sin(a) * 0.042; curl.push([x, y, front(x, y) + 0.02]); }
      tube(curl, 0.013, 0.011, 2);
      [[1.83, 0.07], [1.72, 0], [1.61, -0.09]].forEach(([y, up]) => {
        const x = 0.76 * s, z0 = front(x, y) - 0.02, w = []; for (let i = 0; i <= 6; i++) { const k = i / 6; w.push([x + s * k * 0.38, y + up * k * 1.3 - k * k * 0.03, z0 + 0.02 + k * 0.04 - k * k * 0.16]); } tube(w, 0.0125, 0.007, 3);
      });
    }
    ball([0, 1.775, front(0, 1.775) + 0.005], [0.068, 0.046, 0.045], 2, I);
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
  const FUR_VS = HEADER + SKIN + `
  uniform float uShells,uT; uniform vec3 uWind; out vec3 vP,vN,vW; out float vH,vAO;
  void main(){ float h=float(gl_InstanceID)/(uShells-1.); vec3 q,m; skin(aP,aN,q,m);
    /* Hair leans away from the nose on the head and downward elsewhere, more toward the tips */
    vec3 flow=aP.y>1.45?normalize(vec3(aP.x,(aP.y-1.75)*.7,-.5)):vec3(0.,-1.,-.2); vec3 qf,mf; skin(aP,flow,qf,mf);
    vec3 dir=normalize(m+(mf*.55+uWind)*h);
    q+=dir*aF.x*h; vP=aP; vN=m; vW=q; vH=h; vAO=aF.y; gl_Position=project(q); }`;
  const FUR_FS = HEADER + SHADOW_FN + `
  uniform sampler3D uNoise; uniform float uPlush; in vec3 vP,vN,vW; in float vH,vAO; out vec4 o;
  void main(){
    float n=mix(.5,texture(uNoise,vP*2.6).r*.8+.1+(texture(uNoise,vP*.4).r-.5)*.15,uPlush);
    float th=mix(.12,.74,pow(vH,.8)), a=vH<.01?1.:smoothstep(th-.16,th+.16,n); if(a<.06) discard;
    vec3 N=normalize(vN+(vec3(texture(uNoise,vP*.6+.3).r,texture(uNoise,vP*.6+.6).r,n)-.5)*.035*uPlush);
    vec3 V=normalize(vec3(0.,LY+D*PT.y,D*PT.x)-vW);
    float sh=lit(vW+vN*.07,.16,.005,vH<.01?6:4), w=clamp(dot(N,L)*.62+.38,0.,1.), nv=clamp(dot(normalize(vN),V),0.,1.);
    float ao=mix(.5,1.,vAO)*mix(1.,mix(.95,1.,vH),uPlush);
    float c=(.57+.12*N.y)*ao+.52*w*mix(.32,1.,sh)*mix(.8,1.,ao);
    c*=mix(.83,1.,smoothstep(0.,.65,nv)); c+=pow(1.-nv,3.)*.08*max(N.y,0.);
    vec2 e=vec2(abs(vP.x)-.565,vP.y-2.59); e=vec2(e.x*.95-e.y*.31,e.x*.31+e.y*.95);
    c=mix(c,.6+.16*c,.92*smoothstep(1.15,.7,length(e/vec2(.205,.285)))*smoothstep(.06,.14,vP.z+(vP.y-2.6)*.1));
    c=c<.86?c:.86+(1.-exp(-(c-.86)*4.))*.14;
    o=vec4(vec3(c)*vec3(1.,.998,.994),a); }`;
  const HARD_VS = HEADER + SKIN + `
  uniform float uBlink; out vec3 vN,vW,vB; flat out float vK;
  void main(){ vec3 p=aP; vK=aF.x; if((vK<1.5&&uBlink>.5)||(vK>3.5&&uBlink<.5)) p=vec3(0.,1.9,0.); /* open or closed eyes, the other pair hides inside the head */
    vec3 q,m; skin(p,aN,q,m); vN=m; vW=q; vB=aN; gl_Position=project(q); }`;
  const HARD_FS = HEADER + `
  uniform float uBlink; in vec3 vN,vW,vB; flat in float vK; out vec4 o;
  void main(){ vec3 N=normalize(vN),V=normalize(vec3(0.,LY+D*PT.y,D*PT.x)-vW),H=normalize(L+V),B=normalize(vB);
    float c=.03+.05*max(N.y,0.);
    if(vK<1.5){ if(uBlink<.5){ c+=.1*pow(1.-max(dot(N,V),0.),2.)+.16*smoothstep(.55,1.,dot(B,normalize(vec3(.25,-.75,.75))));
      c=mix(c,1.,smoothstep(.93,.95,dot(B,normalize(vec3(-.5,.72,.85))))); c=mix(c,.75,smoothstep(.985,.99,dot(B,normalize(vec3(.5,-.28,.9))))); } }
    else if(vK<2.5||vK>3.5) c+=.4*pow(max(dot(N,H),0.),24.); else c=.3;
    o=vec4(vec3(c),1.); }`;
  const DEPTH_VS = HEADER + SKIN + `void main(){ vec3 q,m; skin(aP,aN,q,m); q+=m*min(aF.x,.14)*.55; vec3 s=toLight(q)*2.-1.; gl_Position=vec4(s,1.); }`;
  const DEPTH_FS = `#version 300 es
  void main(){}`;
  /* The room: wall and floor are found per pixel. Far from the cat it fades into the page colour. */
  const ROOM_VS = `#version 300 es
  void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,.9999,1.); }`;
  const ROOM_FS = HEADER + SHADOW_FN + `
  uniform sampler3D uNoise; uniform sampler2D uDecor; uniform float uDpr,uSoft; uniform vec4 uMark[15]; uniform int uMarks; out vec4 o;
  /* depth of one claw groove at p: 0 outside, 1 at the bottom */
  float groove(vec2 p,vec4 m){ float len=.8, t=(m.y-p.y)/len; if(t<0.||t>m.z) return 0.;
    float x=p.x-m.x+t*.13+(texture(uNoise,vec3(p*vec2(.5,.9),m.w)).r-.5)*.035;
    float w=.06*sin(3.1416*pow(clamp(t/max(m.z,.05),0.,1.),.75)); return smoothstep(w,w*.25,abs(x)); }
  void main(){
    vec2 q=(gl_FragCoord.xy/uDpr-uAt)/uS; vec3 d=vec3(q,-D), e=vec3(0.,0.,D);
    e=vec3(0.,-PT.y*0.+PT.y*e.z,PT.x*e.z); d=vec3(d.x,PT.x*d.y+PT.y*d.z,-PT.y*d.y+PT.x*d.z); e.y+=LY;
    float tw=(WALLZ-e.z)/d.z, tf=d.y<0.?-e.y/d.y:1e5; bool flr=tf<tw; vec3 p=e+d*min(tw,tf);
    float near=exp(-dot((p.xy-vec2(.7,2.6))*vec2(.27,.27),(p.xy-vec2(.7,2.6))*vec2(.27,.27)));
    if(flr) near*=smoothstep(4.2,.2,p.z);
    float c=.9333-.085*near;
    vec4 dc=texture(uDecor,gl_FragCoord.xy/uDpr/uRes); c=mix(c,dc.r/max(dc.a,.01),dc.a); /* flat pixel clouds and planet on the wall */
    /* Soft plaster, a pool of light from the upper left, and a rounded join between wall and floor */
    float gr=texture(uNoise,vec3(p.xy*1.6,p.z*1.6)).r+texture(uNoise,vec3(p.xy*.35,.5)).r-1.; c+=gr*.022*near;
    c+=.02*near*exp(-dot(p.xy-vec2(-1.2,3.6),p.xy-vec2(-1.2,3.6))*.35);
    if(near>.02){ float j=flr?smoothstep(1.3,0.,p.z-WALLZ):1., s=1.-lit(p,mix(.16,uSoft,j),.004,12); c*=1.-s*mix(.36,.27,j);
      if(flr){ vec2 k=(p.xz-vec2(.1,.15))*vec2(.4,.85); c*=1.-.26*exp(-pow(dot(k,k),2.)*1.4); } }
    if(!flr) for(int i=0;i<uMarks;i++){ vec4 m=uMark[i]; if(abs(p.x-m.x+.06)>.3||p.y>m.y+.1||p.y<m.y-.95) continue;
      float g=groove(p.xy,m), hi=groove(p.xy+vec2(-.022,.018),m), in2=groove(p.xy+vec2(.02,-.016),m);
      c+=max(hi-g,0.)*.05;                       /* raised lip that catches the light */
      c=mix(c,mix(.3,.1,in2),g*.93); }            /* dark cut, deeper on the shaded side */
    c=mix(mix(.9333,dc.r/max(dc.a,.01),dc.a),c,smoothstep(0.,36.,gl_FragCoord.y/uDpr));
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
  POSE.lie = { hy: 0.4, st: 1.25, pitch: 1.2, neck: 0, shrug: 0, paw: [0.4, -0.2, 0.8], foot: [0.4, -0.42, -0.6], toe: 0.1, fp: 0.9, tail: [[1, -0.35, 0.1], [1, 0.25, 0.1], [0.45, 1, 0.1], [-0.2, 1, 0], [-0.2, 1, 0], [0.35, 1, 0], [1, 0.35, 0]].map(toLocal) };
  const blend = (a, b, k) => { const o = {}; for (const n in a) o[n] = n === 'tail' ? a.tail.map((d, i) => mixV(d, b.tail[i], k)) : Array.isArray(a[n]) ? mixV(a[n], b[n], k) : mix(a[n], b[n], k); return o; };

  function create(opt) {
    const { canvas, hero, box, still, mood, room, decor, onStart, onEnd, onSleep } = opt;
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
    const P = { fur: make(FUR_VS, FUR_FS), hard: make(HARD_VS, HARD_FS), depth: make(DEPTH_VS, DEPTH_FS), room: make(ROOM_VS, ROOM_FS), bit: make(BIT_VS, BIT_FS) };
    const mesh = ({ v, i }) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      [[3, 0], [3, 3], [4, 6], [4, 10], [2, 14]].forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 64, o * 4); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      return { a, n: i.length };
    };
    const body = mesh(sculpt(field, 0.044, [-1.85, -0.62, -2.92], [85, 87, 95])), cloud = mesh(sculpt(puff, 0.08, [-2.7, -0.2, -1.5], [70, 24, 40], true)), extra = mesh(features());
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
    const dTex = gl.createTexture(), dCan = document.createElement('canvas'); let dKey = '';
    let q = 1, shells = 7, V = null;
    function layout() {
      const H = hero.getBoundingClientRect(), B = box.getBoundingClientRect(), w = Math.round(H.width), h = Math.round(H.height), dpr = Math.min(window.devicePixelRatio || 1, 1.5) * q;
      const s = B.width / 5, x = B.left - H.left + B.width / 2, floor = B.bottom - H.top - 0.1 * s;
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      V = { H, B, w, h, s, dpr, at: [x, h - (floor - LOOK_Y * s)] };
      const key = [w, h, x, floor, s].map(Math.round).join(); if (key === dKey) return; dKey = key; /* flat artwork behind the cat */
      dCan.width = w * 2; dCan.height = h * 2; const c = dCan.getContext('2d'); c.scale(dCan.width / w, dCan.height / h); decor(c, { w, h, x, floor, u: s / 162 });
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dCan);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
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
    let center = [0, 1, 0];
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
        limb(ARM + i * 2, cr, sh, paw, A1, A2, ARM_DIR[i], ARM_DIR[i], app(flat, [s * 1, -0.35, -0.5]), 1.55);
        const l = LEG + i * 3, hj = add(f.hip, app(R, [J[l][0] - J[HIPS][0], (J[l][1] - J[HIPS][1]) * st, 0])); let ft = world([p.foot[0] * s, p.foot[1] + (f.kick || 0) * s, p.foot[2]]); if (f.feet) ft = mixV(ft, f.feet[i], f.grip);
        const end = limb(l, R, hj, ft, LD[i][2], LD[i][3], LD[i][0], LD[i][1], app(flat, [s * 0.8, 0.7, 0.9]), 1.2);
        put(l + 2, mm(flat, mm(ry(p.toe * s), rx(p.fp))), end);
        const e = f.ear ? f.ear[i] : 0; put(EAR + i, mm(hr, rz(e * s)), add(neck, app(hr, sub(J[EAR + i], J[HEAD]))));
      }
      let at = add(f.hip, app(R, sub(J[TAIL], J[HIPS])));
      for (let i = 0; i < TAILS; i++) { /* each link follows a little later than the one before */
        const k = 1 - Math.exp(-dt * (16 - i * 1.6)); tailNow[i] = mixV(tailNow[i], p.tail[i], still ? 1 : k);
        const sw = Math.sin(t * 1.7 - i * 0.55) * (0.05 + i * 0.045) * (f.sway ?? 1), d = norm(app(flat, norm(add(tailNow[i], [sw, 0, sw * 0.4]))));
        put(TAIL + i, mm(arc(app(flat, [0, 0, -1]), d), flat), at); at = add(at, mul(d, TSEG));
      }
      center = [f.hip[0] * 0.5, 1.4 + (f.hip[1] - 1) * 0.45, f.hip[2] * 0.5];
    }

    /* ---------- Behaviour ---------- */
    const PH = [['notice', 230], ['jump', 420], ['grab', 120], ['scratch', 720], ['hold', 160], ['fall', 430], ['land', 170], ['sitback', 170], ['turn', 360]];
    const T0 = {}; { let a = 0; for (const [n, ms] of PH) { T0[n] = a; a += ms / 1000; } T0.end = a; }
    const HANG = 2.34, GRIP = 1.06,  COOL = 250;
    let lie = 1, awake = 0, asleep = true, sink = 0, sinkV = 0; /* lie: 0 sitting, 1 lying down. sink: how far the cloud is pressed */
    onSleep(true);
    let act = null, ready = 0, bits = [];
    const marks = [], look = [0, 0], ptr = { x: 0, y: 0, on: false };
    const spark = (p, v, life) => { if (bits.length < 48) bits.push({ p: p.slice(), v, life, max: life }); };

    function start(cx, cy, now) {
      if (act || still || now < ready || !V) return;
      layout(); const r = room();
      if (cx < r.left || cx > r.right || cy > V.B.top + V.B.height * 0.1 || cy < V.H.top) return;
      const lo = onWall(r.left, cy)[0] + GRIP + 0.42, hi = onWall(r.right, cy)[0] - GRIP - 0.42;
      const aim = onWall(cx, cy), gx = lo < hi ? clamp(aim[0], lo, hi) : 0, b = r.bubble, over = onWall(b.left, b.top), over2 = onWall(b.right, b.top);
      const top = onWall(cx, gx + GRIP + 0.3 > onWall(r.nav.left, r.nav.bottom)[0] ? Math.max(r.top, r.nav.bottom + 8) : r.top)[1] - 0.64; /* the menu only lowers the ceiling where it hangs */
      let gy = Math.max(aim[1], 3.7); if (b.width && gx + 0.5 > over[0] && gx - 0.5 < over2[0]) gy = Math.max(gy, over[1] + 0.12);
      gy = Math.min(gy, top);
      act = { t: 0, from: smooth(0, 1, lie), g: [gx, gy], roll: clamp(Math.atan2(gx, gy - 1.9), -0.44, 0.44), spin: gx < 0 ? -1 : 1, aim, cuts: [], hit: {} }; if (asleep) { asleep = false; onSleep(false); } onStart();
    }

    const mixF = (a, b, k) => ({ ...a, hip: mixV(a.hip, b.hip, k), yaw: mix(a.yaw, b.yaw, k), roll: mix(a.roll, b.roll, k), p: blend(a.p, b.p, k), head: mixV(a.head, b.head, k), headAt: b.headAt, hk: k, paws: b.paws, grip: k });
    const lying = (t) => { const br = Math.sin(t * 1.6), up = asleep ? 0 : 1; lying.up = mix(lying.up || 0, up, 0.14); const w = lying.up;
      return { hip: [0.98, 1.2 + br * 0.012 - sink, -0.3], yaw: LYAW, roll: 0, p: { ...POSE.lie, st: 1.25 + br * 0.025 }, headAt: [-0.42, 1.24 + br * 0.018 + w * 0.12 - sink, 0.55], head: [0.88 + look[0] * 0.8 * w, 0.06 - w * 0.12 + look[1] * w + br * 0.012, -0.2 + w * 0.12], paws: [[-1.0, 1.0 - sink, 1.12], [-0.22, 0.98 - sink, 1.2]] }; };

    function animate(t, dt) {
      sinkV += (-sink * 190 - sinkV * 13) * dt; sink += sinkV * dt;
      const m = mood(), blink = (() => { const c = t % 4.4; return !still && (c < 0.14 || (c > 0.32 && c < 0.44 && Math.floor(t / 4.4) % 3 === 0)) ? 1 : 0; })();
      const tw = t % 5.9 < 0.45 ? Math.sin(t * 28) * 0.16 : 0;
      /* Head follows the pointer while sitting, or looks up at the speech bubble while thinking */
      let ty = 0, tp = 0;
      if (m.thinking) { ty = 0.15; tp = -0.32; } else if (ptr.on) { const w = onWall(ptr.x, ptr.y); ty = clamp(w[0] * 0.16, -0.55, 0.55); tp = clamp((1.9 - w[1]) * 0.12, -0.34, 0.26); }
      const lk = 1 - Math.exp(-dt * 7); look[0] += (ty - look[0]) * lk; look[1] += (tp - look[1]) * lk;
      const idle = { hip: [Math.sin(t * 0.8) * 0.012, POSE.sit.hy + Y0 - sink, 0], yaw: 0, roll: Math.sin(t * 0.8) * 0.012, p: POSE.sit, head: [look[0], look[1] + Math.sin(t * 2.1 - 0.6) * 0.012, -look[0] * 0.18], ear: [0, tw], blink, air: 0 };
      if (!act) {
        if (awake < 2) lie = Math.min(1, lie + dt / 0.55); /* sits for a while first, then settles down */ awake = m.thinking ? Math.max(awake, 1.5) : Math.max(0, awake - dt);
        if (asleep !== !awake) { asleep = !awake; onSleep(asleep); }
        const f = mixF(idle, lying(t), smooth(0, 1, lie)); if (asleep) f.blink = 1; return f;
      }

      const a = act, S = a.t, [gx, gy] = a.g, sp = a.spin; a.t += dt;
      let name = null, k = 1; for (const [n, ms] of PH) if (S < T0[n] + ms / 1000) { name = n; k = (S - T0[n]) / (ms / 1000); break; }
      if (!name) { act = null; lie = 0; awake = 5.5; ready = performance.now() + COOL; look[0] = look[1] = 0; onEnd(); return idle; }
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
      const view = { uRes: [V.w, V.h], uAt: V.at, uS: V.s, uC: center, uDpr: V.dpr, uShadow: 0, uNoise: 1, uDecor: 2 };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sFb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.depth.p); set(P.depth, { ...view, uB }); gl.bindVertexArray(body.a); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(cloud.a); gl.drawElements(gl.TRIANGLES, cloud.n, gl.UNSIGNED_INT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);

      gl.depthMask(false); gl.useProgram(P.room.p); const all = act ? [...marks, ...act.cuts.filter(Boolean)] : marks, mk = new Float32Array(60); all.forEach((c, i) => mk.set(c, i * 4));
      set(P.room, { ...view, uSoft: mix(0.62, 0.3, f.air), uMark: mk, uMarks: all.length }); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);

      gl.useProgram(P.hard.p); set(P.hard, { ...view, uB, uBlink: f.blink }); gl.bindVertexArray(extra.a); gl.drawElements(gl.TRIANGLES, extra.n, gl.UNSIGNED_INT, 0);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(P.fur.p); set(P.fur, { ...view, uB, uShells: shells, uWind: wind, uPlush: 1 }); gl.bindVertexArray(body.a); gl.drawElementsInstanced(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0, shells);
      set(P.fur, { uShells: 2, uWind: [0, 0, 0], uPlush: 0 }); /* the cloud is smooth: one layer, no strands */ gl.bindVertexArray(cloud.a); gl.drawElementsInstanced(gl.TRIANGLES, cloud.n, gl.UNSIGNED_INT, 0, 1); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (bits.length) { bits.forEach((b, i) => bitArr.set([...b.p, b.life / b.max], i * 4)); gl.useProgram(P.bit.p); set(P.bit, view); gl.bindVertexArray(bitVao); gl.bindBuffer(gl.ARRAY_BUFFER, bitBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bitArr); gl.drawArrays(gl.POINTS, 0, bits.length); }
    }

    let last = 0, was = null, wind = [0, 0, 0], slow = 0, seen = 0, visible = true, clock = 0;
    function frame(dt) {
      clock += dt; const f = animate(clock, dt); rig(f, clock, dt);
      /* Fur trails behind fast movement */
      if (was && dt > 0) wind = mixV(wind, mul(sub(was, f.hip), clamp(0.12 / dt, 0, 8)).map((v) => clamp(v, -0.9, 0.9)), 1 - Math.exp(-dt * 12)); was = f.hip;
      for (const b of bits) { b.life -= dt; b.v[1] -= 4.5 * dt; b.p = add(b.p, mul(b.v, dt)); if (b.p[1] < 0.03) { b.p[1] = 0.03; b.v = mul(b.v, 0.5); b.v[1] = 0; } } bits = bits.filter((b) => b.life > 0);
      draw(f);
    }
    function loop(now) {
      requestAnimationFrame(loop);
      const gap = now - last; if (!visible || document.hidden || (!act && !bits.length && gap < 30)) return; /* full speed only while moving */
      last = now; frame(Math.min(gap, 50) / 1000);
      /* Step quality down on slow graphics, judged while the cat is moving */
      if (act && gap < 400) { slow += gap; if (++seen === 40) { if (slow / 40 > 21 && q > 0.65) { q -= 0.2; shells = Math.max(5, shells - 1); layout(); frame(0); } slow = seen = 0; } }
    }
    layout(); frame(0.016); canvas.classList.add('ready');
    new ResizeObserver(() => { if (hero.clientWidth === Math.round(V.w) && hero.clientHeight === Math.round(V.h)) return; if (act) { act = null; onEnd(); } layout(); frame(0.016); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);
    if (!still) requestAnimationFrame(loop);
    return window.Nomi3D.cat = {
      point(x, y) { ptr.x = x; ptr.y = y; ptr.on = true; }, climb: (x, y) => start(x, y, performance.now()), get busy() { return !!act; },
      /* For checking poses: seek to a moment of a climb toward a wall point */
      test(sec, g) { act = null; bits = []; marks.length = 0; tailNow.forEach((d, i) => { tailNow[i] = POSE.sit.tail[i].slice(); }); sink = sinkV = 0; lie = 1; if (sec < 0) { asleep = sec < -1; awake = asleep ? 0 : 9; for (let i = 0; i < 40; i++) frame(0.02); return; } asleep = false; act = { t: 0, from: 1, g, roll: clamp(Math.atan2(g[0], g[1] - 1.9), -0.6, 0.6), spin: g[0] < 0 ? -1 : 1, aim: g, cuts: [], hit: {} }; for (let t = 0; t < sec; t += 0.02) frame(0.02); }, get info() { return { q, shells, s: V.s }; },
    };
  }
  window.Nomi3D = { create };
})();
