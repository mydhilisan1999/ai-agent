/* Page 1 is the video of the white kitten: its light wall and floor (art/backdrop.webp) fill the page, the scanlines of this website run over the wall behind
   the kitten, and art/kitten-play.mp4 goes round without a visible join. Every frame of it (and art/kitten-still.webp) is a sheet: above, the part of the picture
   with the kitten and its shadow on the floor; below, at half the size, how solid the kitten is, so the lines stay behind it. The shader turns the kitten into pixel art, one block being PIXEL wide. WebGL puts them together, because
   video with a transparent background does not play in every browser. */

(function () {
  'use strict';
  const FULL = [848, 478], PART = [256, 22, 592, 456], FEET = 425, MID = 515, PIXEL = 3, ASIDE = 80; /* ASIDE: on wide screens the kitten stands this much further right than in the video, to leave room for the heading. In pixels of the original video, whatever size the files have: the picture, the part of it on the sheet, the line the kitten stands on, and the middle of its movements */
  const VS = `#version 300 es
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
  const FS = () => `#version 300 es
  precision highp float; precision highp sampler2D; uniform sampler2D uSheet,uRoom; uniform vec2 uRes; uniform vec4 uCat; uniform vec3 uSpot; uniform float uDpr,uTime,uPitch,uTop,uDrift,uOn,uCell; out vec4 o;` + window.NomiScan.glsl + `
  /* First page composition, measured from where the kitten sits: a dense block from the upper right that steps away below, lines along the floor, a loose cluster upper left */
  float lines(vec2 s){ s.y-=uDrift; /* the wall is further away than Nomi, so it scrolls more slowly (layers.js) */ vec2 k=(s-uSpot.xy)/uSpot.z; float t=uTime;
    float e=-.12+.56*smoothstep(-.84,-.34,k.y)+.035*sin(k.y*11.+t*.16)+.02*sin(k.y*23.-t*.1);
    float m=smoothstep(e-.2,e+.07,k.x)*(1.-smoothstep(-.42,-.27,k.y)); float fe=-.32+2.6*max(k.y-.03,0.);
    m=max(m,smoothstep(fe-.08,fe+.3,k.x)*smoothstep(-.03,-.005,k.y)*(1.-smoothstep(.075,.12,k.y)));
    vec2 a=(k-vec2(-.33,-.9))/vec2(.13,.07); m=max(m,.4*exp(-dot(a,a))); m*=smoothstep(uTop,uTop+26.,s.y+uDrift+.01);
    float bend=.55*smoothstep(e+.5,e-.1,k.x)+.45, y=s.y+uPitch*bend*(1.1*sin(s.x*.0062+k.y*5.+t*.22)+.55*sin(s.x*.017-t*.15+k.y*9.));
    return scanLine(s.x,y,1.,uPitch,m,t,uDpr); }
  const vec2 AT=vec2(${PART.slice(0, 2)}), SIZE=vec2(${PART.slice(2)});
  vec3 sheet(vec2 j){ return texture(uSheet,vec2(j.x/SIZE.x,j.y/SIZE.y/1.5)).rgb; } float solid(vec2 j){ return texture(uSheet,vec2(j.x/SIZE.x*.5,(2.+j.y/SIZE.y)/3.)).g; }
  void main(){
    vec2 s=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr), q=(s-uCat.xy)/uCat.z;
    /* The room, at the same scale as the kitten; beyond the edges of the video its last wall and floor go on */
    vec3 room=texture(uRoom,q/vec2(${FULL})).rgb, c=room; float a=0., dark=0.;
    vec2 e=q-AT;
    if(uOn>0.&&e.x>0.&&e.y>0.){ vec2 r=clamp(e,vec2(1.),SIZE-1.), b=(floor(q/uCell)+.5)*uCell-AT; vec3 f=sheet(r), cat=vec3(0.); float n=0., in_=step(e.x,SIZE.x);
      for(int i=0;i<16;i++){ vec2 j=clamp(b+(vec2(i%4,i/4)-1.5)*.25*uCell,vec2(1.),SIZE-1.); float m=solid(j); cat+=sheet(j)*(m+.01); n+=m+.01; a+=m; } /* every block has the average colour of the kitten inside it */
      cat/=n; a=step(8.,a)*in_*uOn;
      float g=dot(cat,vec3(.3,.59,.11)), t=g>.92?g:max(.92-(.92-g)*1.38,.03), few=.92+floor((t-.92)*15.+.5)/15.; cat=clamp(vec3(few)+(cat-g)*1.2,0.,1.); /* stronger contrast in only a few shades; what is as light as the wall stays so */
      f=mix(f,cat,a);
      float w=max(a,smoothstep(0.,40.,e.x)*smoothstep(0.,24.,e.y)*(1.-smoothstep(0.,150.,e.x-SIZE.x))); /* the shadow on the floor runs out softly past the edge of the video */
      dark=smoothstep(.05,.2,room.g-f.g)*(1.-a); c=mix(room,f,w*uOn); }
    vec3 col=mix(c,vec3(.045),lines(s)*.9*(1.-a)*(1.-dark));
    col+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; o=vec4(col,1.); }`;

  function create({ canvas, hero, still, room }) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null;
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS()]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(sh.map((x) => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const u = (n) => gl.getUniformLocation(p, n), U = {}; for (const n of ['uRes', 'uCat', 'uSpot', 'uDpr', 'uTime', 'uPitch', 'uTop', 'uDrift', 'uOn', 'uCell']) U[n] = u(n);
    for (const unit of [1, 0]) { /* 1: the studio, 0: the sheet, which stays the active one */
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([236, 235, 235, 255])); }
    gl.uniform1i(u('uRoom'), 1);

    /* ---------- Layout: the picture of the video lies on the page as in the video, on the lower edge and as large as fits (style.css places the words by the same measure, --v). On phones the kitten stands below the words ---------- */
    let V = null, on = 0, clock = 0, q = 1;
    function layout() {
      const H = hero.getBoundingClientRect(), w = Math.round(H.width), h = Math.round(H.height), dpr = Math.min(devicePixelRatio || 1, 2) * q, cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const small = w <= 820, k = small ? w / (w < 600 ? 460 : 640) : Math.min(h / FULL[1], w / FULL[0]), x = small ? w / 2 - MID * k : (w - FULL[0] * k) / 2 + ASIDE * k, y = h - FULL[1] * k;
      const snap = (v) => Math.round(v * dpr) / dpr; /* every block covers the same whole number of screen pixels */
      V = { w, h, dpr, k, cell: Math.max(2, Math.round(PIXEL * k * dpr)) / (k * dpr), x: snap(x), y: snap(y), spot: [x + 552 * k, y + FEET * k, 410 * k], top: small ? room().top - H.top : -40, pitch: small ? 7 : Math.min(10, Math.max(7.5, h / 100)) };
    }
    const depth = () => (window.NomiLayers ? window.NomiLayers.home.wall : 0);
    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, V.w, V.h); gl.uniform4f(U.uCat, V.x, V.y, V.k, 0); gl.uniform3fv(U.uSpot, V.spot);
      gl.uniform1f(U.uDpr, V.dpr); gl.uniform1f(U.uTime, still ? 4 : clock); gl.uniform1f(U.uPitch, V.pitch); gl.uniform1f(U.uTop, V.top); gl.uniform1f(U.uDrift, depth()); gl.uniform1f(U.uOn, on); gl.uniform1f(U.uCell, V.cell); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const show = (what) => { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, what); on = 1; return true; } catch { return false; } };

    /* ---------- The clip ---------- */
    let clip = null, failed = false, visible = false, fresh = false;
    const art = new URL('art/', document.baseURI).href;
    const film = (name, loop) => { const v = document.createElement('video'); Object.assign(v, { muted: true, defaultMuted: true, playsInline: true, loop, preload: 'auto', src: art + name, tabIndex: -1, className: 'film' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disableRemotePlayback = true; hero.append(v);
      if (v.requestVideoFrameCallback) { const next = () => { if (clip === v) fresh = true; v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); } return v; };
    /* A picture of the kitten sitting: for people who ask for less motion, and where the clip cannot play */
    function rest() { if (failed) return; failed = true; const img = new Image(); img.onload = () => { if (!clip || !still && clip.paused) { show(img); draw(); } }; img.src = art + 'kitten-still.webp?v=10'; }
    const play = () => { if (!clip || !visible || document.hidden || !clip.paused) return; const r = clip.play(); if (r) r.catch((e) => { if (e.name === 'NotAllowedError') { rest(); addEventListener('pointerdown', () => { failed = false; play(); }, { once: true }); } }); };
    if (!still) { clip = film(`kitten-play${Math.min(innerWidth, screen.width) <= 820 ? '-small' : ''}.mp4?v=10`, true); clip.addEventListener('error', rest); } /* phones get a smaller file */

    /* ---------- Drawing ---------- */
    let last = 0, drawn = 0, seenAt = -1, slow = 0, count = 0;
    function loop(now) {
      requestAnimationFrame(loop); if (!visible || document.hidden) return; const gap = now - last, deep = depth(), moved = deep !== drawn && V.w > 820;
      const film = clip && clip.readyState >= 2 && !clip.paused && (clip.requestVideoFrameCallback ? fresh : clip.currentTime !== seenAt);
      if (!film && !moved && gap < 30) return; if (film) { fresh = false; seenAt = clip.currentTime; show(clip); }
      last = now; drawn = deep; clock += Math.min(gap, 50) / 1000; draw();
      /* A slow graphics chip gets fewer pixels */
      if (moved && gap < 400) { slow += gap; if (++count === 40) { if (slow / 40 > 24 && q > 0.6) { q -= 0.2; layout(); } slow = count = 0; } }
    }
    { const room = new Image(); room.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, room); gl.activeTexture(gl.TEXTURE0); draw(); canvas.classList.add('ready'); }; room.onerror = () => canvas.classList.add('ready'); room.src = art + 'backdrop.webp?v=4'; }
    layout(); draw(); if (still) rest();
    new ResizeObserver(() => { if (hero.clientWidth === V.w && hero.clientHeight === V.h) return; layout(); draw(); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { play(); if (still) draw(); } else if (clip) clip.pause(); }, { rootMargin: '-2px' }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (clip) clip.pause(); } else play(); });
    if (!still) requestAnimationFrame(loop);

    return window.NomiKitten = { get state() { return { time: clip ? clip.currentTime : 0, playing: !!clip && !clip.paused, on, k: V.k, x: V.x, y: V.y, dpr: V.dpr }; } };
  }
  window.NomiHero = { create };
})();
