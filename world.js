/* Page 3: calls from anywhere. White particles fly in from the space around and form the globe; then its network lights up and the words, the two
   country tickers and the two features follow. The entrance plays once, by itself, when the page comes into view (about six seconds), and never holds the scroll.
   GSAP runs the one timeline; WebGL 2 draws the particles. */
(() => {
  const $ = (s) => document.querySelector(s), page = $('#world'), stage = $('.world-stage'), canvas = stage.querySelector('canvas'), { gsap } = window;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !gsap, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, RAD = Math.PI / 180;

  /* ---------- Countries: name, calling code, latitude, longitude, flag: rectangles "shade x y w h" on 12 x 8 pixels ---------- */
  const ALL = {
    in: ['India', '+91', 20, 78, 'm0 0 12 3,w0 3 12 2,d0 5 12 3,k5 3 2 2'],
    us: ['USA', '+1', 39, -98, 'm0 0 12 1,w0 1 12 1,m0 2 12 1,w0 3 12 1,m0 4 12 1,w0 5 12 1,m0 6 12 1,w0 7 12 1,k0 0 5 4,w1 1 1 1,w3 1 1 1,w2 2 1 1'],
    gb: ['UK', '+44', 53, -1.5, 'k0 0 12 8,w0 0 2 1,w10 0 2 1,w0 7 2 1,w10 7 2 1,w2 1 2 1,w8 1 2 1,w2 6 2 1,w8 6 2 1,w4 0 4 8,w0 2 12 4,m5 0 2 8,m0 3 12 2'],
    ae: ['UAE', '+971', 24.3, 54.4, 'm0 0 12 3,w0 3 12 2,k0 5 12 3,d0 0 3 8'],
    de: ['Germany', '+49', 51, 10, 'k0 0 12 3,m0 3 12 2,l0 5 12 3'],
    fr: ['France', '+33', 47, 2, 'k0 0 4 8,w4 0 4 8,m8 0 4 8'],
    jp: ['Japan', '+81', 36, 138, 'w0 0 12 8,k5 2 2 4,k4 3 4 2'],
    sg: ['Singapore', '+65', 1.3, 103.8, 'm0 0 12 4,w0 4 12 4,w1 1 1 2,w3 1 1 1,w4 2 1 1'],
    au: ['Australia', '+61', -25, 134, 'd0 0 12 8,w0 0 6 1,w0 2 6 1,w2 0 1 4,w3 5 1 1,w9 1 1 1,w8 3 1 1,w10 3 1 1,w9 6 1 1'],
    ca: ['Canada', '+1', 56, -106, 'd0 0 3 8,w3 0 6 8,d9 0 3 8,k5 2 2 3,k4 3 4 1'],
    es: ['Spain', '+34', 40, -4, 'd0 0 12 2,l0 2 12 4,d0 6 12 2,d3 3 2 2'],
    qa: ['Qatar', '+974', 25.3, 51.2, 'd0 0 12 8,w0 0 3 8,w3 0 1 1,w3 2 1 1,w3 4 1 1,w3 6 1 1'],
    my: ['Malaysia', '+60', 4, 102, 'm0 0 12 1,w0 1 12 1,m0 2 12 1,w0 3 12 1,m0 4 12 1,w0 5 12 1,m0 6 12 1,w0 7 12 1,k0 0 6 5,l1 1 1 3,l2 1 1 1,l2 3 1 1,l4 2 1 1'],
    tr: ['Türkiye', '+90', 39, 35, 'd0 0 12 8,w2 3 1 2,w3 2 2 1,w3 5 2 1,w6 3 1 2,w7 3 1 1'],
    kw: ['Kuwait', '+965', 29.3, 47.7, 'd0 0 12 3,w0 3 12 2,m0 5 12 3,k0 0 2 8,k2 2 1 4'],
    id: ['Indonesia', '+62', -2, 114, 'm0 0 12 4,w0 4 12 4'],
    om: ['Oman', '+968', 21, 57, 'w0 0 12 3,m0 3 12 2,d0 5 12 3,m0 0 3 8,w1 1 1 1'],
    ph: ['Philippines', '+63', 13, 122, 'd0 0 12 4,m0 4 12 4,w0 0 1 8,w1 1 1 6,w2 2 1 4,w3 3 1 2,d1 3 1 1'],
    bh: ['Bahrain', '+973', 26, 50.5, 'm0 0 12 8,w0 0 3 8,w3 0 1 1,w3 3 1 2,w3 7 1 1'],
  };
  const SHADE = { k: '#050505', d: '#3c3c3c', m: '#858585', l: '#c5c5c5', w: '#fff' }, ROWS = [['in', 'us', 'gb', 'ae', 'de', 'fr', 'jp', 'sg', 'au', 'ca'], ['es', 'qa', 'my', 'tr', 'kw', 'id', 'om', 'ph', 'bh']];
  const flag = (s) => `<svg class="flag" viewBox="0 0 12 8" shape-rendering="crispEdges" aria-hidden="true">${s.split(',').map((r) => { const [x, y, w, h] = r.slice(1).split(' '); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${SHADE[r[0]]}"/>`; }).join('')}</svg>`;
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

  /* ---------- The entrance ---------- */
  const lines = page.querySelectorAll('.line > span'), rows = page.querySelectorAll('.strip'), parts = page.querySelectorAll('.feature');
  let tl = null;
  if (still || flat) { Object.assign(S, { form: 1, show: 1, hubs: 1, links: 1, live: still ? 0 : 1 }); page.classList.add('done'); }
  else {
    gsap.set('.world-label, .world .about', { opacity: 0, y: 18 }); gsap.set(lines, { yPercent: 112 }); gsap.set(rows, { opacity: 0, x: (i) => (i ? -140 : 140) }); gsap.set(parts, { opacity: 0, y: 34 });
    tl = gsap.timeline({ paused: true, onComplete: () => { page.classList.add('done'); gsap.set([...lines, ...rows, ...parts, '.world-label', '.world .about'], { clearProps: 'transform,opacity' }); } })
      .to(S, { show: 1, duration: 0.9, ease: 'none' }, 0)
      .to(S, { form: 1, duration: 2.35, ease: 'none' }, 0.2)
      .to(S, { hubs: 1, duration: 1.5, ease: 'none' }, 2.25)
      .to(S, { links: 1, duration: 2.2, ease: 'sine.inOut' }, 2.45)
      .to('.world-label', { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 2.75)
      .to(lines, { yPercent: 0, duration: 1.05, stagger: 0.13, ease: 'power4.out' }, 2.8)
      .to('.world .about', { opacity: 1, y: 0, duration: 1.1, ease: 'power2.out' }, 3.3)
      .to(rows, { opacity: 1, x: 0, duration: 1.3, stagger: 0.1, ease: 'power3.out' }, 3.35)
      .to(S, { live: 1, duration: 1.2, ease: 'none' }, 3.8)
      .to(parts, { opacity: 1, y: 0, duration: 1.6, stagger: 0.24, ease: 'power2.out' }, 4.25);
  }
  /* It starts once a good part of the page is visible, and plays only once: whoever comes back finds the finished page */
  new IntersectionObserver(([e]) => { on = e.isIntersecting; page.classList.toggle('seen', on); wake(); }, { rootMargin: '-2px' }).observe(stage);
  if (tl) new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); tl.play(); }, { rootMargin: small ? '0px 0px -62% 0px' : '0px 0px -45% 0px' }).observe(page);
  document.addEventListener('visibilitychange', wake); new ResizeObserver(() => requestAnimationFrame(measure)).observe(page); measure(); if (document.fonts) document.fonts.ready.then(measure);
  window.NomiWorld = { timeline: tl, get state() { return { ...S, yaw, G, flat, running: !!raf }; } };
})();
