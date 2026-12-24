/* Second page: the AI agent directory. A dark laboratory with a ring of glass spheres, one for each agent.
   The ring is one number, `pos`: the agent at the front, with fractions while it turns. Everything else (place, size, light, spin) is worked out from it.
   WebGL 2, no libraries. Lengths called "design px" are pixels of the 1672 x 941 reference picture. */
(function () {
  'use strict';
  const root = document.querySelector('#agents'); if (!root) return;
  const $ = (s) => root.querySelector(s), canvas = $('.dir-gl'), orb = $('.dir-orb'), box = $('.dir-pop');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };

  /* ---------- The agents. voice: the agent's recording, for example voice: 'voices/nomi.mp3' (mp3, m4a or wav). secs and shape: its length and its 64 bars, written down so that a voice is only downloaded when it is played; leave both out for a new recording and they are read from the file. Everything on the page follows this list: add one here and the counter, the dots and the carousel all know it. Icons are 7 x 7 bitmaps, one hex pair per row ---------- */
  const AGENTS = [
    { name: 'Nomi', role: 'Personal Assistant', colour: '#b79bff', voice: 'voices/nomi.wav', secs: 20.0, shape: 'd5873ec4acb2c9cce76d5d831a99a395b9a68d7a98805e731a9892b1cdaab2576f1845b5e8fc9bb38c8e7c9087725d40a8bbfebd6b51d2ffc8cabc81827d5a33', line: 'Your everyday companion.', intro: 'Nomi looks after the small things that fill up a day.', what: 'It reads your calendar and inbox together, works out what needs you today, and handles the rest in the background.',
      can: [['227f7f4155417f', 'Plans your day around your meetings'], ['7f41635549417f', 'Drafts replies for you to approve'], ['081c3e3e3e7f08', 'Reminds you at a useful moment']] },
    { name: 'Atlas', role: 'Research Agent', colour: '#3f8cff', voice: 'voices/atlas.wav', secs: 18.5, shape: '759025b4c7b6b0c8b3a293641657edaeb5d4b09fac779591c098914012ffabbabf8d92927683a57c3c30d5aabcbdbc9d5b33d9b59ebab791b3b5a6ce88a1613f', line: 'Clear answers, with sources.', intro: 'Atlas turns an open question into a clear answer.', what: 'It reads widely, compares what it finds, and gives you a short summary with a link behind every claim.',
      can: [['3c4242423c0301', 'Searches many sources at once'], ['77555555555577', 'Compares options side by side'], ['7c46415d415d7f', 'Writes summaries with sources']] },
    { name: 'Pixel', role: 'Creative Agent', colour: '#ff9ecb', voice: 'voices/pixel.wav', secs: 21.3, shape: 'b3729ebcb5aac8d9c8d384172dddd4a7cef3c0caa1825117c9aeb3c9c1cce89343177cbba8ff798719aad0b6bcd9dcbec8c9a0688b1bb59df8e69cb7a4be7b4b', line: 'Rough idea in, first draft out.', intro: 'Pixel helps when the page is still blank.', what: 'Give it a rough idea and it returns several directions, then reworks the one you pick until it feels right.',
      can: [['08081c7f1c0808', 'Suggests ideas and directions'], ['03070e1c387060', 'Writes and rewrites copy'], ['7f4151454f5f7f', 'Sketches layouts and visuals']] },
    { name: 'Byte', role: 'Coding Agent', colour: '#35e4f2', voice: 'voices/byte.wav', secs: 21.6, shape: '988568a39f946016acc8d0e4d6bdadafb4c0ab8fb16d3942ffc9d2c8be9c7951b0c38dc0cb8f683f1ac4c0c79dd0bac1b6c9c6734f21c4bcc2b0aabc9baa6336', line: 'Writes, tests, explains code.', intro: 'Byte works through code the way a careful teammate would.', what: 'It reads the project first, makes the smallest change that solves the problem, and explains what it did.',
      can: [['00142241221400', 'Builds features from a description'], ['221c7f1c7f1c22', 'Tracks down bugs and fixes them'], ['7f41514951477f', 'Runs tests and reports the results']] },
    { name: 'Penny', role: 'Finance Agent', colour: '#ecd09a', voice: 'voices/penny.wav', secs: 17.4, shape: '61844857bdb49f826668535b907b949189a197946f63521419c7d7b59eb6bcb682745d131366ffd4d39d683a1e14149fc59ca4bc8a6fa587c683a67fa1582e1c', line: 'Keeps your numbers in order.', intro: 'Penny shows you where the money goes.', what: 'It sorts spending into clear groups, tracks budgets through the month, and tells you when something looks unusual.',
      can: [['1c225d515d221c', 'Sorts expenses and receipts'], ['0105051515557f', 'Tracks budgets month by month'], ['081c1436367f77', 'Flags charges that look unusual']] },
    { name: 'Scout', role: 'Planning Agent', colour: '#86efc0', voice: 'voices/scout.wav', secs: 21.0, shape: 'a49584ffbcc0bad39ace7c5d9fddb8b2e189a9c3d19e905cd9ecddb9baab85609b9be9d59fe8bdb8d0b1969d6088dbd5a5b9b0ccabb29819e3df8edce99cc670', line: 'From first idea to done.', intro: 'Scout breaks a big goal into steps you can start on.', what: 'It puts the steps in order, spots what depends on what, and adjusts the plan when a date moves.',
      can: [['5f005f005f005f', 'Splits goals into small steps'], ['407e7e7e404040', 'Sets milestones and dates'], ['1c3e363e1c0808', 'Replans when things change']] },
    { name: 'Echo', role: 'Support Agent', colour: '#ff9160', voice: 'voices/echo.wav', secs: 21.5, shape: 'd19686d297858d165bfdd6a6b59e8ee1c09b6e4713bda6e1c1b7cc9824aacfe29f925e14afc2adbaa0c48b919eb49d692f18d5ffd967b897b0cca78c95bc8144', line: 'Every customer gets a reply.', intro: 'Echo makes sure no customer is left waiting.', what: 'It answers the common questions from your own help pages, and passes the difficult ones to you with the whole story attached.',
      can: [['7f4155417f3010', 'Answers common questions'], ['1c22494d41221c', 'Follows up on open requests'], ['081c3e7f1c1c1c', 'Passes tricky cases to a person']] },
    { name: 'Lingo', role: 'Translation Agent', colour: '#c8f55a', voice: 'voices/lingo.wav', secs: 22.7, shape: 'b39c3aaf79aab2b056186cc0b4d3b4918a9f93b6bc897141189ac2caa1958ba24e19afb9ff6d54167fadb5b4a097a2989aab70511a9db2ec7aa081a584994c2d', line: 'Say it in any language.', intro: 'Lingo helps your words travel.', what: 'It translates for meaning rather than word by word, keeps your tone, and points out phrases that may not carry over.',
      can: [['1c2a497f492a1c', 'Translates messages and documents'], ['047e0400103f10', 'Keeps your tone in both directions'], ['0103064c783000', 'Checks names, dates and terms']] },
    { name: 'Sage', role: 'Learning Agent', colour: '#ff5566', voice: 'voices/sage.wav', secs: 19.4, shape: '7cad9a53b3b9ceaeb88c6791af97591488c8bbc3d2bbcf818f9cc4b5886f1523f7b8bb8ea2b28adc9c6a1481ffd2ccebb763c7bbade4bd84a0e291ccbca2654a', line: 'Learn anything, step by step.', intro: 'Sage teaches at the pace you need.', what: 'It finds out what you already know, explains the next piece in plain words, and comes back to the parts that did not stick.',
      can: [['7749494949497f', 'Builds lessons around your goal'], ['3c42020c080008', 'Explains hard ideas simply'], ['08087f3e1c3622', 'Quizzes you and tracks progress']] },
    { name: 'Quill', role: 'Notes Agent', colour: '#fff0d0', voice: 'voices/quill.wav', secs: 17.8, shape: 'ffc85eb2a48fdccebdbea4889592a7a791ac922deda5aeddd1aab8e5b2a44f28fbe2d299a7a2b3abddb7aedeb688c5a8c795528bfec3dbd1a0c8d799d08b7e2f', line: 'Meetings in, clear notes out.', intro: 'Quill remembers the meeting so you can take part in it.', what: 'It turns a long conversation into a short summary, with the decisions, the open questions and who is doing what.',
      can: [['1c1c1c5d3e081c', 'Takes notes while you talk'], ['7f007c007f0078', 'Writes short, clear summaries'], ['7f41434569517f', 'Lists the actions and owners']] },
  ];
  const N = AGENTS.length,
    two = (n) => String(n).padStart(2, '0'), wrap = (n) => ((n % N) + N) % N;
  AGENTS.forEach((a) => { a.rgb = [1, 3, 5].map((i) => parseInt(a.colour.substr(i, 2), 16) / 255); });
  const icon = (hex) => { let d = ''; for (let y = 0; y < 7; y++) { const row = parseInt(hex.substr(y * 2, 2), 16); for (let x = 0; x < 7; x++) if (row >> (6 - x) & 1) d += `M${x} ${y}h1v1h-1z`; } return `<svg viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`; };
  const letters = (el, text) => { el.innerHTML = `<span class="sr">${text}</span>` + window.NomiPixels(text); };

  const voice = window.NomiVoice($('.voice'), () => focusOn(active)); $('.voice').addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && moving && ring.target === null && !ring.drag && ring.risen) focusOn(active); }); /* the ring comes to rest for it */

  /* ---------- Carousel ---------- */
  let active = 0, pos = 0, speed = 0, moving = false, swiped = false; /* speed: agents a second */
  let inside = false, hot = 0, lit = 0; /* inside: a mouse is over the front sphere. hot: how far its paw has come up, 0 to 1. lit: whose paw it is */
  const dots = $('.dir-dots');
  root.style.setProperty('--count', N); dots.innerHTML = AGENTS.map(() => '<i></i>').join('');
  function label() {
    const a = AGENTS[active], n = two(active + 1);
    letters($('.dir-name'), `${n}.${a.name.toUpperCase()}`); $('.dir-role').textContent = a.role; voice.show(a);
    $('.dir-count').textContent = `${n} / ${two(N)}`; orb.setAttribute('aria-label', `Open ${a.name}, ${a.role}`);
    $('.dir-explore').setAttribute('aria-label', `Explore ${a.name}`);
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === active));
    root.style.setProperty('--tone-prev', AGENTS[wrap(active - 1)].colour); root.style.setProperty('--tone-next', AGENTS[wrap(active + 1)].colour);
    root.style.setProperty('--at', active); root.style.setProperty('--tone', a.colour);
  }
  /* The movement is CircularCarousel from React Bits (reactbits.dev, by David Haz), carried over from React: same settings, spring, throw, drift, entrance and lean.
     It works in degrees, like the original; `pos` is that angle counted in agents */
  const RING = { autoplay: 'drift', speed: 14, direction: 'left', momentum: 0.6, parallax: 0.3, stretch: 0.5, depthFade: 0.55 }; /* autoplay: 'drift' or 'off' */
  const DEG = 360 / N, SPRING = 118, SETTLE = 9, RISE = 1400, HOLD = 2800;
  const ring = { angle: 0, velocity: 0, target: null, dir: RING.direction === 'right' ? 1 : -1, press: null, drag: false, hover: false, keys: false, hold: 0, yaw: 0, pitch: 0, lean: null, intro: null, risen: still, wheel: 0 };
  const nearest = (a) => Math.round(a / DEG) * DEG, tau = 0.18 + RING.momentum * 1.5;
  const follow = () => { pos = -ring.angle / DEG; speed = -ring.velocity / DEG; const i = wrap(Math.round(pos)); if (i !== active) { active = i; label(); } };
  function aim(target) { ring.target = target; ring.hold = performance.now() + HOLD; moving = true; if (still) { ring.angle = target; ring.target = null; moving = false; follow(); } wake(); }
  const focusOn = (i) => { const t = -i * DEG; aim(t + 360 * Math.round((ring.angle - t) / 360)); }; /* the short way round */
  const turn = (dir) => { if (!box.open && !ring.drag) aim((ring.target ?? nearest(ring.angle)) - dir * DEG); }; /* 1: next, -1: previous. Quick clicks add up */
  function glide(dt, now) {
    if (!ring.risen && watched) { ring.intro ??= now; if (now - ring.intro >= RISE) { ring.intro = null; ring.risen = true; } }
    const paused = ring.hover || ring.keys || voice.busy || ring.drag || box.open || now < ring.hold, cruise = RING.autoplay === 'drift' && gl && !still && !paused && ring.risen ? RING.speed * ring.dir : 0;
    if (ring.drag) { /* the hand has it */
    } else if (!ring.risen) ring.velocity = 0;
    else if (ring.target !== null) {
      for (let left = dt; left > 0; left -= 1 / 240) { const h = Math.min(left, 1 / 240); ring.velocity += (SPRING * (ring.target - ring.angle) - 2 * Math.sqrt(SPRING) * ring.velocity) * h; ring.angle += ring.velocity * h; }
      if (Math.abs(ring.target - ring.angle) < 0.004 && Math.abs(ring.velocity) < 0.03) { ring.angle = ring.target; ring.velocity = 0; ring.target = null; }
    } else {
      ring.velocity += (cruise - ring.velocity) * (1 - Math.exp(-dt / tau)); ring.angle += ring.velocity * dt;
      if (cruise === 0 && Math.abs(ring.velocity) < SETTLE && ring.angle !== nearest(ring.angle)) ring.target = nearest(ring.angle);
      else if (cruise === 0 && ring.angle === nearest(ring.angle)) ring.velocity = 0;
    }
    const k = 1 - Math.exp(-dt / 0.35), lean = ring.lean || [0, 0]; ring.yaw += (lean[0] * RING.parallax * 9 - ring.yaw) * k; ring.pitch += (lean[1] * RING.parallax * 6 - ring.pitch) * k;
    if (ring.target === null && !ring.drag && Math.abs(ring.angle) >= 360) ring.angle %= 360;
    moving = ring.drag || !ring.risen || ring.target !== null || cruise !== 0 || Math.abs(ring.velocity) > 0.01; follow();
    const quiet = cruise ? 'off' : 'polite', say = $('.dir-id'); if (say.getAttribute('aria-live') !== quiet) say.setAttribute('aria-live', quiet); /* a screen reader is not told about every agent that drifts past */
  }
  /* The entrance: the spheres rise one by one from the bottom edge, the front one first */
  function lift(reach, now = performance.now()) {
    if (ring.risen) return 0; const p = ring.intro === null ? 0 : clamp((now - ring.intro - reach / 180 * 480) / 900, 0, 1);
    return (1 - p) ** 5 * (L.H - L.floor + 2 * L.ry + 2 * L.R);
  }
  $('.dir-prev').addEventListener('click', () => turn(-1)); $('.dir-next').addEventListener('click', () => turn(1));
  root.addEventListener('keydown', (e) => {
    if (box.open || e.target.matches('input')) return; const k = e.key; if (k === 'ArrowRight') turn(1); else if (k === 'ArrowLeft') turn(-1); else if (k === 'Home') focusOn(0); else if (k === 'End') focusOn(N - 1); else return; e.preventDefault();
  });
  root.addEventListener('focusin', (e) => { ring.keys = e.target.matches(':focus-visible'); }); root.addEventListener('focusout', () => { ring.keys = false; });
  for (const k of ['pointermove', 'pointerdown']) addEventListener(k, () => { ring.keys = false; }, { passive: true }); /* back on the mouse or a finger */

  /* Grab and throw, only with a double click: press, let go, press again and drag. A plain drag does nothing. Up and down still scrolls the page on a touch screen.
     A single click therefore waits a moment before it acts, in case a second one follows */
  const TWICE = 450, WAIT = 280; let first = null, later = 0, tapped = 0, down = [0, 0];
  const soon = (act) => { clearTimeout(later); ring.hold = performance.now() + HOLD; later = setTimeout(() => { if (!box.open) act(); }, WAIT); };
  const mine = (e) => !box.open && !e.target.closest('.dir-card, .dir-explore, .dir-arrow, dialog');
  const spot = (e) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const near = (x, y) => Math.abs(x - L.x) < L.rx + L.R && y > L.floor - 2 * L.ry - L.R && y < L.floor + L.R * 0.4;
  const swing = (px) => px * DEG / L.step; /* so the sphere at the front stays under the hand */
  root.addEventListener('pointerdown', (e) => {
    swiped = false; down = [e.clientX, e.clientY]; if (!e.isPrimary || e.button || !mine(e) || !near(...spot(e))) return;
    clearTimeout(later); clearTimeout(tapped); tapped = 0; const now = performance.now(), twice = first && now - first[0] < TWICE && Math.hypot(e.clientX - first[1], e.clientY - first[2]) < 32; first = twice ? null : [now, e.clientX, e.clientY];
    if (twice) root.classList.add('dragging'); if (twice) ring.press = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: ring.angle, moved: false, from: 0, samples: [[performance.now(), ring.angle]] };
    if (e.pointerType === 'touch') { ring.hold = performance.now() + HOLD; wake(); } /* a finger has no hover, so touching it holds it still */
  });
  addEventListener('pointermove', (e) => {
    const p = ring.press; if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved) {
      if (Math.abs(dx) < 5) return; if (Math.abs(dy) > Math.abs(dx) * 1.2 && e.pointerType !== 'mouse') { ring.press = null; root.classList.remove('dragging'); return; }
      p.moved = swiped = ring.drag = moving = true; p.from = dx; p.angle = ring.angle; ring.target = null; ring.velocity = 0; try { root.setPointerCapture(e.pointerId); } catch {}
    }
    ring.angle = p.angle + swing(dx - p.from); const now = performance.now(); p.samples.push([now, ring.angle]); while (p.samples.length > 2 && now - p.samples[0][0] > 110) p.samples.shift();
    follow(); wake();
  });
  const drop = (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) { swiped = true; first = null; } /* it moved, so it was not a click */
    const p = ring.press; root.classList.remove('dragging'); if (!p || p.id !== e.pointerId) return; ring.press = null; if (!p.moved) return;
    ring.drag = false; const a = p.samples[0], b = p.samples[p.samples.length - 1], span = (b[0] - a[0]) / 1000, held = performance.now() - b[0] > 110;
    ring.velocity = span > 0.008 && !held ? clamp((b[1] - a[1]) / span, -1400, 1400) : 0; if (Math.abs(ring.velocity) > 60) ring.dir = Math.sign(ring.velocity);
    ring.hold = 0; if (e.pointerType === 'mouse' || RING.autoplay !== 'drift' || still) { const t = nearest(ring.angle + ring.velocity * tau * 0.55); if (still) aim(t); else ring.target = t; } /* otherwise it glides on and blends into the drift */
    wake();
  };
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, drop);
  root.addEventListener('wheel', (e) => { /* sideways on a trackpad */
    if (box.open || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !near(...spot(e))) return; e.preventDefault();
    ring.target = null; ring.angle -= swing(e.deltaX); ring.velocity = -swing(e.deltaX) * 30; ring.hold = performance.now() + 1600; moving = true; follow();
    clearTimeout(ring.wheel); ring.wheel = setTimeout(() => { const t = nearest(ring.angle + ring.velocity * 0.12); if (still) aim(t); else ring.target = t; wake(); }, 140); wake();
  }, { passive: false });
  /* Which sphere is under a point. Clicking one turns it to the front; clicking the one at the front opens it */
  function under(x, y) {
    return AGENTS.map((_, i) => place(i)).sort((a, b) => b.depth - a.depth).find((p) => Math.hypot(x - p.x, y - p.y) < p.r);
  }
  root.addEventListener('click', (e) => { if (swiped || !mine(e) || e.target.closest('button')) return; const p = under(...spot(e)); if (p) soon(() => focusOn(p.i)); });
  /* The mouse over the ring or its controls eases it to a stop, and the view leans a little toward the pointer */
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || ring.drag) return; const at = spot(e), own = mine(e) && !e.target.closest('button'), on = near(...at);
    ring.hover = on || !!e.target.closest('.voice, .dir-explore, .dir-steps, dialog'); ring.lean = still ? null : [clamp((at[0] - L.x) / (L.rx + L.R), -1, 1), clamp((at[1] - L.floor + L.ry) / (L.ry + L.R), -1, 1)];
    root.style.cursor = !own || !on ? '' : under(...at) ? 'pointer' : '';
  });
  root.addEventListener('pointerleave', () => { ring.hover = false; ring.lean = null; });

  /* ---------- Hover and click. There is one round button and it sits on the front sphere; the others are found by position, further down ---------- */
  const ready = () => !moving && !box.open; /* the front sphere is at rest, so it is the selected one */
  orb.addEventListener('pointerenter', (e) => { inside = e.pointerType !== 'touch'; if (inside && ring.target === null && !ring.drag && ring.risen) { ring.target = nearest(ring.angle); moving = true; } wake(); }); /* the mouse is on it: bring it to rest at once */
  orb.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') inside = true; });
  orb.addEventListener('pointerdown', () => { inside = true; wake(); }); /* on touch the paw shows while the finger is down */
  for (const k of ['pointerleave', 'pointercancel']) orb.addEventListener(k, () => { inside = false; wake(); });
  /* a finger cannot hover: a tap lights the paw first, then opens the agent */
  orb.addEventListener('click', (e) => {
    if (box.open || swiped || tapped) return;
    if (e.detail) { const p = under(...spot(e)); if (!p) return; if (p.i !== active) { soon(() => focusOn(p.i)); return; } } /* it may be drifting: go by what is really there */
    if (moving) focusOn(active); if (!e.detail) { open(); return; } if (e.pointerType !== 'touch' || still) { soon(open); return; }
    const who = active; inside = true; wake(); tapped = setTimeout(() => { tapped = 0; if (!box.open && active === who) open(); else inside = false; }, 700);
  });
  $('.dir-explore').addEventListener('click', () => { if (!box.open) open(); });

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

  /* ---------- Layout: where the ring goes on this screen ---------- */
  let L = null;
  /* The ring: an ellipse on the floor, the selected sphere nearest to us */
  const STEP = 2 * Math.PI / N, SIDE = 0.5, TILT = 1.56; /* TILT: how deep the ring looks, in front spheres; less brings the front up and the back down */
  function layout() {
    const W = root.clientWidth, H = root.clientHeight, card = $('.dir-card'), foot = $('.dir-foot').offsetHeight, u = Math.min(H / 941, W / 1672), wide = matchMedia('(min-width: 900px)').matches; /* the same switch as the stylesheet, whatever the scrollbar takes */
    let R, x, floor, rx, ry;
    if (wide) { /* heading on top, the ring in the middle, the name and the sound bar right under the front sphere */
      R = 104 * u; ry = TILT * R; floor = Math.min(H - foot - card.offsetHeight - 40 * u, H * 0.715);
      x = W / 2; rx = Math.min(372 * u, W / 2 - 40 - SIDE * R);
    } else { /* heading on top, then the ring in the middle of the free space, then the name and the sound bar */
      const phone = matchMedia('(max-width: 599px)').matches, head = $('.dir-head').offsetTop + $('.dir-head').offsetHeight, low = card.offsetTop - (phone ? 14 : 24);
      R = Math.min(W * (phone ? 0.132 : 0.118), H * 0.082); ry = TILT * R; floor = mix(Math.min(low - R * 0.3, (head + low + 2 * ry + R * 0.6) / 2), low - R * 0.3, 0.72); x = W / 2; rx = Math.min(W / 2 - 10 - SIDE * R, R * 3.7);
    }
    L = { W, H, R, wide, x, floor, rx, ry, step: rx * Math.sin(STEP), pool: [x, floor - ry, 4.8 * R, 1.07 * R] };
    const set = (k, v) => root.style.setProperty(k, v + 'px');
    set('--orb', 2 * R); set('--orb-x', x); set('--orb-y', floor - R); set('--floor', floor); set('--gap', L.step);
  }
  /* Where agent i is. d counts places from the front, to the right and left. Size and light fall off with distance, and the one in front stands out from all the others */
  function place(i) {
    let d = i - pos; d -= Math.round(d / N) * N;
    const a = d * STEP + ring.yaw * Math.PI / 180, c = Math.cos(a), swell = 1 + RING.stretch * 0.12 * Math.min(1, Math.abs(ring.velocity) / 420), ry = L.ry * swell * (1 + 0.027 * ring.pitch), sel = 1 - ease(0, 1, Math.abs(d)), r = L.R * mix(mix(0.3, 0.53, 0.5 + 0.5 * c), 1, sel), floor = L.floor - L.ry + ry * c + lift(Math.abs(d) * DEG);
    return { i, d, r, depth: c, x: L.x + L.rx * swell * Math.sin(a), y: floor - r, floor, sel, seen: 1 - RING.depthFade * ((1 - c) / 2) ** 1.25 };
  }

  /* ---------- Shaders ---------- */
  const VS = `#version 300 es
  uniform vec4 uQuad; uniform vec2 uRes; out vec2 vPx;
  void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vPx=mix(uQuad.xy,uQuad.zw,c); gl_Position=vec4(vPx/uRes*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
  /* scene(): everything behind the glass. The spheres call it again with bent coordinates, which is what makes them refract */
  const SCENE = `#version 300 es
  precision highp float; in vec2 vPx; out vec4 o;
  uniform vec2 uRes; uniform float uTime,uDpr,uDrift; uniform vec4 uFoot[${N}],uPool; uniform float uShow[${N}];
  float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
  vec3 scene(vec2 px){
    vec2 v=px/uRes-.5; float g=.031-.018*dot(v,v)*2., row=floor(px.y/4.);
    g+=.008*step(.5,fract(px.y/4.))*(.4+h1(row)); /* scanlines */
    float band=floor((px.y-uDrift)/12.), seg=floor((px.x+uTime*(h1(band)-.5)*20.)/(60.+200.*h1(band+3.))); /* faint broken dashes */
    g+=.016*step(.93,h1(band*3.1+seg*7.7))*smoothstep(.05,.45,abs(v.x));
    float far=floor((px.y-uDrift*2.2)/7.)+500., bit=floor((px.x+uTime*(h1(far)-.5)*9.)/(30.+90.*h1(far+3.))); g+=.011*step(.95,h1(far*3.1+bit*7.7))*smoothstep(.05,.45,abs(v.x)); /* and a deeper, slower layer of them */
    /* The room: a soft lamp behind the ring, and its light lying on a polished floor */
    vec2 lamp=(px-vec2(uPool.x,uPool.y-uPool.w*2.6))/vec2(uPool.z*1.1,uPool.w*4.2), lie=(px-uPool.xy)/uPool.zw; float ring=dot(lie,lie), below=smoothstep(-1.1,.1,lie.y);
    g+=.04*exp(-dot(lamp,lamp)*1.5)+.05*below*exp(-ring*.75)*(.8+.2*cos(px.y*.8));
    vec3 col=vec3(g);
    /* Where each ball meets the polished floor: a thin blade of light, and the ball's own faint reflection under it */
    for(int i=0;i<${N};i++){ vec4 k=uFoot[i]; float R=k.z, s=k.w; vec2 e=vec2(px.x-k.x,px.y-k.y-R*mix(.15,.07,s))/R; if(abs(e.x)>2.4||e.y<-.35||e.y>1.6) continue;
      float show=uShow[i];
      float x2=e.x*e.x, ax=abs(e.x), one=1./R, dn=step(0.,e.y);
      col*=1.-.4*show*exp(-x2*1.4-e.y*e.y*60.);
      float w=.034*exp(-x2*1.5)+one*.7, big=exp(-e.y*e.y/(w*w))*exp(-x2*2.2)*.95+exp(-e.y*e.y/(one*one*1.6))*exp(-ax*1.7)*.3+exp(-x2*5.-e.y*e.y*70.)*.2;
      big+=dn*(exp(-x2*9.)*exp(-e.y*4.2)*.26+exp(-pow((ax-.66-.24*e.y)/.075,2.))*smoothstep(.03,.28,e.y)*exp(-e.y*2.7)*(e.x<0.?.42:.24));
      float v=.02+one*.6, arc=e.y+.05*max(0.,1.-x2/.2), sm=exp(-pow((ax-.37)/.13,2.)-e.y*e.y/(v*v))*.62+exp(-arc*arc/(one*one*1.4))*step(x2,.2)*.22+exp(-e.y*e.y/(one*one*1.4))*exp(-ax*2.)*.16;
      sm+=dn*(exp(-pow((ax-.6)/.09,2.))+.6*exp(-pow((ax-.3)/.08,2.)))*smoothstep(0.,.1,e.y)*exp(-e.y*3.4)*.07;
      col+=mix(sm*.7,big,s)*show; }
    return col*(1.-smoothstep(.66,.985,px.y/uRes.y)); } /* the room gets darker towards page 3 and ends in pure black */
  float dither(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; }
  `;
  const BACK = SCENE + `void main(){ o=vec4(scene(vPx)+dither(),1.); }`;
  /* One crystal ball. p is the point on the disc (-1 to 1, y up). From back to front: the room bent through the glass, the paw, then the reflections.
     The reflections are the ones in the reference picture, lifted out and made neutral (art/glass.jpg: left half the big ball, right half a small one) */
  const BALL = SCENE + `
  uniform vec3 uBall; uniform float uSel,uSpin,uRoll,uHot,uGlassOn,uSeen; uniform vec3 uTint; uniform sampler2D uGlass;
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
    if(r>1.+px){ o=vec4(vec3(max(halo,0.)),0.)*uSeen; return; }
    /* Thick clear glass: a gentle lens in the middle, bent harder and harder through the wall, upside down at the very edge */
    float bend=.9-.2*r*r-1.72*pow(r,10.); vec3 col=scene(uBall.xy+p*vec2(1.,-1.)*uBall.z*bend)*mix(.86,.74,uSel);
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
    float edge=clamp((1.-r)/px+.5,0.,1.); o=vec4(mix(vec3(max(halo,0.)),col+dither(),edge),edge); o*=uSeen; }`;

  /* ---------- Drawing ---------- */
  let gl = null, vao, back, ball, glass, glassy = 0, scale = 1, visible = false, watched = false, raf = 0, last = 0, clock = 0, slow = 0, fast = 0;
  function make(fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    const at = {}; return { p, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  }
  function draw() {
    if (!gl || !L) return;
    const { W, H } = L, dpr = Math.min(devicePixelRatio || 1, 1.75) * scale, cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch); gl.bindVertexArray(vao);
    const P = AGENTS.map((_, i) => place(i)), feet = new Float32Array(4 * N), seen = new Float32Array(N), h = hot * hot * (3 - 2 * hot);
    P.forEach((p, i) => { feet.set([p.x, p.floor, p.r, p.sel], 4 * i); seen[i] = p.seen; });
    for (const g of [back, ball]) {
      gl.useProgram(g.p); gl.uniform2f(g.u('uRes'), W, H); gl.uniform1f(g.u('uTime'), still ? 0.5 : clock); gl.uniform1f(g.u('uDpr'), dpr); gl.uniform1f(g.u('uDrift'), window.NomiLayers ? window.NomiLayers.agents.wall : 0);
      gl.uniform4f(g.u('uPool'), ...L.pool); gl.uniform4fv(g.u('uFoot[0]'), feet); gl.uniform1fv(g.u('uShow[0]'), seen);
    }
    gl.useProgram(back.p); gl.disable(gl.BLEND); gl.uniform4f(back.u('uQuad'), 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(ball.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); 
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, glass); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(ball.u('uGlass'), 3); gl.uniform1f(ball.u('uGlassOn'), glassy);
    gl.uniform1f(ball.u('uSpin'), (pos - Math.round(pos)) * Math.PI * 2); gl.uniform1f(ball.u('uRoll'), ease(0, 1.6, Math.abs(speed))); /* one full turn of the glass for each place it moves */
    const top = P.find((p) => p.i === active), dx = Math.round(top.x - L.x), dy = Math.round(top.y - (L.floor - L.R)), shift = moving ? '' : `translate(${dx}px, ${dy}px)`; /* the button stays on the sphere when the view leans */
    if (orb.style.transform !== shift) orb.style.transform = shift;
    P.sort((a, b) => a.depth - b.depth).forEach((p) => {
      const m = p.r * (1 + 0.62 * p.sel) + 2; if (p.x + m < 0 || p.x - m > W) return;
      gl.uniform4f(ball.u('uQuad'), p.x - m, p.y - m, p.x + m, p.y + m); gl.uniform3f(ball.u('uBall'), p.x, p.y, p.r); gl.uniform1f(ball.u('uSel'), p.sel); gl.uniform1f(ball.u('uSeen'), p.seen);
      /* The paw: only in the sphere that stands out at the front, where it is pale; its colour comes only under the pointer. All the others are clear glass */
      const on = p.i === lit ? h : 0;
      gl.uniform1f(ball.u('uHot'), mix(0.5 * ease(0.55, 1, p.sel), 1, on)); gl.uniform3f(ball.u('uTint'), ...AGENTS[p.i].rgb.map((v) => mix(0.8, v, on))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }
  /* Only the sphere at rest in front can light up; `lit` is the one that has, so a paw always leaves with its own sphere and two can never show */
  function warm(dt) {
    if (inside && !box.open && !ring.drag && Math.abs(ring.velocity) < 80) { if (lit !== active) { lit = active; hot = 0; } hot = Math.min(1, hot + dt / 0.16); } else hot = Math.max(0, hot - dt / (moving ? 0.1 : 0.2));
  }
  function frame(now) {
    raf = 0; if (!visible || document.hidden) { last = 0; return; }
    raf = requestAnimationFrame(frame);
    const gap = last ? (now - last) / 1000 : 0, dt = Math.min(0.05, gap); last = now;
    if (gap) { if (gap > 0.03) { fast = 0; if (++slow > 14 && scale > 0.6) { scale -= 0.12; slow = 0; } } else if (++fast > 20) slow = 0; } /* keep it smooth on slower machines by drawing fewer pixels */
    clock += dt;
    glide(dt, performance.now()); warm(dt);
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
    vao = gl.createVertexArray();
    layout(); draw();
  } catch (err) { if (err) console.error(err); gl = null; root.classList.add('flat'); }
  /* Nothing is drawn while the page is off screen. The spheres wait until most of the page can be seen, and rise again on every new visit */
  new IntersectionObserver((es) => {
    const e = es[es.length - 1], r = e.intersectionRect.height / Math.min(root.clientHeight, innerHeight); visible = e.isIntersecting && r > 0.02; if (r < 0.3) voice.pause();
    if (r > 0.7) watched = true; else if (!visible) { if (watched && !still) { ring.risen = false; ring.intro = null; } watched = false; } wake();
  }, { threshold: [0, 0.1, 0.3, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1] }).observe(root);
  document.addEventListener('visibilitychange', wake);
  window.NomiDirectory = { draw, get state() { return { active: AGENTS[active].name, pos, speed, rolling: moving, hot, lit: hot > 0 ? AGENTS[lit].name : null, layout: L, scale, spheres: AGENTS.map((a, i) => ({ name: a.name, ...place(i) })) }; } };
})();
