/* The white kitten behind the AI agent directory: the sitting kitten of the storyboard (stage 5) itself.
   art/kitten.jpg holds that picture with its scanlines lifted off, the body without its head, and an outline for each.
   The body is the picture as it is, and never moves. The head is the same picture laid over a sculpted relief, so it can
   turn, nod, tilt and twitch its ears; at rest it lies exactly where it is in the storyboard.
   The cat has its own clock, `t`, which nothing else on the page can touch.
   Units: one pixel of the storyboard. x = 0 is the middle of the kitten, h = 0 the floor. */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  window.NomiCat = function (gl, still) {
    const SIZE = 900, LEFT = 150, LOW = 8, SPAN = 340; /* the texture the cat is drawn into, and the part of its world it covers */
    const SHEET = `
    /* storyboard pixels to the sheet. part 0: the kitten, 1: the body alone, 2: outline of the body, 3: outline of the head */
    vec2 sheet(vec2 q,float part){ return (clamp(q-vec2(1426.,86.),vec2(1.),vec2(235.,291.))+.5+vec2(236.*part,0.))/vec2(944.,292.); }`;
    const BODY = [`#version 300 es
    out vec2 vAt; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=c*${SPAN}.-vec2(${LEFT}.,${LOW}.); vAt=vec2(1510.5+p.x,367.-p.y); gl_Position=vec4(c*2.-1.,0.,1.); }`, `#version 300 es
    precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uSheet; ${SHEET}
    void main(){ vec2 q=vAt-vec2(1426.,86.); if(q.x<1.||q.y<1.||q.x>235.||q.y>291.){ o=vec4(0.); return; } float a=texture(uSheet,sheet(vAt,2.)).r; o=vec4(texture(uSheet,sheet(vAt,1.)).r*a,0.,0.,a); }`];
    /* The relief of the face. e: storyboard pixels from the middle of the head, y up */
    const RELIEF = `
    float bump(vec2 e,vec2 c,vec2 s){ e=(e-c)/s; return exp(-dot(e,e)); }
    float relief(vec2 e){ vec2 k=e/vec2(70.,60.); float z=46.*sqrt(max(0.,1.-dot(k,k)*.98));
      z+=15.*bump(e,vec2(0.,-29.),vec2(21.,15.))+5.*bump(e,vec2(0.,-17.),vec2(8.,9.))-5.*bump(e,vec2(-22.,-4.),vec2(12.,11.))-5.*bump(e,vec2(23.,-4.),vec2(12.,11.));
      z+=4.*bump(e,vec2(0.,22.),vec2(26.,14.))+5.*bump(e,vec2(-40.,-18.),vec2(20.,20.))+5.*bump(e,vec2(41.,-18.),vec2(20.,20.));
      /* ears: a rounded back rim and a hollow in front */
      vec2 l=e-vec2(-46.,45.), r=e-vec2(45.,46.); float el=smoothstep(22.,46.,e.y-e.x*.12-4.), up=smoothstep(26.,50.,e.y);
      z=mix(z,13.-.16*(e.y-40.)-10.*bump(l,vec2(1.,0.),vec2(12.,20.))-10.*bump(r,vec2(-1.,0.),vec2(12.,20.)),up*smoothstep(22.,32.,abs(e.x))); return z; }`;
    const HEAD = [`#version 300 es
    layout(location=0) in vec2 aAt; out vec2 vAt; uniform mat3 uTurn; uniform float uDrop; uniform vec2 uEar; ${RELIEF}
    vec2 swing(vec2 e,vec2 b,vec2 t,float a){ float w=smoothstep(0.,1.,dot(e-b,t-b)/dot(t-b,t-b))*step(0.,e.x*t.x)*smoothstep(14.,30.,abs(e.x)); a*=w; vec2 d=e-b; return b+vec2(cos(a)*d.x-sin(a)*d.y,sin(a)*d.x+cos(a)*d.y); }
    void main(){ vAt=aAt; vec2 e=vec2(aAt.x-1504.,165.-aAt.y); float z=relief(e); e=swing(swing(e,vec2(-42.,24.),vec2(-60.,69.),uEar.x),vec2(42.,25.),vec2(57.,69.),uEar.y);
      vec3 p=uTurn*vec3(e.x,e.y+42.,z)+vec3(-6.5,160.+uDrop,0.); /* it turns on the top of the neck, 42 below the middle of the face */
      gl_Position=vec4((p.x+${LEFT}.)/${SPAN / 2}.-1.,(p.y+${LOW}.)/${SPAN / 2}.-1.,0.,1.); }`, `#version 300 es
    precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uSheet; uniform mat3 uTurn; uniform vec2 uGaze; ${SHEET} ${RELIEF}
    float lamp(vec3 n){ return .4+.7*max(0.,dot(n,normalize(vec3(-.5,.62,.6))))+.2*max(0.,dot(n,normalize(vec3(.75,.1,.55)))); }
    void main(){ float a=texture(uSheet,sheet(vAt,3.)).r; if(a<.004) discard; vec2 e=vec2(vAt.x-1504.,165.-vAt.y); float s=1.5;
      vec3 n=normalize(vec3(relief(e-vec2(s,0.))-relief(e+vec2(s,0.)),relief(e-vec2(0.,s))-relief(e+vec2(0.,s)),2.4*s)); n=normalize(mix(vec3(0.,0.,1.),n,.85));
      vec2 look=vec2(0.); for(int i=0;i<2;i++){ float r=length((vAt-vec2(i==0?1482.:1527.,169.))/13.); look-=uGaze*max(0.,1.-r*r*1.4); } /* where it looks */
      /* The picture has its own light. Turning the head only adds the difference */
      o=vec4(texture(uSheet,sheet(vAt+look,0.)).r*lamp(uTurn*n)/lamp(n)*a,0.,0.,a); }`];
    const make = (src) => {
      const p = gl.createProgram(); [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, i) => { const s = gl.createShader(type); gl.shaderSource(s, src[i]); gl.compileShader(s); gl.attachShader(p, s); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      const at = {}; return { p, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
    };
    const body = make(BODY), head = make(HEAD);
    const setUp = (min) => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); };
    const target = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, target); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SIZE, SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); setUp(gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const vaoB = gl.createVertexArray(), vaoH = gl.createVertexArray(), G = 48, dots = [], faces = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) dots.push(1427 + i / G * 156, 87 + j / G * 150);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i; faces.push(a, a + 1, a + G + 1, a + 1, a + G + 2, a + G + 1); }
    gl.bindVertexArray(vaoH); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW); gl.bindVertexArray(null);
    let sheet = null, t = 0, last = 0;

    /* ---------- Small habits, each on its own irregular timer ---------- */
    const next = { tilt: 0, earL: 0, earR: 0, gaze: 0 }, now = { tilt: -9, side: 1, len: 2.6, earL: -9, earR: -9, gx: 0, gy: 0 }, seen = { gx: 0, gy: 0 };
    function habits(s) {
      const go = (k, first, a, b, fn) => { if (!next[k]) next[k] = s + rnd(...first); if (s >= next[k]) { fn(); next[k] = s + rnd(a, b); } };
      go('earL', [1, 4], 4.5, 11, () => { now.earL = s; }); go('earR', [2, 6], 5, 12, () => { now.earR = s; });
      go('gaze', [1, 2], 1.8, 5, () => { const home = Math.random() < 0.5; now.gx = home ? 0 : rnd(-1, 1); now.gy = home ? 0 : rnd(-0.6, 0.6); });
      go('tilt', [2.5, 4], 8, 16, () => { now.tilt = s; now.side = Math.random() < 0.72 ? 1 : -0.7; now.len = rnd(2.4, 3.6); });
    }
    const twitch = (d) => (d < 0 || d > 0.62 ? 0 : Math.sin(d / 0.62 * Math.PI) * (0.55 + 0.45 * Math.cos(d * 26)));

    /* ---------- The head, from the clock ---------- */
    function pose(s, dt) {
      const look = now.tilt < 0 ? 0 : ease(0, 0.6, s - now.tilt) * (1 - ease(now.len - 0.8, now.len, s - now.tilt)), k = 1 - Math.exp(-dt * 8), drift = Math.sin(s * 0.41) * 0.6 + Math.sin(s * 0.67) * 0.4; /* never quite still */
      seen.gx += (now.gx - seen.gx) * k; seen.gy += (now.gy - seen.gy) * k;
      return { yaw: 0.16 * seen.gx + 0.12 * now.side * look + 0.05 * drift, pitch: -0.07 * seen.gy, roll: 0.015 * drift + 0.13 * now.side * look, drop: -0.6 * Math.abs(look) };
    }
    function draw() {
      if (!sheet) return;
      const { yaw, pitch, roll, drop } = pose(t, last), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      const R = [[cy, sp * sy, -cp * sy], [0, cp, sp], [sy, -sp * cy, cp * cy]].map(([x, y, z]) => [cr * x - sr * y, sr * x + cr * y, z]).flat(); /* turn, nod, then tilt; columns */
      const eL = 0.24 * twitch(t - now.earL) + 0.03 * Math.sin(t * 0.9), eR = -0.24 * twitch(t - now.earR) - 0.03 * Math.sin(t * 0.73);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SIZE, SIZE); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.useProgram(body.p); gl.uniform1i(body.u('uSheet'), 1); gl.bindVertexArray(vaoB); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(head.p); gl.uniform1i(head.u('uSheet'), 1); gl.uniformMatrix3fv(head.u('uTurn'), false, R); gl.uniform1f(head.u('uDrop'), drop); gl.uniform2f(head.u('uEar'), eL, eR); gl.uniform2f(head.u('uGaze'), seen.gx * 1.4, seen.gy * 0.9);
      gl.bindVertexArray(vaoH); gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target);
    }
    return {
      draw,
      load(src, done) { const img = new Image(); img.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); sheet = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); setUp(gl.LINEAR); gl.activeTexture(gl.TEXTURE0); done(); }; img.src = src; },
      step(dt) { if (!sheet || still) return; last = dt; t += dt; habits(t); },
      play(k, s = t) { now[k] = s; }, get now() { return now; }, get t() { return t; },
    };
  };
})();
