/* The scanline background shared by every page. One line function, many compositions.
   A composition says how dense the lines are at each point (m, 0 to 1) and how the rows bend; the function here does the rest:
   dense areas become long solid lines, thin areas break into short dashes, a few groups of rows drift, dashes slowly
   change length, and now and then one small band slips sideways. Used by nomi3d.js (first page),
   kitten.js (Daily Rhythm and Adopt) and, drawn with a 2D canvas, for small areas. */
(function () {
  'use strict';
  /* x: along the line, y: across it, both in CSS pixels. g: how squeezed the rows are (1 = not at all). P: row height. d: screen pixels per CSS pixel */
  const glsl = `
  float scanHash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float scanLine(float x,float y,float g,float P,float m,float t,float d){
    if(m<.02) return 0.;
    float row=floor(y/P), r=scanHash(vec2(row,3.)), k=scanHash(vec2(floor(row/4.),9.));
    float v=k>.5?(k-.42)*26.*(r>.5?1.:-.6):0.;
    float slot=floor(t/3.7), slip=step(.93,scanHash(vec2(floor(row/3.),slot)))*step(fract(t/3.7),.08);
    float L=P*mix(5.,17.,scanHash(vec2(row,5.))), s=(x+t*v+r*997.)/L+slip*.35, h=scanHash(vec2(floor(s),row+1.));
    float f=m*1.7-h*.68+.1*sin(t*(.25+r*.5)+h*6.28), on=f>=1.?1.:clamp((f-fract(s))*L*d+.5,0.,1.);
    float w=mix(1.,1.8,r*r); return on*clamp((w*.5-abs(y-(row+.5)*P)/max(g,.35))*d+.5,0.,1.); }
  `;
  const hash = (x, y) => { const f = (v) => v - Math.floor(v); let a = f(x * 123.34), b = f(y * 345.45); const k = a * (a + 34.345) + b * (b + 34.345); a += k; b += k; return f(a * b); };

  /* The same lines on a 2D canvas, for small quiet areas. mask(x, y) from 0 to 1 in canvas fractions, bend(x, y, t) in pixels */
  function paint(canvas, { P = 9, mask, bend, ink = 'rgba(8,8,8,.5)' }, t) {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const c = canvas.getContext('2d'), step = 6; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.strokeStyle = ink;
    for (let row = 0; row < h / P; row++) {
      const r = hash(row, 3), k = hash(Math.floor(row / 4), 9), v = k > 0.5 ? (k - 0.42) * 26 * (r > 0.5 ? 1 : -0.6) : 0, L = P * (5 + 12 * hash(row, 5)), y = (row + 0.5) * P; let pen = false; c.lineWidth = 1 + 0.6 * r * r; c.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const m = mask(x / w, y / h), s = (x + t * v + r * 997) / L, q = hash(Math.floor(s), row + 1), on = m > 0.02 && m * 1.7 - q * 0.68 + 0.1 * Math.sin(t * (0.25 + r * 0.5) + q * 6.28) > s - Math.floor(s), Y = y + bend(x, y, t);
        if (on) pen ? c.lineTo(x, Y) : c.moveTo(x, Y); pen = on;
      }
      c.stroke();
    }
  }
  window.NomiScan = { glsl, paint };
})();
