/* The white kitten behind the AI agent directory. It is the kitten of the nine-stage storyboard, not a drawing after it:
   art/kitten.jpg holds the storyboard's own walking (3), arriving (4) and sitting (5) pictures with their scanlines lifted off,
   an outline for each, the tail, and the closed eyes of stage 7 fitted to each face.
     body   one mesh over the whole cat. MARKS says where each point of it (an ear tip, an eye, a hip) is in all three pictures,
            so walking, arriving and sitting are one body changing shape, and the face keeps its own proportions throughout
     legs   while it walks, the four legs are strips with a shoulder, an elbow and a wrist. Paws are planned as footprints:
            once down, a paw stays put until its next step. Standing still, they lie exactly over the legs in the picture
     tail   a curve with a slow wave in it
   The cat has its own clock, `t`. It is started once by directory.js and nothing else on the page can touch it.
   Units: one pixel of the storyboard. A sitting cat is about 270 tall, x = 0 is its chest, h = 0 is the floor. */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
  const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const hump = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return Math.sin(v * Math.PI) ** 2; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- The artwork. Coordinates are storyboard pixels; each picture has its own chest line and floor ---------- */
  const SHEET = [664, 584], TILE = [[766, 92, 0], [1088, 88, 200], [1426, 86, 400], [1568, 268, 572]], HOME = [[858, 367], [1188, 372], [1510.5, 367]]; /* walking, arriving, sitting (and the tail) */
  const uv = (k, x, y) => [(x - TILE[k][0] + 0.5 + TILE[k][2]) / SHEET[0], (y - TILE[k][1] + 0.5) / SHEET[1]];
  const MARKS = [ /* sitting, walking, arriving */
    [1444, 96, 787, 107, 1102, 103], [1443, 158, 783, 165, 1103, 172], [1479, 122, 823, 137, 1148, 135], [1561, 96, 915, 104, 1242, 98], [1525, 121, 883, 131, 1202, 131], [1563, 158, 919, 165, 1247, 168], /* ears */
    [1502, 119, 853, 128, 1176, 128], [1482, 169, 832, 185, 1159, 184], [1527, 169, 882, 184, 1211, 181], [1504, 182, 858, 198, 1188, 197], [1505, 196, 860, 213, 1190, 214], /* crown, eyes, nose, mouth */
    [1440, 180, 777, 188, 1099, 188], [1456, 208, 797, 222, 1118, 225], [1566, 178, 922, 190, 1252, 190], [1560, 208, 912, 218, 1243, 222], [1505, 216, 858, 234, 1186, 238], /* cheeks, jaw, chin */
    [1446, 245, 816, 252, 1124, 255], [1440, 290, 828, 288, 1131, 288], [1545, 262, 912, 262, 1233, 262], [1505, 262, 860, 272, 1185, 272], [1505, 312, 858, 318, 1176, 318], /* shoulders, chest */
    [1567, 222, 930, 205, 1249, 232], [1572, 245, 950, 226, 1257, 253], [1580, 264, 957, 246, 1268, 266], [1586, 290, 960, 272, 1277, 290], [1588, 325, 959, 305, 1279, 325], [1574, 362, 932, 349, 1262, 354], [1552, 362, 902, 347, 1232, 352], /* back and hind legs */
    [1541, 325, 892, 330, 1222, 335], [1512, 325, 858, 320, 1188, 325], [1520, 368, 868, 369, 1198, 374], [1468, 330, 813, 325, 1143, 330], [1497, 330, 836, 330, 1166, 335], [1483, 368, 830, 363, 1160, 368], [1450, 362, 819, 357, 1149, 362]]; /* front legs */
  const LEGS = { near: [1, [[1240, 256], [1229, 284], [1214, 312], [1203, 338], [1197, 358], [1195, 375]], [20, 19, 17, 16.5, 18, 20]], far: [2, [[1470, 266], [1474, 292], [1479, 318], [1482, 342], [1483, 358], [1482, 371]], [14, 15, 15, 15, 17, 18]], hind: [0, [[944, 252], [944, 280], [944, 306], [944, 330], [943, 348], [942, 360]], [18, 17.5, 16, 14.5, 15.5, 17]] };
  const TAIL = [3, [[1586, 338], [1600, 326], [1613, 314], [1627, 302], [1643, 289]], [15, 15, 15, 14, 12]];

  /* ---------- Curves ---------- */
  function curve(P, n) { /* smooth line through the points, n + 1 samples */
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
    const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, d = clamp(l, 1, la + lb - 0.1), k = (la * la - lb * lb + d * d) / (2 * d), o = Math.sqrt(Math.max(0, la * la - k * k)) * side;
    return [a[0] + x / l * k * l / d - y / l * o, a[1] + y / l * k * l / d + x / l * o];
  }
  /* The smoothest map that takes every sitting mark to the same mark in another picture (a thin-plate spline) */
  function warp(c) {
    const n = MARKS.length, U = (d) => (d < 1e-9 ? 0 : d * Math.log(d)), S = 100, px = (m) => [(m[0] - 1505) / S, (m[1] - 230) / S], M = [];
    for (let i = 0; i < n + 3; i++) M.push(new Array(n + 5).fill(0));
    for (let i = 0; i < n; i++) { const a = px(MARKS[i]); for (let j = 0; j < n; j++) { const b = px(MARKS[j]); M[i][j] = U((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) + (i === j ? 0.0015 : 0); } M[i][n] = M[n][i] = 1; M[i][n + 1] = M[n + 1][i] = a[0]; M[i][n + 2] = M[n + 2][i] = a[1]; M[i][n + 3] = MARKS[i][c]; M[i][n + 4] = MARKS[i][c + 1]; }
    for (let i = 0; i < n + 3; i++) { let p = i; for (let r = i + 1; r < n + 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n + 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; if (f) for (let k = i; k < n + 5; k++) M[r][k] -= f * M[i][k]; } }
    const w = M.map((r, i) => [r[n + 3] / r[i], r[n + 4] / r[i]]);
    return (x, y) => { const a = px([x, y]), o = [0, 1].map((k) => w[n][k] + w[n + 1][k] * a[0] + w[n + 2][k] * a[1]); for (let j = 0; j < n; j++) { const b = px(MARKS[j]), u = U((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2); o[0] += w[j][0] * u; o[1] += w[j][1] * u; } return o; };
  }

  /* ---------- The body mesh, worked out once ---------- */
  const COLS = 40, ROWS = 62, WARP = [warp(2), warp(4), (x, y) => [x, y]], POINTS = [];
  const at3 = (x, y) => WARP.map((f, k) => { const p = f(x, y); return [p[0] - HOME[k][0], HOME[k][1] - p[1], p[0], p[1]]; });
  const near = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const x = 1424 + i / COLS * 180, y = 84 + j / ROWS * 294, p = at3(x, y);
    const ear = (bx, by, tx, ty, from, to) => smooth(0, 1, ((x - bx) * (tx - bx) + (y - by) * (ty - by)) / ((tx - bx) ** 2 + (ty - by) ** 2)) * smooth(from, to, x);
    POINTS.push({ x, y, p, head: 1 - smooth(198, 252, y), earL: ear(1461, 142, 1444, 96, 1492, 1474), earR: ear(1545, 141, 1561, 96, 1513, 1531), face: near(x, y, 1505, 180, 42), chest: near(x, y, 1510, 262, 46), sNear: near(x, y, 1550, 272, 30), sFar: near(x, y, 1452, 268, 28), rump: smooth(1535, 1585, x) * smooth(215, 262, y), upper: 1 - smooth(230, 350, y) });
  }
  const NECK = at3(1505, 222);

  window.NomiCat = function (gl, still) {
    /* ---------- Drawing: everything goes into one texture, which the page then shows through its scanlines ---------- */
    const PLACE = `gl_Position=vec4((aPos.x+110.)/150.-1.,(aPos.y+8.)/150.-1.,0.,1.);`;
    const NOISE = `float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
    float fur(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
    const BODY = [`#version 300 es
    layout(location=0) in vec2 aPos; layout(location=1) in vec2 aAt; layout(location=2) in vec2 aA; layout(location=3) in vec2 aB; layout(location=4) in vec2 aC; out vec2 vAt,vA,vB,vC;
    void main(){ vAt=aAt; vA=aA; vB=aB; vC=aC; ${PLACE} }`, `#version 300 es
    precision highp float; in vec2 vAt,vA,vB,vC; out vec4 o; uniform sampler2D uSheet; uniform vec3 uMix; uniform float uLid; uniform vec2 uGaze;
    const vec2 S=vec2(664.,584.);
    /* One picture: its light with the outline applied. shut: how much of this spot is covered by the closed eye of stage 7 */
    vec2 one(vec2 t,vec2 mid,float tile,float shut,vec2 look,float dark){ if(t.x<tile*200.+1.||t.x>min(tile*200.+199.,571.)||t.y<1.||t.y>291.) return vec2(0.); float a=texture(uSheet,(t+vec2(0.,292.))/S).r, L=texture(uSheet,(t+look)/S).r;
      if(shut>0.) L=mix(L,texture(uSheet,(t-mid+vec2(618.,312.+42.*tile))/S).r,shut); return vec2(L*(1.-dark)*a,a); }
    void main(){ float shut=0., dark=0.; vec2 look=vec2(0.);
      for(int i=0;i<2;i++){ vec2 e=vAt-vec2(i==0?1482.:1527.,169.); float r=length(e/vec2(15.5,14.)); if(r>1.3) continue;
        float in1=1.-smoothstep(.88,1.12,r); look-=uGaze*max(0.,1.-r*r*1.7);
        if(uLid>.002){ float curve=e.x*e.x*.012, top=mix(-15.,3.2,uLid)-curve*(1.-uLid), low=mix(14.,3.,uLid*uLid); shut=max(shut,in1*max(smoothstep(-1.6,1.2,top-e.y),smoothstep(-1.,1.4,e.y-low)));
          dark=max(dark,exp(-pow((e.y-top)/1.7,2.))*in1*.4*smoothstep(0.,.25,uLid)*(1.-smoothstep(.8,1.,uLid))); } }
      vec2 c=vec2(0.); /* eye centres in each picture, in sheet units */
      if(uMix.x>.001) c+=uMix.x*one(vA,vec2(91.5,93.),0.,shut,look,dark);
      if(uMix.y>.001) c+=uMix.y*one(vB,vec2(297.5,95.),1.,shut,look,dark);
      if(uMix.z>.001) c+=uMix.z*one(vC,vec2(479.,83.5),2.,shut,look,dark);
      o=vec4(c.x,0.,0.,c.y); }`];
    /* aEdge: across (-1 to 1), along (0 to 1), light, opacity (plus 2 for the tail) */
    const STRIP = [`#version 300 es
    layout(location=0) in vec4 aPos; layout(location=1) in vec4 aEdge; out vec2 vT; out vec4 vE;
    void main(){ vT=aPos.zw; vE=aEdge; ${PLACE} }`, `#version 300 es
    precision highp float; in vec2 vT; in vec4 vE; out vec4 o; uniform sampler2D uSheet; ${NOISE}
    void main(){ float tail=step(1.5,vE.w), on=vE.w-2.*tail, x=abs(vE.x), n=fur(vec2(vE.y*30.+vE.x*2.,vE.x*3.+tail))*.7+fur(vT*vec2(664.,584.)*.6)*.3, L=texture(uSheet,vT).r, a;
      if(tail>.5) a=(1.-smoothstep(.66,1.,x+n*.2))*(1.-smoothstep(.84,1.,vE.y+x*x*.1+n*.05));
      else a=(1.-smoothstep(.74,1.,x+n*.14))*smoothstep(.02,.34,vE.y+(n-.5)*.08)*(1.-smoothstep(.95,1.,vE.y+x*x*.05));
      a*=on; o=vec4(L*vE.z*a,0.,0.,a); }`];
    const make = (src) => {
      const p = gl.createProgram(); [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, i) => { const s = gl.createShader(type); gl.shaderSource(s, src[i]); gl.compileShader(s); gl.attachShader(p, s); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      return { p, u: (n) => gl.getUniformLocation(p, n) };
    };
    const body = make(BODY), strips = make(STRIP), uMix = body.u('uMix'), uLid = body.u('uLid'), uGaze = body.u('uGaze'), uS1 = body.u('uSheet'), uS2 = strips.u('uSheet');
    const SIZE = 900, tex = (w, h, data, f, i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (data) gl.texImage2D(gl.TEXTURE_2D, 0, i, f, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); return t; };
    const target = tex(SIZE, SIZE, null, gl.RGBA, gl.RGBA8), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    /* body buffers: fixed picture positions, moving places */
    const vaoB = gl.createVertexArray(), moving = gl.createBuffer(), places = new Float32Array(POINTS.length * 2); gl.bindVertexArray(vaoB);
    gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferData(gl.ARRAY_BUFFER, places, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(POINTS.flatMap((v) => [v.x, v.y, ...v.p.flatMap((q, k) => { const u = uv(k, q[2], q[3]); return [u[0] * SHEET[0], u[1] * SHEET[1]]; })])), gl.STATIC_DRAW);
    for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 2, gl.FLOAT, false, 32, k * 8); }
    const faces = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = j * (COLS + 1) + i; faces.push(a, a + 1, a + COLS + 1, a + 1, a + COLS + 2, a + COLS + 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
    const vaoS = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16); } gl.bindVertexArray(null);
    let sheet = null, V = [], T = [];
    function strip([tile, from, fw], to, tw, light, on, n = 16) { /* bends a piece of a picture from one curve onto another */
      const a = curve(from.map((p, i) => [...p, fw[i]]), n), b = curve(to.map((p, i) => [...p, tw[i]]), n), na = normals(a), nb = normals(b), s = V.length / 8;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const u = j / 2 - 1; V.push(b[i][0] - nb[i][0] * b[i][2] * u, b[i][1] - nb[i][1] * b[i][2] * u, ...uv(tile, a[i][0] + na[i][0] * a[i][2] * u, a[i][1] + na[i][1] * a[i][2] * u), u, i / n, light, on); }
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = s + i * 5 + j; T.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
    }
    function flush() { if (!T.length) return; gl.useProgram(strips.p); gl.uniform1i(uS2, 1); gl.bindVertexArray(vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(T), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, T.length, gl.UNSIGNED_SHORT, 0); V = []; T = []; }

    /* ---------- The walk, planned once ---------- */
    const PACE = 0.76, SWING = 0.4; /* seconds for one full cycle of four steps; the part of it a paw is in the air */
    const FEET = [ /* the paw's place under the body, height of its floor line, first step in the cycle, lift. Order: hind near, front near, hind far, front far */
      { at: 85, floor: 8, start: 0, lift: 10 }, { at: 9, floor: -1, start: 0.25, lift: 13 }, { at: 63, floor: 13, start: 0.5, lift: 9 }, { at: -28, floor: 4, start: 0.75, lift: 12 }];
    let plan = null, t = 0;
    function layout(edge) { /* edge: how far the right side of the screen is from the cat's final place, in units */
      if (plan && (t > 0.3 || Math.abs(plan.edge - edge) < 1)) return;
      const hidden = edge + 140, peek = Math.max(edge + 3, 60), look = 2.9, go = 4.7, D = clamp(peek / 48, 3.2, 10), end = go + D, X = [], N = 240, sp = [0]; /* sp: distance covered so far; starts gently, slows over the last part */
      for (let i = 1; i <= N; i++) { const q = i / N; sp.push(sp[i - 1] + ease(-0.05, 0.13, q) * (1 - 0.98 * ease(0.6, 1.05, q))); }
      const at = (s) => { if (s <= 0.5) return hidden; if (s < look) return mix(hidden, peek, ease(0.2, look, s)); if (s < go) return peek; const q = clamp((s - go) / D, 0, 1) * N, i = Math.min(N - 1, Math.floor(q)); return peek * (1 - mix(sp[i], sp[i + 1], q - i) / sp[N]); };
      plan = { edge, at, look, go, end, sit: end + 0.85, seated: end + 2.7, feet: FEET.map((f) => {
        const steps = [{ a: -1, b: -1, x: at(0) + f.at }];
        for (let n = 0; ; n++) { const a = 0.4 + PACE * (n + f.start), b = a + PACE * SWING; if (a > end) break; const x = (a > end - PACE ? 0 : at(b + PACE * (1 - SWING) * 0.5)) + f.at, was = steps[steps.length - 1].x; if (Math.abs(x - was) > 1.2) steps.push({ a, b, x }); }
        return steps; }) };
    }
    function foot(i, s) { /* where a paw is, and how far through its step */
      const f = FEET[i], st = plan.feet[i]; let k = st.length - 1; while (k > 0 && s < st[k].a) k--;
      const c = st[k], p = st[Math.max(0, k - 1)], q = k ? clamp((s - c.a) / (c.b - c.a), 0, 1) : 1, far = Math.abs(c.x - p.x), up = q < 1 ? Math.sin(Math.PI * q ** 0.8) : 0;
      return { x: mix(p.x, c.x, ease(0.02, 0.96, q)), h: f.floor + f.lift * up * clamp(0.3 + far / 45, 0, 1), up: up * clamp(far / 22, 0, 1), q };
    }

    /* ---------- Small habits, each on its own irregular timer ---------- */
    const next = { blink: 0, tilt: 0, earL: 0, earR: 0, gaze: 0 }, now = { blink: -9, twice: false, tilt: -9, side: 1, len: 2.6, earL: -9, earR: -9, gx: 0, gy: 0 }, seen = { gx: 0, gy: 0 };
    function habits(s, seated) {
      const go = (k, first, a, b, fn) => { if (!next[k]) next[k] = s + rnd(...first); if (s >= next[k]) { fn(); next[k] = s + rnd(a, b); } };
      go('blink', [0.6, 2], 2.4, 6.4, () => { now.blink = s; now.twice = Math.random() < 0.18; });
      go('earL', [1, 4], 4.5, 11, () => { now.earL = s; }); go('earR', [2, 6], 5, 12, () => { now.earR = s; });
      go('gaze', [1, 2], 1.8, 5, () => { const home = Math.random() < 0.5; now.gx = home ? 0 : rnd(-1, 1); now.gy = home ? 0 : rnd(-0.6, 0.6); });
      if (seated) go('tilt', [2.5, 4], 8, 16, () => { now.tilt = s; now.side = Math.random() < 0.72 ? 1 : -0.7; now.len = rnd(2.4, 3.6); });
    }
    const blinkAt = (d) => (d < 0 || d > 0.36 ? 0 : ease(0, 0.12, d) * (1 - ease(0.17, 0.36, d)));
    const twitch = (d) => (d < 0 || d > 0.62 ? 0 : Math.sin(d / 0.62 * Math.PI) * (0.55 + 0.45 * Math.cos(d * 26)));

    /* ---------- One pose, from the clock ---------- */
    function pose(s, dt) {
      const p = plan, X = p.at(s), F = [0, 1, 2, 3].map((i) => foot(i, s)), walk = ease(p.go, p.go + 0.6, s) * (1 - ease(p.end - 1, p.end + 0.1, s)), beat = (s - 0.4) * TAU / PACE;
      const u = ease(p.end - 0.25, p.end + 1.05, s), v = ease(p.sit, p.sit + 1.5, s), idle = ease(p.sit + 1.1, p.seated + 0.5, s), peek = ease(0.9, p.look - 0.2, s) * (1 - ease(p.go - 0.2, p.go + 1.2, s));
      const dip = hump(p.sit - 0.15, p.sit + 1.25, s), settle = hump(p.sit + 1.15, p.sit + 1.9, s), br = Math.sin(s * 1.6) * mix(0.4, 1, idle);
      const look = now.tilt < 0 ? 0 : ease(0, 0.6, s - now.tilt) * (1 - ease(now.len - 0.8, now.len, s - now.tilt)), k = 1 - Math.exp(-dt * 8);
      seen.gx += (now.gx - seen.gx) * k; seen.gy += (now.gy - seen.gy) * k;
      const drift = Math.sin(s * 0.41) * 0.6 + Math.sin(s * 0.67 + 2) * 0.4; /* never quite still */
      /* Weight: a shoulder or hip rises with its paw and sinks over the paw it stands on */
      const bob = -Math.cos(beat * 2 - 0.5) * 1.1 * walk, hip = 1.8 * (F[0].up - 0.6 * F[2].up) - 0.5 * walk, sway = 1.7 * (F[3].up - F[1].up);
      const tilt = 0.2 * peek + 0.05 * hump(p.look - 0.1, p.go, s) + 0.02 * Math.sin(beat - 0.8) * walk + 0.078 * idle + 0.018 * drift * idle + 0.105 * now.side * look - 0.03 * dip;
      const turn = 0.8 * seen.gx * mix(0.4, 1, idle) - 2.2 * peek + 1.6 * now.side * look, nod = 0.7 * seen.gy * idle - 1.6 * dip;
      const head = [-9 * peek + sway * 0.55 - 1.5 * walk - 1.5 * dip + 1.6 * now.side * look, -7 * peek + bob * 0.5 - 0.7 * Math.sin(beat * 2 - 1.3) * walk + 0.75 * br * idle - 3.5 * dip + 1.4 * settle - 0.8 * Math.abs(look) + 0.4 * drift * idle];
      const pace = (i) => clamp((F[i].x - X - FEET[i].at) / 14, -1.6, 1.6) * (1 - u); /* how far this leg is reaching back */
      return { s, X, F, u, v, walk, idle, peek, br, dip, settle, bob, hip, sway, tilt, turn, nod, head, beat, look, near: pace(1), far: pace(3), rear: pace(0), size: 1 + 0.1 * peek };
    }
    const twitchL = (P) => 0.24 * twitch(P.s - now.earL) + 0.035 * Math.sin(P.s * 0.9) + 0.16 * P.peek * hump(plan.look - 0.5, plan.look + 0.5, P.s) + 0.03 * Math.sin(P.beat + 1) * P.walk;
    const twitchR = (P) => -0.24 * twitch(P.s - now.earR) - 0.035 * Math.sin(P.s * 0.73 + 1) - 0.14 * P.peek * hump(plan.look + 0.5, plan.look + 1.5, P.s) + 0.03 * Math.sin(P.beat) * P.walk;
    function shape(P) { /* places every point of the body */
      const { u, v } = P, wA = (1 - u) * (1 - v), wB = u * (1 - v), wC = v, blend = (q, k) => q[0][k] * wA + q[1][k] * wB + q[2][k] * wC;
      const nx = blend(NECK, 0), ny = blend(NECK, 1), eL = twitchL(P), eR = twitchR(P), tipL = [blend(BASEL, 0), blend(BASEL, 1)], tipR = [blend(BASER, 0), blend(BASER, 1)];
      const turnOn = (x, y, cx, cy, a) => { const c = Math.cos(a), n = Math.sin(a), dx = x - cx, dy = y - cy; return [cx + dx * c - dy * n, cy + dx * n + dy * c]; };
      POINTS.forEach((m, i) => {
        let x = blend(m.p, 0), y = blend(m.p, 1);
        /* ears first, then the face inside the head, then the head on its neck, then what the body does under it */
        if (m.earL > 0.001) [x, y] = turnOn(x, y, tipL[0], tipL[1], eL * m.earL); if (m.earR > 0.001) [x, y] = turnOn(x, y, tipR[0], tipR[1], eR * m.earR);
        x += P.turn * m.face; y += P.nod * m.face;
        if (m.head > 0.001) { const w = m.head, g = 1 + (P.size - 1) * w; [x, y] = turnOn(nx + (x - nx) * g, ny + (y - ny) * g, nx, ny, P.tilt * w); x += P.head[0] * w; y += P.head[1] * w; }
        const low = 1 - m.head, puff = m.chest * (0.8 * P.br + 1.2 * P.settle);
        x += (x - 3) * 0.011 * puff + (2.6 * P.near * m.sNear + 2.2 * P.far * m.sFar + 1.8 * P.rear * m.rump + P.sway * 0.4 * m.upper) * low;
        y += 0.8 * puff + (P.bob * m.upper + 2.4 * P.F[1].up * (1 - u) * m.sNear + 2 * P.F[3].up * (1 - u) * m.sFar + (P.hip * (1 - u) - 3 * P.dip) * m.rump - 1.6 * P.dip * m.upper) * low;
        places[i * 2] = x; places[i * 2 + 1] = y;
      });
      return [wA, wB, wC];
    }
    const BASEL = at3(1461, 142), BASER = at3(1545, 141);
    function leg(P, i, from, top, la, lb, side, src, light, on, thick) { /* from: where it disappears into the fur, above the shoulder or hip */
      const f = P.F[i], q = f.q, x = f.x - P.X, up = f.up, wrist = [x + 1 + 5 * up * (1 - q), f.h + 15 - up], mid = joint(top, wrist, la, lb, side), toe = [x - 1.5 - 5 * up * Math.sin(q * Math.PI), f.h - 2.5 + 2.5 * up * q];
      strip(src, [from, top, mid, [mix(mid[0], wrist[0], 0.55), mix(mid[1], wrist[1], 0.55)], wrist, toe], src[2].map((v) => v * thick), light, on);
    }
    function draw() {
      if (!sheet || !plan) return;
      const P = pose(t, last), W = shape(P), d = t - now.blink, b = Math.max(blinkAt(d), now.twice ? blinkAt(d - 0.44) : 0, still ? 0 : blinkAt(t - plan.look - 0.75), 0.15 * P.dip), { u, v } = P;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SIZE, SIZE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet);
      /* tail and hind legs, behind the body */
      const k = clamp(u * 0.55 + v * 0.45, 0, 1), wave = (i) => Math.sin(P.s * (1.05 + 1.5 * P.walk) - i * 0.8) * i * mix(0.7, 1.4, P.walk), curl = 4 * hump(0, 1, (P.s * 0.067) % 1) * P.idle;
      strip(TAIL, [[72, 148], [92, 153], [110, 156], [128, 157], [146, 155]].map((a, i) => { const c = [[75.5, 29], [89.5, 41], [102.5, 53], [116.5, 65], [132.5, 78]][i]; return [mix(a[0], c[0], k) + 12 * i / 4 * Math.sin(k * Math.PI) + wave(i) * 0.4, mix(a[1], c[1], k) + wave(i) + P.hip * (1 - u) + curl * i * 0.25]; }), TAIL[2].map((w) => w * mix(1.16, 1, k)), 1, 2.999);
      const gone = 1 - ease(0.25, 0.8, u), sink = 34 * ease(0, 0.8, u);
      if (gone > 0.01) { leg(P, 2, [66, 112 - sink], [66 + 2 * P.rear, 88 + P.hip - sink], 33, 29, -1, LEGS.hind, 0.6, gone, 0.94); }
      flush();
      gl.useProgram(body.p); gl.uniform1i(uS1, 1); gl.uniform3f(uMix, ...W); gl.uniform1f(uLid, b); gl.uniform2f(uGaze, seen.gx * 1.5 - 1.2 * P.peek, seen.gy * 0.9);
      gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferSubData(gl.ARRAY_BUFFER, 0, places); gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      /* front legs, over the chest, until the body stands in the storyboard's own pose with its own legs */
      const legs = 1 - ease(0.8, 1, u);
      if (legs > 0.01) { const sh = mix(-21, -41, u), sy = mix(82, 84, u); leg(P, 3, [sh - mix(5, 7, u), sy + 26], [sh + 2.2 * P.far, sy + P.bob + 2 * P.F[3].up], mix(32.4, 33.6, u), mix(32.4, 33.6, u), 1, LEGS.far, 0.9, legs, 0.92); if (gone > 0.01) leg(P, 0, [87, 115 - sink], [87.5 + 1.8 * P.rear, 87 + P.hip - sink], 34, 31, -1, LEGS.hind, 1, gone, 1); leg(P, 1, [52, 116 + P.bob], [41 + 2.6 * P.near, 88 + P.bob + 2.4 * P.F[1].up], 40, 41, 1, LEGS.near, 1, legs, 1); }
      flush(); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
