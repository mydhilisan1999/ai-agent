/* The space around the astronaut on page 2: faint light and mist, and drifting particles.
   A layer of its own between the scenery (directory.js) and the astronaut (astronaut.js). It changes nothing outside its own canvas.
   Everything only moves by the clock, on slow curves that never line up again, so nothing repeats visibly. It rests while page 2 is off the screen */
(() => {
  const root = document.querySelector('.directory'), under = root && root.querySelector('.dir-gl'), D = window.NomiDirectory; if (!under || !D) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const canvas = document.createElement('canvas'); canvas.className = 'dir-space'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) return; /* without WebGL 2 page 2 stays as it was */

  const HEAD = `#version 300 es
  precision highp float; precision highp int; uniform vec2 uRes; uniform float uTime,uDpr,uFar; /* px, from the top left */
  /* what is left of the light: calmer behind the title, gone where page 2 ends in black */
  float quiet(vec2 s){ vec2 k=s/uRes; return (1.-smoothstep(.66,.97,k.y))*(1.-.7*(1.-smoothstep(.13,.24,k.y))*(1.-smoothstep(.2,.36,abs(k.x-.5)))); }`;
  const FULL = `${HEAD}
  void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
  const SKY = `${HEAD}
  uniform vec2 uHeart; out vec4 o;
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 s=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; float S=max(uRes.x,uRes.y*.75), t=uTime;
    /* light: a wide glow far behind the astronaut, and mist that catches it */
    vec2 q=(s-uHeart)/S; float c1=cos(.32), s1=sin(.32); vec2 m=vec2(q.x*c1-q.y*s1,q.x*s1+q.y*c1);
    float mist=noise(m*vec2(3.2,7.)+vec2(t*.012,-t*.006)); mist=mist*.62+.38*noise(m*vec2(8.,15.)+mist*1.6+vec2(-t*.017,t*.009)); mist=smoothstep(.34,.86,mist);
    float glow=exp(-dot(q*vec2(1.9,2.9),q*vec2(1.9,2.9))), band=exp(-pow(m.y*5.2,2.))*exp(-m.x*m.x*3.); float light=(.03+.006*sin(t*.23))*glow+mist*(.05*band+.026*glow);
    float v=light*quiet(s); v+=(hash(gl_FragCoord.xy+fract(t)*61.)-.5)/255.*step(.0005,v); o=vec4(vec3(max(v,0.)),0.); }`;

  /* Particles. z: 0 far, 1 near; sharp in the middle distance, soft in front of it and behind it */
  const DUST = `${HEAD}
  out float vLight,vSoft; 
  uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
  float rnd(int n,int k){ return float(pcg(uint(n*9+k)+pcg(uint(k)))>>8u)/16777216.; }
  void main(){ int id=gl_VertexID; float a=rnd(id,0), b=rnd(id,1), z=rnd(id,2), h=rnd(id,3), g=rnd(id,4), t=uTime; vec2 s; float r, light, soft;
    vec2 room=uRes+80.; z=pow(z,1.35);
      s=vec2(a,b)*room+vec2(2.2,-3.4)*mix(.35,1.9,z)*(.6+.8*g)*t+vec2(sin(t*(.05+.07*h)+g*40.),cos(t*(.04+.06*g)+h*40.))*mix(4.,16.,z); s.y+=uFar*mix(.02,.16,z); s=mod(s,room)-40.;
      float blur=smoothstep(.1,.62,abs(z-.42)); r=mix(.55,1.25,h*h)+blur*mix(.7,4.6,smoothstep(.42,1.,z)); light=mix(.24,.95,h*h)/(1.+blur*blur*mix(2.,9.,z)); soft=.35+.65*blur;
      if(id<9){ r=9.+4.*h; light=.42+.2*g; soft=2.; } /* a few with a light of their own */
    light*=.78+.22*sin(t*(.18+.3*g)+h*50.);
    vLight=light*mix(.25,1.,quiet(s))*(1.-smoothstep(.8,.99,s.y/uRes.y)); vSoft=soft; gl_PointSize=max(1.5,(r*2.+1.)*uDpr); gl_Position=vec4(s.x/uRes.x*2.-1.,1.-s.y/uRes.y*2.,0.,1.); }`;
  const SPECK = `#version 300 es
  precision highp float; in float vLight,vSoft; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>=1.) discard;
    float k=vSoft>1.5? exp(-d*d*90.)*1.5+.16*pow(1.-d,2.6) : mix(1.-smoothstep(.55,1.,d),pow(1.-d*d,1.6),min(vSoft,1.)); o=vec4(vec3(vLight*k),0.); }`;

  const make = (v, f) => { const P = gl.createProgram(), at = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(P, x); } gl.linkProgram(P); return { P, u: (k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(P, k))) }; };
  let sky, dust; try { sky = make(FULL, SKY); dust = make(DUST, SPECK); } catch (err) { console.error('space', err); return; }
  gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); under.after(canvas);

  let G = null;
  function plan() {
    const W = canvas.clientWidth, H = canvas.clientHeight, L = D.state.layout; if (!W || !H || !L) return (G = null); const dpr = Math.min(devicePixelRatio || 1, W > 820 ? 1.5 : 2);
    G = { W, H, dpr, L, heart: [L.x, H * 0.44], count: Math.round(clamp(W * H / 5200, 90, 260)) };
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  function draw(t) {
    if (!G || gl.isContextLost()) return; const far = calm.matches ? 0 : root.getBoundingClientRect().top; gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const use = ({ P, u }) => { gl.useProgram(P); gl.uniform2f(u('uRes'), G.W, G.H); gl.uniform1f(u('uTime'), t); gl.uniform1f(u('uDpr'), G.dpr); gl.uniform1f(u('uFar'), far); };
    use(sky); gl.uniform2f(sky.u('uHeart'), ...G.heart); gl.drawArrays(gl.TRIANGLES, 0, 3); use(dust); gl.drawArrays(gl.POINTS, 0, G.count);
  }

  /* The clock only runs while page 2 is on the screen, so it goes on from where it was */
  let clock = 40, last = 0, raf = 0, seen = false;
  const step = (now) => { raf = requestAnimationFrame(step); if (D.state.layout !== (G && G.L)) plan(); clock += last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; draw(clock); };
  const go = () => { cancelAnimationFrame(raf); raf = 0; last = 0; if (!seen) return; canvas.classList.add('here'); if (calm.matches) { plan(); draw(clock); } else raf = requestAnimationFrame(step); };
  const eye = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }), size = new ResizeObserver(() => { plan(); if (seen) draw(clock); });
  const lost = (e) => { e.preventDefault(); destroy(); };
  function destroy() { cancelAnimationFrame(raf); eye.disconnect(); size.disconnect(); calm.removeEventListener('change', go); canvas.removeEventListener('webglcontextlost', lost); canvas.remove(); }
  plan(); eye.observe(root); size.observe(root); calm.addEventListener('change', go); canvas.addEventListener('webglcontextlost', lost);
  window.NomiSpace = { destroy, get state() { return { clock, running: !!raf, size: [canvas.width, canvas.height] }; } };
})();
