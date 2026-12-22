/* Nomi in the air: a small pixel rig for every pose the sitting sprite cannot show.
   Shapes are drawn on a tiny canvas in key colours, then each pixel snaps to the artwork's greys,
   so the cat can turn, lean and reach at any angle and still look like the sprite.
   yaw 0 = facing the viewer, PI = back to the viewer. Units are artwork pixels. */
(function () {
  const W = 270, H = 280, OX = 135, OY = 160;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const INK = '#000', FUR = '#f00', SHADE = '#0f0', GREY = '#00f'; /* keys, replaced in snap() */
  const EDGE = 4.6;

  const ell = (x, y, rx, ry, a = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.abs(rx), Math.abs(ry), a, 0, 7); return { p, solid: true }; };
  const poly = (...pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return { p, solid: true }; };
  const limb = (w, x0, y0, cx, cy, x1, y1) => { const p = new Path2D(); p.moveTo(x0, y0); p.quadraticCurveTo(cx, cy, x1, y1); return { p, w }; };

  /* Parts in one group share a single outline */
  function group(parts, shade) {
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = INK;
    for (const s of parts) { g.lineWidth = (s.w || 0) + EDGE; g.stroke(s.p); if (s.solid) g.fill(s.p); }
    for (const s of parts) {
      if (s.solid) {
        if (!shade) { g.fillStyle = FUR; g.fill(s.p); continue; }
        g.save(); g.clip(s.p); g.fillStyle = SHADE; g.fill(s.p); g.translate(-6, -3); g.fillStyle = FUR; g.fill(s.p); g.restore();
      } else { g.lineWidth = s.w; g.strokeStyle = FUR; g.stroke(s.p); }
    }
  }
  const stroke = (c, w, ...pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const blob = (c, x, y, rx, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.abs(rx), ry, 0, 0, 7); g.fill(); };

  function snap() {
    const im = g.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) { d[i + 3] = 0; continue; }
      const r = d[i], gr = d[i + 1], b = d[i + 2], m = Math.max(r, gr, b);
      d[i] = d[i + 1] = d[i + 2] = m < 128 ? 18 : m === r ? 246 : m === gr ? 222 : 170; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }

  /* p: yaw, lean, s (0 tucked .. 1 stretched), arms [[x,y],[x,y]] left and right on screen, kick, tail (-1..1) */
  function draw(p) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.translate(OX, OY); g.rotate(p.lean);
    const f = Math.cos(p.yaw), k = Math.sin(p.yaw), af = Math.abs(f), s = p.s, back = f < 0;
    const chest = -10 - 9 * s, hip = 18 + 11 * s, head = -42 - 6 * s, hx = 5 * k;
    const spread = Math.max(af, 0.5);

    const arms = p.arms.map(([x, y], i) => {
      const sd = i ? 1 : -1, sx = sd * 21 * spread, sy = chest - 4;
      return [limb(17, sx, sy, sd * 12 + (sx + x) / 2, (sy + y) / 2 + 6, x, y), ell(x, y, 11, 10)];
    });
    const drawArm = (i) => {
      group(arms[i]); const [x, y] = p.arms[i], up = y < head ? -1 : 1;
      for (const t of [-3.5, 3.5]) stroke(INK, 2, [x + t, y + up * 5], [x + t, y + up * 10]);
    };

    const tb = -26 * k, tl = p.tail;
    const bend = tl * 40 - k * 34, tipX = tl * 62 - k * 38;
    const tail = [limb(15, tb, hip + 6, tb + tl * 8 - k * 20, hip + 21, bend, hip + 21), limb(15, bend, hip + 21, tipX + tl * 6, hip + 21, tipX, hip - 8)];

    const legs = [-1, 1].map((sd) => {
      const x = sd * 25 * spread, fy = hip + 20 + 13 * s + p.kick * sd * 5;
      return { sd, x, fy, parts: [ell(x, hip + 8, 14, 16), limb(16, x, hip + 10, x, (hip + fy) / 2 + 6, x + sd * 2, fy), ell(x + sd * 2, fy, 11, 8)] };
    });

    const HX = 51 - 5 * (1 - af), HY = 36, ears = [-1, 1].map((sd) => {
      const c = hx + sd * 33 * f - 8 * k * (1 - af), w = Math.max(17 * af, 11), tip = c + sd * Math.sign(f || 1) * 8 * af;
      return { c, w, tip, out: sd * Math.sign(f || 1), part: poly([c - w, head - 21], [c - w * 0.55 + (tip - c), head - 46], [tip, head - 51], [tip + w * 0.4, head - 46], [c + w, head - 19]) };
    });

    if (!back) group(tail);
    const armsBehind = back || p.arms[0][1] < head + 10;
    if (armsBehind) { drawArm(0); drawArm(1); }

    const cw = 26, hw = 41 - 6 * s;
const body = [ell(0, chest, cw, 25), poly([-cw, chest], [cw, chest], [hw, hip], [-hw, hip]), ell(0, hip, hw, 25), ...legs.flatMap((l) => l.parts)];
const skull = [...ears.map((e) => e.part), ell(hx, head, HX, HY)];
if (armsBehind) group([...body, ...skull], true);
else { group(body, true); drawArm(0); drawArm(1); group(skull, true); }

    /* Whiskers show past the cheeks from either side */
    if (af > 0.4) for (const sd of [-1, 1]) for (const dy of [2, 10]) stroke(INK, 2.2, [hx + sd * (HX - 4), head + dy + 1], [hx + sd * (HX + 10), head + dy - 1 + (dy > 5 ? 3 : 0)]);

    if (back) {
      /* Back of the head, nape, spine, haunches and the soles of the hind paws */
      for (const e of ears) { g.save(); g.clip(e.part.p); g.fillStyle = SHADE; g.fillRect(e.out > 0 ? e.tip - 1 : e.c - e.w, head - 60, e.out > 0 ? 40 : e.tip - e.c + e.w + 1, 60); g.restore(); }
      stroke(SHADE, 3, [hx - 8, head - 30], [hx - 7, head - 20]); stroke(SHADE, 3, [hx + 1, head - 31], [hx + 1, head - 17]); stroke(SHADE, 3, [hx + 10, head - 30], [hx + 9, head - 20]);
      const n = head + HY;
      g.save(); g.beginPath(); g.rect(-80, n - 9, 160, 30); g.clip(); g.strokeStyle = INK; g.lineWidth = 2.4;
      for (const [a, b] of [[0.62, 1.05], [2.09, 2.52]]) { g.beginPath(); g.ellipse(hx, head, HX, HY, 0, a, b); g.stroke(); } g.restore();
      stroke(INK, 2.2, [hx - 5, n - 3], [hx - 1, n + 3], [hx + 3, n - 3], [hx + 7, n + 2]);
      stroke(SHADE, 4, [0, n + 9], [0, hip + 2]);
      for (const l of legs) {
        g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.ellipse(l.x, hip + 9, 14, 17, 0, l.sd > 0 ? 2.2 : -1.2, l.sd > 0 ? 4.3 : 0.94); g.stroke();
        if (s > 0.45) { blob(GREY, l.x + l.sd * 2, l.fy + 2, 4.5, 3); for (const t of [-6, 0, 6]) blob(GREY, l.x + l.sd * 2 + t, l.fy - 4, 1.8, 1.8); }
      }
    } else {
      const face = (a, dy, fn) => { const c = Math.cos(a + p.yaw); if (c > 0.12) fn(hx + 48 * Math.sin(a + p.yaw), head + dy, c); };
      for (const e of ears) blobEar(e, head, af);
      for (const a of [-0.62, 0.36]) face(a, 5, (x, y, c) => { blob(INK, x, y, 9 * Math.max(c, 0.45), 9.5); blob(FUR, x - 2.5, y - 4, 2.4, 2.4); });
      face(-0.12, 15, (x, y) => { blob(INK, x, y, 3, 2.2); stroke(INK, 2, [x - 6, y + 4], [x - 3, y + 6], [x, y + 3], [x + 3, y + 6], [x + 6, y + 4]); });
    }
    if (back) group(tail);
    snap();
    return cv;
  }
  function blobEar(e, head, af) {
    if (af < 0.35) return;
    g.fillStyle = GREY; g.fill(poly([e.c - e.w * 0.5, head - 26], [e.tip, head - 42], [e.c + e.w * 0.6, head - 25]).p);
  }

  /* One claw mark: a stepped slash, thin at both ends. k is how much of it exists yet. */
  function claw(ctx, x, y, len, k) {
    ctx.fillStyle = '#121212';
    for (let i = 0; i < Math.round(len * k); i += 2) {
      const t = i / len, w = t < 0.08 || t > 0.92 ? 2 : t < 0.22 || t > 0.72 ? 3 : 5;
      ctx.fillRect(Math.round(x - t * 7 - w / 2), Math.round(y + i), w, 2);
    }
  }

  window.NomiLeap = { draw, claw, OX, OY };
})();
