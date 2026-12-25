(function () {
  const $ = (s) => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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
      if (i++ < text.length) typeTimer = setTimeout(step, 34);
      else typeTimer = setTimeout(then, hold);
    })();
  }
  const hush = () => { clearTimeout(typeTimer); clearTimeout(showTimer); thinking = false; bubble.classList.add('hush'); };
  /* Clicking Nomi: it speaks. Never the same line twice in a row */
  function chat() {
    clearTimeout(typeTimer); clearTimeout(showTimer); thinking = false;
    let n; do n = Math.floor(Math.random() * quips.length); while (n === lastQuip); lastQuip = n; say(quips[n], hush, 3600);
  }
  $('#think').addEventListener('click', () => {
    hush(); thinking = true; let i = 0;
    showTimer = setTimeout(function next() { i < thoughts.length ? say(thoughts[i++], next, 1500) : hush(); }, still ? 0 : 250);
    if (innerWidth <= 820) $('#sit').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  });

/* ---------- Nomi on page 1: the kitten and the wall live in hero.js ---------- */
const small = () => innerWidth <= 820;
const pitch = () => (small() ? 6 : 8);

const hero = $('#home');
/* How far layers.js has moved an element away from its own place: everything that is measured here means the place itself */
const risen = (el) => { let y = 0; for (let e = el; e && e.tagName !== 'SECTION'; e = e.parentElement) if (e._gsap) y += parseFloat(e._gsap.y) || 0; return y; };
const depth = (name) => (window.NomiLayers ? window.NomiLayers[name] : { wall: 0 });
/* The part of page 1 that is free of the copy, the menu and the edges */
function room() {
  const edge = (el, k) => el.getBoundingClientRect()[k], H = hero.getBoundingClientRect();
  const copy = [...document.querySelectorAll('.hero-copy h1 svg, .hero-copy .lede, .hero-copy .actions > *, .hero-copy .facts li')];
  return {
    left: small() ? H.left + 4 : Math.max(...copy.map((el) => edge(el, 'right'))) + 24, right: H.right - 4,
    top: (small() ? edge($('.hero-copy .facts'), 'bottom') - risen($('.hero-copy .facts')) : H.top) + 8, nav: $('.top nav').getBoundingClientRect(),
  };
}
let nomi = null;
try { nomi = window.NomiHero.create({ canvas: $('#nomi'), hero, box: $('#sit'), still, room }); } catch (err) { console.error(err); }
if (!nomi) { /* no WebGL 2 in this browser: show the still picture instead */
  $('#nomi').remove(); const img = new Image(); img.src = 'art/kitten.webp'; img.alt = ''; $('#sit').append(img);
}
const onNomi = (e) => nomi && !e.target.closest('a, button, .hero-copy > *, .bubble') && nomi.hit(e.clientX, e.clientY);
hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') hero.style.cursor = onNomi(e) ? 'pointer' : ''; }, { passive: true });
hero.addEventListener('click', (e) => { if (onNomi(e)) chat(); });
addEventListener('resize', () => bubble.classList.contains('hush') || placeBubble());

  /* ---------- Scenes ---------- */
  const views = [...document.querySelectorAll('canvas[data-view]')].map((el) => ({ el, name: el.dataset.view, on: false }));
  try { views.forEach((v) => { v.draw = window.NomiWall(v.el); }); } catch (err) { console.error(err); }
  if (!views.every((v) => v.draw)) { views.forEach((v) => v.el.remove()); return; } /* no WebGL 2: the plain light page */

  const scenes = {
    call(v, w, h) { /* the wall of the last page */
      const bar = $('#call-form');
      return { drift: depth('call').wall, top: $('#call-title').offsetTop + $('#call-title').offsetHeight / 2, lines: [w / 2, bar.offsetTop + bar.offsetHeight / 2], size: Math.max(150, Math.min(w * 0.25, h * 0.45)), paper: 0.933, ink: 0.06 };
    },
  };

  function paint(v, t) {
    const w = v.el.clientWidth, h = v.el.clientHeight;
    v.draw({ time: t, pitch: pitch(), ...scenes[v.name](v, w, h, t) });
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
