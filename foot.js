/* The cat that looks over the edge of the foot follows the cursor with its eyes. art/peek.webp has no pupils: they lie on top (art/pupils.webp), each inside its own eye (foot.css).
   On a touch screen it looks at the finger, and straight ahead again a little later. */
(() => {
  const cat = document.querySelector('.foot-cat'); if (!cat || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const eyes = [...cat.querySelectorAll('.foot-eye')].map((el) => ({ el, pupil: el.firstElementChild, x: 0, y: 0 })), REACH = [17 / 900, 13 / 900]; /* how far a pupil goes, as a part of the width of the cat */
  let at = null, seen = false, running = false, last = 0, timer;
  function frame(now) {
    const t = 1 - Math.exp(-Math.min(50, now - last) / 70), w = cat.offsetWidth; last = now; let busy = false;
    for (const e of eyes) {
      let x = 0, y = 0;
      if (at) { const r = e.el.getBoundingClientRect(), dx = at[0] - r.left - r.width / 2, dy = at[1] - r.top - r.height / 2, far = Math.hypot(dx, dy), k = 1 / (far + w * 0.35); x = dx * k * REACH[0] * w; y = dy * k * REACH[1] * w; }
      e.x += (x - e.x) * t; e.y += (y - e.y) * t; if (Math.abs(x - e.x) + Math.abs(y - e.y) > 0.02) busy = true;
      e.pupil.style.transform = `translate(${e.x.toFixed(2)}px, ${e.y.toFixed(2)}px)`;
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
})();
