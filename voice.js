/* The sound bar of page 2: one player for whichever agent is at the front (directory.js calls show()).
   The bars are the loudness of that agent's own recording from beginning to end, read from the file itself (or written down next to it in directory.js), so every voice has its own shape.
   An agent without a recording gets a faint resting shape, and the button says that the voice is still to come. */
window.NomiVoice = (el, used) => { /* used(): someone has pressed the button or the bar */
  const BARS = 64, $ = (s) => el.querySelector(s), button = $('.voice-play'), wave = $('.voice-bars'), seek = $('.voice-seek'), time = $('.voice-time'), note = $('.voice-note');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, sound = new Audio(), known = new Map(); /* known: shapes that were read before, by file */
  wave.innerHTML = '<i></i>'.repeat(BARS); const bars = [...wave.children];
  let who = null, shape = [], raf = 0, wait = 0, hush = 0, jumps = 0;
  const clock = (s) => (isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
  const length = () => (isFinite(sound.duration) && who && who.voice ? sound.duration : (known.get(who && who.voice) || {}).length || (who && who.secs) || 0);

  /* The resting shape: made from the name, so it is always the same for one agent */
  function resting(name) {
    let n = 7; for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    return bars.map((_, i) => { n = (n * 1103515245 + 12345) >>> 0; const word = 0.5 + 0.5 * Math.sin(i * 0.52 + (n % 7) * 0.05 + name.length) * Math.sin(i * 0.19 + name.charCodeAt(0)); return 0.12 + 0.6 * word * (0.45 + 0.55 * (n >>> 16 & 255) / 255); });
  }
  /* The real shape: how loud each of the BARS pieces of the recording is */
  async function read(file) {
    if (known.has(file)) return known.get(file);
    const r = await fetch(file); if (!r.ok) throw new Error(`${file}: ${r.status}`);
    const blob = await r.blob(), pcm = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await blob.arrayBuffer()), data = pcm.getChannelData(0), size = data.length / BARS, loud = [];
    for (let i = 0; i < BARS; i++) { let sum = 0, n = 0; for (let k = Math.floor(i * size), end = Math.floor((i + 1) * size); k < end; k += 4) { sum += data[k] * data[k]; n++; } loud.push(Math.sqrt(sum / Math.max(1, n))); }
    const top = Math.max(...loud, 1e-6), out = { bars: loud.map((v) => 0.07 + 0.93 * (v / top) ** 0.8), length: pcm.duration, url: URL.createObjectURL(blob) }; known.set(file, out); return out;
  }
  function paint() {
    const all = length(), now = all ? sound.currentTime : 0, k = all ? Math.min(1, now / all) : 0, at = k * BARS, live = !sound.paused && !calm;
    bars.forEach((b, i) => { const d = i + 0.5 - at; b.style.transform = `scaleY(${Math.min(1, shape[i] * (live ? 1 + 0.5 * Math.exp(-d * d / 5) : 1)).toFixed(3)})`; b.classList.toggle('on', all > 0 && i < at && k > 0); });
    if (document.activeElement !== seek || !sound.paused) seek.value = Math.round(k * 1000); seek.setAttribute('aria-valuetext', `${clock(now)} of ${clock(all)}`);
    time.textContent = `${clock(now)} / ${clock(all)}`;
  }
  const run = () => { raf = 0; paint(); if (!sound.paused) raf = requestAnimationFrame(run); };
  function face() { const on = !sound.paused; el.classList.toggle('playing', on); if (who) button.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${who.name}'s voice`); if (!raf) run(); }
  function say(text) { clearTimeout(hush); note.textContent = text; el.classList.toggle('noted', !!text); if (text) hush = setTimeout(() => say(''), 2600); }
  for (const k of ['play', 'pause', 'loadedmetadata', 'seeked']) sound.addEventListener(k, face);
  sound.addEventListener('ended', () => { sound.currentTime = 0; face(); });

  button.addEventListener('click', () => {
    if (!who) return; used(); if (!who.voice) { say(`${who.name}'s voice is coming soon.`); return; }
    if (!sound.paused) { sound.pause(); return; } const now = who; say(''); if (!known.has(now.voice)) load(now);
    sound.play().catch((err) => { if (now === who && err.name !== 'AbortError') say('This voice could not be played.'); });
  });
  seek.addEventListener('input', () => { const all = length(); used(); if (all) jump(seek.value / 1000 * all); });

  /* To another point: needs the whole recording at hand, because not every server can send one from the middle */
  async function jump(to) {
    const a = who, mine = ++jumps; sound.currentTime = to; paint(); let got; try { got = await read(a.voice); } catch (err) { console.warn('voice', err); return; }
    if (a !== who || mine !== jumps) return; const on = !sound.paused; if (sound.src !== got.url) sound.src = got.url; sound.currentTime = to; if (on) sound.play().catch(() => {}); paint();
  }
  async function load(a) { try { const got = await read(a.voice); if (a === who) { shape = got.bars; if (sound.paused && !sound.currentTime) sound.src = got.url; paint(); } } catch (err) { console.warn('voice', err); } }
  return {
    get busy() { return !!(who && who.voice) && (!sound.paused || sound.currentTime > 0); }, /* playing, or stopped somewhere halfway */
    pause() { sound.pause(); },
    /* Another agent has come to the front. Its recording is only fetched once it has stayed there for a moment */
    show(a) {
      if (a === who) return; who = a; sound.pause(); sound.preload = a.shape ? 'none' : 'metadata'; clearTimeout(wait); say(''); el.classList.toggle('silent', !a.voice); seek.disabled = !a.voice;
      const got = known.get(a.voice); if (a.voice) sound.src = got ? got.url : a.voice; else { sound.removeAttribute('src'); sound.load(); } /* the copy that was read already: nothing is loaded twice, and jumping works on every server */
      shape = got ? got.bars : a.shape ? a.shape.match(/../g).map((v) => parseInt(v, 16) / 255) : resting(a.name); face(); paint(); if (a.voice && !got && !a.shape) wait = setTimeout(load, 500, a);
    },
  };
};
