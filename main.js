(function () {
  const $ = (s) => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------- Pixel lettering: "row*repeat" on a 10-row grid ---------- */
  const F = '#######', S = '##...##', L = '##.....', R = '.....##';
  const G = {
    A: ['..###..', '.#####.', S + '*3', F + '*2', S + '*3'], B: ['######.*2', S + '*2', '######.*2', S + '*2', '######.*2'],
    C: [F + '*2', L + '*6', F + '*2'], D: ['######.*2', S + '*6', '######.*2'], E: [F + '*2', L + '*2', '#####..*2', L + '*2', F + '*2'],
    F: [F + '*2', L + '*2', '#####..*2', L + '*4'], G: [F + '*2', L + '*2', '##..###*2', S + '*2', F + '*2'], H: [S + '*4', F + '*2', S + '*4'],
    I: ['######*2', '..##..*6', '######*2'], J: [R + '*6', S + '*2', F + '*2'], K: [S + '*2', '##..##.*2', '#####..*2', '##..##.*2', S + '*2'],
    L: [L + '*8', F + '*2'], M: [S, '###.###', F + '*2', '##.#.##*2', S + '*4'], N: [S, '###..##*2', '####.##*2', '##.####*2', '##..###*2', S],
    O: [F + '*2', S + '*6', F + '*2'], P: [F + '*2', S + '*2', F + '*2', L + '*4'], Q: [F + '*2', S + '*4', '##.####*2', F + '*2'],
    R: [F + '*2', S + '*2', '######.*2', '##..##.*2', S + '*2'], S: [F + '*2', L + '*2', F + '*2', R + '*2', F + '*2'], T: ['########*2', '...##...*8'],
    U: [S + '*8', F + '*2'], V: [S + '*6', '.##.##.*2', '..###..*2'], W: [S + '*4', '##.#.##*2', F + '*2', '###.###', S],
    X: [S + '*2', '.##.##.*2', '..###..*2', '.##.##.*2', S + '*2'], Y: ['##....##*3', '.##..##.', '..####..', '...##...*5'], Z: [F + '*2', '....##.*2', '...##..*2', '.##....*2', F + '*2'],
    0: [F + '*2', S + '*6', F + '*2'], 1: ['...##..', '.####..*2', '...##..*5', '.######*2'], 2: [F + '*2', R + '*2', F + '*2', L + '*2', F + '*2'], 3: [F + '*2', R + '*2', '..#####*2', R + '*2', F + '*2'],
    4: [S + '*4', F + '*2', R + '*4'], 5: [F + '*2', L + '*2', F + '*2', R + '*2', F + '*2'], 6: [F + '*2', L + '*2', F + '*2', S + '*2', F + '*2'], 7: [F + '*2', R + '*8'],
    8: [F + '*2', S + '*2', F + '*2', S + '*2', F + '*2'], 9: [F + '*2', S + '*2', F + '*2', R + '*2', F + '*2'], ':': ['..*2', '##*2', '..*2', '##*2', '..*2'], ' ': ['...*10'],
  };
  function pixels(text) {
    let x = 0, d = '';
    for (const ch of text.toUpperCase()) {
      const g = G[ch]; if (!g) continue;
      let y = 0, w = 0;
      for (const item of g) {
        const [row, n] = item.split('*'), h = +(n || 1); w = row.length;
        for (const m of row.matchAll(/#+/g)) d += `M${x + m.index} ${y}h${m[0].length}v${h}h-${m[0].length}z`;
        y += h;
      }
      x += w + 2;
    }
    return `<svg viewBox="0 0 ${x - 2} 10" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  document.querySelectorAll('[data-pixel]').forEach((el) => {
    el.setAttribute('aria-label', el.textContent);
    el.innerHTML = el.dataset.pixel.split('|').map(pixels).join('');
  });

document.querySelector('h1').insertAdjacentHTML('beforeend', `<svg class="paw" viewBox="0 0 16 13" aria-hidden="true"><path d="${[[0, 4], [4, 0], [9, 0], [13, 4]].map(([x, y]) => `M${x + 1} ${y}h1v1h1v2h-1v1h-1v-1h-1v-2h1z`).join('')}M5 7h6v1h1v1h1v3h-1v1H4v-1H3V9h1V8h1z"/></svg>`);

/* ---------- Speech bubble ---------- */
  const bubble = $('#bubble'), words = bubble.querySelector('span'), rest = bubble.querySelector('.rest');
  const idle = ['Purr! Inbox sorted, dinner booked.', 'I sat on 12 notifications.', 'Your 3pm moved. You may nap.'];
  const thoughts = ['Hmm. Two meetings at 3pm...', 'Ana can do Thursday. So can you.', 'Moved it. Told Ana. Purr!'];
  let typeTimer, thinking = false, talking = false, line = 0;
  function say(text, then, hold = 4200) {
    clearTimeout(typeTimer);
    let i = still ? text.length : 0;
    (function step() {
      words.textContent = text.slice(0, i); rest.textContent = text.slice(i); talking = i < text.length;
      if (i++ < text.length) typeTimer = setTimeout(step, 38);
      else if (then) typeTimer = setTimeout(then, hold);
    })();
  }
  const chat = () => { thinking = false; say(idle[line++ % idle.length], still ? null : chat); };
  $('#think').addEventListener('click', () => {
    thinking = true; let i = 0;
    (function next() { i < thoughts.length ? say(thoughts[i++], next, 1500) : chat(); })();
    if (innerWidth <= 820) bubble.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  });
  chat();

/* ---------- Sitting cat (hero): the artwork is art/cat.png, moving parts are redrawn per frame ---------- */
const mouse = { x: innerWidth * 0.3, y: innerHeight * 0.5, moved: false };
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; }, { passive: true });
const small = () => innerWidth <= 820;
const pitch = () => (small() ? 6 : 8);
const blinkAt = (t) => { const c = t % 4.3; return c < 0.16 || (c > 0.34 && c < 0.46 && Math.floor(t / 4.3) % 3 === 0) ? 1 : 0; };
const earAt = (t) => { const c = t % 5.7; return c < 0.5 ? Math.sin(c * 25) * (1 - c * 2) : 0; };

const sit = $('#sit'), out = sit.getContext('2d'), art = new Image();
const pose = document.createElement('canvas'); pose.width = 179; pose.height = 180;
const dc = pose.getContext('2d');
const INK = '#121212', FUR = '#f6f6f6';
const MOUTH = ['....####....', '....####....', '.....##.....', '##...##...##', '##...##...##', '.##.####.##.', '..###..###..'];
const eye = { x: 0, y: 0 };
let act = null; /* the running wall-climb, or null while Nomi sits */
/* squash: how many pixels the cat is pressed down. gaze: where it looks, overriding the pointer */
function drawCat(t, squash = 0, gaze = null) {
  const rect = (c, x, y, w, h) => { dc.fillStyle = c; dc.fillRect(x, y, w, h); };
  dc.clearRect(0, 0, 179, 180); dc.drawImage(art, 0, 0);

  /* Tail: each pixel row slides sideways, more toward the tip */
  const sway = Math.sin(t * 1.9) * 3.5 + Math.sin(t * 0.7);
  for (let y = 94; y < 141; y++) {
    const s = Math.round(sway * ((142 - y) / 46) ** 1.6);
    if (s) { dc.clearRect(136, y, 43, 1); dc.drawImage(art, 137, y, 38, 1, 137 + s, y, 38, 1); }
  }
  /* Right ear twitch */
  const tw = Math.round(earAt(t) * 2);
  if (tw) for (let y = 18; y < 29; y++) {
    const s = y < 24 ? tw : Math.sign(tw); dc.clearRect(96, y, 40, 1); dc.drawImage(art, 99, y, 33, 1, 99 + s, y, 33, 1);
  }
  /* Surprise marks pop while Nomi is talking */
  if (talking && Math.floor(t * 5) % 2) dc.clearRect(0, 0, 26, 36);

  /* Eyes follow the pointer, or look up at the bubble while thinking */
  const r = sit.getBoundingClientRect(), k = r.width / 179;
  let tx = 0, ty = 0;
  if (gaze) [tx, ty] = gaze;
  else if (thinking) ty = -2;
  else if (mouse.moved) { tx = clamp((mouse.x - r.left - 71 * k) / (50 * k), -2, 2); ty = clamp((mouse.y - r.top - 75 * k) / (50 * k), -2, 2); }
  eye.x += (tx - eye.x) * 0.6; eye.y += (ty - eye.y) * 0.6;
  const ex = Math.round(eye.x), ey = Math.round(eye.y), shut = !still && !gaze && blinkAt(t);
  for (const [x, y] of [[39, 64], [86, 68]]) {
    if (shut) { rect(INK, x, y + 9, 3, 2); rect(INK, x + 2, y + 11, 13, 2); rect(INK, x + 14, y + 9, 3, 2); continue; }
    const X = x + ex, Y = y + ey;
    rect(INK, X + 5, Y, 7, 18); rect(INK, X + 3, Y + 1, 11, 16); rect(INK, X + 1, Y + 3, 15, 12); rect(INK, X, Y + 5, 17, 8);
    rect(FUR, X + 5, Y + 4, 4, 4);
  }
  dc.fillStyle = INK;
  MOUTH.forEach((row, y) => { for (const m of row.matchAll(/#+/g)) dc.fillRect(64 + m.index, 79 + y, m[0].length, 1); });

  /* The head keeps its shape, the body below it (rows 106 to 168) takes the squash, the feet stay put */
  const q = Math.round(squash);
  out.imageSmoothingEnabled = false; out.clearRect(0, 0, 179, 180);
  out.drawImage(pose, 0, 0, 179, 106, 0, q, 179, 106);
  out.drawImage(pose, 0, 106, 179, 62, 0, 106 + q, 179, 62 - q);
  out.drawImage(pose, 0, 168, 179, 12, 0, 168, 179, 12);
}
art.onload = () => {
  drawCat(0); if (still) return;
  let on = true; new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(sit);
  setInterval(() => { if (on && !act && !document.hidden) drawCat(performance.now() / 1000); }, 33);
};
art.src = 'art/cat.png?v=4';

/* ---------- Wall climb: notice, crouch, jump, grab, scratch, let go, fall, land ----------
   All positions are in artwork pixels on the #leap canvas. Poses come from leap.js. */
const leap = $('#leap'), wall = leap.getContext('2d'), hero = $('#home');
const PHASES = [['notice', 130], ['jump', 330], ['grab', 110], ['scratch', 560], ['hold', 130], ['release', 80], ['fall', 330], ['land', 230]];
const REACH = 98, GRIP = 58, COOLDOWN = 350;
const marks = []; /* claw marks stay on the wall: position as a fraction of the hero */
let readyAt = 0;
const mix = (a, b, k) => a + (b - a) * k;
const turn = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/* Where things are right now, and how far Nomi may go without touching the copy, the menu or the edges */
function measure() {
  const H = hero.getBoundingClientRect(), S = sit.getBoundingClientRect(), u = S.width / 179;
  const cx = Math.ceil((S.left - H.left) / u), cy = Math.ceil((S.top - H.top) / u);
  const left = S.left - H.left - cx * u, top = S.top - H.top - cy * u;
  const m = { H, u, cx, cy, left, top, w: Math.ceil((H.width - left) / u), h: Math.ceil((H.height - top) / u) };
  if (leap.width !== m.w || leap.height !== m.h) { leap.width = m.w; leap.height = m.h; }
  Object.assign(leap.style, { left: left + 'px', top: top + 'px', width: m.w * u + 'px', height: m.h * u + 'px' });
  const right = (el) => el.getBoundingClientRect().right, copy = [...document.querySelectorAll('.hero-copy h1 svg, .hero-copy .lede, .hero-copy .actions > *, .hero-copy .facts li')];
  const toX = (px) => (px - H.left - left) / u, toY = (px) => (px - H.top - top) / u;
  m.minX = small() ? 2 : toX(Math.max(...copy.map(right))) + 6;
  m.maxX = toX(H.right) - 3;
  m.minY = toY(Math.max(document.querySelector('.top nav').getBoundingClientRect().bottom, small() ? document.querySelector('.hero-copy .facts').getBoundingClientRect().bottom : 0)) + 5;
  m.home = [cx + 80, cy + 125];
  m.toX = toX; m.toY = toY;
  return m;
}
function drawMarks(m, live) {
  wall.clearRect(0, 0, leap.width, leap.height);
  for (const c of live ? [...marks, ...live] : marks) window.NomiLeap.claw(wall, c.x * m.H.width / m.u, c.y * m.H.height / m.u, 38, c.k);
}

function startClimb(px, py) {
  const now = performance.now();
  if (act || still || now < readyAt || !art.complete) return;
  const m = measure(), [hx, hy] = m.home, X = m.toX(px), Y = m.toY(py);
  /* Above the cat's ears, inside the free part of the hero */
  if (X < m.minX || X > m.maxX || Y > m.cy + 16 || Y < 0 || Math.abs(X - hx) > 150) return;
  const lo = m.minX + GRIP + 12, hi = m.maxX - GRIP - 12;
  const gx = lo < hi ? clamp(X, lo, hi) : hx, high = m.minY + 43;
  /* Scratch above the speech bubble when there is room, so it does not cover the marks afterwards */
  const B = bubble.getBoundingClientRect(), covers = gx + 32 > m.toX(B.left) && gx - 32 < m.toX(B.right);
  const gy = Math.max(high, Math.min(Y, hy - REACH - 44, covers ? m.toY(B.top) - 5 : Infinity));
  const lean = clamp(Math.atan2(gx - hx, hy - REACH - gy + 40), -0.6, 0.6);
  act = { m, grip: [gx, gy], lean, side: gx < hx ? -1 : 1, look: [clamp((X - hx) / 25, -3, 3), -3], t: 0, last: now, cuts: [] };
  bubble.classList.add('hush');
  requestAnimationFrame(climb);
}

function climb(now) {
  if (!act) return;
  const a = act, { m, grip, lean, side } = a, [hx, hy] = m.home;
  a.t += Math.min(now - a.last, 50); a.last = now;
  let t = a.t, phase = null, k = 1;
  for (const [name, ms] of PHASES) { if (t < ms) { phase = name; k = t / ms; break; } t -= ms; }
  const sec = a.t / 1000, floor = m.cy + 166;

  if (!phase) { /* back to sitting */
    act = null; readyAt = now + COOLDOWN; sit.style.visibility = ''; drawMarks(m); drawCat(now / 1000);
    setTimeout(() => { if (!act) bubble.classList.remove('hush'); }, 1000);
    return;
  }
  requestAnimationFrame(climb);

  if (phase === 'notice') {
    /* Look up first, then press down, with a little wiggle before take-off */
    drawCat(now / 1000, 17 * smooth(0.35, 0.85, k) + (k > 0.8 ? Math.sin(k * 90) : 0), a.look);
    drawMarks(m); return;
  }
  if (phase === 'land') {
    sit.style.visibility = '';
    drawCat(now / 1000, k < 0.2 ? mix(12, 19, k / 0.2) : 19 * (1 - smooth(0.2, 0.85, k)) - Math.sin(clamp((k - 0.6) / 0.4, 0, 1) * Math.PI) * 2, [0, 0]);
    drawMarks(m);
    if (k < 0.75) { wall.fillStyle = '#b4b4b4'; for (const s of [-1, 1]) for (const [d, r, z] of [[62, 4, 0], [72, 3, 5], [80, 2, 1]]) { const q = Math.max(1, Math.round(r * (1 - k))); wall.fillRect(Math.round(hx + s * (d + k * 16)), Math.round(floor - z - k * 8), q * 2, q * 2); } }
    return;
  }

  sit.style.visibility = 'hidden';
  /* Hanging: the paws are fixed to the wall and the body swings below them until it settles */
  const swing = (s) => lean * (0.35 + 0.65 * Math.exp(-4.5 * s) * Math.cos(8 * s));
  const jumpEnd = (PHASES[0][1] + PHASES[1][1]) / 1000, since = Math.max(0, sec - jumpEnd);
  const hang = (ang) => { const [x, y] = turn(0, REACH, ang); return [grip[0] + x, grip[1] + y]; };
  const letGo = (PHASES[0][1] + PHASES[1][1] + PHASES[2][1] + PHASES[3][1] + PHASES[4][1]) / 1000 - jumpEnd;
  let root, p = { yaw: Math.PI, lean: 0, s: 1, arms: null, kick: 0, tail: side * -0.75 + Math.sin(sec * 5) * 0.2 };
  const onWall = (wx, wy) => turn(wx - root[0], wy - root[1], -p.lean);

  if (phase === 'jump') {
    const end = hang(lean), rise = 1 - (1 - k) ** 2;
    root = [mix(hx, end[0], k), mix(hy + 14, end[1], rise)];
    p.lean = lean * smooth(0, 0.45, k);
    p.yaw = side * mix(0.3, Math.PI, smooth(0, 0.45, k)); /* turned away before the upper half of the jump */
    p.s = smooth(0.05, 0.5, k);
    const r = smooth(0.12, 0.7, k);
    p.arms = [-1, 1].map((s) => [s * mix(18, GRIP, r), mix(16, -REACH, r)]);
    p.kick = Math.sin(k * Math.PI) * 1.2; p.tail = -side * mix(0.4, 0.95, k);
  } else if (phase === 'fall') {
    const from = hang(swing(letGo)); from[1] += 8;
    root = [mix(from[0], hx, smooth(0, 1, k)), mix(from[1], hy + 8, k * k)];
    p.lean = swing(letGo) * (1 - smooth(0, 0.5, k));
    p.yaw = side * mix(Math.PI, 2 * Math.PI - 0.15, smooth(0.2, 0.8, k));
    p.s = 1 - smooth(0.2, 0.95, k);
    const r = smooth(0, 0.9, k);
    p.arms = [-1, 1].map((s) => [s * mix(52, 20, r), mix(-78, 18, r)]);
    p.kick = Math.sin(k * 14) * (1 - k); p.tail = side * mix(-0.75, 0.8, k);
  } else {
    p.lean = swing(phase === 'release' ? letGo : since);
    root = hang(p.lean);
    const paw = [[grip[0] - GRIP, grip[1]], [grip[0] + GRIP, grip[1]]];
    if (phase === 'grab') root[1] += Math.sin(k * Math.PI) * 5; /* weight lands on the paws */
    if (phase === 'scratch') {
      const n = Math.min(2, Math.floor(k * 3)), q = k * 3 - n, i = n % 2 ? 1 : 0; /* left, right, left */
      const x = grip[0] + 3 + (n === 0 ? -17 : n === 1 ? 17 : 0), y = grip[1] - 36;
      const lift = smooth(0, 0.3, q), drag = smooth(0.35, 0.75, q), back = smooth(0.8, 1, q);
      paw[i] = [mix(mix(paw[i][0], x, lift) - drag * 7, paw[i][0], back), mix(mix(paw[i][1], y + 13, lift) + drag * 34, paw[i][1], back)];
      a.cuts[n] = { x: x * m.u / m.H.width, y: y * m.u / m.H.height, k: drag };
      root[1] += drag * (1 - back) * 3; p.kick = Math.sin(k * 18) * 0.5;
    }
    if (phase === 'release') { root[1] += k * k * 8; for (const w of paw) { w[1] += 20 * k; w[0] += (w[0] < grip[0] ? 1 : -1) * 6 * k; } }
    p.arms = paw.map(([x, y]) => onWall(x, y));
  }
  if (phase === 'hold' && a.cuts.length) {
    /* New marks replace older ones in the same spot, so they never pile up into a smudge */
    const fresh = a.cuts.map((c) => ({ ...c, k: 1 })), near = (c) => fresh.some((n) => Math.abs(n.x - c.x) * m.H.width / m.u < 14 && Math.abs(n.y - c.y) * m.H.height / m.u < 38);
    marks.splice(0, marks.length, ...marks.filter((c) => !near(c)), ...fresh); a.cuts = [];
    if (marks.length > 15) marks.splice(0, marks.length - 15);
  }

  drawMarks(m, a.cuts);
  /* Shadow stays on the floor and shrinks as the cat rises */
  const up = clamp((hy - root[1]) / 90, 0, 1);
  wall.fillStyle = '#d0d0d0';
  for (let y = -8; y <= 8; y++) { const w = Math.round((74 - 34 * up) * Math.sqrt(1 - (y / 8.5) ** 2)); if (Math.abs(y) <= 8 - 3 * up) wall.fillRect(Math.round(root[0]) - w, floor + y, w * 2, 1); }
  wall.drawImage(window.NomiLeap.draw(p), Math.round(root[0]) - window.NomiLeap.OX, Math.round(root[1]) - window.NomiLeap.OY);
}

/* Mouse and pen: moving above the cat. Touch: tapping above it, so scrolling never sets it off. */
const free = (e) => !e.target.closest('a, button');
hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && (e.movementX || e.movementY) && free(e)) startClimb(e.clientX, e.clientY); });
hero.addEventListener('click', (e) => { if (free(e)) startClimb(e.clientX, e.clientY); });
let heroSize = '';
const refit = () => {
  const size = hero.clientWidth + 'x' + hero.clientHeight; if (size === heroSize) return; heroSize = size;
  if (act) { act = null; sit.style.visibility = ''; bubble.classList.remove('hush'); }
  drawMarks(measure());
};
refit(); new ResizeObserver(refit).observe(hero);

/* ---------- Skillset ---------- */
  const skillBtns = [...document.querySelectorAll('.skill-list button')];
  const skill = { a: 0, b: 0, k: 1, want: 0 };
  skillBtns.forEach((b, i) => {
    const pick = () => { skill.want = i; skillBtns.forEach((o) => o.setAttribute('aria-pressed', o === b)); if (still) requestAnimationFrame(paintAll); };
    b.addEventListener('click', pick); b.addEventListener('focus', pick);
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && pick());
  });

  /* ---------- Daily rhythm ---------- */
  const DAY = [
    [0, 'Asleep on your notifications. Nothing gets past the paws.'],
    [6.5, 'Big stretch. The overnight mail is sorted before you reach for your phone.'],
    [9, 'Your morning in three lines: what matters, what moved, what can wait.'],
    [12.5, 'Lunch goes on the calendar and nobody is allowed to book over it.'],
    [15, 'Focus time. Nomi sits by the door and turns meetings away.'],
    [18.5, 'Dinner is booked, loose ends are filed, tomorrow is laid out.'],
    [22, 'Lights out. Nomi curls up and keeps one ear open for emergencies.'],
  ];
  const hour = $('#hour'), clock = $('#clock'), moment = $('#moment'), stops = $('#stops'), rhythm = $('#rhythm');
  const fmt = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const darkness = (h) => Math.max(1 - smooth(5.6, 6.2, h), smooth(19.7, 20.3, h));
  let shownHour = +hour.value / 60, touched = false;
  DAY.slice(1).forEach(([h]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = fmt(h * 60);
    b.style.left = (h * 60 / 1425 * 100) + '%';
    b.addEventListener('click', () => { touched = true; hour.value = h * 60; setHour(); });
    stops.append(b);
  });
  function setHour() {
    const h = +hour.value / 60; let i = DAY.length - 1; while (DAY[i][0] > h) i--;
    clock.innerHTML = pixels(fmt(+hour.value));
    if (moment.textContent !== DAY[i][1]) moment.textContent = DAY[i][1];
    hour.setAttribute('aria-valuetext', fmt(+hour.value) + '. ' + DAY[i][1]);
    [...stops.children].forEach((b, n) => b.setAttribute('aria-current', n === i - 1));
    if (still) { shownHour = h; requestAnimationFrame(paintAll); }
  }
  hour.addEventListener('input', () => { touched = true; setHour(); });
  setHour();

  /* ---------- Form ---------- */
  const form = $('#form'), status = $('#status');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = form.dataset.endpoint;
    if (!form.email.checkValidity()) { status.textContent = 'That email looks unfinished. Try the form name@example.com.'; form.email.focus(); return; }
    if (!url) { status.textContent = 'Sign-ups are not open yet, so your email was not saved.'; return; }
    status.textContent = 'Sending...';
    try {
      const r = await fetch(url, { method: 'POST', body: new FormData(form) });
      if (!r.ok) throw 0;
      form.reset(); status.textContent = 'Got it. Nomi is on the way.';
    } catch { status.textContent = 'That did not go through. Check your connection and try again.'; }
  });

  /* ---------- Scenes ---------- */
  const views = [...document.querySelectorAll('canvas[data-view]')].map((el) => ({ el, name: el.dataset.view, on: false }));
  try { views.forEach((v) => { v.nomi = window.NomiRenderer.create(v.el, v.name === 'skills' ? 'props' : 'cat'); }); } catch (err) { console.error(err); }
  if (!views.every((v) => v.nomi)) return;

  /* Turn the head toward the pointer, with a resting pose until it moves */
  function look(v, o, headY, rest) {
    const r = v.el.getBoundingClientRect();
    let tx = rest[0], ty = rest[1];
    if (mouse.moved) {
      tx = clamp((mouse.x - r.left - o.x) / (o.scale * 5), -0.6, 0.6);
      ty = clamp(-(mouse.y - r.top - (o.y - headY * o.scale)) / (o.scale * 7), -0.28, 0.3);
    }
    v.head = v.head || rest.slice();
    const k = still ? 1 : 0.12;
    v.head[0] += (tx - v.head[0]) * k; v.head[1] += (ty - v.head[1]) * k;
    return v.head;
  }

  const scenes = {
    skills(v, w, h, t) {
      if (still) { skill.a = skill.b = skill.want; }
      else if (skill.k < 1) skill.k = Math.min(1, skill.k + 0.09);
      else if (skill.b !== skill.want) { skill.a = skill.b; skill.b = skill.want; skill.k = 0; }
      const e = smooth(0, 1, skill.k), scale = Math.min(w * 0.34, h * 0.36);
      const r = v.el.getBoundingClientRect();
      const mx = mouse.moved && !small() ? clamp((mouse.x - r.left - w / 2) / w, -1, 1) * 0.35 : 0;
      return { x: w * 0.5, y: h * 0.5 + scale * 0.95, scale, light: [-0.75, 0.6, 0.5], floor: 1, field: 2, paper: 0.933, ink: 0.06,
        pose: { uA: skill.a, uB: skill.b, uK: e, uSpin: [-0.42 + mx + Math.sin(t * 0.7) * 0.12 + (e < 1 ? (e - 1) * 1.1 : 0), -0.08] } };
    },
    rhythm(v, w, h, t) {
      const target = +hour.value / 60;
      shownHour += (target - shownHour) * (still ? 1 : 0.14);
      const H = shownHour, n = darkness(H), a = clamp((H - 6) / 12, 0.04, 0.96) * Math.PI;
      const day = [-Math.cos(a), 0.25 + Math.sin(a) * 0.9, 0.55], moon = [-0.55, 0.85, 0.5];
      const light = day.map((c, i) => c + (moon[i] - c) * n);
      const asleep = Math.max(1 - smooth(5.8, 6.6, H), smooth(20.6, 21.6, H));
      const dark = n > 0.5;
      rhythm.classList.toggle('night', dark);
      const m = small();
      const o = m ? { x: w * 0.5, y: h - 170, scale: Math.min(w * 0.27, 105) } : { x: w * 0.68, y: h - 200, scale: Math.min((h - 260) * 0.36, w * 0.165) };
      const head = look(v, o, 1.4, [-0.15, 0]);
      return { ...o, light, floor: 1, field: 0.99 - n * 0.33, fieldH: 0.2 + n * 0.42,
        paper: 0.933 - n * 0.866, ink: dark ? 0.8 : 0.06,
        pose: { uYaw: -0.75, uLoaf: asleep, uHead: [head[0] * (1 - asleep) - 0.2 * asleep, head[1] * (1 - asleep) - 0.12 * asleep], uBlink: asleep > 0.5 ? 1 : blinkAt(t + 2), uEar: earAt(t) } };
    },
    adopt(v, w, h, t) {
      const m = small(), scale = m ? Math.min(w * 0.5, h * 0.27) : Math.min(h * 0.37, w * 0.32);
      const o = { x: w / 2, y: h + scale * 0.2, scale };
      const typing = document.activeElement === form.email;
      const head = look(v, o, 1, [0, 0.1]);
      return { ...o, light: [-0.75, 0.6, 0.55], floor: 0, field: 2, paper: 0.933, ink: 0.06,
        pose: { uYaw: 0, uLoaf: 1, uHead: typing ? [head[0] * 0.3, 0.26] : head, uBlink: blinkAt(t + 1), uEar: earAt(t + 1) } };
    },
  };

  function paint(v, t) {
    const w = v.el.clientWidth, h = v.el.clientHeight;
    v.nomi.render({ time: t, pitch: pitch(), ...scenes[v.name](v, w, h, t) });
  }
  function paintAll() { views.forEach((v) => v.on && paint(v, 1)); }

  views.forEach((v) => {
    new IntersectionObserver(([e]) => { v.on = e.isIntersecting; if (still && v.on) paint(v, 1); }).observe(v.el);
  });

  if (still) { addEventListener('resize', paintAll); return; }

  /* The clock runs from dawn to nine the first time the section is seen */
  hour.value = 300; setHour(); shownHour = 5;
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return; io.disconnect();
    const run = setInterval(() => {
      if (touched || +hour.value >= 540) return clearInterval(run);
      hour.value = +hour.value + 15; setHour();
    }, 130);
  }, { threshold: 0.6 }).observe(rhythm);

  let last = 0;
  (function loop(now) {
    requestAnimationFrame(loop);
    if (!now || now - last < 30) return; /* about 30 fps suits the pixel look and saves battery */
    last = now; views.forEach((v) => v.on && paint(v, now / 1000));
  })();
})();
