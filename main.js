(function () {
  const $ = (s) => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------- Pixel lettering: "row*repeat" on a 10-row grid ---------- */
  const F = '#######', S = '##...##', L = '##.....', R = '.....##';
  const G = {
    '.': ['..*8', '##*2'],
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
  window.NomiPixels = pixels; /* also used by directory.js */
  document.querySelectorAll('[data-pixel]').forEach((el) => {
    el.setAttribute('aria-label', el.textContent);
    el.innerHTML = el.dataset.pixel.split('|').map((t) => pixels(t)).join('');
  });

document.querySelector('h1').insertAdjacentHTML('beforeend', `<svg class="paw" viewBox="0 0 16 13" aria-hidden="true"><path d="${[[0, 4], [4, 0], [9, 0], [13, 4]].map(([x, y]) => `M${x + 1} ${y}h1v1h1v2h-1v1h-1v-1h-1v-2h1z`).join('')}M5 7h6v1h1v1h1v3h-1v1H4v-1H3V9h1V8h1z"/></svg>`);

/* ---------- Speech bubble ---------- */
  const bubble = $('#bubble'), words = bubble.querySelector('span'), rest = bubble.querySelector('.rest');

  const thoughts = ['Hmm. Two meetings at 3pm...', 'Ana can do Thursday. So can you.', 'Moved it. Told Ana. Purr!'];
  const quips = ['You have 12 things to do. I have 12 hours of sleep to catch up on.', 'Checking your inbox... reluctantly.', "I organized your tasks. You're welcome.", 'Can we take a break now?', 'I was sleeping. Was this urgent?'];
  let typeTimer, showTimer, thinking = false, lastQuip = -1;
  /* Sits beside Nomi's head, inside the free part of the hero, with its tail pointing at the head */
  function placeBubble() {
    const H = hero.getBoundingClientRect(), r = room(), [hx, hy] = nomi ? nomi.mouth : [H.width * 0.7, H.height * 0.5];
    const w = bubble.offsetWidth, h = bubble.offsetHeight, least = r.left - H.left, x = clamp(hx - w * 0.6, least, Math.max(least, H.width - w - 12));
    const under = x + w > r.nav.left - H.left - 8 ? Math.max(r.top, r.nav.bottom + 10) : r.top;
    bubble.style.left = x + 'px'; bubble.style.top = Math.max(under - H.top, hy - h - 30) + 'px';
    bubble.querySelector('.tail').style.left = clamp(hx - x - 6, 24, w - 60) + 'px';
  }
  function say(text, then, hold) {
    clearTimeout(typeTimer); clearTimeout(showTimer);
    let i = still ? text.length : 0; words.textContent = ''; rest.textContent = text; $('#said').textContent = text; placeBubble(); bubble.classList.remove('hush');
    (function step() {
      words.textContent = text.slice(0, i); rest.textContent = text.slice(i);
      if (nomi && i % 12 === 0) nomi.stay(hold / 1000 + 1.5);
      if (i++ < text.length) typeTimer = setTimeout(step, 34);
      else typeTimer = setTimeout(then, hold);
    })();
  }
  const hush = () => { clearTimeout(typeTimer); clearTimeout(showTimer); thinking = false; bubble.classList.add('hush'); };
  /* Clicking Nomi: it wakes first, then speaks. Never the same line twice in a row */
  function chat() {
    if (!nomi || !nomi.wake()) return;
    const open = !bubble.classList.contains('hush'); clearTimeout(typeTimer); clearTimeout(showTimer); thinking = false;
    let n; do n = Math.floor(Math.random() * quips.length); while (n === lastQuip); lastQuip = n;
    showTimer = setTimeout(() => say(quips[n], hush, 3600), open || still ? 0 : 950);
  }
  $('#think').addEventListener('click', () => {
    if (nomi && !nomi.wake()) return; /* mid-leap: let it land first */
    hush(); thinking = true; let i = 0;
    showTimer = setTimeout(function next() { i < thoughts.length ? say(thoughts[i++], next, 1500) : hush(); }, still ? 0 : 700);
    if (innerWidth <= 820) $('#sit').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  });

/* ---------- Nomi in 3D (hero): the character, the wall and the climb live in nomi3d.js ---------- */
const mouse = { x: innerWidth * 0.3, y: innerHeight * 0.5, moved: false };
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; if (nomi && e.pointerType !== 'touch') nomi.point(e.clientX, e.clientY); }, { passive: true });
const small = () => innerWidth <= 820;
const pitch = () => (small() ? 6 : 8);
const blinkAt = (t) => { const c = t % 4.3; return c < 0.16 || (c > 0.34 && c < 0.46 && Math.floor(t / 4.3) % 3 === 0) ? 1 : 0; };
const earAt = (t) => { const c = t % 5.7; return c < 0.5 ? Math.sin(c * 25) * (1 - c * 2) : 0; };

const hero = $('#home');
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
let nomi = null;
const tally = $('#tally'), count = tally.querySelector('b');
try {
  nomi = window.Nomi3D.create({
    canvas: $('#nomi'), hero, box: $('#sit'), still, room, onSleep: (on) => hero.classList.toggle('awake', !on), mood: () => ({ thinking }),
    makeStar() {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'catch'; b.setAttribute('aria-label', 'Floating star: click and Nomi catches it');
      b.innerHTML = '<svg viewBox="-1 -1 13 11" aria-hidden="true"><use href="#prize"/></svg>'; $('#stars').append(b); return b;
    },
    onStart() { hero.classList.add('busy'); hush(); },
    onEnd() { hero.classList.remove('busy'); },
    onCatch(n) { count.textContent = n; tally.querySelector('span').textContent = n === 1 ? 'star caught' : 'stars caught'; tally.classList.remove('pop'); void tally.offsetWidth; tally.classList.add('pop'); },
  });
} catch (err) { console.error(err); }
if (!nomi) { /* no WebGL 2 in this browser: show the still picture instead */
  $('#nomi').remove(); tally.remove(); const img = new Image(); img.src = 'art/cat.png'; img.alt = ''; $('#sit').append(img);
}
/* Looking never starts a leap: moving the pointer only guides attention. Clicks and taps do the rest, so scrolling is never blocked. */
const free = (e) => nomi && !e.target.closest('a, button, .hero-copy > *, .bubble');
hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') hero.style.cursor = free(e) && nomi.hit(e.clientX, e.clientY) ? 'pointer' : ''; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => nomi && nomi.leave());
hero.addEventListener('click', (e) => {
  if (!free(e)) return;
  const { clientX: x, clientY: y } = e, what = nomi.hit(x, y); nomi.point(x, y);
  if (what !== 'cat' && nomi.grab(x, y)) return;
  if (what === 'cat') chat(); else if (what === 'cloud') nomi.bounce(x); else nomi.climb(x, y);
});
addEventListener('resize', () => bubble.classList.contains('hush') || placeBubble());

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
  try { views.forEach((v) => { v.nomi = window.Kitten && window.Kitten.scene(v.el); if (v.nomi) v.nomi.onready = () => v.on && paint(v, still ? 1 : performance.now() / 1000); }); } catch (err) { console.error(err); }
  if (!views.every((v) => v.nomi)) { views.forEach((v) => { const img = new Image(); img.src = 'art/cat.png'; img.alt = ''; img.className = 'still-cat'; v.el.replaceWith(img); }); return; } /* no WebGL 2: a still picture of the same kitten */

  /* Turn the head toward the pointer, with a resting pose until it moves */
  function look(v, o, headY, rest) {
    const r = v.el.getBoundingClientRect();
    let tx = rest[0], ty = rest[1];
    if (mouse.moved) {
      tx = clamp((mouse.x - r.left - o.x) / (o.unit * 5), -0.6, 0.6);
      ty = clamp((mouse.y - r.top - (o.y - headY * o.unit)) / (o.unit * 9), -0.34, 0.2);
    }
    v.head = v.head || rest.slice();
    const k = still ? 1 : 0.12;
    v.head[0] += (tx - v.head[0]) * k; v.head[1] += (ty - v.head[1]) * k;
    return v.head;
  }

  /* ---------- What the kitten does on its cloud. Every pose is a frame for Kitten.scene; hours blend from one into the next ---------- */
  const N3 = window.Nomi3D.kit, POSE = N3.POSE, TOP = 0.9; /* TOP: height of the cloud's back */
  const bump = (a, b, c, d, v) => smooth(a, b, v) * (1 - smooth(c, d, v)), wave = (t, period, len) => { const c = (t % period) / len; return c < 1 ? Math.sin(c * Math.PI) : 0; };
  const mixF = (a, b, k) => k <= 0 ? a : { ...a, hip: N3.mixV(a.hip, b.hip, k), yaw: N3.mix(a.yaw, b.yaw, k), p: N3.blend(a.p, b.p, k), head: N3.mixV(a.head, b.head, k), headAt: b.headAt, hk: k, paws: b.paws.map((p, i) => [a.paws && a.paws[i] ? N3.mixV(a.paws[i][0], p, k) : p, Math.max(k, a.paws && a.paws[i] ? a.paws[i][1] : 0)]) };
  /* Lying with the paws over the edge, exactly as on the first page */
  const lying = (t, head, sleep) => { const br = Math.sin(t * 1.5); return { hip: [0.98, 1.2 + br * 0.014, -0.3], yaw: -1, p: { ...POSE.lie, st: 1.25 + br * 0.028 }, headAt: [-0.42, 1.27 + br * 0.02 + (1 - sleep) * 0.1, 0.55], head: [0.88 + head[0] * 0.6 * (1 - sleep), 0.05 - 0.05 * (1 - sleep) + head[1] * 0.6 * (1 - sleep), -0.2 + 0.1 * (1 - sleep)], paws: [[-1, 1, 1.12], [-0.22, 0.98, 1.2]] }; };
  const scenes = {
    rhythm(v, w, h, t) {
      const target = +hour.value / 60; shownHour += (target - shownHour) * (still ? 1 : 0.14);
      const H = shownHour, n = darkness(H), dark = n > 0.5, m = small(), asleep = Math.max(1 - smooth(5.5, 6.1, H), smooth(20.6, 21.6, H)); rhythm.classList.toggle('night', dark);
      const top = m ? $('#moment').getBoundingClientRect().bottom - rhythm.getBoundingClientRect().top + 6 : -60, base = h - (m ? 128 : 112), unit = m ? Math.min(w / 5.3, (base - top) / 5) : Math.min((base - 90) / 4.9, w * 0.085);
      const o = { x: w * (m ? 0.5 : 0.71), y: base - unit * 0.62, unit }, head = look(v, o, 2.9, [-0.12, 0.02]);
      const lie = Math.max(1 - smooth(5.7, 6.3, H), smooth(17.2, 18.2, H)), stretch = bump(5.8, 6.4, 6.9, 7.8, H), lunch = bump(11.7, 12.3, 13, 13.8, H), focus = bump(14, 14.8, 15.8, 16.8, H), yawn = Math.max(stretch, still ? 0 : wave(t, 17, 2.4) * lie * (1 - asleep));
      const lick = 0.5 + 0.5 * Math.sin(t * 5), sit = { hip: [0.05, POSE.sit.hy + TOP, 0], yaw: -0.22 * (1 - focus), p: POSE.sit, head: [head[0] + 0.1, head[1] + 0.012 * Math.sin(t * 2), 0.05 * Math.sin(t * 0.6)] }; let f = sit;
      if (lunch > 0) f = { ...f, paws: [null, [[0.4, 2.24 + 0.1 * lick, 1.16], lunch]], head: [f.head[0] * (1 - lunch) + 0.12 * lunch, f.head[1] * (1 - lunch) + (0.1 + 0.05 * lick) * lunch, 0.12 * lunch] }; /* a wash after lunch */
      if (stretch > 0) { const p = N3.blend(POSE.sit, { ...POSE.crouch, st: 0.9, pitch: 0.46, paw: [0.34, -0.3, 1.18] }, stretch); f = { ...f, p, hip: [0.05, p.hy + TOP, -0.16 * stretch], head: [f.head[0] * (1 - stretch), f.head[1] - 0.22 * stretch, 0] }; }
      f = mixF(f, lying(t, head, asleep), smooth(0, 1, lie));
      const tw = earAt(t); f = { ...f, roll: 0, ear: [-0.08 * asleep, -0.08 * asleep + tw * 0.16], perk: focus, open: (1 - asleep) * (1 - Math.max(0, yawn)) * (1 - 0.9 * lunch) * (1 - blinkAt(t + 2)), gaze: [clamp(head[0] * 0.5, -0.3, 0.3), clamp(-head[1], -0.25, 0.25)], mouth: Math.max(yawn, lunch * 0.35 * lick), sway: 1 - 0.6 * asleep };
      return { ...o, f, lift: still ? 0 : Math.sin(t * 0.9) * 0.05, scene: 1, night: n, top, base, lines: [w * (m ? 0.5 : 0.68), h - (m ? 170 : 200)], size: m ? Math.min(w * 0.27, 105) : Math.min((h - 260) * 0.36, w * 0.165), paper: 0.933 - n * 0.866, ink: dark ? 0.8 : 0.06 };
    },
    adopt(v, w, h, t) {
      const m = small(), top = (m ? form : $('.adopt h2')).getBoundingClientRect().bottom - v.el.getBoundingClientRect().top + 8, low = $('#status').getBoundingClientRect().bottom - v.el.getBoundingClientRect().top, base = h - (m ? 52 : 60);
      const unit = Math.min((base - low - 6) / 4.0, w / 5.4), o = { x: w / 2 - 0.1 * unit, y: base - unit * 0.3, unit }, typing = document.activeElement === form.email, head = look(v, o, 2.4, [0, -0.06]);
      const wv = still ? 0 : wave(t + 1, 11, 2.2), tap = (i) => 0.06 * Math.max(0, Math.sin(t * 3 + i * 2.6)) * (typing ? 1 : 0); /* looks up from its cloud, paws over the edge; now and then one of them waves */
      const f = { hip: [0, 1.0, -0.42], yaw: 0, roll: 0.02 * Math.sin(t * 0.7), p: { ...POSE.sit, st: 1.02, pitch: 0.34, tail: POSE.sit.tail }, head: typing ? [head[0] * 0.3, -0.3, 0.06] : [head[0], head[1], 0.06 * Math.sin(t * 0.5) + 0.12 * wv],
        paws: [[[-0.62, 1.0 + tap(0), 1.24], 1], [N3.mixV([0.36, 1.0 + tap(1), 1.3], [1.05, 2.15 + 0.14 * Math.sin(t * 11), 1.05], smooth(0, 0.5, wv)), 1]], ear: [0.05, 0.05 + earAt(t + 1) * 0.16], perk: typing ? 1 : 0.3, open: 1 - blinkAt(t + 1), gaze: [clamp(head[0] * 0.5, -0.3, 0.3), typing ? 0.25 : clamp(-head[1], -0.25, 0.25)], mouth: 0.5 * wv };
      return { ...o, f, lift: still ? 0 : Math.sin(t * 0.9 + 1) * 0.04, scene: 2, top, base, lines: [w / 2, h + 0.2 * (m ? Math.min(w * 0.5, h * 0.27) : Math.min(h * 0.37, w * 0.32))], size: m ? Math.min(w * 0.5, h * 0.27) : Math.min(h * 0.37, w * 0.32), paper: 0.933, ink: 0.06 };
    },
  };

  function paint(v, t) {
    const w = v.el.clientWidth, h = v.el.clientHeight;
    v.nomi.render({ time: t, pitch: pitch(), ...scenes[v.name](v, w, h, t) });
  }
  function paintAll() { views.forEach((v) => v.on && paint(v, 1)); }

  views.forEach((v) => {
    new IntersectionObserver(([e]) => { v.on = e.isIntersecting; if (still && v.on) paint(v, 1); }, { rootMargin: '-2px' }).observe(v.el);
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
