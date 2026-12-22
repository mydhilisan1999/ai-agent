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

  const thoughts = ['Hmm. Two meetings at 3pm...', 'Ana can do Thursday. So can you.', 'Moved it. Told Ana. Purr!'];
  let typeTimer, thinking = false, talking = false;
  function say(text, then, hold = 4200) {
    clearTimeout(typeTimer);
    let i = still ? text.length : 0;
    (function step() {
      words.textContent = text.slice(0, i); rest.textContent = text.slice(i); talking = i < text.length;
      if (i++ < text.length) typeTimer = setTimeout(step, 38);
      else if (then) typeTimer = setTimeout(then, hold);
    })();
  }
  /* The bubble only shows while Nomi is thinking out loud. The rest of the time it sleeps */
  const chat = () => { thinking = false; bubble.classList.add('hush'); };
  $('#think').addEventListener('click', () => {
    thinking = true; let i = 0; if (!nomi || !nomi.busy) bubble.classList.remove('hush');
    (function next() { i < thoughts.length ? say(thoughts[i++], next, 1500) : chat(); })();
    if (innerWidth <= 820) bubble.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  });
  chat();

/* ---------- Nomi in 3D (hero): the character, the wall and the climb live in nomi3d.js ---------- */
const mouse = { x: innerWidth * 0.3, y: innerHeight * 0.5, moved: false };
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; if (nomi && e.pointerType !== 'touch') nomi.point(e.clientX, e.clientY); }, { passive: true });
const small = () => innerWidth <= 820;
const pitch = () => (small() ? 6 : 8);
const blinkAt = (t) => { const c = t % 4.3; return c < 0.16 || (c > 0.34 && c < 0.46 && Math.floor(t / 4.3) % 3 === 0) ? 1 : 0; };
const earAt = (t) => { const c = t % 5.7; return c < 0.5 ? Math.sin(c * 25) * (1 - c * 2) : 0; };

const hero = $('#home');
/* Flat pixel artwork on the wall behind the cat. Positions come from the 1672 x 941 design, measured from the cloud's floor point */
function decor(c, { w, h, x, floor, u }) {
  const grid = (cell, at) => { const s = cell * u; return (i, j, col) => { c.fillStyle = col; const X = Math.round(at[0] + i * s), Y = Math.round(at[1] + j * s); c.fillRect(X, Y, Math.round(at[0] + (i + 1) * s) - X, Math.round(at[1] + (j + 1) * s) - Y); }; };
  const cloud = (at, cell, rows, col) => { const put = grid(cell, at); rows.forEach((r, j) => [...r].forEach((q, i) => q === '#' && put(i, j, col))); };
  cloud([x - 527 * u, floor - 238 * u], 13, ['.........####.....', '........######....', '........######....', '......###########.', '......############', '..################', '..################', '..################', '##..##############', '##....############', '......##..........'], '#cfcecf');
  cloud([x + 278 * u, floor - 493 * u], 13, ['.......####..', '......######.', '......#######', '...##########', '...##########', '..###########', '.#########...', '#########....', '###..........'], '#c9c8c9');
  if (!small()) { /* big soft cloud in the lower left corner */
    const put = grid(7, [0, h - 112 * u]);
    for (let j = 0; j < 17; j++) for (let i = 0; i < 50; i++) if ([[13, 13, 12], [28, 16, 7], [41, 18, 7]].some(([a, b, r]) => (i - a) ** 2 + (j - b) ** 2 < r * r)) put(i, j, '#dad9da');
  }
  /* Planet: work out what each cell is, then outline where neighbours differ */
  const P = 5, put = grid(P, [x + 186 * u, floor - 668 * u]), kind = (i, j) => {
    const a = i - 20, b = j - 12, p = a * 0.94 - b * 0.34, q = a * 0.34 + b * 0.94, body = a * a + b * b < 121, outer = (p / 20.5) ** 2 + (q / 6) ** 2 < 1, inner = (p / 16) ** 2 + (q / 2.7) ** 2 < 1;
    return outer && !inner && (q > 0 || !body) ? 2 : body ? 1 : 0;
  };
  for (let j = 0; j < 25; j++) for (let i = -1; i < 42; i++) { const k = kind(i, j), edge = k && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => kind(i + a, j + b) < k); if (edge) put(i, j, '#5c5b5c'); else if (k) put(i, j, k === 2 ? '#d6d5d6' : i < 17 && i > 13 && j < 9 && j > 5 ? '#f4f4f4' : '#e2e1e2'); }
}
/* The part of the wall Nomi may use without touching the copy, the menu or the edges */
function room() {
  const edge = (el, k) => el.getBoundingClientRect()[k], H = hero.getBoundingClientRect();
  const copy = [...document.querySelectorAll('.hero-copy h1 svg, .hero-copy .lede, .hero-copy .actions > *, .hero-copy .facts li')];
  return {
    left: small() ? H.left + 4 : Math.max(...copy.map((el) => edge(el, 'right'))) + 24, right: H.right - 4,
    top: (small() ? edge($('.hero-copy .facts'), 'bottom') : H.top) + 8, nav: $('.top nav').getBoundingClientRect(),
    bubble: bubble.getBoundingClientRect(),
  };
}
let nomi = null, bubbleTimer;
try {
  nomi = window.Nomi3D.create({
    canvas: $('#nomi'), hero, box: $('#sit'), still, room, decor, onSleep: (on) => hero.classList.toggle('awake', !on), mood: () => ({ thinking, talking }),
    onStart() { clearTimeout(bubbleTimer); hero.classList.add('climbing'); bubble.classList.add('hush'); },
    onEnd() { hero.classList.remove('climbing'); clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => thinking && bubble.classList.remove('hush'), 300); },
  });
} catch (err) { console.error(err); }
if (!nomi) { /* no WebGL 2 in this browser: show the still picture instead */
  $('#nomi').remove(); const img = new Image(); img.src = 'art/cat.png'; img.alt = ''; $('#sit').append(img);
}
/* Mouse and pen: moving above the cat. Touch: tapping above it, so scrolling never sets it off. */
const free = (e) => nomi && !e.target.closest('a, button');
let seen = null; /* a resting pointer can still send events (page load, layout changes), so only a real change of position counts */
hero.addEventListener('pointermove', (e) => {
  const moved = seen && Math.hypot(e.screenX - seen[0], e.screenY - seen[1]) >= 2; if (!seen || moved) seen = [e.screenX, e.screenY];
  if (moved && e.pointerType !== 'touch' && free(e)) nomi.climb(e.clientX, e.clientY);
});
hero.addEventListener('click', (e) => { if (free(e)) nomi.climb(e.clientX, e.clientY); });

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
