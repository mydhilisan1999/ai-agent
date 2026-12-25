/* Page 1 is the studio of the video: its grey wall and floor (art/backdrop.webp) fill the page, the scanlines of this website run over the wall,
   and in front of them the white kitten walks in, sits down and stays. art/kitten-walk.mp4 plays once, art/kitten-sit.mp4 then goes round for as long as
   someone is there. Every frame of both (and of art/kitten-still.webp) is a sheet of three pictures, one under the other: the colours of the fur, how solid
   it is, and how dark the floor under it is. WebGL puts them together, because video with a transparent background does not play in every browser. */

(function () {
  'use strict';
  const SHEET = [432, 848], WIDE = 432, TOP = 44, TALL = 380, FLOOR = 366, STRIP = 84, FEET = 414, FULL = [848, 478]; /* in pixels of the original video, whatever size the files have: a sheet, the part with the kitten, the strip of floor, and the line it stands on */
  const VS = `#version 300 es
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
  const FS = () => `#version 300 es
  precision highp float; precision highp sampler2D; uniform sampler2D uSheet,uRoom; uniform vec2 uRes; uniform vec4 uCat; uniform vec3 uSpot; uniform float uDpr,uTime,uPitch,uTop,uDrift,uOn,uTail; out vec4 o;` + window.NomiScan.glsl + `
  /* First page composition, measured from where the kitten sits: a dense block from the upper right that steps away below, lines along the floor, a loose cluster upper left */
  float lines(vec2 s){ s.y-=uDrift; /* the wall is further away than Nomi, so it scrolls more slowly (layers.js) */ vec2 k=(s-uSpot.xy)/uSpot.z; float t=uTime;
    float e=-.12+.56*smoothstep(-.84,-.34,k.y)+.035*sin(k.y*11.+t*.16)+.02*sin(k.y*23.-t*.1);
    float m=smoothstep(e-.2,e+.07,k.x)*(1.-smoothstep(-.42,-.27,k.y)); float fe=-.32+2.6*max(k.y-.03,0.);
    m=max(m,smoothstep(fe-.08,fe+.3,k.x)*smoothstep(-.03,-.005,k.y)*(1.-smoothstep(.075,.12,k.y)));
    vec2 a=(k-vec2(-.33,-.9))/vec2(.13,.07); m=max(m,.4*exp(-dot(a,a))); m*=smoothstep(uTop,uTop+26.,s.y+uDrift+.01);
    float bend=.55*smoothstep(e+.5,e-.1,k.x)+.45, y=s.y+uPitch*bend*(1.1*sin(s.x*.0062+k.y*5.+t*.22)+.55*sin(s.x*.017-t*.15+k.y*9.));
    return scanLine(s.x,y,1.,uPitch,m,t,uDpr); }
  /* q: place in the video, y0 and h: the part of the video a picture shows, at: where it lies on the sheet */
  vec3 pick(vec2 q,float y0,float h,float at){ vec2 p=vec2(clamp(q.x,.5,${WIDE - 0.5}),clamp(q.y-y0,.5,h-.5)+at); return texture(uSheet,p/vec2(${SHEET})).rgb; }
  void main(){
    vec2 s=vec2(gl_FragCoord.x/uDpr,uRes.y-gl_FragCoord.y/uDpr), q=(s-uCat.xy)/uCat.z;
    /* The studio, at the same scale as the kitten; beyond the edges of the video its last wall and floor go on */
    vec3 c=texture(uRoom,(q+vec2(${FULL[0] - WIDE}.,0.))/vec2(${FULL})).rgb;
    float dark=0.; if(uOn>0.&&q.x>0.&&q.y>${FLOOR}.&&q.y<${FLOOR + STRIP}.){ float r=mix(1.,pick(q,${FLOOR}.,${STRIP}.,${TALL * 2}.).g*1.7,uOn*smoothstep(0.,24.,q.x)); c*=r; dark=smoothstep(.04,.16,1.-r); }
    vec3 col=mix(c,vec3(.045),lines(s)*.9*(1.-dark));
    if(uOn>0.&&q.x>0.&&q.y>${TOP}.&&q.y<${TOP + TALL}.){ vec3 f=vec3(0.); float a=0.; vec2 d=vec2(.25/(uCat.z*uDpr)); /* four samples: the sheet is often larger than the screen */
      for(int i=0;i<4;i++){ vec2 j=q+d*vec2(i%2==0?-1.:1.,i<2?-1.:1.); f+=pick(j,${TOP}.,${TALL}.,0.); a+=pick(j,${TOP}.,${TALL}.,${TALL}.).g; }
      a=clamp((a*.25-.03)/.94,0.,1.);
      /* The shaded underside of the tail is as grey as the wall: once Nomi sits, it melts into the wall instead of ending in an edge */
      float melt=uTail*smoothstep(268.,284.,q.x)*smoothstep(346.,362.,q.y); if(melt>0.&&a>0.){ float n=0.; for(int i=0;i<16;i++){ float t=float(i)*.7854, r=i<8?3.:6.; n+=pick(q+r*vec2(cos(t),sin(t)),${TOP}.,${TALL}.,${TALL}.).g; } a=mix(a,min(a,smoothstep(.5,1.,n/16.)),melt); }
      col=mix(col,f*.25,a*uOn); }

    col+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; o=vec4(col,1.); }`;

  function create({ canvas, hero, box, still, room, onSit }) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null;
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS()]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(sh.map((x) => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const u = (n) => gl.getUniformLocation(p, n), U = {}; for (const n of ['uRes', 'uCat', 'uSpot', 'uDpr', 'uTime', 'uPitch', 'uTop', 'uDrift', 'uOn', 'uTail']) U[n] = u(n);
    for (const unit of [1, 0]) { /* 1: the studio, 0: the sheet, which stays the active one */
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([209, 209, 211, 255])); }
    gl.uniform1i(u('uRoom'), 1);

    /* ---------- Layout: #sit is the place the design gives the cat. The kitten stands on its floor line and its picture ends at the right edge of the page, where it walks in ---------- */
    let V = null, on = 0, clock = 0, q = 1;
    function layout() {
      const H = hero.getBoundingClientRect(), B = box.getBoundingClientRect(), w = Math.round(H.width), h = Math.round(H.height), dpr = Math.min(devicePixelRatio || 1, 2) * q, cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const small = w <= 820, floor = B.bottom - H.top - 0.02 * B.width, k = B.width * 0.00243;
      V = { w, h, dpr, k, x: w - WIDE * k, y: floor - FEET * k, spot: [B.left - H.left + B.width / 2, floor, B.width], top: small ? room().top - H.top : -40, pitch: small ? 7 : Math.min(10, Math.max(7.5, h / 100)) };
    }
    const depth = () => (window.NomiLayers ? window.NomiLayers.home.wall : 0);
    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, V.w, V.h); gl.uniform4f(U.uCat, V.x, V.y, V.k, 0); gl.uniform3fv(U.uSpot, V.spot);
      gl.uniform1f(U.uDpr, V.dpr); gl.uniform1f(U.uTime, still ? 4 : clock); gl.uniform1f(U.uPitch, V.pitch); gl.uniform1f(U.uTop, V.top); gl.uniform1f(U.uDrift, depth()); gl.uniform1f(U.uOn, on); gl.uniform1f(U.uTail, clip && clip === walk ? Math.min(1, Math.max(0, (walk.currentTime - 3) * 5)) : 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const show = (what) => { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, what); on = 1; return true; } catch { return false; } };

    /* ---------- The two clips ---------- */
    let clip = null, sitting = false, failed = false, visible = false, fresh = false;
    const art = new URL('art/', document.baseURI).href, wait = [];
    const film = (name, loop) => { const v = document.createElement('video'); Object.assign(v, { muted: true, defaultMuted: true, playsInline: true, loop, preload: 'auto', src: art + name, tabIndex: -1, className: 'film' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disableRemotePlayback = true; hero.append(v);
      if (v.requestVideoFrameCallback) { const next = () => { if (clip === v) fresh = true; v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); } return v; };
    const seated = () => { if (sitting) return; sitting = true; onSit && onSit(); };
    /* A picture of the kitten sitting: for people who ask for less motion, and where a clip cannot play */
    function rest() { if (failed) return; failed = true; const img = new Image(); img.onload = () => { if (!clip || !still && clip.paused) { show(img); seated(); draw(); } }; img.src = art + 'kitten-still.webp'; }
    let walk = null, sit = null;
    const play = () => { if (!clip || !visible || document.hidden || !clip.paused || clip.ended) return; const r = clip.play(); if (r) r.catch((e) => { if (e.name === 'NotAllowedError') { rest(); addEventListener('pointerdown', () => { failed = false; play(); }, { once: true }); } }); };
    if (!still) {
      const size = Math.min(innerWidth, screen.width) <= 820 ? '-small' : ''; /* phones get smaller files */ walk = film(`kitten-walk${size}.mp4`, false); sit = film(`kitten-sit${size}.mp4`, true); clip = walk; const go = () => { clip = sit; fresh = false; seated(); play(); };
      walk.addEventListener('ended', go); walk.addEventListener('error', go); sit.addEventListener('error', () => { if (clip === sit) rest(); });
    }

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
    { const room = new Image(); room.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, room); gl.activeTexture(gl.TEXTURE0); draw(); canvas.classList.add('ready'); }; room.onerror = () => canvas.classList.add('ready'); room.src = art + 'backdrop.webp'; }
    layout(); draw(); if (still) rest();
    new ResizeObserver(() => { if (hero.clientWidth === V.w && hero.clientHeight === V.h) return; layout(); draw(); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { play(); if (still) draw(); } else if (clip) clip.pause(); }, { rootMargin: '-2px' }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (clip) clip.pause(); } else play(); });
    if (!still) requestAnimationFrame(loop);

    /* a place in the video, in pixels of the hero */
    const at = (x, y) => [V.x + x * V.k, V.y + y * V.k];
    return window.NomiKitten = {
      /* Is this point of the page on the sitting kitten? Head, body, tail */
      hit(cx, cy) { if (!sitting || !on) return false; const H = hero.getBoundingClientRect(), x = (cx - H.left - V.x) / V.k, y = (cy - H.top - V.y) / V.k; return [[128, 150, 105, 95], [125, 320, 95, 105], [290, 365, 75, 48]].some(([a, b, r, s]) => ((x - a) / r) ** 2 + ((y - b) / s) ** 2 < 1); },
      /* Where a speech bubble should point: beside the head, in hero pixels */
      get mouth() { return at(48, 112); }, get sitting() { return sitting; },
      get state() { return { clip: clip === walk ? 'walk' : clip === sit ? 'sit' : 'still', time: clip ? clip.currentTime : 0, playing: !!clip && !clip.paused, on, sitting, k: V.k, x: V.x, y: V.y, dpr: V.dpr }; },
    };
  }
  window.NomiHero = { create };
})();
