/* The white cat behind the AI agent directory: a jointed 2D character made from the reference picture.
   art/cat-parts.jpg holds the pieces without their scanlines: the head (with its outline mask beside it), the standing body,
   the sitting body with the front legs, and the tail. Each piece is bent as a mesh, never moved as one flat picture:
     head   a grid with its own neck, two loose ears, eyelids and a gaze
     body   seven rows from neck to belly; standing and sitting are two shapes of the same rows, so sitting down is one bend
     legs   shoulder, elbow, wrist, paw. Paws are planned as footprints: once down, a paw stays put until its next step
     tail   a curve with a slow wave in it
   The cat has its own clock, `t`. It is started once by directory.js and nothing else on the page can touch it.
   Units: a sitting cat is about 270 tall, x = 0 is its chest, h = 0 is the floor. It walks from right to left. */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
  const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };
  const hump = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return Math.sin(v * Math.PI) ** 2; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- Where each piece sits in art/cat-parts.jpg (1120 x 780) ---------- */
  const SHEET = [1120, 780], S = 0.265, NECK = [310, 330]; /* S: units per pixel of the head; NECK: the joint the head turns on */
  const STAND = { x0: 164, y0: 760, y: [416, 470, 516, 562, 604, 646, 696], sy: [470, 484, 520, 562, 604, 646, 696], l: [80, 84, 93, 103, 117, 134, 152], r: [322, 344, 358, 366, 369, 369, 366] };
  const SIT = { x0: 560, y0: 756, y: [408, 474, 534, 592, 646, 700, 758], sy: [456, 482, 536, 592, 646, 700, 758], l: [458, 449, 437, 426, 421, 427, 438], r: [676, 692, 706, 717, 727, 722, 704] };
  const LEG = { far: [[470, 600], [488, 650], [504, 700], [514, 733], [515, 759]], sw: [11, 13, 14.5, 17, 20], near: [[616, 600], [606, 650], [598, 700], [592, 733], [592, 759]], w: [17, 16, 15.2, 17, 20] };
  const TAIL = [[832, 524], [868, 492], [920, 466], [975, 463], [1030, 476]], TAILW = [38, 37, 33, 29, 20];

  /* ---------- Curves ---------- */
  function curve(P, n) { /* smooth line through the points, n + 1 samples, with the direction at each */
    const out = [], m = P.length - 1;
    for (let j = 0; j <= n; j++) {
      const q = j / n * m, i = Math.min(m - 1, Math.floor(q)), t = q - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(m, i + 2)], v = [];
      for (let k = 0; k < b.length; k++) v.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
      out.push(v);
    }
    return out;
  }
  const normals = (c) => c.map((_, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; });
  function joint(a, b, la, lb, side) { /* the bend between two fixed ends */
    const x = b[0] - a[0], y = b[1] - a[1], d = clamp(Math.hypot(x, y), 1, la + lb - 0.4), k = (la * la - lb * lb + d * d) / (2 * d), o = Math.sqrt(Math.max(0, la * la - k * k)) * side, l = Math.hypot(x, y) || 1;
    return [a[0] + x / l * k - y / l * o, a[1] + y / l * k + x / l * o];
  }

  window.NomiCat = function (gl, still) {
    /* ---------- Drawing: every piece goes into one texture, which the page then shows through its scanlines ---------- */
    const VS = `#version 300 es
    layout(location=0) in vec4 aPos; layout(location=1) in vec4 aEdge; out vec2 vT; out vec4 vE;
    void main(){ vT=aPos.zw; vE=aEdge; gl_Position=vec4((aPos.x+110.)/150.-1.,(aPos.y+8.)/150.-1.,0.,1.); }`;
    /* vE: across (-1 to 1), along (0 to 1), light, kind + opacity. Kinds: 0 leg, 2 standing body, 4 head, 6 tail, 8 sitting body */
    const FS = `#version 300 es
    precision highp float; in vec2 vT; in vec4 vE; out vec4 o; uniform sampler2D uSheet; uniform vec2 uLids; uniform vec2 uGaze;
    float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
    float fur(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    /* Eyelids: the fur above and below the eye is drawn over it until the two edges meet */
    vec2 lid(vec2 t,vec2 c,float k,inout float line){ vec2 e=(t-c)/vec2(37.,31.); if(abs(e.x)>1.7||abs(e.y)>2.2) return t;
      float r=length(e); if(r<1.) t-=uGaze*(1.-r*r)*vec2(1.,-1.);
      if(k<.002) return t; float meet=.34-.2*e.x*e.x, w=1.-smoothstep(1.,1.65,abs(e.x)), top=mix(-1.2,meet,k), low=mix(1.2,meet+.04,k), y=e.y;
      if(e.y<top) y=mix(-2.2,-1.2,(e.y+2.2)/(top+2.2)); else if(e.y>low) y=mix(2.2,1.2,(2.2-e.y)/(2.2-low));
      line=max(line,exp(-pow((e.y-meet)/.13,2.))*(1.-smoothstep(.75,1.1,abs(e.x)))*smoothstep(.55,1.,k));
      t.y=c.y+mix(e.y,y,w)*31.; return t; }
    void main(){ float kind=floor(vE.w*.5+.001)*2., on=min(vE.w-kind,1.), a, L, line=0.; vec2 t=vT;
      if(kind==4.){ t=lid(t,vec2(227.,240.),uLids.x,line); t=lid(t,vec2(389.,252.),uLids.y,line); a=texture(uSheet,(vT+vec2(560.,0.))/vec2(1120.,780.)).r; a=smoothstep(.12,.8,a+(fur(vT*.16)-.5)*.3); L=texture(uSheet,t/vec2(1120.,780.)).r*(1.-.6*line); }
      else { L=texture(uSheet,t/vec2(1120.,780.)).r; float x=abs(vE.x), n=fur(vec2(vE.y*46.+vE.x*2.,vE.x*3.+kind))*.7+fur(vT*.35)*.3;
        if(kind==0.) a=(1.-smoothstep(.76,1.,x+n*.16))*smoothstep(.04,.42,vE.y+(n-.5)*.04)*(1.-smoothstep(.955,1.,vE.y+x*x*.05));
        else if(kind==2.||kind==8.){ float uFade=kind==2.?.86:.965; a=(1.-smoothstep(.88,1.,x+n*.09))*(1.-smoothstep(uFade,1.,vE.y+n*(1.-uFade)*.6))*smoothstep(0.,.07,vE.y-n*.03); }
        else a=(1.-smoothstep(.6,1.,x+n*.25))*(1.-smoothstep(.8,1.,vE.y+x*x*.12+n*.06)); }
      a*=on; o=vec4(L*vE.z*a,0.,0.,a); }`;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) + gl.getAttachedShaders(prog).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    const U = (n) => gl.getUniformLocation(prog, n), uLids = U('uLids'), uGaze = U('uGaze'), uSheet = U('uSheet');
    const SIZE = 900, tex = (w, h, data, f, i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (data) gl.texImage2D(gl.TEXTURE_2D, 0, i, f, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); return t; };
    const target = tex(SIZE, SIZE, null, gl.RGBA, gl.RGBA8), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); } gl.bindVertexArray(null);
    let sheet = null, V = [], T = [];
    /* A grid of points in rows: draws rows x cols quads */
    function grid(rows, cols, point) {
      const b = V.length / 8; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) V.push(...point(i / rows, j / cols, i, j));
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = b + i * (cols + 1) + j; T.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
    function strip(from, fw, to, tw, light, kind, n = 16) { /* bends a piece of the sheet from one curve onto another */
      const a = curve(from.map((p, i) => [...p, fw[i]]), n), b = curve(to.map((p, i) => [...p, tw[i]]), n), na = normals(a), nb = normals(b);
      grid(n, 4, (q, c, i) => { const u = c * 2 - 1; return [b[i][0] - nb[i][0] * b[i][2] * u, b[i][1] - nb[i][1] * b[i][2] * u, a[i][0] + na[i][0] * a[i][2] * u, a[i][1] + na[i][1] * a[i][2] * u, u, q, light, kind]; });
    }

    /* ---------- The walk, planned once ---------- */
    const PACE = 0.92, SWING = 0.42; /* seconds for one full cycle of four steps; the part of it a paw is in the air */
    const FEET = [ /* the paw's place under the body, height of its floor line, first step in the cycle, lift. Order: hind, front, hind, front */
      { at: 88, floor: 9, start: 0, lift: 12 }, { at: 16, floor: 0, start: 0.25, lift: 15 }, { at: 64, floor: 13, start: 0.5, lift: 11 }, { at: -21, floor: 2, start: 0.75, lift: 14 }];
    let plan = null, t = 0, begun = false;
    function layout(edge) { /* edge: how far the right side of the screen is from the cat's final place, in units */
      if (plan && (t > 0.3 || Math.abs(plan.edge - edge) < 1)) return;
      const hidden = edge + 125, peek = Math.max(edge + 4, 60), look = 2.9, go = 4.9, D = clamp(peek / 52, 3.4, 9), end = go + D, X = [], N = 240, sp = [0]; /* sp: distance covered so far; starts gently, slows over the last part */
      for (let i = 1; i <= N; i++) { const q = i / N; sp.push(sp[i - 1] + ease(-0.06, 0.16, q) * (1 - 0.97 * ease(0.52, 1.06, q))); }
      const at = (s) => { if (s <= 0.5) return hidden; if (s < look) return mix(hidden, peek, ease(0.2, look, s)); if (s < go) return peek; const q = clamp((s - go) / D, 0, 1) * N, i = Math.min(N - 1, Math.floor(q)); return peek * (1 - mix(sp[i], sp[i + 1], q - i) / sp[N]); };
      plan = { edge, at, look, go, end, sit: end + 0.35, seated: end + 2.6, feet: FEET.map((f) => {
        const steps = [{ a: -1, b: -1, x: at(0) + f.at }];
        for (let n = 0; ; n++) { const a = 0.4 + PACE * (n + f.start), b = a + PACE * SWING; if (a > end + PACE * 0.6) break; const x = at(b + PACE * (1 - SWING) * 0.5) + f.at, was = steps[steps.length - 1].x; if (Math.abs(x - was) > 1.6 || (a > end - PACE && x !== was)) steps.push({ a, b, x }); }
        return steps; }) };
    }
    function foot(i, s) { /* where a paw is, and how far through its step */
      const f = FEET[i], st = plan.feet[i]; let k = st.length - 1; while (k > 0 && s < st[k].a) k--;
      const c = st[k], p = st[Math.max(0, k - 1)], q = k ? clamp((s - c.a) / (c.b - c.a), 0, 1) : 1, far = Math.abs(c.x - p.x), up = Math.sin(Math.PI * q ** 0.85) * (q < 1 ? 1 : 0);
      return { x: mix(p.x, c.x, ease(0.04, 0.94, q)), h: f.floor + f.lift * up * clamp(0.35 + far / 45, 0, 1), up: up * clamp(far / 25, 0, 1), q };
    }

    /* ---------- Small habits, each on its own irregular timer ---------- */
    const next = { blink: 0, tilt: 0, earL: 0, earR: 0, gaze: 0 }, now = { blink: -9, twice: false, tilt: -9, side: 1, len: 2.6, earL: -9, earR: -9, gx: 0, gy: 0 }, seen = { gx: 0, gy: 0 };
    function habits(s, seated) {
      const go = (k, first, a, b, fn) => { if (!next[k]) next[k] = s + rnd(...first); if (s >= next[k]) { fn(); next[k] = s + rnd(a, b); } };
      go('blink', [0.6, 2], 2.4, 6.4, () => { now.blink = s; now.twice = Math.random() < 0.18; });
      go('earL', [1, 4], 4.5, 11, () => { now.earL = s; }); go('earR', [2, 6], 5, 12, () => { now.earR = s; });
      go('gaze', [1, 2], 1.8, 5, () => { const home = Math.random() < 0.45; now.gx = home ? 0 : rnd(-1, 1); now.gy = home ? 0 : rnd(-0.8, 0.5); });
      if (seated) go('tilt', [2.5, 4], 8, 16, () => { now.tilt = s; now.side = Math.random() < 0.6 ? 1 : -1; now.len = rnd(2.2, 3.4); });
    }
    const blinkAt = (d) => (d < 0 || d > 0.34 ? 0 : ease(0, 0.11, d) * (1 - ease(0.16, 0.34, d)));
    const twitch = (d) => (d < 0 || d > 0.62 ? 0 : Math.sin(d / 0.62 * Math.PI) * (0.55 + 0.45 * Math.cos(d * 26)));

    /* ---------- One pose, from the clock ---------- */
    function pose(s, dt) {
      const p = plan, X = p.at(s), F = [0, 1, 2, 3].map((i) => foot(i, s)), walk = ease(p.go, p.go + 0.7, s) * (1 - ease(p.end - 0.9, p.end + 0.2, s)), creep = 1 - ease(p.look - 0.9, p.look, s);
      const m = ease(p.sit, p.sit + 1.9, s), dip = hump(p.sit - 0.1, p.sit + 1.5, s), settle = hump(p.sit + 1.5, p.sit + 2.3, s), idle = ease(p.sit + 1.4, p.seated + 0.6, s), peek = ease(1, p.look, s) * (1 - ease(p.go - 0.1, p.go + 1.1, s));
      const br = Math.sin(s * 1.55) * mix(0.5, 1, idle), look = now.tilt < 0 ? 0 : ease(0, 0.55, s - now.tilt) * (1 - ease(now.len - 0.7, now.len, s - now.tilt)), k = 1 - Math.exp(-dt * 9);
      seen.gx += (now.gx - seen.gx) * k; seen.gy += (now.gy - seen.gy) * k;
      /* Weight: a side sinks over the paw it stands on and rises where a paw is in the air */
      const front = 2.6 * Math.max(F[1].up, F[3].up) - 1.3 * walk, hip = 2.8 * Math.max(F[0].up, F[2].up) - 1.4 * walk, sway = 2.4 * (F[3].up - F[1].up), swayHip = 2.6 * (F[2].up - F[0].up);
      const tilt = 0.155 * now.side * look + 0.02 * Math.sin(s * 0.43) * idle + 0.13 * peek * ease(1.4, p.look + 0.5, s) + 0.05 * hump(p.look + 0.4, p.go - 0.1, s) + 0.022 * Math.sin(s * TAU / PACE * 0.5 + 0.6) * walk - 0.03 * dip;
      const turn = 0.5 * seen.gx * mix(0.45, 0.6, idle) + 0.55 * peek - 0.35 * walk * (1 - hump(p.go + (p.end - p.go) * 0.35, p.go + (p.end - p.go) * 0.75, s)) + 0.3 * now.side * look; /* while walking it looks ahead, then up at the visitor */
      const nod = 0.25 * seen.gy * idle - 0.35 * dip + 0.25 * peek;
      const head = [-25 * peek + sway * 0.5 - 4 * walk - 5 * dip + 2.5 * now.side * look, mix(161, 170, m) + front * 0.55 - 1.7 * Math.sin(s * TAU / PACE * 2 - 0.9) * walk + 0.9 * br - 6 * dip + 1.2 * settle - 3 * peek - 1.5 * Math.abs(look) + 0.5 * Math.sin(s * 0.7) * idle];
      return { s, X, F, m, walk, br, front, hip, sway, swayHip, tilt, turn, nod, head, dip, settle, peek, creep, idle, look };
    }
    function build(P) {
      V = []; T = []; const { m, X } = P, hd = P.head, flex = Math.sin(P.s * TAU / PACE) * P.walk;
      /* Tail */
      const w = (i) => Math.sin(P.s * (1.1 + 1.6 * P.walk) - i * 0.75) * i * mix(0.9, 1.7, P.walk), up = 5 * hump(0, 1, (P.s * 0.071) % 1) * P.idle;
      const tail = [[66, 138], [90, 149], [114, 155], [136, 157], [157, 154]].map((a, i) => { const b = [[60, 34], [88, 40], [109, 53], [126, 70], [138, 89]][i]; return [mix(a[0], b[0], m) + w(i) * 0.45 + P.swayHip * 0.5, mix(a[1], b[1], m) + w(i) + P.hip * (1 - m) + up * i * 0.25]; });
      strip(TAIL, TAILW, tail, [16, 16, 15, 13.5, 11], 1.02, 7);
      /* Legs: behind, then in front of the body */
      const leg = (i, top, la, lb, side, src, light, on, thick) => {
        const f = P.F[i], q = f.q, bend = f.up, x = f.x - X - (i % 2 ? 0 : 26 * ease(0, 0.5, m)), ank = [x + 5 * bend * (q < 0.55 ? 1 : 0.2), f.h + 13], mid = joint(top, ank, la, lb, side), toe = [ank[0] - 7 * bend * Math.sin(q * Math.PI) + 3 * bend * (1 - q), f.h - 1 + 2 * bend];
        const wr = [mix(mid[0], ank[0], 0.62), mix(mid[1], ank[1], 0.62)];
        strip(src, LEG.sw.map((v) => v * 2), [top, mid, wr, ank, toe], LEG.w.map((v) => v * thick), light, 0 + on);
      };
      const gone = 1 - ease(0.12, 0.48, m), fold = m * 44;
      if (gone > 0.01) {
        leg(2, [60 + P.swayHip, 86 + P.hip - fold], 32, 30, 1, LEG.far, 0.5, gone, 0.95); leg(0, [82 + P.swayHip, 86 + P.hip - fold], 35, 32, 1, LEG.near, 0.7, gone, 1.05);
      }
      /* Body */
      const body = (src, light, on) => {
        const A = STAND, B = SIT, R = (o, k, i) => { const q = Math.min(5.999, i), j = Math.floor(q); return mix(o[k][j], o[k][j + 1], q - j); };
        grid(18, 10, (v, u) => {
          const i = v * 6, mid = (o) => (o.x0), ya = (A.y0 - R(A, 'y', i)) / 2, yb = (B.y0 - R(B, 'y', i)) / 2, la = (R(A, 'l', i) - mid(A)) / 2, ra = (R(A, 'r', i) - mid(A)) / 2, lb = (R(B, 'l', i) - mid(B)) / 2, rb = (R(B, 'r', i) - mid(B)) / 2;
          /* The hindquarters go down first, the chest follows */
          const mm = clamp(ease(0, 1, m * 1.25 - 0.25 * (1 - u)), 0, 1), wide = 1 + 0.011 * P.br * (1 - v) + 0.02 * P.settle * v, L0 = mix(la, lb, mm) * wide, R0 = mix(ra, rb, mm) * wide, top = (1 - v) ** 1.6, back = u * u * (3 - 2 * u);
          const x = mix(L0, R0, u) + hd[0] * top * 0.75 * (1 - 0.85 * back) + P.sway * (1 - back) * (0.4 + 0.6 * (1 - v)) + P.swayHip * back * (1 - mm) + flex * 1.6 * Math.sin(v * Math.PI) * (u - 0.4) + P.tilt * -10 * top + (u - 0.5) * 9;
          const h = mix(ya, yb, mm) + mix(P.front, P.hip, back) * (1 - mm) * (1 - 0.35 * v) + (hd[1] - mix(161, 170, m)) * top * 0.7 + 1.1 * P.br * (1 - v) + P.tilt * (u - 0.5) * -26 * top + 1.5 * P.sway * (0.5 - u) * (1 - v) * (u < 0.55 ? 1 : 0) - 3 * P.dip * back * (1 - v) - (1 - v) ** 2.5 * mix(20 * u ** 2.5, 16 * Math.abs(u * 2 - 1) ** 3, mm);
          return [x, h, mix(R(src, 'l', i), R(src, 'r', i), u), R(src, 'sy', i), u * 2 - 1, v, light * mix(0.78, 1, ease(0, 0.3, v)), (src === SIT ? 8 : 2) + on];
        });
      };
      const sat = ease(0.2, 0.75, m); if (sat < 1) body(STAND, 0.84, 1); if (sat > 0) body(SIT, 0.81, sat * 0.999);
      const fr = P.front * (1 - m);
      leg(3, [mix(-17, -44, m) + P.sway, mix(86, 79, m) + fr + 2 * P.F[3].up], 37, 36, mix(1, -0.5, m), LEG.far, 0.77, 0.999, 0.98);
      leg(1, [mix(23, 28, m) + P.sway, mix(87, 79, m) + fr + 2 * P.F[1].up], 38, 37, mix(1, 0.6, m), LEG.near, 0.83, 0.999, 1);
      /* Head */
      const c = Math.cos(P.tilt), n = Math.sin(P.tilt), eL = 0.2 * twitch(P.s - now.earL) + 0.05 * Math.sin(P.s * 0.9) + 0.13 * P.peek * hump(plan.look - 0.4, plan.look + 0.8, P.s) + 0.03 * flex, eR = -0.2 * twitch(P.s - now.earR) - 0.05 * Math.sin(P.s * 0.73 + 1) - 0.12 * P.peek * hump(plan.look + 0.7, plan.look + 1.7, P.s) + 0.03 * flex;
      grid(26, 32, (v, u) => {
        const px = u * 560, py = v * 400; let x = px, y = py;
        const ear = (cx, cy, tx, ty, side, a) => { const dx = tx - cx, dy = ty - cy, l = Math.hypot(dx, dy), k = ease(0, 1, ((px - cx) * dx + (py - cy) * dy) / (l * l) * 0.95) * ease(0, 60, side * (px - (cx - side * 95))); if (k <= 0) return; const q = a * k, C = Math.cos(q), N = Math.sin(q), ex = x - cx, ey = y - cy; x = cx + ex * C - ey * N; y = cy + ex * N + ey * C; };
        ear(128, 168, 78, 22, -1, eL); ear(458, 146, 522, 48, 1, eR);
        const fx = clamp(1 - ((px - 300) / 290) ** 2, 0, 1) * clamp(1 - ((py - 240) / 250) ** 2, 0, 1); x += P.turn * -20 * fx; y -= P.nod * 16 * fx; /* the face leads the turn, the outline follows */
        const X2 = (x - NECK[0]) * S, Y2 = (NECK[1] - y) * S, neck = 1 - 0.55 * ease(330, 400, py); /* below the joint the fur stays with the neck */
        const cc = mix(1, c, neck), nn = n * neck;
        return [hd[0] + X2 * cc + Y2 * -nn, hd[1] + Y2 * cc + X2 * nn, px, py, u * 2 - 1, v, 0.98, 4.999];
      });
    }
    function draw() {
      if (!sheet || !plan) return;
      const P = pose(t, last); build(P);
      const d = t - now.blink, b = Math.max(blinkAt(d), now.twice ? blinkAt(d - 0.42) : 0, still ? 0 : blinkAt(t - plan.look - 0.9), 0.12 * P.dip);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SIZE, SIZE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.uniform1i(uSheet, 1); gl.uniform2f(uLids, b, clamp(b * 1.04, 0, 1)); gl.uniform2f(uGaze, seen.gx * 7 - 5 * P.peek, seen.gy * 5);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(T), gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, T.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target); api.x = P.X;
    }
    let last = 0, held = false;
    const api = {
      x: 9999, layout, draw,
      load(src, done) { const img = new Image(); img.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); sheet = tex(0, 0, img, gl.RED, gl.R8); gl.activeTexture(gl.TEXTURE0); if (still) t = plan.seated + 1; done(); }; img.src = src; },
      step(dt) { if (!sheet || !plan || still || held) return; last = dt; t += dt; habits(t, t > plan.seated); },
      hold(s) { held = s !== null; if (held) t = s; }, /* for checking a single moment */
      play(k, s = t) { now[k] = s; }, get now() { return now; },
      get entering() { return !plan || t < plan.seated; }, get t() { return t; }, get plan() { return plan; }, pose: (s) => pose(s, 0),
    };
    return api;
  };
})();
