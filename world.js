/* Page 3: calls from anywhere. White particles fly in from the space around and form the globe; then its network lights up and the words, the two
   country tickers and the two features follow. The visitor's scroll drives it in steps: each scroll plays one part to its end, and after the third it is ordinary scrolling. Going up leaves it as it is and is plain scrolling.
   GSAP plays the one timeline; WebGL 2 draws the particles. */
(() => {
  const $ = (s) => document.querySelector(s), page = $('.world'), stage = $('.world-stage'), canvas = stage.querySelector('canvas'), { gsap } = window;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !gsap, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, RAD = Math.PI / 180;

  /* ---------- Flags in their national colours, drawn on 24 x 16 ---------- */
  const R = (x, y, w, h, c) => `<path fill="${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`, P = (d, c) => `<path fill="${c}" d="${d}"/>`, O = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const bands = (...c) => c.map((k, i) => R(0, (16 / c.length) * i, 24, 16 / c.length, k)).join(''), cols = (...c) => c.map((k, i) => R((24 / c.length) * i, 0, 24 / c.length, 16, k)).join('');
  const star = (x, y, r, c, n = 5, inner = 0.4, turn = 0) => P('M' + Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2 + turn, q = i % 2 ? r * inner : r; return (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); }).join('L') + 'z', c);
  const teeth = (x, deep, n, c) => P(`M0 0H${x}` + Array.from({ length: n }, (_, i) => `L${x + deep} ${((i + 0.5) * 16) / n}L${x} ${((i + 1) * 16) / n}`).join('') + 'H0z', c);
  const JACK = R(0, 0, 24, 16, '#012169') + '<path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="3.2"/><path d="M0 0l24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.3"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="5.4"/><path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="3.2"/>';
  const W = '#fff', K = '#000';
  /* ---------- Countries: name, calling code, latitude, longitude, flag ---------- */
  const ALL = {
    in: ['India', '+91', 20, 78, bands('#ff9933', W, '#138808') + '<circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" stroke-width=".6"/><path d="M12 6.1v3.8M10.1 8h3.8M10.7 6.7l2.6 2.6M13.3 6.7l-2.6 2.6" stroke="#000080" stroke-width=".3"/>'],
    us: ['USA', '+1', 39, -98, bands(...Array.from({ length: 13 }, (_, i) => (i % 2 ? W : '#b22234'))) + R(0, 0, 10.4, 8.6, '#3c3b6e') + [1.5, 3.35, 5.2, 7.05, 8.9].map((x) => [1.4, 4.3, 7.2].map((y) => O(x, y, 0.5, W)).join('')).join('') + [2.4, 4.3, 6.1, 8].map((x) => [2.85, 5.75].map((y) => O(x, y, 0.5, W)).join('')).join('')],
    gb: ['UK', '+44', 53, -1.5, JACK],
    ae: ['UAE', '+971', 24.3, 54.4, bands('#00732f', W, K) + R(0, 0, 6, 16, '#ff0000')],
    de: ['Germany', '+49', 51, 10, bands(K, '#dd0000', '#ffce00')],
    fr: ['France', '+33', 47, 2, cols('#0055a4', W, '#ef4135')],
    jp: ['Japan', '+81', 36, 138, R(0, 0, 24, 16, W) + O(12, 8, 4.8, '#bc002d')],
    sg: ['Singapore', '+65', 1.3, 103.8, bands('#ef3340', W) + O(4.8, 4, 2.9, W) + O(6, 4, 2.7, '#ef3340') + [[7.6, 2.3], [9.2, 3.5], [8.6, 5.4], [6.6, 5.4], [6, 3.5]].map(([x, y]) => star(x, y, 0.8, W)).join('')],
    au: ['Australia', '+61', -25, 134, R(0, 0, 24, 16, '#00008b') + `<svg width="12" height="8" viewBox="0 0 24 16">${JACK}</svg>` + star(6, 12, 2.3, W, 7, 0.45) + star(18, 13.2, 1.3, W, 7, 0.45) + star(18, 2.8, 1.3, W, 7, 0.45) + star(15, 7.2, 1.3, W, 7, 0.45) + star(20.7, 6.2, 1.3, W, 7, 0.45) + star(19.3, 8.9, 0.7, W)],
    ca: ['Canada', '+1', 56, -106, R(0, 0, 24, 16, W) + R(0, 0, 6, 16, '#d80621') + R(18, 0, 6, 16, '#d80621') + P('M12 2.6l1 1.9 1.4-.8-.6 3 1.5-1.4.3.9 1.8-.3-.7 1.7.9.5-2.9 2.4.3 1.1-2.8-.5.1 2.5h-.6l.1-2.5-2.8.5.3-1.1-2.9-2.4.9-.5-.7-1.7 1.8.3.3-.9 1.5 1.4-.6-3 1.4.8z', '#d80621')],
    es: ['Spain', '+34', 40, -4, R(0, 0, 24, 16, '#aa151b') + R(0, 4, 24, 8, '#f1bf00') + P('M6 6.2h3.6v2.6a1.8 1.8 0 0 1-3.6 0z', '#aa151b') + R(6.3, 5, 3, 0.9, '#c8860a') + R(4.8, 6.2, 0.7, 4.2, '#d9d9d9') + R(10.1, 6.2, 0.7, 4.2, '#d9d9d9')],
    qa: ['Qatar', '+974', 25.3, 51.2, R(0, 0, 24, 16, '#8a1538') + teeth(7, 2.6, 9, W)],
    my: ['Malaysia', '+60', 4, 102, bands(...Array.from({ length: 14 }, (_, i) => (i % 2 ? W : '#cc0001'))) + R(0, 0, 12, 9.14, '#010066') + O(4.8, 4.6, 3.2, '#ffcc00') + O(6, 4.6, 2.8, '#010066') + star(8, 4.6, 2.3, '#ffcc00', 14, 0.5)],
    tr: ['Türkiye', '+90', 39, 35, R(0, 0, 24, 16, '#e30a17') + O(8.5, 8, 4, W) + O(9.6, 8, 3.2, '#e30a17') + star(14.2, 8, 2.1, W, 5, 0.4, -Math.PI / 2)],
    kw: ['Kuwait', '+965', 29.3, 47.7, bands('#007a3d', W, '#ce1126') + P('M0 0l6 5.33v5.34L0 16z', K)],
    id: ['Indonesia', '+62', -2, 114, bands('#ce1126', W)],
    om: ['Oman', '+968', 21, 57, bands(W, '#db161b', '#008000') + R(0, 0, 6, 16, '#db161b') + '<path d="M1.6 1.4l2.8 3M4.4 1.4l-2.8 3M3 1.1v2.6" stroke="#fff" stroke-width=".7"/>'],
    ph: ['Philippines', '+63', 13, 122, bands('#0038a8', '#ce1126') + P('M0 0l13.2 8L0 16z', W) + star(4.5, 8, 2.8, '#fcd116', 8, 0.55) + star(1.3, 2.6, 0.9, '#fcd116') + star(1.3, 13.4, 0.9, '#fcd116') + star(11, 8, 0.9, '#fcd116')],
    bh: ['Bahrain', '+973', 26, 50.5, R(0, 0, 24, 16, '#ce1126') + teeth(6, 3.6, 5, W)],
  };
  const ROWS = [['in', 'us', 'gb', 'ae', 'de', 'fr', 'jp', 'sg', 'au', 'ca'], ['es', 'qa', 'my', 'tr', 'kw', 'id', 'om', 'ph', 'bh']];
  const flag = (s) => `<svg class="flag" viewBox="0 0 24 16" aria-hidden="true">${s}</svg>`;
  window.NomiFlags = { has: (id) => id in ALL, svg: (id) => flag(ALL[id][4]) }; /* also used by call.js */
  /* Four equal sets in a row; the row moves by exactly one set and starts again unnoticed. Three sets are wider than any screen, so there is never a gap */
  document.querySelectorAll('.belt').forEach((belt, n) => {
    const items = ROWS[n].map((id) => `<li>${flag(ALL[id][4])}<span>${ALL[id][0]}</span><b>${ALL[id][1]}</b></li>`).join('');
    belt.innerHTML = Array.from({ length: still ? 1 : 4 }, (_, i) => `<ul${i ? ' aria-hidden="true"' : ''}>${items}</ul>`).join('');
  });

  /* ---------- The land: outlines as "longitude,latitude", simplified ---------- */
  const LAND = ['-6,36 10,37 11,33 20,31 25,32 32,31 35,28 37,21 43,12 51,12 48,5 41,-2 39,-7 41,-15 35,-20 33,-27 28,-33 20,-35 17,-30 12,-17 14,-10 9,-1 9,4 4,6 -8,4 -13,8 -17,14 -17,21 -10,30',
    '-9,37 -9,43 -2,43.5 -1,46 -5,48 2,51 8,54 8,57 11,57 11,54 19,54.5 22,57 24,59 30,60 24,60 22,63 25,65.5 22,66 17,61 19,60 16,57 13,55.5 11,59 6,58 5,62 14,68 25,71 41,67 38,64 44,66 54,68.5 68,68.5 72,73 80,73 104,77.5 113,74 140,72.5 160,69.5 180,69 180,65 177,62.5 163,60 163,56 157,51 156,57 163,61 155,59 142,59 135,54.5 141,52 140,48 131,43 129,40 129,35 126,35 125,39.5 121,39 118,39 122,37 119,35 122,31 121,28 117,23 110,21 106,20 109,13 105,9 100,13.5 99,10 103,4 104,1.3 101,3 98,8.5 98,16 94,16 91,22.5 87,21 80,15 80,11 77.5,8 74,14 73,20 70,21 67,25 57,25.5 57,27 51,28 48,30 50,26.5 51.5,25 54,24 56,26 59.5,22.5 55,17 45,13 43,13 39,21 35,28 34,31 36,36 28,36.5 27,40 29,41 35,42 41,41.5 37,45 39,47 35,46 31,46.5 28,43 29,41 24,40.5 24,38 22,36.5 19,41 13,45.5 12,44 18,40 16,38 12,42 9,44 3,43 0,39 -2,37 -5.5,36',
    '49,-12 50,-16 47,-25 44,-24 44,-17', '-5,50 1,51 1.5,53 -2,56 -2,57.5 -4,58.5 -6,57 -3,54.5 -4.5,53 -5,52', '-10,52 -6,52 -6,55 -8,55 -10,54', '-24,65.5 -22,64 -18,63.4 -14,65 -16,66.4', '12,78 20,77 27,80 15,80', '52,71 57,71 60,75 68,76.5 60,76',
    '130,31 132,33 136,33.5 140,35 141,39 142,43 145,43.5 142,45.5 140,42 140,39 136,36 131,34', '142,46 144,49 143,54 142,52', '95,5.5 98,4 104,-2 106,-6 102,-4 98,1', '105,-6.5 114,-7.5 114,-8.7 106,-7.5', '109,1.5 113,3 117,7 119,5 117,1 116,-4 110,-3', '119,-5 120,0 125,1.5 121,-1 123,-5 121,-3 120,-5.5', '131,-1 138,-2 147,-6 151,-10.5 143,-8.5 138,-8 133,-4', '120,18.5 122,18 122,14 124,13 126,7 124,6 122,8 123,11 120,14', '120,23 121.5,25 121,22', '80,9.5 82,7 80,6',
    '114,-22 122,-18 126,-14 130,-12 137,-12 136,-15 140,-17.5 142,-11 146,-19 153,-25 153,-31 150,-37.5 144,-38.5 138,-35 136,-34 131,-31.5 124,-33 118,-35 115,-34 114,-27', '145,-41 148,-41 147,-43.5', '173,-35 178,-38 175,-41.5 173,-39', '173,-41 174,-42 170,-46 167,-46',
    '-168,66 -156,71 -128,70 -115,68 -95,68 -94,72 -85,70 -82,67 -94,61 -94,58.5 -82,55 -80,51 -78,55 -77,62 -70,61 -65,58.5 -56,53 -60,50 -66,50 -64,47 -60,46 -66,44 -70,43 -74,40.5 -76,35 -81,31 -80,25.5 -82,28 -84,30 -90,29 -97,28 -97,22 -95,18.5 -91,19 -90,21 -87,21 -88,16 -83,15 -83,10 -80,9 -77,8 -80,7 -85,10 -92,14.5 -97,16 -105,20 -106,23 -112,30 -114,31 -109,23 -115,30 -118,34 -124,40 -124,48 -130,54 -138,59 -150,60 -158,56 -163,55 -157,59 -166,61 -162,65',
    '-80,73 -68,70 -62,66 -66,62 -73,65 -88,73', '-117,70 -105,69 -106,73 -118,73', '-90,77 -62,82.5 -75,83 -95,81', '-73,78 -60,82 -30,83.5 -18,80 -22,71 -40,65 -44,60 -52,65 -54,70 -58,75.5', '-59,48 -53,47 -55,51', '-85,22 -74,20 -80,23', '-74,18.5 -69,18.5 -70,20',
    '-77,8 -72,12 -62,10.5 -51,4.5 -50,0 -35,-6 -39,-13 -41,-22 -48,-26 -53,-34 -58,-35 -57,-38 -62,-39 -65,-43 -66,-48 -69,-52 -66,-55 -74,-52 -75,-46 -73,-37 -71,-30 -70,-18 -76,-14 -81,-5 -80,1', '-180,-78 -60,-74 -20,-73 40,-69 110,-66 160,-71 180,-78 180,-90 -180,-90'], LAKES = ['47,45 53,46.5 53,41 54,37 50,37 49,41', '-88,47 -84,46 -86,42 -88,42', '-83,45 -80,44 -83,42'];
  function atlas() { /* true where there is land */
    const c = document.createElement('canvas'), W = 1440, H = 720, x = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; x.fillRect(0, 0, W, H);
    const fill = (list, shade) => { x.fillStyle = shade; for (const s of list) { x.beginPath(); for (const q of s.split(' ')) { const [a, b] = q.split(','); x.lineTo((+a + 180) * 4, (90 - b) * 4); } x.fill(); } }; fill(LAND, '#fff'); fill(LAKES, '#000');
    const d = x.getImageData(0, 0, W, H).data; return (lat, lon) => d[(clamp(Math.floor((90 - lat) * 4), 0, H - 1) * W + clamp(Math.floor((lon + 180) * 4), 0, W - 1)) * 4] > 127;
  }
  const at = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; /* the same globe on every visit */

  /* ---------- Particles. Every one has its place on the globe and a place in the space around, near the camera or far behind ---------- */
  const small = innerWidth <= 820, FIELD = small ? 11000 : 24000, STARS = small ? 90 : 200, DRIFT = small ? 34 : 72, CAM = 4.2;
  function cloud() {
    const land = atlas(), out = [], G = Math.PI * (3 - Math.sqrt(5));
    const put = (p, bright, size, star) => out.push(...p, rnd() * 2 - 1, rnd() * 2 - 1, -3.2 + 5.9 * Math.pow(rnd(), 0.8), rnd(), rnd(), size, bright, star);
    for (let i = 0; i < FIELD; i++) {
      const y = 1 - 2 * (i + 0.5) / FIELD, r = Math.sqrt(1 - y * y), a = i * G, lat = Math.asin(y) / RAD, lon = Math.atan2(Math.sin(a) * r, Math.cos(a) * r) / RAD, solid = land(lat, lon); if (!solid && rnd() > 0.055) continue; /* the seas stay open: only a few lights */
      const j = solid ? 0.022 : 0.05, p = at(lat, lon).map((v) => v + (rnd() - 0.5) * j), l = Math.hypot(...p), big = Math.pow(rnd(), 6); put(p.map((v) => v / l), solid ? 0.62 + 0.55 * rnd() : 0.3 + 0.45 * rnd(), (solid ? 1.45 : 1.25) + big * 2.8, 0);
    }
    for (let i = 0; i < STARS; i++) { const a = rnd() * 6.283, r = 1.12 + 2.5 * Math.pow(rnd(), 1.3); put([Math.cos(a) * r, Math.sin(a) * r * 0.8, -1.3 + 2.4 * rnd()], 0.2 + 0.5 * rnd(), 1 + Math.pow(rnd(), 4) * 2.2, 1); } /* these stay around the globe */
    for (let i = 0; i < DRIFT; i++) put([rnd(), rnd(), i % 5 < 3 ? 0 : 1], 0.35 + 0.5 * rnd(), 1.1 + Math.pow(rnd(), 3) * 2, 2); /* a few that sink slowly across the borders with page 2 (0) and page 4 (1), always there */
    return new Float32Array(out);
  }
  /* ---------- The network: arcs between countries, and a fine web between neighbouring points ---------- */
  const LINKS = 'in-ae in-gb in-sg in-us ae-gb ae-qa ae-fr us-gb us-jp us-de ca-fr ca-us gb-de fr-es de-tr tr-kw sg-au sg-jp jp-ph my-id om-in bh-in id-au ph-ae es-us sg-gb'.split(' ').map((s) => s.split('-').map((k) => at(ALL[k][2], ALL[k][3])));
  const arc = ([a, b], t) => { const w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), s = Math.sin(w) || 1, u = Math.sin((1 - t) * w) / s, v = Math.sin(t * w) / s, h = 1.004 + (small ? 0.07 : 0.13) * Math.min(1, w) * Math.sin(Math.PI * t); return [0, 1, 2].map((i) => (a[i] * u + b[i] * v) * h); };
  function web() {
    const out = [], line = (pts, delay, shade) => { for (let i = 1; i < pts.length; i++) for (const k of [i - 1, i]) out.push(...pts[k], k / (pts.length - 1), delay, shade); };
    LINKS.forEach((l, n) => line(Array.from({ length: 41 }, (_, i) => arc(l, i / 40)), 0.6 * n / LINKS.length, 0.46));
    const dots = []; while (dots.length < (small ? 70 : 130)) { const y = rnd() * 1.8 - 0.9, a = rnd() * 6.283, r = Math.sqrt(1 - y * y); dots.push([r * Math.cos(a), y, r * Math.sin(a)]); }
    dots.forEach((p, i) => dots.map((q, k) => [k, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])]).sort((a, b) => a[1] - b[1]).slice(1, 4).forEach(([k]) => k > i && line([p, dots[k]].map((v) => v.map((c) => c * 1.002)), 0.6 * rnd(), 0.2)));
    return new Float32Array(out);
  }

  /* ---------- Drawing ---------- */
  const COMMON = `#version 300 es
  precision highp float; uniform vec2 uRes,uAt,uTurn; uniform float uR,uDpr; uniform vec3 uFade;
  /* The drawing is taller than page 3: uFade.x reaches up over page 2, uFade.y down over page 4. Light grows out of the dark at the top and sinks into it at the bottom. uFade.z: how far page 3 has come in */
  float edge(float y){ return smoothstep(uFade.x*(1.-uFade.z),uFade.x+70.,y)*(1.-smoothstep(uRes.y-uFade.y*1.35,uRes.y-4.,y)); }
  vec3 spin(vec3 p){ float c=cos(uTurn.x), s=sin(uTurn.x); p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); c=cos(uTurn.y); s=sin(uTurn.y); return vec3(p.x,p.y*c-p.z*s,p.z*c+p.y*s); }
  vec4 place(vec3 p,out float near){ float f=${Math.sqrt(CAM * CAM - 1).toFixed(5)}; near=f/max(.35,${CAM.toFixed(1)}-p.z); vec2 s=uAt+vec2(p.x,-p.y)*uR*near; return vec4(s.x/uRes.x*2.-1.,1.-s.y/uRes.y*2.,0.,1.); }`;
  const SHOW = `#version 300 es
  precision highp float; in float vA; in float vS; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.55,d)*.85+pow(max(0.,1.-d),2.)*.5; o=vec4(a*vA); }`;
  const DUST = COMMON + `
  layout(location=0) in vec3 aTo; layout(location=1) in vec3 aFrom; layout(location=2) in vec4 aK; layout(location=3) in float aStar; uniform vec2 uWide; uniform float uForm,uShow,uTime,uPx,uQuiet; out float vA; out float vS;
  void main(){ /* aK: delay, phase, size, brightness */
    if(aStar>1.5){ float t=fract(aTo.y+uTime*(.007+.011*aK.x)), y=aTo.z<.5?uFade.x*2.*pow(t,.6):uRes.y-uFade.y*2.1*pow(1.-t,.6); vec2 s=vec2(aTo.x*uRes.x+sin(uTime*.17+aK.y*6.2832)*16.,y);
      gl_Position=vec4(s.x/uRes.x*2.-1.,1.-s.y/uRes.y*2.,0.,1.); vA=aK.w*sin(3.14159*t)*sqrt(edge(y)); vS=0.; gl_PointSize=max(1.,aK.z*uPx); return; }
    float go=clamp((uForm-aK.x*.42)/.58,0.,1.), e=go*go*go*(go*(go*6.-15.)+10.), ph=aK.y*6.2832;
    vec3 home=aStar>.5?aTo+vec3(sin(uTime*.11+ph),cos(uTime*.09+ph),0.)*.03:spin(aTo*(1.+.007*sin(uTime*.9+ph)));
    vec3 far=vec3(aFrom.xy*uWide*(1.-aFrom.z/${CAM.toFixed(1)}*.8),aFrom.z)+vec3(sin(uTime*.5+ph),cos(uTime*.42+ph),sin(uTime*.3+ph))*.05;
    vec3 p=mix(far,home,e), way=home-far; p+=normalize(cross(way,vec3(.25*sin(ph),1.,.25*cos(ph)))+1e-4)*sin(3.14159*e)*(.22+.34*aK.x); /* everyone arrives along a curve of its own */
    float near; gl_Position=place(p,near); float face=home.z, lit=aStar>.5?1.:mix(.13,1.,smoothstep(-.12,.5,face))+.5*smoothstep(.42,.0,abs(face)); lit=mix(1.25,lit,e);
    vA=aK.w*lit*(.8+.2*sin(uTime*(.7+aK.y)+ph*3.))*smoothstep(aK.x*.55,aK.x*.55+.45,uShow); if(aStar>.5) vA*=mix(1.,mix(.3,1.,smoothstep(-1.7,-1.1,p.x)),uQuiet*e);
    gl_PointSize=clamp(aK.z*uPx*near*mix(1.45,1.,e),1.,14.*uDpr); vS=0.; if(aFrom.z>1.9) vA*=mix(.6,1.,e);
    float k=edge((1.-gl_Position.y)*.5*uRes.y), own=fract(aK.y*7.31); vA*=k*smoothstep(own-.12,own+.12,k*1.24-.12); } /* towards the borders: fewer of them, and fainter */`;
  const WEB = COMMON + `
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aK; uniform float uLinks; out float vA; void main(){ vec3 p=spin(aP); float n; gl_Position=place(p,n); float t=clamp((uLinks-aK.y)/.4,0.,1.); vA=aK.z*step(aK.x,t+.001)*t*smoothstep(-.05,.45,p.z)*edge((1.-gl_Position.y)*.5*uRes.y); }`;
  const FLAT = `#version 300 es
  precision highp float; in float vA; out vec4 o; void main(){ o=vec4(vA); }`;
  const LIGHT = COMMON + `
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aK; uniform float uPx; out float vA; out float vS; void main(){ vec3 p=spin(aP); float n; gl_Position=place(p,n); vA=aK.y*smoothstep(-.02,.3,p.z)*edge((1.-gl_Position.y)*.5*uRes.y); vS=aK.z; gl_PointSize=aK.x*uPx*n; }`;
  const GLOW = `#version 300 es
  precision highp float; in float vA; in float vS; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float core=smoothstep(.24,.12,d), halo=pow(1.-d,2.6)*.55, ring=vS>0.?smoothstep(.09,.0,abs(d-vS*.92))*(1.-vS)*.8:0.; o=vec4(min(1.,core+halo+ring)*vA); }`;
  const SKY = `#version 300 es
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
  const AIR = COMMON + `
  uniform float uAir; out vec4 o; void main(){ vec2 s=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr)-uAt; float d=length(s)/uR, a=d>1.?exp(-(d-1.)*9.)*.13+exp(-(d-1.)*46.)*.16:pow(d,14.)*.2+.018; a*=.75+.45*dot(s/uR/max(d,.01),vec2(-.6,-.6)); float n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5; o=vec4(max(0.,a*uAir*edge(s.y+uAt.y)+n/255.*uAir)); }`;
  const S = { form: 0, show: 0, hubs: 0, links: 0, live: 0, near: 0 }; let G = null, yaw = -0.95, time = 0; const TILT = 0.36;
  function build() {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) return null;
    const make = (v, f) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x); gl.attachShader(P, x); } gl.linkProgram(P); const at = {}; return { P, u: (k) => (at[k] ??= gl.getUniformLocation(P, k)) }; };
    const mesh = (data, parts, use) => { const a = gl.createVertexArray(), b = gl.createBuffer(), n = parts.reduce((x, y) => x + y); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); let o = 0; parts.forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, n * 4, o * 4); o += k; }); return { a, b, n: data.length / n }; };
    const hubs = Object.values(ALL).map((c, i) => ({ p: at(c[2], c[3]).map((v) => v * 1.006), k: i / 19 })), lights = new Float32Array((hubs.length + LINKS.length) * 6);
    const dust = [make(DUST, SHOW), mesh(cloud(), [3, 3, 4, 1], gl.STATIC_DRAW)], lines = [make(WEB, FLAT), mesh(web(), [3, 3], gl.STATIC_DRAW)], glow = [make(LIGHT, GLOW), mesh(lights, [3, 3], gl.DYNAMIC_DRAW)], air = make(SKY, AIR), none = gl.createVertexArray();
    return () => {
      const dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 2), W = Math.round(G.w * dpr), H = Math.round(G.h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } gl.viewport(0, 0, W, H);
      const use = ({ P, u }) => { gl.useProgram(P); gl.uniform2f(u('uRes'), G.w, G.h); gl.uniform2f(u('uAt'), G.x, G.y); gl.uniform2f(u('uTurn'), yaw, TILT); gl.uniform1f(u('uR'), G.r); gl.uniform3f(u('uFade'), G.up, G.down, still ? 1 : S.near); gl.uniform1f(u('uDpr'), dpr); gl.uniform1f(u('uPx'), dpr * clamp(G.r / 300, 0.85, 1.5)); gl.uniform1f(u('uTime'), time); return u; };
      gl.disable(gl.BLEND); let u = use(air); gl.uniform1f(u('uAir'), smooth(0.55, 1, S.form)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (S.links > 0) { u = use(lines[0]); gl.uniform1f(u('uLinks'), S.links); gl.bindVertexArray(lines[1].a); gl.drawArrays(gl.LINES, 0, lines[1].n); }
      u = use(dust[0]); gl.uniform2f(u('uWide'), G.w / G.r * 0.8, G.h / G.r * 0.62); gl.uniform1f(u('uForm'), S.form); gl.uniform1f(u('uShow'), S.show); gl.uniform1f(u('uQuiet'), G.small ? 0 : 1); gl.bindVertexArray(dust[1].a); gl.drawArrays(gl.POINTS, 0, dust[1].n);
      if (S.hubs > 0) { /* countries that light up one after the other, and the lights that travel between them */
        hubs.forEach((h, i) => { const on = smooth(h.k * 0.7, h.k * 0.7 + 0.3, S.hubs), beat = (time * 0.33 + h.k * 5) % 1; lights.set([...h.p, 24 * (0.6 + 0.4 * on), on, still ? 0 : Math.max(0.001, beat)], i * 6); });
        LINKS.forEach((l, i) => { const c = (time * (0.16 + (i % 4) * 0.025) + i * 0.37) % 1.6, t = clamp(c, 0, 1), on = S.live * smooth(0, 0.12, c) * (1 - smooth(0.88, 1, c)); lights.set([...arc(l, t), 11, on, 0], (hubs.length + i) * 6); });
        gl.bindBuffer(gl.ARRAY_BUFFER, glow[1].b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lights); use(glow[0]); gl.bindVertexArray(glow[1].a); gl.drawArrays(gl.POINTS, 0, glow[1].n);
      }
    };
  }
  function plain() { /* no WebGL 2: the finished globe, drawn once */
    const c = canvas.getContext('2d'); if (!c) return null; const d = cloud(); return () => {
      canvas.width = G.w; canvas.height = G.h; c.fillStyle = '#fff'; const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(TILT), st = Math.sin(TILT);
      for (let i = 0; i < d.length; i += 11) { if (d[i + 10]) continue; const x = cy * d[i] + sy * d[i + 2], z0 = cy * d[i + 2] - sy * d[i], y = d[i + 1] * ct - z0 * st, z = z0 * ct + d[i + 1] * st; c.globalAlpha = d[i + 9] * (z > 0 ? 1 : 0.15); c.fillRect(G.x + x * G.r, G.y - y * G.r, 1.4, 1.4); } c.globalAlpha = 1; };
  }
  let draw = null, flat = false; try { draw = build(); } catch (err) { console.error('globe', err); } if (!draw) { flat = true; draw = plain(); }

  function measure() {
    const w = stage.clientWidth, h = page.clientHeight, up = -stage.offsetTop, all = stage.clientHeight, down = all - h - up, narrow = innerWidth <= 820; if (!w || !h) return; const slot = $('.world-slot');
    G = narrow ? { w, h: all, up, down, small: true, x: w / 2, y: up + slot.offsetTop + slot.offsetHeight * 0.6, r: Math.min(w * 0.47, 330) } : { w, h: all, up, down, small: false, x: w * 0.7, y: up + h * 0.475, r: Math.min(h * 0.385, w * 0.26) };
    if ((flat || still || !on) && draw) draw();
  }

  /* ---------- One loop, only while the page is on the screen ---------- */
  let on = false, raf = 0, last = 0;
  function tick(now) {
    raf = 0; if (!on || document.hidden) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt; S.near = smooth(0.1, 0.42, 1 - page.getBoundingClientRect().top / innerHeight); yaw -= dt * 0.085 * smooth(0.86, 1, S.form); if (G) draw();
  }
  const wake = () => { if (!raf && on && !still && !flat && draw) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- The entrance: three steps, one per scroll. 1: the page glides in and the globe forms. 2: the heading and its text. 3: the tickers and the two features. From the fourth scroll on it is ordinary scrolling ---------- */
  const lines = page.querySelectorAll('.line > span'), rows = page.querySelectorAll('.strip'), parts = page.querySelectorAll('.feature'), hold = page.parentElement, next = $('.call'), scrolled = !still && !flat && !!window.ScrollTrigger;
  const T = [0, 2.1, 3.1, 4.1]; /* seconds: where each step ends on the timeline */
  let tl = null, ctx = null, run = null, glide = null, size = '', stay = 0, lift = 0, left = 0, step = 0, gone = false, share = 1, lastY = scrollY; /* step: how far the entrance has come; gone: the steps are over and the page scrolls as usual; share: how much of the hold is still there */
  /* `lift`: how much of the page is above the screen while it is held; `left`: what is still below it then. The hold (stay, world.css) only catches a scroll that arrives with speed: nothing moves in it */
  function direct() {
    const H = innerHeight, top = (s) => { let y = 0; for (let e = $(s); e && e !== page; e = e.offsetParent) y += e.offsetTop; return y; };
    stay = parseFloat(getComputedStyle(hold, '::after').flexBasis) || 0;
    const y = G.y - G.up, over = Math.max(0, page.offsetHeight - H), head = Math.max(0, top('.world-label') - 16);
    lift = Math.round(clamp(G.small ? Math.min(y + G.r + 16 - H, top('.world h2') - 16) : Math.min(y - H / 2, head), 0, over)); left = Math.min(over - lift, Math.max(0, top('.strips') - lift - 70));
    hold.style.setProperty('--lift', -lift + 'px'); room();
    gsap.set('.world-label, .world .about', { opacity: 0, y: 18 }); gsap.set(lines, { yPercent: 112 }); gsap.set(rows, { opacity: 0, x: (i) => (i ? -140 : 140) }); gsap.set(parts, { opacity: 0, y: 34 });
    tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
    const put = (what, to, a, b, ease = 'none', each = 0) => tl.to(what, { ...to, ease, stagger: each, duration: b - a - each * ((what.length || 1) - 1) }, a);
    put(S, { show: 1 }, 0, 0.5); put(S, { form: 1 }, 0.1, 1.7); put(S, { hubs: 1 }, 1.3, 1.95); put(S, { links: 1 }, 1.3, 2.1, 'sine.inOut'); put(S, { live: 1 }, 1.8, 2.1);
    put('.world-label', { opacity: 1, y: 0 }, T[1], T[1] + 0.4, 'power2.out'); put(lines, { yPercent: 0 }, T[1] + 0.05, T[2] - 0.1, 'power3.out', 0.09); put('.world .about', { opacity: 1, y: 0 }, T[1] + 0.45, T[2], 'power2.out');
    put(rows, { opacity: 1, x: 0 }, T[2], T[3] - 0.15, 'power3.out', 0.1); put(parts, { opacity: 1, y: 0 }, T[2] + 0.3, T[3], 'power2.out'); /* both cards as one */
  }
  const room = () => { hold.style.setProperty('--share', share); hold.style.setProperty('--ready', -lift + 'px'); };
  const above = () => hold.getBoundingClientRect().top, busy = () => !!(glide || (run && run.isActive()));
  /* A step can be cut short: whoever scrolls on while one is playing gets the rest of it, and the next, at RUSH times the speed, so the page never makes anyone wait */
  const RUSH = 2.6, BEAT = 240; let began = -1e4; const locked = () => !!glide || performance.now() - began < BEAT; /* BEAT: milliseconds that belong to the scroll that started a step */
  const play = (n) => { const rate = run && run.isActive() ? RUSH : 1; step = n; began = performance.now(); if (run) run.kill(); run = gsap.to(tl, { time: T[n], duration: Math.max(0.01, (T[n] - tl.time()) / rate), ease: "none", onComplete: idle }); };
  const closing = locked;
  const root = document.documentElement;
  function stop() { if (!glide) return; glide.kill(); glide = null; root.style.overflowY = ''; }
  function go(to, most = 0.7, pace = 0.8, ease = "power2.inOut") { /* glide to a place on the page */
    stop(); const o = { y: scrollY }, far = Math.abs(to - o.y); if (far < 1) return; if (hand()) root.style.overflowY = 'hidden'; /* takes the speed out of a flick */
    glide = gsap.to(o, { y: to, duration: clamp(far / innerHeight * pace, 0.3, most), ease, onUpdate: () => scrollTo({ top: o.y, behavior: 'instant' }), onComplete: () => { stop(); idle(); } });
  }
  const arrive = () => { go(scrollY + above() + lift, 1.25, 1.25, "sine.inOut"); /* calm and even: the astronaut of page 2 drifts away during this */ if (!step) play(1); };
  /* The hold is taken out of the page, and the scroll position with it, so nothing moves on the screen; afterwards the page scrolls like any other */
  function spend(back = 0, all = false) { /* back: how far the scroll has already gone up; all: also what has not been scrolled through */
    if (!stay || !share) return; const d = clamp(-above() - lift + back, 0, stay * share); if (d < 1 && !all) return;
    const y = scrollY; share = all ? 0 : Math.max(0, share - d / stay); if (share * stay < 1) share = 0; room(); if (d >= 1) { scrollTo({ top: y - d, behavior: 'instant' }); lastY = scrollY; }
    const { core, getAll } = window.ScrollTrigger; if (core && core._scrollers) core._scrollers.cache++; /* or it would measure with the scroll position from before */
    for (const t of getAll()) if (t.trigger === next) t.refresh();
  }
  /* What a movement downwards means here. True: it is ours, the page itself must not scroll. by: how far it would scroll; fresh: a new movement, not the rest of the last one */
  function down(by, fresh) {
    if (!tl || document.querySelector('dialog[open]')) return false; if (glide) return true;
    const t = above(), H = innerHeight;
    if (step < 3) {
      if (t - by >= H || t < -(lift + stay * share) - 2) return false;
      if (t > -lift + 2) { arrive(); return true; }
      if (fresh && !locked()) { if (step === 2) { spend(0, true); go(scrollY + above() + lift + left, 0.5); } play(step + 1); }
      return true;
    }
    /* Everything is there: the next new movement, and all after it, is ordinary scrolling. Only the rest of the third one is still caught */
    if (gone || t > -lift + 2 || t < -lift - left - 2) return false; if (closing() || !fresh) return true;
    gone = true; spend(0, true); return false;
  }
  let rest = 0, touch = null, let_go = -1e4; const hand = () => !!touch || performance.now() - let_go < 1500;
  function idle() { clearTimeout(rest); rest = setTimeout(() => { if (touch || glide || !tl) return; const t = above(); if (step === 3 && !busy()) spend(0, true); else if (step < 3 && t < -lift - 1 && t >= -(lift + stay * share) - 2) scrollTo({ top: scrollY + t + lift, behavior: 'instant' }); }, 140); }
  /* Scrolling that did not come through down(): a flick on a touch screen, a link, the scroll bar */
  function follow(back = 0) {
    if (glide || !tl || step === 3) return; const t = above();
    if (hand()) { if (!touch && back <= 0 && t < innerHeight - 2) { if (t > -lift + 2 || t < -(lift + stay * share)) arrive(); else if (!step) play(1); } return; }
    if (t < -(lift + stay * share) - 2) { if (run) run.kill(); step = 3; tl.time(T[3]); if (next.getBoundingClientRect().top <= 2) gone = true; idle(); }
    else if (t <= innerHeight * 0.5 && !step) play(3); /* led here directly: everything, one after the other */
  }
  /* Another size: take it back and build it again, as far as it had come. (The address bar of a phone coming and going is not another size) */
  function fit() {
    const now = [innerWidth, page.offsetHeight, innerWidth <= 820 ? 0 : innerHeight].join(); if (!scrolled || !G || now === size) return; const again = !!size; size = now;
    stop(); if (run) run.kill(); run = null; if (ctx) ctx.revert(); ctx = gsap.context(direct); tl.time(T[step]); if (again) window.ScrollTrigger.refresh();
  }
  if (scrolled) {
    gsap.registerPlugin(window.ScrollTrigger); hold.classList.add('held'); const KEY = 'nomi-world';
    addEventListener('scroll', () => { const y = scrollY, back = lastY - y; lastY = y; if (back > 0.5 && !glide) spend(back); follow(back); idle(); }, { passive: true });
    /* Wheel and trackpad. A trackpad keeps sending for a while after the fingers have left it: that is still the same scroll. A new one follows a short silence, grows again, or is a wheel that keeps clicking */
    let last = -1e4, size0 = 0, peak = 0, low = 0, leave = false; /* low: the smallest since the scroll began to fade; leave: a new one has begun after the third step did */
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return; if (e.deltaY < 0) { stop(); last = -1e4; return; }
      const now = performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), gap = now - last;
      const click = d >= 80 && d === size0, grows = low > 0 && d > low * 1.7 + 4, steady = now - began > BEAT * 2 && d >= peak * 0.6 && !low, fresh = gap > 160 || grows || click || steady; last = now; size0 = d; /* steady: the fingers are still moving, it is not fading out */
      if (gap > 160 || grows) { peak = d; low = 0; } else { peak = Math.max(peak, d); if (low || d < peak * 0.6) low = low ? Math.min(low, d) : d; }
      if (step < 3) leave = false; else if (gap > 160 || grows || click || steady) leave = true;
      if (down(d, fresh || leave)) e.preventDefault();
    }, { passive: false });
    addEventListener('keydown', (e) => {
      const far = { ArrowDown: 40, PageDown: innerHeight * 0.9, ' ': innerHeight * 0.9 }[e.key], el = e.target; if (['ArrowUp', 'PageUp', 'Home'].includes(e.key)) stop();
      if (!far || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || (el.closest && el.closest('input, textarea, select, [contenteditable]')) || (e.key === ' ' && el.closest && el.closest('a, button, summary'))) return;
      if (down(far, !e.repeat)) e.preventDefault();
    });
    addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, last: e.touches[0].clientY, down: false, used: false } : null; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (!touch || e.touches.length > 1) return; const y = e.touches[0].clientY; if (y !== touch.last) touch.down = y < touch.last; const by = touch.y - y; touch.last = y; if (by <= 0 || !e.cancelable) return;
      const t = above(); if (step < 3 && t > -lift + 2 && !glide) return; /* the page still follows the finger; it glides in when that lets go */
      if (step === 3 && !touch.used && !closing()) { down(0, true); return; } const use = by > 24 && !touch.used && !locked(); if (down(0, use)) { e.preventDefault(); if (use) touch.used = true; }
    }, { passive: false });
    for (const k of ['touchend', 'touchcancel']) addEventListener(k, () => { const was = touch; touch = null; let_go = performance.now(); if (was && was.down && !was.used) follow(); idle(); }, { passive: true });
    /* A reload puts the scroll back where it was, so the page has to be as long as it was. Back at the top it starts afresh */
    try {
      const way = performance.getEntriesByType('navigation')[0], was = JSON.parse(sessionStorage.getItem(KEY)); if (was && way && way.type !== 'navigate') { share = clamp(+was.share, 0, 1); step = clamp(was.step | 0, 0, 3); gone = !!was.gone; }
      addEventListener('pagehide', () => sessionStorage.setItem(KEY, JSON.stringify({ share, step, gone })));
    } catch (err) { /* no storage: it simply starts afresh */ }
    addEventListener('load', () => setTimeout(() => { if (!tl) return; if (above() >= innerHeight) { if (step || share < 1) { step = 0; share = 1; gone = false; tl.time(0); room(); window.ScrollTrigger.refresh(); } } else follow(); }, 60));
  }
  else Object.assign(S, { form: 1, show: 1, hubs: 1, links: 1, live: still ? 0 : 1 }); /* the finished page at once */
  new IntersectionObserver(([e]) => { on = e.isIntersecting; page.classList.toggle('seen', on); wake(); }, { rootMargin: '-2px' }).observe(stage);
  let later = 0; const resized = () => { measure(); clearTimeout(later); later = setTimeout(() => { measure(); fit(); }, 120); };
  document.addEventListener('visibilitychange', wake); measure(); fit(); new ResizeObserver(() => requestAnimationFrame(resized)).observe(page); addEventListener('resize', resized); if (document.fonts) document.fonts.ready.then(resized);
  window.NomiWorld = { get timeline() { return tl; }, get step() { return step; }, get busy() { return !!busy(); }, get share() { return share; }, get state() { return { ...S, yaw, G, lift, left, flat, running: !!raf }; } };
})();
