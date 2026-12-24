/* The astronaut cat: one element that comes down from behind page 1 and descends straight through pages 2, 3 and 4 with the scroll.
   GSAP ScrollTrigger scrubs one master timeline from the moment page 2 comes in until the end of the page, so scrolling back plays it backwards.
   The cat and its movement are the 30 drawings of the reference GIF, cut out of their background:
   art/astronaut.webp      the drawings, 6 x 5
   art/astronaut-move.bin  how every part of the cat moves from each drawing to the next: 30 scales (float), then 30 nets of 52 x 42 knots (x, y as signed bytes)
   Between two drawings both are carried along that movement and one melts into the other, so ten drawings a second play smoothly at any frame rate. */
(() => {
  const PIC = [412, 328], COLS = 6, ROWS = 5, N = 30, NET = [52, 42], HEART = [202.5, 163]; /* pixels of the drawings; HEART: the middle of the whole cat, boots to tail, averaged over all 30 drawings */
  const BEAT = 0.1, SEAM = 6, CYCLE = (N - 1 + SEAM) * BEAT; /* seconds per drawing, as in the GIF. The GIF jumps from its last drawing to its first; here that step takes SEAM beats */
  const LEAN = 28; /* degrees: it leans head-down while it comes out from behind page 1, so the helmet and chest show before the boots, and is level again when it reaches the spheres */
  const LOOPS = 4, IDLE = 0.5; /* the scroll carries the body through four rounds of its movement; at rest it lives on at half speed */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* A curve through all its points that never overshoots one and has no corners (monotone cubic) */
  function curve(t, v) {
    const n = t.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return (x) => { x = clamp(x, t[0], t[n - 1]); let i = 0; while (i < n - 2 && x > t[i + 1]) i++; const h = t[i + 1] - t[i], k = (x - t[i]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * v[i] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * v[i + 1] + (k3 - k2) * h * m[i + 1]; };
  }

  const VS = `#version 300 es
  out vec2 vP; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vP=c*vec2(${PIC}); gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DArray; in vec2 vP; out vec4 o; uniform sampler2D uPic; uniform sampler2DArray uMove; uniform float uPair,uNext,uK,uFar; uniform vec4 uBall[10];
  vec4 raw(vec2 p,float n){ vec2 s=vec2(${PIC}); vec2 q=clamp(p,vec2(.5),s-.5); return texture(uPic,(q/s+vec2(mod(n,${COLS}.),floor(n/${COLS}.)))/vec2(${COLS}.,${ROWS}.))*step(-.5,p.x)*step(p.x,s.x+.5)*step(-.5,p.y)*step(p.y,s.y+.5); }
  /* shown larger than it was drawn, so the detail is lifted a little */
  vec4 pic(vec2 p,float n){ vec4 c=raw(p,n), r=(raw(p+vec2(.9,0.),n)+raw(p-vec2(.9,0.),n)+raw(p+vec2(0.,.9),n)+raw(p-vec2(0.,.9),n))*.25; c.rgb=clamp(c.rgb+(c.rgb-r.rgb)*.7,vec3(0.),vec3(c.a)); return c; }
  void main(){ vec2 g=vec2(${NET}), f=texture(uMove,vec3((vP/vec2(${PIC})*(g-1.)+.5)/g,uPair)).xy*uFar;
    vec4 c=mix(pic(vP-f*uK,uPair),pic(vP+f*(1.-uK),uNext),uK);
    /* page 2: the spheres in the front half of the ring stand before the cat, so it shows only faintly through their glass */
    float k=1.; for(int i=0;i<10;i++) if(uBall[i].z>0.){ float d=distance(gl_FragCoord.xy,uBall[i].xy)-uBall[i].z; k=min(k,mix(uBall[i].w,1.,smoothstep(-1.,1.,d))); }
    o=c*k; }`;

  function player(canvas, img, bin) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
    gl.linkProgram(prog); gl.useProgram(prog);
    const smooth = (kind) => { for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(kind, gl['TEXTURE_' + k], gl.LINEAR); for (const k of ['S', 'T']) gl.texParameteri(kind, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); smooth(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const far = new Float32Array(bin, 0, N); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RG8_SNORM, NET[0], NET[1], N, 0, gl.RG, gl.BYTE, new Int8Array(bin, N * 4)); smooth(gl.TEXTURE_2D_ARRAY);
    const at = {}, U = (k) => at[k] || (at[k] = gl.getUniformLocation(prog, k)), balls = new Float32Array(40); gl.uniform1i(U('uPic'), 0); gl.uniform1i(U('uMove'), 1);
    return (time, spheres) => {
      const t = ((time % CYCLE) + CYCLE) % CYCLE / BEAT, pair = Math.min(N - 1, Math.floor(t)), k = pair < N - 1 ? t - pair : ease(0, 1, (t - N + 1) / SEAM);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U('uPair'), pair); gl.uniform1f(U('uNext'), (pair + 1) % N); gl.uniform1f(U('uK'), k); gl.uniform1f(U('uFar'), far[pair]);
      balls.fill(0); spheres.forEach((b, i) => balls.set(b, i * 4)); gl.uniform4fv(U('uBall'), balls); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  async function start() {
    const { gsap, ScrollTrigger, NomiDirectory: D } = window, fall = document.querySelector('.fall'); if (!gsap || !ScrollTrigger || !fall || !D) return;
    const img = new Image(); img.src = 'art/astronaut.webp?v=2'; let bin;
    try { [bin] = await Promise.all([fetch('art/astronaut-move.bin?v=2').then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }), img.decode()]); } catch (err) { console.error('astronaut', err); return; }
    gsap.registerPlugin(ScrollTrigger);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, hold = fall.querySelector('.fall-hold'), pages = ['#agents', '#rhythm', '#adopt'].map((s) => document.querySelector(s)), view = fall.querySelector('.fall-window');
    let canvas = document.createElement('canvas'), draw = null; canvas.className = 'fall-cat'; view.append(canvas);
    try { draw = player(canvas, img, bin); } catch (err) { console.error(err); }
    if (!draw) { const c = document.createElement('canvas'); c.className = 'fall-cat'; canvas.replaceWith(c); canvas = c; } /* no WebGL 2: the same journey with one drawing */

    const trip = { p: 0, pose: 0 }; let path = null, dpr = 1, wide = 1, spot = { x: 0, y: 0, turn: 0 }, heart = [0, 0], ring = null;
    /* The way down. x is one number for the whole journey: the centre of the ring of spheres, from the numbers directory.js draws it with. Only y changes, and it only grows.
       y is measured in the window; before page 2 has arrived the window hangs at its top edge, so there it is measured from that edge, behind which the cat starts */
    function plan(st) {
      if (!(st.end > st.start)) return; /* called once before the page has been measured */
      const W = view.clientWidth, H = view.clientHeight, L = ring = D.state.layout, [a, b] = [hold, pages[1]].map((p) => p.getBoundingClientRect().top + scrollY), free = a + hold.offsetHeight - pages[0].offsetHeight, end = st.end, small = innerWidth <= 820;
      wide = Math.min(L.rx * 1.6, W * 0.7, H * 0.66); const tall = wide * PIC[1] / PIC[0];
      const opening = L.floor - L.ry - L.R; /* above the selected sphere, below the ones at the back */
      const y2 = Math.min(opening - tall * 0.06, H * 0.6), y3 = Math.max(y2 + H * 0.04, Math.min(pages[1].clientHeight - (small ? 128 : 112) - tall * 0.38, H * 0.8)), y4 = Math.max(y3 + H * 0.03, H - (small ? 52 : 60) - tall * 0.38); /* on pages 3 and 4: in front of the cloud, below the face of the cat that sits there */
      const points = [[st.start, -tall * 0.6, LEAN], [mix(st.start, a, 0.4), mix(-tall * 0.6, y2, 0.42), LEAN * 0.85], [a, y2, 0], [free, y2, 0], [free + (b - free) * 0.5, mix(y2, y3, 0.5), 1], [b, y3, 1.5], [b + (end - b) * 0.55, mix(y3, y4, 0.72), -1], [end, y4, 0]];
      const t = points.map((q) => (q[0] - st.start) / (end - st.start)), col = (k) => curve(t, points.map((q) => q[k]));
      path = { x: L.x, y: col(1), turn: col(2), over: (p) => ease(t[1], t[2], p) * (1 - ease(t[3], t[4], p)), bob: Math.min(tall * 0.035, 14) };
      dpr = Math.min(devicePixelRatio || 1, 2); const bw = Math.round(wide * dpr), bh = Math.round(tall * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; canvas.style.width = wide + 'px'; canvas.style.height = tall + 'px'; }
      if (!draw) canvas.getContext('2d').drawImage(img, 0, 0, PIC[0], PIC[1], 0, 0, bw, bh);
      heart = HEART.map((v) => v * wide / PIC[0]); gsap.set(canvas, { transformOrigin: heart[0] + 'px ' + heart[1] + 'px' }); move(); frame();
    }
    /* The journey itself: scroll only. When the scrolling pauses, this pauses. Only above the agents, where it stays for a while, it also rises and sinks a little by itself */
    function move() {
      if (!path) return; const p = trip.p; spot = { x: path.x, y: path.y(p) + (calm ? 0 : Math.sin(gsap.ticker.time * 1.5) * path.bob * path.over(p)), turn: path.turn(p) };
      gsap.set(canvas, { x: spot.x - heart[0], y: spot.y - heart[1], rotation: spot.turn });
    }
    /* The body: the drawing that belongs to this point of the scroll, plus the quiet floating that goes on at rest */
    function frame() {
      if (!draw || !path) return; const spheres = [], page = pages[0].getBoundingClientRect();
      if (page.bottom > 0) { /* the spheres in the canvas' own, turned coordinates */
        const win = view.getBoundingClientRect(), a = -spot.turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
        for (const q of D.state.spheres) {
          if (q.y > page.height) continue; const front = ease(-0.12, 0.25, q.depth); if (!front) continue;
          const dx = page.left + q.x - win.left - spot.x, dy = page.top + q.y - win.top - spot.y, x = dx * cos - dy * sin + heart[0], y = dx * sin + dy * cos + heart[1];
          spheres.push([x * dpr, canvas.height - y * dpr, q.r * dpr, mix(1, mix(0.2, 0.05, q.sel), front)]);
        }
      }
      draw(trip.pose + (calm ? 0 : gsap.ticker.time * IDLE), spheres);
    }

    /* Page 2 is held only from just before the cat arrives until just after it leaves; switching there moves nothing */
    const keep = () => { const top = hold.getBoundingClientRect().top, H = view.clientHeight, far = hold.offsetHeight - pages[0].offsetHeight; hold.classList.toggle('before', top > H * 0.12); hold.classList.toggle('after', top < -far - H * 0.08); };
    addEventListener('scroll', keep, { passive: true }); addEventListener('resize', keep); keep();
    const tl = gsap.timeline({ defaults: { ease: 'none', duration: 1 }, onUpdate: move, scrollTrigger: { id: 'fall', trigger: hold, start: 'top 50%', end: 'max', scrub: calm ? true : 0.6, invalidateOnRefresh: true, onRefresh: plan } });
    tl.fromTo(trip, { p: 0 }, { p: 1 }, 0).fromTo(trip, { pose: 0 }, { pose: LOOPS * CYCLE }, 0);
    const st = tl.scrollTrigger, jump = () => { tl.progress(st.progress); const go = st.getTween && st.getTween(); if (go) go.progress(1); }; /* opened halfway down: the cat is already there */
    plan(st); ScrollTrigger.refresh(); jump(); move(); frame();
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
    let on = null; const run = () => { const now = trip.p > 0; if (D.state.layout !== ring) plan(st); if (now) { move(); frame(); } if (now !== on) { on = now; canvas.style.visibility = on ? 'visible' : 'hidden'; } };
    gsap.ticker.add(run); run();
    window.NomiFall = { trigger: st, get state() { return { ...trip, ...spot, wide }; } };
  }
  addEventListener('load', start);
})();
