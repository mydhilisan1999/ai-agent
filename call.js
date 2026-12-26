/* The call section: country and phone number, its two other links, and its entrance (once, about a second and a half; everything can be used from the first moment).
   Nothing here pretends: without an address in data-endpoint, data-demo or data-whatsapp (index.html) the visitor is told that it is not available yet. */
(() => {
  const $ = (s) => document.querySelector(s), page = $('#call'), form = $('#call-form'), pick = $('#call-country'), phone = $('#call-phone'), status = $('#call-status'), go = form.querySelector('.call-go'), { gsap, NomiFlags: F } = window;

  /* ---------- Countries: ISO code and calling code ---------- */
  const CODES = Object.fromEntries('af93 al355 dz213 ad376 ao244 ag1268 ar54 am374 aw297 au61 at43 az994 bs1242 bh973 bd880 bb1246 by375 be32 bz501 bj229 bm1441 bt975 bo591 ba387 bw267 br55 bn673 bg359 bf226 bi257 kh855 cm237 ca1 cv238 ky1345 cf236 td235 cl56 cn86 co57 km269 cg242 cd243 cr506 ci225 hr385 cu53 cw599 cy357 cz420 dk45 dj253 dm1767 do1 ec593 eg20 sv503 gq240 er291 ee372 sz268 et251 fj679 fi358 fr33 pf689 ga241 gm220 ge995 de49 gh233 gi350 gr30 gl299 gd1473 gt502 gn224 gw245 gy592 ht509 hn504 hk852 hu36 is354 in91 id62 ir98 iq964 ie353 il972 it39 jm1876 jp81 jo962 kz7 ke254 ki686 xk383 kw965 kg996 la856 lv371 lb961 ls266 lr231 ly218 li423 lt370 lu352 mo853 mg261 mw265 my60 mv960 ml223 mt356 mh692 mr222 mu230 mx52 fm691 md373 mc377 mn976 me382 ma212 mz258 mm95 na264 nr674 np977 nl31 nc687 nz64 ni505 ne227 ng234 kp850 mk389 no47 om968 pk92 pw680 ps970 pa507 pg675 py595 pe51 ph63 pl48 pt351 pr1 qa974 re262 ro40 ru7 rw250 kn1869 lc1758 vc1784 ws685 sm378 st239 sa966 sn221 rs381 sc248 sl232 sg65 sk421 si386 sb677 so252 za27 kr82 ss211 es34 lk94 sd249 sr597 se46 ch41 sy963 tw886 tj992 tz255 th66 tl670 tg228 to676 tt1868 tn216 tr90 tm993 tv688 ug256 ua380 ae971 gb44 us1 uy598 uz998 vu678 ve58 vn84 ye967 zm260 zw263'.split(' ').map((s) => [s.slice(0, 2), s.slice(2)]));
  /* How many digits a number has after the calling code, where that is certain enough to check. Elsewhere only the international limit counts: 15 digits in all */
  const DIGITS = { in: [10, 10], us: [10, 10], ca: [10, 10], do: [10, 10], pr: [10, 10], gb: [9, 10], ae: [8, 9], de: [6, 12], fr: [9, 9], jp: [9, 10], sg: [8, 8], au: [9, 9], es: [9, 9], qa: [7, 8], my: [8, 10], tr: [10, 10], kw: [7, 8], id: [8, 12], om: [8, 8], ph: [8, 10], bh: [8, 8] };
  const KEEP0 = ['it', 'sm', 'ci', 'cg']; /* everywhere else a 0 in front is only dialled within the country */
  const MAIN = { 1: 'us', 7: 'ru' }; /* shared codes */
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const list = Object.keys(CODES).map((id) => [id, names.of(id.toUpperCase())]).sort((a, b) => a[1].localeCompare(b[1], 'en'));
  pick.innerHTML = list.map(([id, name]) => `<option value="${id}">${name} (+${CODES[id]})</option>`).join('');
  /* The flag in its own colours: drawn in world.js for the countries of page 3, a file of art/flags (country-flag-icons, MIT) for all others, loaded only when chosen. Two letters if it cannot be loaded */
  const flag = (id) => {
    const box = form.querySelector('.call-flag'); if (F && F.has(id)) { box.innerHTML = F.svg(id); return; }
    const img = new Image(24, 16); img.className = 'flag'; img.alt = ''; img.onerror = () => { if (img.parentNode === box) box.innerHTML = `<i>${id.toUpperCase()}</i>`; }; img.src = `art/flags/${id}.svg`; box.replaceChildren(img);
  };
  const show = () => { const id = pick.value; flag(id); form.querySelector('.call-place b').textContent = '+' + CODES[id]; };
  { /* a first guess from the visitor's clock, then language; never sent anywhere */
    const zone = { 'Asia/Kolkata': 'in', 'Asia/Calcutta': 'in', 'Europe/London': 'gb', 'Asia/Dubai': 'ae', 'Europe/Berlin': 'de', 'Europe/Paris': 'fr', 'Asia/Tokyo': 'jp', 'Asia/Singapore': 'sg', 'Europe/Madrid': 'es', 'Asia/Qatar': 'qa', 'Asia/Kuala_Lumpur': 'my', 'Europe/Istanbul': 'tr', 'Asia/Kuwait': 'kw', 'Asia/Jakarta': 'id', 'Asia/Muscat': 'om', 'Asia/Manila': 'ph', 'Asia/Bahrain': 'bh' }[Intl.DateTimeFormat().resolvedOptions().timeZone];
    const tongue = ((navigator.language || '').split('-').pop() || '').toLowerCase(); pick.value = zone || (CODES[tongue] && navigator.language.includes('-') ? tongue : 'in'); show();
  }

  /* What was typed, as one international number: { full } or { error }. A number typed or pasted with + or 00 brings its own country along */
  function read() {
    const typed = phone.value.trim(); let digits = typed.replace(/\D/g, ''), id = pick.value;
    if (!digits) return { error: 'Enter your phone number first.' };
    if (/[^\d\s()+./-]/.test(typed)) return { error: 'Use digits only, for example 98765 43210.' };
    if (/^\s*(\+|00)/.test(typed)) {
      if (!typed.startsWith('+')) digits = digits.slice(2);
      const fits = Object.keys(CODES).filter((k) => digits.startsWith(CODES[k])), long = Math.max(0, ...fits.map((k) => CODES[k].length)), best = fits.filter((k) => CODES[k].length === long);
      if (!best.length) return { error: 'That country code does not exist. Choose your country from the list.' };
      id = best.includes(id) ? id : MAIN[CODES[best[0]]] || best[0]; digits = digits.slice(long);
    } else if (CODES[id].length === 4 && CODES[id][0] === '1') digits = digits.replace(new RegExp('^1?' + CODES[id].slice(1) + '(?=\\d{7}$)'), ''); /* Caribbean: the area code is part of the calling code */
    if (CODES[id] === '1') digits = digits.replace(/^1(?=\d{10}$)/, ''); else if (!KEEP0.includes(id)) digits = digits.replace(/^0/, '');
    const [least, most] = DIGITS[id] || [5, 15 - CODES[id].length], name = names.of(id.toUpperCase());
    if (digits.length < least) return { id, error: `That number is too short for ${name}.` };
    if (digits.length > most) return { id, error: `That number is too long for ${name}.` };
    if (/^(\d)\1+$/.test(digits) || (CODES[id] === '1' && /^[01]/.test(digits)) || (id === 'in' && /^[01]/.test(digits))) return { id, error: `That does not look like a phone number in ${name}. Please check it.` };
    return { id, digits, full: '+' + CODES[id] + digits };
  }

  const say = (text, wrong = false) => { status.textContent = text; form.classList.toggle('wrong', wrong); if (wrong) phone.setAttribute('aria-invalid', 'true'); else phone.removeAttribute('aria-invalid'); };
  let busy = false; const label = go.querySelector('span'), idle = label.textContent;
  const wait = (on) => { busy = on; go.setAttribute('aria-disabled', on); form.setAttribute('aria-busy', on); phone.readOnly = on; label.textContent = on ? 'Requesting your call' : idle; };
  pick.addEventListener('change', () => { show(); if (!busy) say(''); });
  phone.addEventListener('input', () => { if (form.classList.contains('wrong') || status.textContent) say(''); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return;
    const n = read(); if (n.id && n.id !== pick.value) { pick.value = n.id; show(); }
    if (n.error) { say(n.error, true); phone.focus(); return; }
    phone.value = n.digits; const url = page.dataset.endpoint;
    if (!url) { say(`${n.full} looks right, but calls from us are not open yet. Your number was not saved.`); return; }
    const body = new FormData(); body.set('phone', n.full); body.set('country', n.id.toUpperCase());
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000); wait(true); say('');
    try { const r = await fetch(url, { method: 'POST', body, signal: stop.signal }); if (!r.ok) throw 0; phone.value = ''; say(`Your request is in. We will call ${n.full}.`); }
    catch { say('The call could not be requested. Check your connection and try again.', true); }
    clearTimeout(late); wait(false);
  });

  /* ---------- Book a demo: the call card of a random agent (directory.js), or the address in data-demo. WhatsApp: a real link to the number in data-whatsapp ---------- */
  page.querySelectorAll('[data-link]').forEach((b) => {
    const kind = b.dataset.link, to = page.dataset[kind], href = to && (kind === 'whatsapp' ? `https://wa.me/${to.replace(/\D/g, '')}?text=${encodeURIComponent("Hi, I'd like to get in touch with BeanOrbit")}` : to);
    if (!href && kind === 'demo') { b.setAttribute('aria-haspopup', 'dialog'); b.addEventListener('click', () => window.NomiDirectory.openRandom()); return; }
    if (!href) { b.addEventListener('click', () => { if (!busy) say('The WhatsApp chat is not open yet.'); }); return; }
    const a = document.createElement('a'); a.className = b.className; a.href = href; a.innerHTML = b.innerHTML; if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } b.replaceWith(a);
  });

  /* A link brings the section to the middle of the screen. One taller than the screen gives up some of the empty space above its words, never the words */
  const centre = () => { const top = parseFloat(getComputedStyle(page.querySelector(".call-copy")).paddingTop); page.style.scrollMarginTop = Math.round(Math.max(24 - top, (innerHeight - page.offsetHeight) / 2)) + "px"; };
  new ResizeObserver(centre).observe(page); addEventListener("resize", centre);
  /* The glide there passes the held page 3 and can be cut short on the way: then it goes on, unless the visitor has taken over */
  let trip = 0; const leave = () => { clearInterval(trip); };
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(type, leave, { passive: true, capture: true });
  addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('a[href^="#"]')) return; leave(); if (!e.target.closest('a[href="#call"]')) return;
    let y = -1, n = 0; trip = setInterval(() => {
      const still = Math.abs(scrollY - y) < 1, off = page.getBoundingClientRect().top - parseFloat(page.style.scrollMarginTop || 0); y = scrollY;
      if (still && Math.abs(off) > 3) scrollTo({ top: y + off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      if (++n > 20) leave();
    }, 200);
  });

  /* ---------- The entrance ---------- */
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lines = page.querySelectorAll('.call-line > span'), rest = ['.call-text', '.call-form', '.call-status', '.call-more'];
  gsap.set(lines, { yPercent: 105 }); gsap.set(rest, { opacity: 0 }); gsap.set('.call-form', { y: 26 });
  const tl = gsap.timeline({ paused: true, onComplete: () => gsap.set([...lines, ...rest], { clearProps: 'transform,opacity' }) })
    .to(lines, { yPercent: 0, duration: 0.95, stagger: 0.14, ease: 'power4.out' }, 0)
    .to('.call-text', { opacity: 1, duration: 0.8, ease: 'power1.out' }, 0.35)
    .to('.call-form', { opacity: 1, y: 0, duration: 0.85, ease: 'power3.out' }, 0.5)
    .to(['.call-status', '.call-more'], { opacity: 1, duration: 0.7, ease: 'power1.out' }, 0.85);
  new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); tl.play(); }).observe(page.querySelector('h2'));
  form.addEventListener('focusin', () => tl.progress(1)); /* reached by keyboard before it was seen */
  window.NomiCall = { read, timeline: tl };
})();
