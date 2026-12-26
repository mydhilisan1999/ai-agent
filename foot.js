/* The cat that looks over the edge of the foot, in big pixels, follows the cursor with its eyes.
   art/peek.webp has no pupils: they are painted over it (art/pupils.webp), each inside its own eye, and all of it becomes a picture of only 60 x 39 pixels. Until that is ready, or if it cannot be made, the plain picture shows (foot.css).
   On a touch screen it looks at the finger, and straight ahead again a little later. */
(() => {
  const cat = document.querySelector('.foot-cat'), img = cat && cat.querySelector('img'); if (!cat) return;
  const W = 900, H = 585, TOP = 9, CELL = 15, COLS = W / CELL, ROWS = H / CELL; /* CELL: how many pixels of the 900 x 576 px picture become one. */
  const REACH = [17, 13]; /* how far a pupil goes, in pixels of the picture */
  const eyes = [{ x: 259, y: 334, w: 114, h: 108, px: 10, pw: 100 }, { x: 526, y: 334, w: 112, h: 108, px: 4, pw: 100 }].map((e) => ({ ...e, y: e.y + TOP, dx: 0, dy: 0 }));
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const big = make(W, H), b = big.getContext('2d', { willReadFrequently: true }), small = make(COLS, ROWS), s = small.getContext('2d'); let pupils, ready = false;

  /* Cells x0…x1, y0…y1 of the small picture: each is the average of what it covers, a little stronger in contrast, and either there or not */
  function shrink(x0, y0, x1, y1) {
    const w = (x1 - x0) * CELL, d = b.getImageData(x0 * CELL, y0 * CELL, w, (y1 - y0) * CELL).data, out = s.createImageData(x1 - x0, y1 - y0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const c = [0, 0, 0]; let a = 0;
      for (let j = 0; j < CELL; j++) for (let i = 0, k = (((y - y0) * CELL + j) * w + (x - x0) * CELL) * 4; i < CELL; i++, k += 4) { const o = d[k + 3]; a += o; c[0] += d[k] * o; c[1] += d[k + 1] * o; c[2] += d[k + 2] * o; }
      const k = ((y - y0) * (x1 - x0) + x - x0) * 4; for (let i = 0; i < 3; i++) out.data[k + i] = (c[i] / (a || 1) - 200) * 1.12 + 202; out.data[k + 3] = a > 127 * CELL * CELL ? 255 : 0;
    }
    return out;
  }
  function paint(e) { /* one eye: the white again, then the pupil where it looks */
    const x0 = Math.floor(e.x / CELL), y0 = Math.floor(e.y / CELL), x1 = Math.ceil((e.x + e.w) / CELL), y1 = Math.ceil((e.y + e.h) / CELL), i = eyes.indexOf(e);
    b.clearRect(e.x, e.y, e.w, e.h); b.drawImage(img, e.x, e.y - TOP, e.w, e.h, e.x, e.y, e.w, e.h);
    b.save(); b.beginPath(); b.ellipse(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, e.h / 2, 0, 0, 7); b.clip(); b.drawImage(pupils, i * 100, 0, 100, 100, e.x + e.px + e.dx, e.y + 2 + e.dy, e.pw, 100); b.restore();
    if (ready) s.putImageData(shrink(x0, y0, x1, y1), x0, y0);
  }
  async function start() {
    pupils = new Image(); pupils.src = 'art/pupils.webp'; await Promise.all([img.decode(), pupils.decode()]);
    b.drawImage(img, 0, TOP); eyes.forEach(paint); s.putImageData(shrink(0, 0, COLS, ROWS), 0, 0); ready = true; cat.replaceChildren(small);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) follow();
  }

  function follow() {
    let at = null, seen = false, running = false, last = 0, timer;
    function frame(now) {
      const t = 1 - Math.exp(-Math.min(50, now - last) / 70), r = cat.getBoundingClientRect(), k = r.width / W; last = now; let busy = false;
      for (const e of eyes) {
        let x = 0, y = 0;
        if (at) { const dx = at[0] - r.left - (e.x + e.w / 2) * k, dy = at[1] - r.top - (e.y + e.h / 2) * k, far = Math.hypot(dx, dy) + r.width * 0.35; x = dx / far * REACH[0]; y = dy / far * REACH[1]; }
        e.dx += (x - e.dx) * t; e.dy += (y - e.dy) * t; if (Math.abs(x - e.dx) + Math.abs(y - e.dy) > 0.1) busy = true; paint(e);
      }
      running = busy && seen; if (running) requestAnimationFrame(frame);
    }
    const wake = () => { if (seen && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    const look = (e) => { clearTimeout(timer); at = [e.clientX, e.clientY]; wake(); if (e.pointerType === 'touch') timer = setTimeout(ahead, 1600); };
    const ahead = () => { at = null; wake(); };
    addEventListener('pointermove', look, { passive: true }); addEventListener('pointerdown', look, { passive: true });
    document.documentElement.addEventListener('pointerleave', ahead); addEventListener('blur', ahead);
    addEventListener('scroll', () => at && wake(), { passive: true });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(cat);
  }
  const go = () => start().catch(() => {}); if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
})();
