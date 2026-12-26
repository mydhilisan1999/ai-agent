/* The astronaut cat: one element that comes down from behind page 1, floats above the spheres of page 2 and sinks away behind page 3.
   GSAP ScrollTrigger tells how far the page has scrolled between the arrival of page 2 and that of page 3; springs carry the cat after it, alike in both directions, and it always drifts a little by itself.
   The cat and its movement are the 30 drawings of the reference GIF, cut out of their background:
   art/astronaut.webp      the drawings, 6 x 5
   art/astronaut-move.bin  how every part of the cat moves from each drawing to the next: 30 scales (float), then 30 nets of 52 x 42 knots (x, y as signed bytes)
   Between two drawings both are carried along that movement and one melts into the other, so ten drawings a second play smoothly at any frame rate. */
(() => {
  const PIC = [412, 328], COLS = 6, ROWS = 5, N = 30, NET = [52, 42], HEART = [202.5, 163]; /* pixels of the drawings; HEART: the middle of the whole cat, boots to tail, averaged over all 30 drawings */
  const BEAT = 0.1, SEAM = 6, CYCLE = (N - 1 + SEAM) * BEAT; /* seconds per drawing, as in the GIF. The GIF jumps from its last drawing to its first; here that step takes SEAM beats */
  const LOOPS = 2, IDLE = 0.5; /* the journey carries the body through two rounds of its movement; at rest it lives on at half speed */
  const SETTLE = 1.05, SOFT = 0.13; /* seconds: until the cat has as good as caught up with the scroll, and how softly it sets off */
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
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, hold = fall.querySelector('.fall-hold'), pages = ['#agents', '#world'].map((s) => document.querySelector(s)), view = fall.querySelector('.fall-window');
    let canvas = document.createElement('canvas'), draw = null; canvas.className = 'fall-cat'; view.append(canvas);
    try { draw = player(canvas, img, bin); } catch (err) { console.error(err); }
    if (!draw) { const c = document.createElement('canvas'); c.className = 'fall-cat'; canvas.replaceWith(c); canvas = c; } /* no WebGL 2: the same journey with one drawing */

    /* One movement, the same in both directions, written once per frame:
       the scroll says where the cat should be on the screen; springs carry it there, so it sets off softly, follows through and settles (a, along the screen);
       the scrolling also stirs the space around it, which pushes it a little and lets go slowly (wake); and on top it drifts by itself, always (drift) */
    const spring = (v = 0) => ({ v, s: 0, to: v }), pos = { x: spring(), y: spring() }, way = spring(), wake = spring(), tilt = spring();
    /* critically damped, exact for any frame time: it never swings past its goal. time: seconds until it has as good as arrived */
    const pull = (o, time, dt) => { const w = 5 / time, d = o.v - o.to, k = (o.s + w * d) * dt, e = Math.exp(-w * dt); o.v = o.to + (d + k) * e; o.s = (o.s - w * k) * e; };
    const rest = (o, v) => { o.v = o.to = v; o.s = 0; };
    let path = null, dpr = 1, body = 0, wide = 1, H = 1, spot = { x: 0, y: 0, turn: 0 }, heart = [0, 0], ring = null, top = 0, foot = 0, side = null;
    /* Where the scroll wants the cat, in screen coordinates: it comes in from the upper left, glides to the centre of the ring of spheres, stays there and drifts off to the lower right while page 3 covers it.
       The window hangs still on the screen; the edges of page 2 cut it off */
    function plan(st) {
      if (!(st.end > st.start)) return; /* called once before the page has been measured */
      const W = view.clientWidth, L = ring = D.state.layout, [a, b] = [hold, pages[1]].map((p) => p.getBoundingClientRect().top + scrollY), free = a + hold.offsetHeight - pages[0].offsetHeight; H = view.clientHeight; top = a; foot = b;
      wide = Math.min(L.rx * 1.6, W * 0.7, H * (L.wide ? 0.54 : 0.66)); const tall = wide * PIC[1] / PIC[0], half = tall * 0.5;
      const opening = L.floor - L.ry - L.R; /* above the selected sphere, below the ones at the back */
      const y2 = Math.min(opening - tall * (L.wide ? 0.03 : 0.06), H * 0.6), aside = Math.min(W * 0.075, 90), out = b - H * 0.12;
      const y0 = Math.min(y2 - H * 0.15, H * 0.48 - half), y3 = Math.max(y2 + H * 0.07, H * 0.14 + half);
      const points = [[st.start, L.x - aside, y0, -7], [mix(st.start, a, 0.5), L.x - aside * 0.62, mix(y0, y2, 0.4), -4.5], [a + (free - a) * 0.3, L.x, y2, 0], [free, L.x + aside * 0.1, y2 + H * 0.004, 0.6], [mix(free, out, 0.22), L.x + aside * 0.6, mix(y2, y3, 0.45), 2.2], [mix(free, out, 0.55), L.x + aside * 1.15, mix(y2, y3, 0.85), 3.4], [out, L.x + aside * 1.4, y3, 4], [Math.max(st.end, out + 1), L.x + aside * 1.4, y3, 4]];
      const t = points.map((q) => (q[0] - st.start) / (st.end - st.start)), col = (k) => curve(t, points.map((q) => q[k]));
      path = { x: col(1), y: col(2), turn: col(3), half: half * 1.1, sway: calm ? 0.25 : 1, up: Math.min(tall * 0.05, 17), aside: Math.min(wide * 0.032, 13) };
      dpr = Math.min(devicePixelRatio || 1, 2); const bw = Math.round(wide * dpr), bh = Math.round(tall * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; canvas.style.width = wide + 'px'; canvas.style.height = tall + 'px'; }
      if (!draw) canvas.getContext('2d').drawImage(img, 0, 0, PIC[0], PIC[1], 0, 0, bw, bh);
      heart = HEART.map((v) => v * wide / PIC[0]); gsap.set(canvas, { transformOrigin: heart[0] + 'px ' + heart[1] + 'px' });
      const p = st.progress; rest(way, p); rest(pos.x, path.x(p)); rest(pos.y, path.y(p)); rest(tilt, path.turn(p)); rest(wake, 0); side = p <= 0 ? 'top' : p >= 1 ? 'foot' : null; body = body || p * LOOPS * CYCLE; place();
    }
    /* The drift: slow waves whose lengths never fall together again, so it rises, sinks and sways without a visible round. Times in seconds */
    const wave = (t, long, from) => Math.sin(t * 2 * Math.PI / long + from);
    function place() {
      if (!path) return; const t = gsap.ticker.time, k = path.sway;
      const x = pos.x.v + k * path.aside * (0.66 * wave(t, 14.3, 0.4) + 0.34 * wave(t, 8.9, 2.1)), y = pos.y.v + wake.v + k * path.up * (0.62 * wave(t, 7.9, 0) + 0.28 * wave(t, 12.7, 1.3) + 0.1 * wave(t, 5.3, 4));
      spot = { x, y, turn: tilt.v + k * (1.3 * wave(t, 17.9, 1) + 0.7 * wave(t, 11.3, 3.2)) }; gsap.set(canvas, { x: x - heart[0], y: y - heart[1], rotation: spot.turn });
    }
    /* The body: the drawing that belongs to this point of the journey, plus the quiet floating that goes on at rest */
    function frame() {
      if (!draw || !path) return; const spheres = [], page = pages[0].getBoundingClientRect();
      if (page.bottom > 0) { /* the spheres in the canvas' own, turned coordinates */
        const a = -spot.turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
        for (const q of D.state.spheres) {
          if (q.y > page.height) continue; const front = ease(-0.12, 0.25, q.depth); if (!front) continue;
          const dx = page.left + q.x - spot.x, dy = page.top + q.y - spot.y, x = dx * cos - dy * sin + heart[0], y = dx * sin + dy * cos + heart[1];
          spheres.push([x * dpr, canvas.height - y * dpr, q.r * dpr, mix(1, mix(0.2, 0.05, q.sel), front)]);
        }
      }
      draw(body + (calm ? 0 : gsap.ticker.time * IDLE), spheres);
    }

    /* Page 2 is held only from just before the cat arrives until just after it leaves; switching there moves nothing */
    const keep = () => { const top = hold.getBoundingClientRect().top, H = view.clientHeight, far = hold.offsetHeight - pages[0].offsetHeight; hold.classList.toggle('before', top > H * 0.12); hold.classList.toggle('after', top < -far - H * 0.08); };
    addEventListener('scroll', keep, { passive: true }); addEventListener('resize', keep); keep();
    const st = ScrollTrigger.create({ id: 'fall', trigger: hold, start: 'top 50%', endTrigger: pages[1], end: 'top top', invalidateOnRefresh: true, onRefresh: plan });
    plan(st); ScrollTrigger.refresh(); frame(); /* opened halfway down: the cat is already there */
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());

    let was = scrollY, quiet = 0, wind = 0;
    function drive() {
      const dt = clamp(gsap.ticker.deltaRatio(60) / 60, 0.004, 0.05), now = scrollY, p = st.progress, over = top - now, under = foot - now, step = now - was; was = now; quiet = Math.abs(step) > H * 0.08 * dt ? 0 : quiet + dt;
      const soft = 1 - Math.exp(-dt / SOFT), lead = (o, v) => { o.to += (v - o.to) * soft; }; lead(way, p); pull(way, SETTLE, dt); lead(pos.x, path.x(p)); lead(pos.y, path.y(p)); const half = path.half;
      /* Out of sight behind page 1 or page 3 it waits just past the edge. Once most of page 2 is in view, or the scrolling pauses, it glides in from there */
      if (p <= 0 || (step < 0 && pos.y.v + half < over)) side = 'top'; else if (p >= 1 || (step > 0 && pos.y.v - half > under)) side = 'foot';
      if (side === 'top') { rest(pos.y, Math.min(path.y(p), Math.max(over, 0) - half)); rest(pos.x, path.x(0)); if (p > 0 && (over < H * 0.44 || (quiet > 0.2 && over < H * 0.8))) side = null; }
      else if (side === 'foot') { rest(pos.y, Math.max(path.y(p), Math.min(under, H) + half)); rest(pos.x, path.x(1)); if (p < 1 && (under > H * 0.5 || (quiet > 0.2 && under > H * 0.1))) side = null; }
      else { const long = 1 + 1.8 * clamp(Math.abs(pos.y.to - pos.y.v) / H - 0.25, 0, 0.6); pull(pos.x, SETTLE * 1.35, dt); pull(pos.y, SETTLE * long, dt); } /* a long way takes longer, so it never rushes */
      /* the stir of the scrolling: smoothed twice, small, and it lets go slowly */
      wind += (clamp(step / dt / H, -2.2, 2.2) - wind) * (1 - Math.exp(-dt / 0.14)); wake.to = calm || side ? 0 : -wind * 0.016 * H; pull(wake, 1.9, dt);
      tilt.to = calm ? 0 : path.turn(way.v) + clamp(pos.x.s / H * 5 + wake.s / H * 14, -2.2, 2.2); pull(tilt, 2.4, dt);
      body += clamp(way.s * LOOPS * CYCLE, -0.9, 1.4) * dt; /* the body keeps a calm pace however fast the page goes by */
    }
    let on = null; const run = () => {
      if (!path) return; if (D.state.layout !== ring) plan(st); const p = st.progress, now = p > 0 && p < 1; if (now || on) drive(); else was = scrollY;
      if (now) { place(); frame(); } if (now !== on) { on = now; canvas.style.visibility = on ? 'visible' : 'hidden'; }
    };
    gsap.ticker.add(run); run();
    window.NomiFall = { trigger: st, get state() { return { p: way.v, to: st.progress, side, ...spot, wide }; } };
  }
  addEventListener('load', start);
})();
