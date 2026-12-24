(function () {
  const $ = (s) => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------- Pixel lettering: "row*repeat" on a 10-row grid ---------- */
  const F = '#######', S = '##...##', L = '##.....', R = '.....##';
  const G = {
    '.': ['..*8', '##*2'], ',': ['...*7', '.##*2', '##.'],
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
/* How far layers.js has moved an element away from its own place: everything that is measured here means the place itself */
const risen = (el) => { let y = 0; for (let e = el; e && e.tagName !== 'SECTION'; e = e.parentElement) if (e._gsap) y += parseFloat(e._gsap.y) || 0; return y; };
const depth = (name) => (window.NomiLayers ? window.NomiLayers[name] : { wall: 0 });
/* The part of the wall Nomi may use without touching the copy, the menu or the edges */
function room() {
  const edge = (el, k) => el.getBoundingClientRect()[k], H = hero.getBoundingClientRect();
  const copy = [...document.querySelectorAll('.hero-copy h1 svg, .hero-copy .lede, .hero-copy .actions > *, .hero-copy .facts li')];
  return {
    left: small() ? H.left + 4 : Math.max(...copy.map((el) => edge(el, 'right'))) + 24, right: H.right - 4,
    top: (small() ? edge($('.hero-copy .facts'), 'bottom') - risen($('.hero-copy .facts')) : H.top) + 8, nav: $('.top nav').getBoundingClientRect(),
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

  /* ---------- What the kitten does on its cloud. Every pose is a frame for Kitten.scene ---------- */
  const N3 = window.Nomi3D.kit, POSE = N3.POSE;
  const scenes = {
    call(v, w, h, t) { /* small, on its cloud above the headline; it looks down at the phone number while someone types */
      const top = v.el.getBoundingClientRect().top, slot = $('.call-cat').getBoundingClientRect(), bar = $('#call-form'), unit = Math.min(slot.height / 4.1, w / 5.4), o = { x: w / 2 - 0.1 * unit, y: slot.bottom - top - unit * 0.3, unit }, typing = document.activeElement === bar.phone, head = look(v, o, 2.4, [0, 0]);
      const f = { hip: [0, 1.0, -0.42], yaw: 0, roll: 0.02 * Math.sin(t * 0.7), p: { ...POSE.sit, st: 1.02, pitch: 0.34, tail: POSE.sit.tail }, head: typing ? [head[0] * 0.3, 0.3, 0.05] : [head[0], head[1], 0.06 * Math.sin(t * 0.5)],
        paws: [[[-0.62, 1.0, 1.24], 1], [[0.36, 1.0, 1.3], 1]], ear: [0.05, 0.05 + earAt(t + 3) * 0.16], perk: 0.6, open: 1 - blinkAt(t + 2.3), gaze: [clamp(head[0] * 0.5, -0.3, 0.3), typing ? -0.25 : clamp(-head[1], -0.25, 0.25)], mouth: 0 };
      return { ...o, f, lift: still ? 0 : Math.sin(t * 0.9) * 0.05, drift: depth('call').wall, top: $('#call-title').offsetTop + $('#call-title').offsetHeight / 2, lines: [w / 2, bar.offsetTop + bar.offsetHeight / 2], size: Math.max(150, Math.min(w * 0.25, h * 0.45)), paper: 0.933, ink: 0.06 };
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

  let last = 0, drawn = 0;
  (function loop(now) {
    requestAnimationFrame(loop);
    const deep = depth('call').wall;
    if (!now || (now - last < 30 && (deep === drawn || small()))) return; drawn = deep; /* about 30 fps suits the pixel look and saves battery */
    last = now; views.forEach((v) => v.on && paint(v, now / 1000));
  })();
})();
