/* The kitten and the clouds, ready to place in any scene. One model, one look: the sculpture and shading come from nomi3d.js,
   this file adds the skeleton driver, the small accessories and the drawing. Used by
   Kitten.scene for the last page (the call). The first page draws the very same model through nomi3d.js itself. */
(function () {
  'use strict';
  if (!window.Nomi3D) return;
  const K = window.Nomi3D.kit, { norm, add, sub, mul, dot, len, clamp, mix, mixV, smooth, rx, ry, rz, app, mm, stretch, arc, J, POSE, blend, HIPS, CHEST, HEAD, ARM, LEG, TAIL, EAR, CLOUD, BONES, TAILS, TSEG, ARM_DIR, A1, A2, HS, DIST, PITCH, LOOK_Y } = K;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;

  /* ---------- Accessories and the open mouth ---------- */
  const M = { mouth: 5, collar: 10, bell: 11, frame: 12, shell: 13, glow: 14, star: 15 };
  const ring = (c, u, v, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const o = i / n * Math.PI * 2; return add(c, add(mul(u, Math.cos(o) * a), mul(v, Math.sin(o) * b))); });
  function starMesh(kit, c, size, thick, turn, kind) { /* puffy five-point star with faceted sides */
    const { vert, tri, count } = kit, P = []; for (let i = 0; i < 10; i++) { const o = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.52 : 1; P.push([Math.cos(o) * q * size, Math.sin(o) * q * size, 0]); }
    for (const f of [1, -1]) for (let i = 0; i < 10; i++) {
      const q = [[0, 0, thick * f], P[i], P[(i + 1) % 10]], n = norm(K.cross(sub(q[1], q[0]), sub(q[2], q[0]))), b = count();
      for (const p of q) vert(add(c, app(turn, p)), app(turn, mul(n, f)), kind); tri.push(b, b + 1, b + 2);
    }
  }
  const PARTS = {
    all(k) {
      const I = rx(0), z = k.front(0, 1.6); k.ball([0, 1.6, z - 0.02], [0.105, 0.1, 0.06], M.mouth, I);

    },
    nomi(k) { k.on(CHEST); k.tube(ring([0, 1.2, 0.1], [1, 0, 0], norm([0, -0.16, 1]), 0.585, 0.57), 0.062, 0.062, M.collar); k.ball([0, 1.0, 0.71], [0.105, 0.105, 0.1], M.bell, rx(0)); k.ball([0, 0.965, 0.8], [0.03, 0.03, 0.03], M.frame, rx(0)); },
    lumi(k) {
      for (const s of [-1, 1]) {
        const u = [Math.cos(0.3), 0, -Math.sin(0.3) * s], z = k.front(0.39 * s, 1.9) + 0.1; k.tube(ring([0.4 * s, 1.89, z], u, [0, 1, 0], 0.285, 0.285), 0.028, 0.028, M.frame);
        const a = add([0.4 * s, 1.93, z], mul(u, 0.285 * s)); k.tube([a, [0.86 * s, 1.97, 0.55], [0.98 * s, 2.0, 0.2]], 0.022, 0.018, M.frame);
      }
      const z = k.front(0, 1.9) + 0.13; k.tube([[-0.13, 1.94, z - 0.02], [-0.06, 1.975, z], [0.06, 1.975, z], [0.13, 1.94, z - 0.02]], 0.026, 0.026, M.frame);
    },
    echo(k) {
      const arch = []; for (let i = 0; i <= 28; i++) { const o = i / 28 * Math.PI; arch.push([Math.cos(o) * 1.1, 1.86 + Math.sin(o) * 1.0, 0.12 + Math.sin(o) * 0.02]); }
      k.tube(arch, 0.075, 0.075, M.shell); k.tube(arch.slice(9, 20).map((p) => add(p, [0, 0.035, 0.06])), 0.028, 0.028, M.glow);
      for (const s of [-1, 1]) { const t = ry(-0.5 * s); k.ball([1.06 * s, 1.8, 0.24], [0.19, 0.37, 0.36], M.shell, t); k.tube(ring([1.2 * s, 1.8, 0.33], app(t, [0, 0, 1]), [0, 1, 0], 0.24, 0.24), 0.036, 0.036, M.glow); }
      k.tube([[1.06, 1.52, 0.5], [0.94, 1.36, 0.82], [0.66, 1.33, 1.04]], 0.03, 0.026, M.shell); k.ball([0.62, 1.335, 1.06], [0.075, 0.06, 0.06], M.glow, rx(0));
    },
    pixel(k) { const y = 2.4, x = -0.4, z = k.front(x, y) + 0.05; starMesh(k, [x, y, z], 0.2, 0.075, mm(rz(0.25), mm(ry(-0.35), rx(-0.5))), M.star); k.on(CLOUD); starMesh(k, [0, 0, 0], 0.2, 0.085, rx(0), M.star); },
  };

  const NOISE = `uniform sampler3D uNoise; uniform float uTime; float ns(vec3 p){ return texture(uNoise,p).r; }`;
  const HEAD3 = `#version 300 es
  precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
  const vec3 L=vec3(${norm([-0.5, 1.25, 0.95]).map((x) => x.toFixed(5)).join(',')}); uniform mat4 uVP; uniform vec3 uEye,uC; uniform float uFlip;
  const vec3 LX=normalize(cross(vec3(0.,1.,0.),L)); const vec3 LYV=cross(L,LX);
  vec3 toLight(vec3 p){ p-=uC; return vec3(dot(p,LX),dot(p,LYV),-dot(p,L))/vec3(4.2,4.2,12.)*.5+.5; }
  vec4 project(vec3 p){ return uVP*vec4(p.x,p.y*uFlip,p.z,1.); }
  `;
  const swap = (s) => s.replace(K.HEADER, HEAD3), FUR_VS = swap(K.FUR_VS), DEPTH_VS = swap(K.DEPTH_VS), LINE_VS = swap(K.LINE_VS), MIRROR = `if(uFlip<0.){ if(vW.y<0.) discard; o=vec4(o.rgb,o.a*uFade*exp(-vW.y*.75)); }`;
  const FUR_FS = HEAD3 + K.SHADOW_FN + NOISE + `
  uniform float uFade,uPlush; in vec3 vP,vN,vW; in float vH,vAO; out vec4 o;` + K.LOOK + `
  void main(){ ${K.FUR_BODY('uEye', 'vec3(1.)', 4)} ${MIRROR} }`;
  const HARD_VS = HEAD3 + K.SKIN + K.EYE_VS + `
  uniform float uOpen,uMouth; out vec3 vN,vW; out vec2 vE; flat out float vK;
  void main(){ vec3 p=aP; vK=aF.x; vE=vec2(0.);
    if(vK<1.5) p=eyeShape(p,uOpen,vE);
    if(vK>3.5&&vK<4.5&&uOpen>=.14) p=vec3(0.,1.9,0.);
    if(vK>4.5&&vK<5.5){ vE=(p.xy-vec2(0.,1.6))/.1; if(uMouth<.06) p=vec3(0.,1.7,0.); else p=vec3(p.x*mix(.55,1.05,uMouth),1.645+(p.y-1.7)*uMouth*1.35,p.z+.03); }
    vec3 q,m; skin(p,aN,q,m); vN=m; vW=q; gl_Position=project(q); }`;
  const HARD_FS = HEAD3 + K.EYE_FS + `
  uniform float uOpen,uFade; uniform vec2 uGaze; in vec3 vN,vW; in vec2 vE; flat in float vK; out vec4 o;
  void main(){ vec3 N=normalize(vN),V=normalize(uEye-vW),H=normalize(L+V); if(dot(N,V)<0.) N=-N;
    float df=clamp(dot(N,L)*.6+.4,0.,1.), sp=pow(max(dot(N,H),0.),50.), fr=pow(1.-max(dot(N,V),0.),3.); vec3 c=vec3(.035,.025,.06)+.05*max(N.y,0.);
    if(vK<1.5) c=vec3(eyeTone(vE,uGaze,uOpen));
    else if(vK<2.5||(vK>3.5&&vK<4.5)) c=vec3(.03)+.35*sp;
    else if(vK<3.5) c=vec3(.07);
    else if(vK<5.5) c=mix(vec3(.07),vec3(.62),smoothstep(-.05,-.6,vE.y));
    else if(vK<10.5) c=vec3(.56,.41,.96)*(.4+.75*df)+vec3(.8,.75,1.)*(.5*sp+.35*fr);
    else if(vK<11.5) c=mix(vec3(.62,.58,.85),vec3(1.),df)*.9+.8*sp;
    else if(vK<12.5) c=vec3(.10,.09,.27)+vec3(.16,.26,.5)*df+vec3(.6,.82,1.)*(.8*sp+.7*fr);
    else if(vK<13.5) c=vec3(.21,.15,.46)*(.45+.8*df)+vec3(.62,.6,1.)*(.8*sp+.55*fr);
    else if(vK<14.5) c=vec3(.55,.68,1.) ;
    else c=mix(vec3(.40,.25,.86),vec3(.76,.60,1.),clamp(dot(N,L)*.75+.3,0.,1.))+.4*sp;
    o=vec4(c,1.); ${MIRROR} }`;
  /* Clouds sit still or float, turn, stretch and give a little under a landing cat (uPress) */
  const CLOUD_VS = HEAD3 + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=4) in vec2 aF; uniform vec3 uAt,uSize; uniform vec2 uTurn; uniform float uLine,uPress; out vec3 vP,vN,vW; out float vAO;
  void main(){ vec3 z=uSize*vec3(1.+uPress*.4,1.-uPress,1.+uPress*.4), p=aP*z, n=normalize(aN/z); p.y-=(1.-z.y/uSize.y)*.5; p=vec3(uTurn.x*p.x+uTurn.y*p.z,p.y,uTurn.x*p.z-uTurn.y*p.x); n=vec3(uTurn.x*n.x+uTurn.y*n.z,n.y,uTurn.x*n.z-uTurn.y*n.x);
    vP=aP; vN=n; vAO=aF.y; vW=p+n*uLine+uAt; gl_Position=project(vW); }`;
  const CLOUD_FS = HEAD3 + K.SHADOW_FN + NOISE + `uniform float uFade,uCast,uGlow; in vec3 vP,vN,vW; in float vAO; out vec4 o;` + K.LOOK + `
  void main(){ if(vW.y<0.) discard; ${K.CLOUD_BODY('uEye', 10).replace('float sh=lit(', 'float sh=uCast<.01?1.:mix(1.,lit(').replace(',10),', ',10),uCast),')} o.rgb=mix(o.rgb,o.rgb*vec3(.90,.84,1.03),uGlow*smoothstep(.2,-.9,N.y)); ${MIRROR} }`;

  const RIM_FS = `#version 300 es
  precision highp float; in vec3 vW; out vec4 o; void main(){ if(vW.y<0.) discard; o=vec4(vec3(.085),1.); }`;

  /* ---------- Sculpting, once per page and away from the main thread ---------- */
  let ready; const models = ['sculptLite', 'sculptSeat', 'sculptBank', 'sculptFine'];
  const load = () => ready || (ready = new Promise((done) => {
    const here = () => done(models.map((m) => K[m]()));
    try {
      const src = new URL(document.querySelector('script[src*="nomi3d.js"]').src).href; if (!src.startsWith('http')) return here();
      const w = new Worker(URL.createObjectURL(new Blob([`self.window=self;importScripts(${JSON.stringify(src)});const m=${JSON.stringify(models)}.map((n)=>Nomi3D.kit[n]());postMessage(m,m.flatMap((x)=>[x.v.buffer,x.i.buffer]));`])));
      w.onmessage = (e) => { done(e.data); w.terminate(); }; w.onerror = () => { w.terminate(); here(); };
    } catch { here(); }
  }));

  /* ---------- Everything one WebGL context needs to draw kittens and clouds ---------- */
  function stage(gl, [lite, seat, bank], names, SM = 512) {
    const make = (vs, fs) => {
      const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); return { p, sh, u: null };
    };
    const finish = (P) => { for (const k in P) { const o = P[k]; if (o.u) continue; if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error(k + ': ' + o.sh.map((x) => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(o.p)); o.u = {}; for (let i = 0; i < gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(o.p, i); o.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(o.p, a.name), a.type]; } } return P; };
    const P = finish({ fur: make(FUR_VS, FUR_FS), hard: make(HARD_VS, HARD_FS), depth: make(DEPTH_VS, K.DEPTH_FS), line: make(LINE_VS, K.LINE_FS), cloud: make(CLOUD_VS, CLOUD_FS), rim: make(CLOUD_VS, RIM_FS) });
    const use = (pr, vals) => { gl.useProgram(pr.p); for (const k in vals) { const e = pr.u[k]; if (!e) continue; const [l, t] = e, v = vals[k];
      if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); else gl.uniform1i(l, v); } };
    const buffer = (data, kind = gl.ARRAY_BUFFER, how = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, how); return b; };
    const vao = (attrs, stride) => { attrs.forEach(([n, o], k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, stride, o * 4); }); };
    const mesh = ({ v, i }) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); buffer(v); vao([[3, 0], [3, 3], [4, 6], [4, 10], [2, 14]], 64); buffer(i, gl.ELEMENT_ARRAY_BUFFER); return { a, n: i.length }; };
    const body = mesh(lite), clouds = { seat: mesh(seat), bank: mesh(bank) }, face = mesh(K.features()), more = mesh(K.features(PARTS.all)), extra = {}; for (const n of names) if (PARTS[n]) extra[n] = mesh(K.features(PARTS[n]));
    const noise = new Uint8Array(32 ** 3); let seed = 7; for (let i = 0; i < noise.length; i++) { seed = (seed * 16807) % 2147483647; noise[i] = seed & 255; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, noise); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    const shadow = {}; gl.activeTexture(gl.TEXTURE0);
    for (const n of names) {
      const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
      for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); shadow[n] = { tex, fb };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    /* A: { n: name, cat: a Cat, f: its pose, yaw }. o: the view (uVP, uEye, uC...). line: thickness of the ink line in world units */
    const cast = (A, o) => { gl.bindFramebuffer(gl.FRAMEBUFFER, shadow[A.n].fb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); use(P.depth, { ...o, uB: A.cat.uB }); gl.bindVertexArray(body.a); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0); };
    const kitten = (A, o, shells, line) => { const fine = clamp((0.014 - line) / 0.007, 0, 1); /* small on the page: a lighter ink edge */
      const v = { ...o, uB: A.cat.uB, uOpen: A.f.open, uMouth: A.f.mouth || 0, uGaze: A.f.gaze || [0, 0], uPlush: 1, uInk: mix(0.2, 0.75, fine), uToe: K.toes(A.cat.uB, A.yaw) }, solid = shells > 1; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow[A.n].tex);
      if (solid) { use(P.hard, v); for (const m of [face, more, extra[A.n]]) if (m) { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
      use(P.fur, { ...v, uShells: Math.max(shells, 2), uWind: [0, 0, 0] }); gl.bindVertexArray(body.a); gl.enable(gl.CULL_FACE); gl.cullFace(solid ? gl.BACK : gl.FRONT); gl.drawElementsInstanced(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0, shells);
      if (solid) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.cullFace(gl.FRONT); use(P.line, { ...o, uB: A.cat.uB, uLine: line * mix(0.8, 1, fine), uFur: 0.5 }); gl.drawElements(gl.TRIANGLES, body.n, gl.UNSIGNED_INT, 0); } gl.disable(gl.CULL_FACE);
    };
    const cloud = (o, line) => {
      const m = clouds[o.kind || 'seat'], c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0), v = { uPress: 0, uGlow: 0, uCast: 0, uSize: [1, 1, 1], ...o, uTurn: [c, s], uLine: 0 }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow[o.n].tex);
      use(P.cloud, v); gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); if (!line) return;
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); use(P.rim, { ...v, uLine: line }); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE);
    };
    const shade = (n) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow[n].tex); };
    return { make, finish, use, buffer, vao, cast, kitten, cloud, shade, SM };
  }

  /* ---------- The rig: a pose in the cat's own space, then placed in the world ---------- */
  const LD = [0, 1].map((i) => [norm(sub(J[LEG + i * 3 + 1], J[LEG + i * 3])), norm(sub(J[LEG + i * 3 + 2], J[LEG + i * 3 + 1])), len(sub(J[LEG + i * 3 + 1], J[LEG + i * 3])), len(sub(J[LEG + i * 3 + 2], J[LEG + i * 3 + 1]))]);
  function Cat() {
    const uB = new Float32Array(BONES * 12), tail = POSE.sit.tail.map((d) => d.slice());
    const put = (b, m, p) => { const o = b * 12, t = sub(p, app(m, J[b])); for (let r = 0; r < 3; r++) { uB[o + r * 4] = m[r]; uB[o + r * 4 + 1] = m[r + 3]; uB[o + r * 4 + 2] = m[r + 6]; uB[o + r * 4 + 3] = t[r]; } };
    function limb(b, base, from, target, l1, l2, d1, d2, pole, maxK) {
      let d = sub(target, from), L = len(d); const k = clamp(L / ((l1 + l2) * 0.985), 1, maxK); if (L > (l1 + l2) * k * 0.999) { d = mul(d, (l1 + l2) * k * 0.999 / L); L = len(d); }
      const a = l1 * k, c = l2 * k, n = norm(d), x = clamp((L * L + a * a - c * c) / (2 * L), -a, a), h = Math.sqrt(Math.max(a * a - x * x, 0)), side = norm(sub(pole, mul(n, dot(pole, n)))), mid = add(from, add(mul(n, x), mul(side, h))), end = add(from, d);
      put(b, mm(mm(arc(app(base, d1), norm(sub(mid, from))), base), stretch(d1, k)), from); put(b + 1, mm(mm(arc(app(base, d2), norm(sub(end, mid))), base), stretch(d2, k)), mid); return end;
    }
    return { uB, put, pose(f, t, dt, at, turn) {
      const p = f.p, q4 = f.four || 0, Rm = mm(rz(-f.roll), mm(ry(f.yaw), rx(p.pitch))), flat = mm(rz(-f.roll), ry(f.yaw)), st = p.st * (1 + Math.sin(t * 2.1) * 0.012), world = (o) => add(f.hip, app(flat, o));
      const wide = p.st > 1 ? p.st ** -0.3 : p.st ** -0.5, waist = p.st > 1 ? wide - (p.st - 1) * 0.55 * (1 - q4 * 0.7) : wide;
      put(HIPS, mm(Rm, [wide, 0, 0, 0, st, 0, 0, 0, wide]), f.hip);
      const cr = mm(Rm, rx(-p.pitch * mix(0.7, 0.45, q4))), chest = add(f.hip, app(Rm, mul(sub(J[CHEST], J[HIPS]), st))); put(CHEST, mm(cr, [waist, 0, 0, 0, mix(1, st, 0.6), 0, 0, 0, wide]), chest);
      let neck = add(chest, app(cr, add(sub(J[HEAD], J[CHEST]), [0, p.neck + (p.st - 1) * 0.12 * (1 - q4), 0]))), hr = mm(mm(rz(-f.roll * 0.9), ry(f.yaw + f.head[0])), mm(rx(f.head[1]), rz(f.head[2]))).map((v) => v * HS); if (f.hk) neck = mixV(neck, f.headAt, f.hk); put(HEAD, hr, neck);
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, sh = add(chest, app(cr, add(sub(J[ARM + i * 2], J[CHEST]), [0, p.shrug, 0]))); let paw = world([p.paw[0] * s, p.paw[1], p.paw[2]]); const w = f.paws && f.paws[i]; if (w) paw = mixV(paw, w[0], w[1]);
        limb(ARM + i * 2, cr, sh, paw, A1, A2, ARM_DIR[i], ARM_DIR[i], app(flat, mixV([s, -0.35, -0.5], [s * 0.35, 0.1, -1], q4)), 1.6);
        const l = LEG + i * 3, hj = add(f.hip, app(Rm, [J[l][0] - J[HIPS][0], (J[l][1] - J[HIPS][1]) * st, 0])), g = f.feet && f.feet[i]; let foot = world([p.foot[0] * s, p.foot[1], p.foot[2]]); if (g) foot = mixV(foot, g[0], g[1]);
        const end = limb(l, Rm, hj, foot, LD[i][2], LD[i][3], LD[i][0], LD[i][1], app(flat, mixV([s * 0.8, 0.7, 0.9], [s * 0.3, 0.25, 1], q4)), 1.3);
        put(l + 2, mm(flat, mm(ry(p.toe * s), rx(p.fp + (f.tilt ? f.tilt[i] : 0)))), end); put(EAR + i, mm(mm(hr, rz(f.ear[i] * s)), [1, 0, 0, 0, 1 + (f.perk || 0) * 0.1, 0, 0, 0, 1]), add(neck, app(hr, sub(J[EAR + i], J[HEAD]))));
      }
      let tip = add(f.hip, app(Rm, sub(J[TAIL], J[HIPS])));
      for (let i = 0; i < TAILS; i++) { const k = dt > 0.3 || still ? 1 : 1 - Math.exp(-dt * (13 - i * 1.4)); tail[i] = mixV(tail[i], p.tail[i], k); const sw = Math.sin(t * (f.beat || 1.5) - i * 0.55) * (0.05 + i * 0.045) * (f.sway ?? 1), d = norm(app(flat, norm(add(tail[i], [sw, 0, sw * 0.4])))); put(TAIL + i, mm(arc(app(flat, [0, 0, -1]), d), flat), tip); tip = add(tip, mul(d, TSEG)); }
      if (f.star) put(CLOUD, mm(ry(t * 1.4), rz(Math.sin(t) * 0.3)).map((v) => v * Math.max(f.starSize, 0.001)), f.star); else put(CLOUD, [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 0]);
      /* place the whole cat: turn about the vertical axis, then move */
      const c = Math.cos(turn), s = Math.sin(turn); for (let o = 0; o < BONES * 12; o += 12) for (let j = 0; j < 4; j++) { const x = uB[o + j], z = uB[o + 8 + j]; uB[o + j] = c * x + s * z + (j === 3 ? at[0] : 0); uB[o + 8 + j] = c * z - s * x + (j === 3 ? at[2] : 0); if (j === 3) uB[o + 7] += at[1]; }
      const out = (v) => [at[0] + c * v[0] + s * v[2], at[1] + v[1], at[2] + c * v[2] - s * v[0]]; this.head = out(add(neck, app(hr, [0, 0.5, 0]))); this.hip = out(f.hip);
    } };
  }

  /* ---------- The call: one kitten on one cloud, with scanlines and particles on the wall behind ---------- */
  const PAGE_FS = `#version 300 es
  precision highp float;
  ${window.NomiScan.glsl}
  uniform vec2 uRes,uAt; uniform vec4 uShade; uniform float uDpr,uP,uTime,uPaper,uInk,uSize,uTop,uDrift; out vec4 o;
  /* The background. s: page position */
  float backdrop(vec2 s){ float own=s.y; s.y-=uDrift; /* own: the place on the page; the wall itself scrolls more slowly (layers.js) */
    float t=uTime, y, x, m, g=1.;
    /* The call: black lines on light, flowing in from both sides and gathering towards the phone number (uAt); broken up and faint around the words */
      vec2 q=s-uAt; float W=uRes.x*.5, e=abs(q.x)/W, a=q.x/(W*.66), pull=exp(-a*a), sc=1.+1.15*pull, u=q.x/uSize, v=q.y/uSize;
      x=s.x; y=uAt.y+q.y*sc+uSize*(.1*sin(u*2.1+t*.14)+.05*sin(u*4.3+t*.14+v*1.3)+.03*sin(u*9.-t*.1)); float dx=q.y*-2.3*a*pull/(W*.66)+.21*cos(u*2.1+t*.14)+.215*cos(u*4.3+t*.14+v*1.3)+.27*cos(u*9.-t*.1); g=sqrt(sc*sc+dx*dx);
      float at=own/uRes.y; m=smoothstep(.34,1.12,e+.1*sin(v*5.+u)+.08*sin(v*13.+t*.1))*smoothstep(.1,.42,at+.05*sin(u*2.))*(1.-smoothstep(.72,.96,at+.04*sin(u*3.+1.)));
      return scanLine(x,y,g,uP,m,t,uDpr)*mix(.3,.85,smoothstep(.4,.95,e))*mix(.36,1.,smoothstep(190.,460.,W))*(1.-.72*exp(-pow((own-uTop)/(uSize*.3),2.))*(1.-smoothstep(.8,1.05,e))); } /* uTop: the middle of the headline */
  /* The particles of page 3 go on here in black: two layers, one near and one far, sinking very slowly; fewer around the words and towards the bottom */
  float dust(vec2 s,float cell,float seed,float few){ vec2 c=floor(s/cell); float h=scanHash(c+seed); if(h>few) return 0.; vec2 at=(.15+.7*vec2(scanHash(c+seed+17.),scanHash(c+seed+31.)))*cell; float k=scanHash(c+seed+47.), r=.45+1.1*k*k*k;
    return (1.-smoothstep(r-.4,r+.6,length(s-c*cell-at)))*(.22+.78*scanHash(c+seed+59.))*(.75+.25*sin(uTime*(.5+k)+k*40.)); }
  void main(){ vec2 s=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr), k=(s-uShade.xy)/uShade.zw; float c=uPaper, sh=exp(-dot(k,k)*1.6);
    c*=1.-.24*sh; vec2 w=(s-uAt)/uSize; c+=.022*exp(-dot(w,w)*.25)*(1.-sh)*smoothstep(0.,.3,s.y/uRes.y)*(1.-smoothstep(.62,.98,s.y/uRes.y));
    c=mix(c,uInk,.88*backdrop(s)*(1.-smoothstep(.12,.5,sh)));
    { vec2 q=(s-uAt)/vec2(uSize*1.9,uSize*.95);
      c=mix(c,uInk,min(1.,(dust(s+vec2(sin(uTime*.05)*14.,-uTime*2.2),54.,3.,.24)+dust(s+vec2(sin(uTime*.04+2.)*8.,-uTime*1.1),31.,91.,.15)*.7)*(1.-.6*exp(-dot(q,q)))*(1.-smoothstep(.62,1.,s.y/uRes.y)))); }
    c+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; o=vec4(vec3(c),1.); }`;
  const PAGE_VS = `#version 300 es
  void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,.9999,1.); }`;
  function scene(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null; gl.clearColor(0.933, 0.933, 0.933, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 0); /* paper, not black, until the first drawing */
    let S = null, page, empty, A; load().then((m) => { S = stage(gl, [m[3], m[1], m[2]], ['nomi1'], 1024); page = S.finish({ page: S.make(PAGE_VS, PAGE_FS) }).page; empty = gl.createVertexArray(); A = { n: 'nomi1', cat: Cat(), yaw: 0 }; api.ready = true; api.onready && api.onready(); });
    const C = Math.cos(PITCH), Z = Math.sin(PITCH); let seen = 0;
    /* o.x, o.y: where the middle of the cloud's base stands on the page. o.unit: pixels per world unit. o.f: the kitten's pose */
    const api = { ready: false, render(o) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!S || !w || !h) return; const dpr = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(w * dpr), H = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const s = o.unit, ax = o.x, ay = h - o.y + LOOK_Y * C * s, eye = [0, LOOK_Y + DIST * Z, DIST * C], dt = seen ? clamp(o.time - seen, 0.001, 0.1) : 1; seen = o.time;
      const wr = [0, -Z / DIST, -C / DIST, 1 + LOOK_Y * Z / DIST], xr = [1, 0, 0, 0], yr = [0, C, -Z, -LOOK_Y * C], m = new Float32Array(16); /* the first page's lens, written as a matrix */
      for (let i = 0; i < 4; i++) { m[i * 4] = (2 * ax / w - 1) * wr[i] + 2 * s / w * xr[i]; m[i * 4 + 1] = (2 * ay / h - 1) * wr[i] + 2 * s / h * yr[i]; m[i * 4 + 2] = 1.6667 * wr[i] - (i === 3 ? 1.0667 : 0); m[i * 4 + 3] = wr[i]; }
      A.f = o.f; A.cat.pose(o.f, still ? 1 : o.time, dt, [0, o.lift || 0, 0], 0); const v = { uVP: m, uEye: eye, uFlip: 1, uFade: 1, uTime: o.time, uNoise: 1, uShadow: 0, uC: [o.f.hip[0] * 0.5, 1.4, 0] };
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); S.cast(A, v); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); S.use(page, { uRes: [w, h], uAt: o.lines, uShade: [o.x + 0.35 * s, o.y + 0.3 * s, 2.5 * s, 0.34 * s], uDpr: dpr, uP: o.pitch, uTime: o.time, uPaper: o.paper, uInk: o.ink, uSize: o.size, uTop: o.top, uDrift: o.drift || 0 }); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      S.cloud({ ...v, n: A.n, kind: 'bank', uAt: [0, o.lift || 0, 0], uCast: 1 }, 1.35 / s); S.kitten(A, v, s < 80 ? 5 : 6, 1.3 / s);
    } };
    return api;
  }
  window.Kitten = { load, stage, Cat, scene, HEAD3, NOISE, MIRROR };
})();
