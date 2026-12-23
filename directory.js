/* Second page: the AI agent directory. A dark laboratory: a big white kitten, and six glass spheres on an orbit around it.
   The kitten lives in ambassador.js and keeps its own clock, which nothing in the carousel, the hover or the popup ever touches,
   so nothing on the page can disturb it. Here it is only placed and shown through the scanlines and the glitch.
   The carousel is one number, `pos`: the agent at the front. Everything else (place, size, light, spin) is worked out from it.
   WebGL 2, no libraries. Lengths called "design px" are pixels of the 1672 x 941 reference picture. */
(function () {
  'use strict';
  const root = document.querySelector('#agents'); if (!root) return;
  const $ = (s) => root.querySelector(s), canvas = $('.dir-gl'), orb = $('.dir-orb'), box = $('.dir-pop');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };

  /* ---------- The six agents. Icons are 7 x 7 bitmaps, one hex pair per row ---------- */
  const AGENTS = [
    { name: 'Nomi', role: 'Personal Assistant', colour: '#b79bff', line: 'Your everyday companion.', intro: 'Nomi looks after the small things that fill up a day.', what: 'It reads your calendar and inbox together, works out what needs you today, and handles the rest in the background.',
      can: [['227f7f4155417f', 'Plans your day around your meetings'], ['7f41635549417f', 'Drafts replies for you to approve'], ['081c3e3e3e7f08', 'Reminds you at a useful moment']] },
    { name: 'Atlas', role: 'Research Agent', colour: '#3f8cff', line: 'Clear answers, with sources.', intro: 'Atlas turns an open question into a clear answer.', what: 'It reads widely, compares what it finds, and gives you a short summary with a link behind every claim.',
      can: [['3c4242423c0301', 'Searches many sources at once'], ['77555555555577', 'Compares options side by side'], ['7c46415d415d7f', 'Writes summaries with sources']] },
    { name: 'Pixel', role: 'Creative Agent', colour: '#ff9ecb', line: 'Rough idea in, first draft out.', intro: 'Pixel helps when the page is still blank.', what: 'Give it a rough idea and it returns several directions, then reworks the one you pick until it feels right.',
      can: [['08081c7f1c0808', 'Suggests ideas and directions'], ['03070e1c387060', 'Writes and rewrites copy'], ['7f4151454f5f7f', 'Sketches layouts and visuals']] },
    { name: 'Byte', role: 'Coding Agent', colour: '#35e4f2', line: 'Writes, tests, explains code.', intro: 'Byte works through code the way a careful teammate would.', what: 'It reads the project first, makes the smallest change that solves the problem, and explains what it did.',
      can: [['00142241221400', 'Builds features from a description'], ['221c7f1c7f1c22', 'Tracks down bugs and fixes them'], ['7f41514951477f', 'Runs tests and reports the results']] },
    { name: 'Penny', role: 'Finance Agent', colour: '#ecd09a', line: 'Keeps your numbers in order.', intro: 'Penny shows you where the money goes.', what: 'It sorts spending into clear groups, tracks budgets through the month, and tells you when something looks unusual.',
      can: [['1c225d515d221c', 'Sorts expenses and receipts'], ['0105051515557f', 'Tracks budgets month by month'], ['081c1436367f77', 'Flags charges that look unusual']] },
    { name: 'Scout', role: 'Planning Agent', colour: '#86efc0', line: 'From first idea to done.', intro: 'Scout breaks a big goal into steps you can start on.', what: 'It puts the steps in order, spots what depends on what, and adjusts the plan when a date moves.',
      can: [['5f005f005f005f', 'Splits goals into small steps'], ['407e7e7e404040', 'Sets milestones and dates'], ['1c3e363e1c0808', 'Replans when things change']] },
  ];
  const N = AGENTS.length, two = (n) => String(n).padStart(2, '0'), wrap = (n) => ((n % N) + N) % N;
  AGENTS.forEach((a) => { a.rgb = [1, 3, 5].map((i) => parseInt(a.colour.substr(i, 2), 16) / 255); });
  const icon = (hex) => { let d = ''; for (let y = 0; y < 7; y++) { const row = parseInt(hex.substr(y * 2, 2), 16); for (let x = 0; x < 7; x++) if (row >> (6 - x) & 1) d += `M${x} ${y}h1v1h-1z`; } return `<svg viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`; };
  const letters = (el, text) => { el.innerHTML = `<span class="sr">${text}</span>` + window.NomiPixels(text); };

  /* ---------- Carousel ---------- */
  let active = 0, pos = 0, spin = 0, roll = null, queued = 0;
  let inside = false, hot = 0, lit = 0; /* inside: a mouse is over the front sphere. hot: how far its paw has come up, 0 to 1. lit: whose paw it is */
  const dots = $('.dir-dots');
  dots.innerHTML = AGENTS.map(() => '<i></i>').join('');
  function label() {
    const a = AGENTS[active], n = two(active + 1);
    letters($('.dir-name'), `${n}. ${a.name.toUpperCase()}`); $('.dir-role').textContent = a.role; $('.dir-line').textContent = a.line;
    $('.dir-count').textContent = `${n} / ${two(N)}`; orb.setAttribute('aria-label', `Open ${a.name}, ${a.role}`);
    $('.dir-explore').setAttribute('aria-label', `Explore ${a.name}`);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === active));
    root.style.setProperty('--at', active); root.style.setProperty('--tone', a.colour);
  }
  /* dir 1: next, -1: previous. One click made during a roll is remembered; more than that are ignored */
  function turn(dir) {
    if (box.open) return;
    if (roll) { queued = dir; return; }
    active = wrap(active + dir); label();
    if (still) { pos = active; wake(); return; }
    roll = { from: pos, dir, t: 0 }; root.classList.add('rolling'); orb.style.cursor = 'default'; wake();
  }
  function rollOn(dt) {
    if (!roll) return;
    roll.t = Math.min(1, roll.t + dt / 1.25);
    /* Goes a touch too far, then rocks back and settles */
    const t = roll.t, go = ease(0, 0.8, t), k = clamp((t - 0.55) / 0.45, 0, 1), over = Math.sin(k * Math.PI) ** 2;
    pos = roll.from + roll.dir * (go + over * 0.016); spin = roll.dir * (go + over * 0.055);
    if (t >= 1) { pos = active; spin = 0; roll = null; root.classList.remove('rolling'); orb.style.cursor = ''; if (queued) { const q = queued; queued = 0; turn(q); } }
  }
  $('.dir-prev').addEventListener('click', () => turn(-1)); $('.dir-next').addEventListener('click', () => turn(1));
  root.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); } });
  let swipe = null, swiped = false;
  root.addEventListener('pointerdown', (e) => { swiped = false; swipe = e.pointerType === 'touch' && !box.open ? [e.clientX, e.clientY] : null; });
  root.addEventListener('pointerup', (e) => { if (!swipe) return; const x = e.clientX - swipe[0], y = e.clientY - swipe[1]; swipe = null; if (Math.abs(x) > 44 && Math.abs(x) > Math.abs(y) * 1.5) { swiped = true; turn(x < 0 ? 1 : -1); } });

  /* ---------- Hover and click. There is one round button and it sits on the front sphere; the other five have no listener at all ---------- */
  const ready = () => !roll && !box.open; /* the front sphere is at rest, so it is the selected one */
  orb.addEventListener('pointerenter', (e) => { inside = e.pointerType !== 'touch'; wake(); });
  orb.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') inside = true; });
  orb.addEventListener('pointerdown', () => { inside = true; wake(); }); /* on touch the paw shows while the finger is down */
  for (const k of ['pointerleave', 'pointercancel']) orb.addEventListener(k, () => { inside = false; wake(); });
  let tapped = 0; /* a finger cannot hover: a tap lights the paw first, then opens the agent */
  orb.addEventListener('click', (e) => {
    if (!ready() || swiped || tapped) return; if (e.pointerType !== 'touch' || still) { open(); return; }
    const who = active; inside = true; wake(); tapped = setTimeout(() => { tapped = 0; if (ready() && active === who) open(); else inside = false; }, 700);
  });
  $('.dir-explore').addEventListener('click', () => { if (ready()) open(); });

  /* ---------- Popup ---------- */
  function open() {
    const a = AGENTS[active]; inside = false;
    $('.pop-num').textContent = `${two(active + 1)} / ${two(N)}`; letters($('#pop-name'), a.name.toUpperCase()); $('.pop-role').textContent = a.role;
    $('.pop-intro').textContent = a.intro; $('.pop-what').textContent = a.what;
    $('.pop-can').innerHTML = a.can.map(([i, t]) => `<li>${icon(i)}<span>${t}</span></li>`).join('');
    $('.pop-go').textContent = `Get started with ${a.name}`;
    box.showModal(); box.scrollTop = 0;
  }
  let downOut = false; const outside = (e) => { const r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  box.addEventListener('pointerdown', (e) => { downOut = outside(e); });
  box.addEventListener('click', (e) => { if (downOut && outside(e)) box.close(); });
  root.querySelectorAll('.pop-close, .pop-back, .pop-go').forEach((b) => b.addEventListener('click', () => box.close()));
  box.addEventListener('close', () => { inside = false; wake(); });

  /* ---------- Layout: where the row of spheres and the cat go for this screen ---------- */
  let L = null, cat3 = null;
  /* The orbit. Six places on an ellipse seen from a little above; place 0 is the front one, the others are to its right (1, 2, 3) and left (-1, -2).
     Degrees from the nearest point of the ellipse, and size compared with the front sphere */
  const ANGLE = [-30, 4, 39, 79, 243, 289], SIZE = [1, 0.57, 0.49, 0.4, 0.34, 0.42];
  function layout() {
    const W = root.clientWidth, H = root.clientHeight, card = $('.dir-card'), u = Math.min(H / 941, W / 1672), wide = W >= 900;
    let R, orbit, cat;
    if (wide) { /* heading and panel on the left, the kitten on the right with the orbit around it */
      const x = W * 0.61, rx = Math.min(W * 0.263, 470 * u), base = H * 0.68;
      R = 122 * u; orbit = { x, y: base, rx, ry: 188 * u }; cat = [x + 112 * u, 2.3 * u, base + 158 * u];
    } else { /* heading on top, then the kitten and its orbit, then the panel */
      const phone = W < 600, head = $('.dir-head').offsetTop + $('.dir-head').offsetHeight, low = card.offsetTop - (phone ? 16 : 26);
      R = Math.min(W * (phone ? 0.148 : 0.125), H * 0.115); const ry = R * 1.25, y = low - ry * 0.87, floor = low - 4;
      orbit = { x: W * (phone ? 0.545 : 0.54), y, rx: W * (phone ? 0.4 : 0.41), ry }; cat = [W * (phone ? 0.6 : 0.665), Math.min((floor - (phone ? head + 6 : 34)) / 274, W / (phone ? 250 : 348)), floor];
    }
    L = { W, H, R, cat, orbit, pool: [cat[0] * 0.5 + orbit.x * 0.5, orbit.y + orbit.ry * 0.35, orbit.rx * 1.15, orbit.ry * 1.25] };
    const a = ANGLE[0] * Math.PI / 180, set = (k, v) => root.style.setProperty(k, v + 'px'), floor = orbit.y + orbit.ry * Math.cos(a);
    set('--orb', 2 * R); set('--orb-x', orbit.x + orbit.rx * Math.sin(a)); set('--orb-y', floor - R); set('--floor', floor);
  }
  /* Smooth closed curve through the six places; `turn` is what one full round adds */
  const along = (v, d, turn) => {
    const i = Math.floor(d), t = d - i, at = (n) => v[wrap(n)] + Math.floor(n / N) * turn, p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  };
  function place(i) {
    let d = i - pos; d -= Math.round(d / N) * N; /* -3 to 3 */
    const o = L.orbit, a = along(ANGLE, d, 360) * Math.PI / 180, r = L.R * along(SIZE, d, 0), floor = o.y + o.ry * Math.cos(a), far = ease(0, 0.35, -Math.cos(a));
    return { i, d, r, x: o.x + o.rx * Math.sin(a), y: floor - r, floor, far, sel: 1 - ease(0, 1, Math.abs(d)) }; /* far: on the far side, so behind the kitten */
  }

  /* ---------- Shaders ---------- */
  const VS = `#version 300 es
  uniform vec4 uQuad; uniform vec2 uRes; out vec2 vPx;
  void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vPx=mix(uQuad.xy,uQuad.zw,c); gl_Position=vec4(vPx/uRes*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
  /* scene(): everything behind the glass. The spheres call it again with bent coordinates, which is what makes them refract */
  const SCENE = `#version 300 es
  precision highp float; in vec2 vPx; out vec4 o;
  uniform vec2 uRes; uniform float uTime,uLoaded,uDpr; uniform sampler2D uCat; uniform vec3 uFrame; uniform vec4 uFoot[6],uPool;
  float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
  /* The moving cat, in its own units: x from its chest, y up from the floor. r is its light, a its outline */
  float lines=1.; /* the glass turns this down, or the bent scanlines would draw rings inside it */
  vec4 rig(vec2 q){ vec2 uv=(q+vec2(150.,8.))/340.; return uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.?vec4(0.):texture(uCat,uv); }
  float body(vec2 px){ return uLoaded*rig(vec2(px.x-uFrame.x,uFrame.y-px.y)/uFrame.z).a; }
  float cat(vec2 px){
    vec2 q=vec2(px.x-uFrame.x,uFrame.y-px.y)/uFrame.z; if(uLoaded<.5||q.x<-230.||q.x>290.||q.y>330.||q.y<-70.) return 0.;
    float fade=1.; if(q.y<0.){ fade=.17*exp(q.y*.045); q.y=-q.y; } /* a faint reflection in the floor */
    /* Scanlines as in the storyboard: about 40 over the whole cat, soft, and part of the picture rather than laid over it */
    float P=max(4.,uFrame.z*6.9)/uFrame.z, row=floor(q.y/P), f=fract(q.y/P)-.5, wave=cos(f*6.28318), step1=floor(uTime*9.), beat=floor(uTime*1.7+h1(row)*5.), r=h1(row*1.37+beat*.31);
    float slot=floor(uTime*.55), hit=step(fract(uTime*.55),.13)*step(.45,h1(slot*3.3)), top=h1(slot*7.1)*250.; /* now and then a band of rows slips sideways */
    q.x+=lines*((h1(row*2.3+beat*.7)-.5)*1.1*(.5+.5*wave)+hit*step(abs(q.y-top),14.)*(h1(row+slot)-.35)*13.);
    vec4 c=rig(q); float L=c.r*(.9+.1*smoothstep(.12,.4,c.r));
    /* the bright half of each row drags the fur outside the outline; a few rows drag a long thin streak, mostly to the right */
    if(c.a<.98){ float on=.12+.88*smoothstep(-.7,1.,wave), d=1.5+6.*r*r, tear=max(rig(q-vec2(d,0.)).r,rig(q+vec2(d,0.)).r)*(.5+.35*r); tear=max(tear,max(rig(q-vec2(d*.5,0.)).r,rig(q+vec2(d*.5,0.)).r)*.72)*on;
      float far=h1(row*3.71+floor(uTime*.7+h1(row+9.)*3.)), thin=smoothstep(.2,.04,abs(f+.12));
      if(far>.72&&lines>.5){ float w=(far-.72)*3.6, side=0.; for(int i=1;i<6;i++){ float e=float(i)*9.*w+3.; side=max(side,max(rig(q-vec2(e,0.)).r*(.8-.11*float(i)),rig(q+vec2(e*.6,0.)).r*(.55-.1*float(i)))); } tear=max(tear,side*thin); }
      L+=(1.-c.a)*tear; }
    vec2 g=fract(floor(px*1.3)*vec2(.1031,.1030)+step1*.137); g+=dot(g,g.yx+33.33); float grain=fract((g.x+g.y)*g.x*7.13)-.5;
    return L*(.96+.135*lines*wave+.03*lines*(h1(row+step1*1.3)-.5)+.1*lines*grain)*(1.-.03*lines*h1(step1))*fade; }
  vec3 scene(vec2 px){
    vec2 v=px/uRes-.5; float g=.031-.018*dot(v,v)*2., row=floor(px.y/4.);
    g+=.008*step(.5,fract(px.y/4.))*(.4+h1(row)); /* scanlines */
    float band=floor(px.y/12.), seg=floor((px.x+uTime*(h1(band)-.5)*20.)/(60.+200.*h1(band+3.))); /* faint broken dashes */
    g+=.016*step(.93,h1(band*3.1+seg*7.7))*smoothstep(.05,.45,abs(v.x));
    /* The room: a soft lamp behind the kitten, and its light lying on a polished floor */
    vec2 lamp=(px-vec2(uPool.x,uPool.y-uPool.w*2.1))/vec2(uPool.z*1.15,uPool.w*2.6), lie=(px-uPool.xy)/uPool.zw; float ring=dot(lie,lie), below=smoothstep(-1.1,.1,lie.y);
    g+=.04*exp(-dot(lamp,lamp)*1.5)+.05*below*exp(-ring*.75)*(.8+.2*cos(px.y*.8));
    float c=cat(px); g+=c*.76; vec3 col=vec3(g);
    /* Where each ball meets the polished floor: a thin blade of light, and the ball's own faint reflection under it */
    for(int i=0;i<6;i++){ vec4 k=uFoot[i]; float R=k.z, s=k.w; vec2 e=vec2(px.x-k.x,px.y-k.y-R*mix(.15,.07,s))/R; if(abs(e.x)>2.4||e.y<-.35||e.y>1.6) continue;
      float show=k.y<uFrame.y-uFrame.z*28.?1.-body(px):1.;
      float x2=e.x*e.x, ax=abs(e.x), one=1./R, dn=step(0.,e.y);
      col*=1.-.4*exp(-x2*1.4-e.y*e.y*60.);
      float w=.034*exp(-x2*1.5)+one*.7, big=exp(-e.y*e.y/(w*w))*exp(-x2*2.2)*.95+exp(-e.y*e.y/(one*one*1.6))*exp(-ax*1.7)*.3+exp(-x2*5.-e.y*e.y*70.)*.2;
      big+=dn*(exp(-x2*9.)*exp(-e.y*4.2)*.26+exp(-pow((ax-.66-.24*e.y)/.075,2.))*smoothstep(.03,.28,e.y)*exp(-e.y*2.7)*(e.x<0.?.42:.24));
      float v=.02+one*.6, arc=e.y+.05*max(0.,1.-x2/.2), sm=exp(-pow((ax-.37)/.13,2.)-e.y*e.y/(v*v))*.62+exp(-arc*arc/(one*one*1.4))*step(x2,.2)*.22+exp(-e.y*e.y/(one*one*1.4))*exp(-ax*2.)*.16;
      sm+=dn*(exp(-pow((ax-.6)/.09,2.))+.6*exp(-pow((ax-.3)/.08,2.)))*smoothstep(0.,.1,e.y)*exp(-e.y*3.4)*.07;
      col+=mix(sm*.7,big,s)*show; }
    return col; }
  float dither(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; }
  `;
  const BACK = SCENE + `void main(){ o=vec4(scene(vPx)+dither(),1.); }`;
  /* One crystal ball. p is the point on the disc (-1 to 1, y up). From back to front: the room bent through the glass, the paw, then the reflections.
     The reflections are the ones in the reference picture, lifted out and made neutral (art/glass.jpg: left half the big ball, right half a small one) */
  const BALL = SCENE + `
  uniform vec3 uBall; uniform float uSel,uSpin,uRoll,uHot,uGlassOn,uFar; uniform vec3 uTint; uniform sampler2D uGlass;
  float ell(vec2 p,vec2 c,vec2 r,float a){ p-=c; float k=cos(a), s=sin(a); p=mat2(k,-s,s,k)*p; float q=length(p/r); return (q-1.)*min(r.x,r.y)*mix(1.,1.15,clamp(q-1.,0.,1.)); }
  float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
  float paw2(vec2 p){ p.y+=.01; vec2 q=vec2(abs(p.x),p.y);
    float toes=min(ell(q,vec2(.155,.33),vec2(.1,.155),.1),ell(q,vec2(.385,.115),vec2(.092,.138),.42));
    float pad=smin(length(p-vec2(0.,-.09))-.165,length(q-vec2(.185,-.315))-.125,.17); pad=smin(pad,ell(p,vec2(0.,-.27),vec2(.23,.12),0.),.08); return min(toes,pad); }
  float shine(vec2 p){ if(dot(p,p)>1.1) return 0.; vec2 t=vec2(p.x,-p.y)/2.12+.5; t.x*=.5; vec2 dx=dFdx(vPx)/uBall.z/2.12*vec2(.5,1.), dy=dFdy(vPx)/uBall.z/2.12*vec2(.5,1.);
    float a=textureGrad(uGlass,t,dx,dy).r, b=textureGrad(uGlass,t+vec2(.5,0.),dx,dy).r; return mix(pow(b,1.43)*.82,pow(a,1.43)*1.02,uSel)*uGlassOn; }
  /* 1 where the picture shows a lamp on the outer surface, 0 where it shows the inside of the glass */
  float outer(vec2 p){ return max(smoothstep(.8,.88,length(p)),1.-smoothstep(.24,.36,length(p-vec2(-.6,.55)))); }
  void main(){
    vec2 p=(vPx-uBall.xy)/uBall.z*vec2(1.,-1.); float r=length(p), px=1./(uBall.z*uDpr);
    float halo=(exp(-max(r-1.,0.)*13.)*.2+exp(-max(r-1.,0.)*4.5)*.07)*uSel*uSel*(1.-smoothstep(1.35,1.6,r))*(.75+.35*dot(p/max(r,.01),vec2(-.7,-.45)));
    if(r>1.+px){ o=vec4(vec3(max(halo,0.)),0.); return; }
    /* Thick clear glass: a gentle lens in the middle, bent harder and harder through the wall, upside down at the very edge */
    lines=.12; float bend=.9-.2*r*r-1.72*pow(r,10.); vec3 col=scene(uBall.xy+p*vec2(1.,-1.)*uBall.z*bend)*mix(.86,.74,uSel);
    col*=1.-.4*smoothstep(.7,.9,r)*(1.-smoothstep(.93,1.,r));
    /* The paw hangs in the middle of the ball. It is drawn before the reflections, so they pass in front of it, and through the same lens, so it bends with the glass */
    if(uHot>0.&&r<.96){
      float s=.98*(.78+.22*uHot), keep=1.-smoothstep(.8,.96,r); vec2 q=(p*(1.03-.17*r*r)+vec2(0.,.01))/s; q+=.012*vec2(sin(q.y*7.+1.),sin(q.x*6.));
      float d=paw2(q), aa=1.5*px/s, side=1e3; for(int i=1;i<5;i++) side=min(side,paw2(q+p*.05*float(i)));   /* its thickness, seen through the ball */
      vec3 deep=uTint*.4, face=mix(uTint,vec3(1.),.1+.16*smoothstep(-.1,-.4,q.y))*(.84+.12*smoothstep(.1,-.35,q.y));
      face+=mix(uTint,vec3(1.),.45)*exp(-abs(d)*42.)*.22;                                                         /* lit edge */
      col+=uTint*(exp(-max(d,0.)*9.)*.2+exp(-max(d,0.)*3.2)*.07)*uHot*keep;                                         /* light it gives the glass around it */
      col=mix(col,deep,(1.-smoothstep(-aa,aa,side))*uHot*.8*keep); col=mix(col,face,(1.-smoothstep(-aa,aa,d))*uHot*.92*keep); }
    /* Front of the glass. Lamps on the surface stay put; everything sealed inside turns with the ball, and is back in place when it stops */
    float c=cos(uSpin), n=sin(uSpin); vec2 t=vec2(c*p.x+n*p.y,-n*p.x+c*p.y); float on=outer(p);
    float a=shine(p)*on*(1.-.65*uRoll*smoothstep(.8,.9,r)) + shine(t)*(1.-outer(t))*(1.+2.6*uRoll) + shine(t)*outer(t)*mix(.45,.95,smoothstep(.8,.9,r))*uRoll
      + (uRoll>0.?shine(-t*1.12)*(1.-outer(-t*1.12))*1.6*uRoll:0.);                                          /* the far wall, only noticed while it moves */
    a+=exp(-dot(p-vec2(-.5,.5),p-vec2(-.5,.5))*3.5)*mix(.012,.03,uSel);                                             /* soft sheen on the front */
    a+=smoothstep(1.-2.6*px-.006,1.-px,r)*mix(.16,.2,uSel);                                                      /* crisp outline at any size */
    col=col*(1.-.35*min(a,1.))+a;
    float edge=clamp((1.-r)/px+.5,0.,1.); o=vec4(mix(vec3(max(halo,0.)),col+dither(),edge),edge); if(uFar>0.) o*=1.-uFar*body(vPx); }`;

  /* ---------- Drawing ---------- */
  let gl = null, vao, back, ball, glass, glassy = 0, loaded = 0, scale = 1, visible = false, raf = 0, last = 0, clock = 0, slow = 0, fast = 0;
  function make(fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    const at = {}; return { p, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  }
  function draw() {
    if (!gl || !L) return; if (loaded) cat3.draw();
    const { W, H } = L, dpr = Math.min(devicePixelRatio || 1, 1.75) * scale, cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch); gl.bindVertexArray(vao);
    const P = AGENTS.map((_, i) => place(i)), feet = new Float32Array(P.flatMap((p) => [p.x, p.floor, p.r, p.sel])), h = hot * hot * (3 - 2 * hot);
    for (const g of [back, ball]) {
      gl.useProgram(g.p); gl.uniform2f(g.u('uRes'), W, H); gl.uniform1f(g.u('uTime'), still ? 0.5 : clock); gl.uniform1f(g.u('uLoaded'), loaded); gl.uniform1f(g.u('uDpr'), dpr);
      gl.uniform3f(g.u('uFrame'), L.cat[0], L.cat[2], L.cat[1]); gl.uniform4f(g.u('uPool'), ...L.pool); gl.uniform4fv(g.u('uFoot[0]'), feet);
    }
    gl.useProgram(back.p); gl.disable(gl.BLEND); gl.uniform4f(back.u('uQuad'), 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(ball.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); 
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glass); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(ball.u('uGlass'), 3); gl.uniform1f(ball.u('uGlassOn'), glassy);
    gl.uniform1f(ball.u('uSpin'), spin * Math.PI * 2); gl.uniform1f(ball.u('uRoll'), roll ? Math.sin(Math.PI * Math.min(1, roll.t / 0.8)) ** 2 : 0);
    P.sort((a, b) => a.floor - b.floor).forEach((p) => {
      const m = p.r * (1 + 0.62 * p.sel) + 2; if (p.x + m < 0 || p.x - m > W) return;
      gl.uniform4f(ball.u('uQuad'), p.x - m, p.y - m, p.x + m, p.y + m); gl.uniform3f(ball.u('uBall'), p.x, p.y, p.r); gl.uniform1f(ball.u('uSel'), p.sel); gl.uniform1f(ball.u('uFar'), p.far);
      const a = AGENTS[p.i]; gl.uniform1f(ball.u('uHot'), p.i === lit ? h : 0); gl.uniform3f(ball.u('uTint'), ...a.rgb); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }
  /* Only the sphere at rest in front can light up; `lit` is the one that has, so a paw always leaves with its own sphere and two can never show */
  function warm(dt) {
    if (inside && ready()) { if (lit !== active) { lit = active; hot = 0; } hot = Math.min(1, hot + dt / 0.6); } else hot = Math.max(0, hot - dt / (roll ? 0.1 : 0.45));
  }
  function frame(now) {
    raf = 0; if (!visible || document.hidden) { last = 0; return; }
    raf = requestAnimationFrame(frame);
    const busy = roll || (hot > 0 && hot < 1) || (inside && ready() && hot < 1);
    if (last && !busy && now - last < 30) return; /* 30 fps is plenty when only the kitten's head and the glitch move */
    const gap = last ? (now - last) / 1000 : 0, dt = Math.min(0.05, gap); last = now;
    if (busy && gap) { if (gap > 0.03) { fast = 0; if (++slow > 14 && scale > 0.6) { scale -= 0.12; slow = 0; } } else if (++fast > 20) slow = 0; } /* keep it smooth on slower machines by drawing fewer pixels */
    clock += dt; if (loaded) cat3.step(dt);
    rollOn(dt); warm(dt);
    draw();
  }
  function wake() { if (still) { lit = active; hot = inside && ready() ? 1 : 0; draw(); return; } if (!raf && visible) raf = requestAnimationFrame(frame); }

  label(); layout();
  new ResizeObserver(() => { layout(); draw(); }).observe(root);
  if (document.fonts) document.fonts.ready.then(() => { layout(); draw(); });
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw 0;
    back = make(BACK); ball = make(BALL);
    glass = gl.createTexture(); const pic = new Image();
    pic.onload = () => { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glass); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0); glassy = 1; draw(); };
    pic.src = 'art/glass.jpg?v=1';
    vao = gl.createVertexArray(); cat3 = window.NomiCat(gl, still); cat3.load('art/kitten.jpg?v=7', () => { loaded = 1; draw(); });
  } catch (err) { if (err) console.error(err); gl = null; root.classList.add('flat'); }
  /* Nothing is drawn while the page is off screen */
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; wake(); }, { threshold: 0.3 }).observe(root);
  document.addEventListener('visibilitychange', wake);
  window.NomiDirectory = { get cat() { return cat3; }, draw, get state() { return { active: AGENTS[active].name, pos, spin, rolling: !!roll, hot, lit: hot > 0 ? AGENTS[lit].name : null, cat: cat3 ? cat3.t : 0, layout: L, scale, spheres: AGENTS.map((a, i) => ({ name: a.name, ...place(i) })) }; } };
})();
