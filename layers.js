/* Layered scrolling: every page is a stack of layers, and each layer answers the scroll at its own speed.
   Words are nearest: they arrive last, rise quickly and fade. The kitten and its cloud come next. The lines on the wall are furthest away and hardly move.
   Page 1 is held in place while that happens (layers.css). GSAP ScrollTrigger scrubs one timeline per page, so scrolling back plays everything backwards.
   The astronaut cat is not touched here: astronaut.js alone moves it. */
(() => {
  const { gsap, ScrollTrigger } = window, $ = (s) => document.querySelector(s);
  /* wall is pixels, read by the scenes when they draw: how far the lines are from their own place */
  const deep = window.NomiLayers = { home: { wall: 0 }, agents: { wall: 0 }, call: { wall: 0 } };
  if (!gsap || !ScrollTrigger || matchMedia('(prefers-reduced-motion: reduce)').matches || !CSS.supports('overflow', 'clip')) return; /* plain pages */
  const root = document.documentElement; root.classList.add('layered'); gsap.registerPlugin(ScrollTrigger);
  /* ScrollTrigger measures wrongly on a page that always scrolls smoothly (layers.css turns that off), so only a click on a link within the page glides */
  addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('a[href^="#"]')) return; root.style.scrollBehavior = 'smooth'; setTimeout(() => { root.style.scrollBehavior = ''; }, 60); });
  const hero = $('.hero'), first = $('.hero-hold'), agents = $('.fall-hold');
  { const v = document.createElement('div'); v.className = 'veil'; $('.call').querySelector('canvas, img').after(v); }

  function build() {
    const H = innerHeight, small = innerWidth <= 820, far = H * (small ? 0.5 : 1); /* phones and tablets: half the distances */
    hero.style.setProperty('--pin', Math.min(0, H - hero.offsetHeight) + 'px');
    /* One timeline per page, measured in pixels of scroll. put(what, from, to, start, end): the values move while the scroll goes from start to end, and wait at `from` until then. then(): onwards from wherever they are */
    const page = (trigger, start, end) => {
      const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger, start, end, scrub: 0.5 } });
      return { tl, put(what, from, to, a, b, ease = 'none') { tl.fromTo(what, from, { ...to, duration: Math.max(1, b - a), ease, immediateRender: true }, a); return this; }, then(what, to, a, b, ease = 'none') { tl.to(what, { ...to, duration: Math.max(1, b - a), ease }, a); return this; } };
    };

    { /* 1. Held for a moment: the words begin to lift away one after the other while Nomi stays. Then the page itself goes, its wall more slowly */
      const all = first.offsetHeight, rest = Math.max(0, hero.offsetHeight - H), hold = all - hero.offsetHeight, go = rest + hold, span = Math.max(hold, H * 0.55), p = page(first, 'top top', 'bottom top');
      ['.hero h1', '.hero .lede', '.hero .actions', '.hero .facts'].forEach((s, i) => { const a = rest + span * (0.04 + i * 0.07); p.put(s, { y: 0 }, { y: -far * (0.46 - i * 0.05) }, a, a + span * 0.78, 'power1.in').put(s, { autoAlpha: 1 }, { autoAlpha: 0 }, a + span * 0.22, a + span * 0.7); });
      p.put(deep.home, { wall: 0 }, { wall: -far * 0.1 }, rest, go).tl.to(deep.home, { wall: far * 0.2, duration: all - go }, go);
    }
    { /* 2. The words come up into place around the spheres, stay, and leave ahead of the page. Spheres, buttons and cat keep their own places */
      const h = $('.directory').offsetHeight, hold = agents.offsetHeight - h, at = H, free = H + hold, low = free + Math.max(0, h - H), p = page(agents, 'top bottom', 'bottom top');
      p.put('.dir-head', { y: far * 0.3 }, { y: 0 }, at - H * 0.8, at, 'power2.out').put('.dir-head', { opacity: 0 }, { opacity: 1 }, at - H * 0.62, at - H * 0.12)
        .put('.dir-card', { y: far * 0.34 }, { y: 0 }, at - H * 0.62, at, 'power2.out').put('.dir-card', { opacity: 0 }, { opacity: 1 }, at - H * 0.42, at - H * 0.04)
        .put('.dir-range', { y: far * 0.16, opacity: 0 }, { y: 0, opacity: 1 }, at - H * 0.55, at, 'power2.out')
        .put(deep.agents, { wall: -far * 0.3 }, { wall: 0 }, 0, at).then(deep.agents, { wall: -far * 0.12 }, at, free).tl.to(deep.agents, { wall: far * 0.2, duration: h }, free);
      const leave = (s, y, a, b) => p.tl.to(s, { y: -far * y, duration: b - a, ease: 'power1.in' }, a).to(s, { opacity: 0, duration: (b - a) * 0.6 }, a + (b - a) * 0.3);
      leave('.dir-head', 0.24, free - H * 0.1, free + H * 0.5); leave('.dir-range', 0.12, free - H * 0.06, free + H * 0.4); leave('.dir-card', 0.12, low + H * 0.12, low + H * 0.72); /* low: on a short screen the panel is only reached by scrolling on */
    }
    /* 3. Has its own entrance (world.js) and simply scrolls */
    { /* 4. The black of page 3 melts away over the light page of the call, which has its own entrance (call.js); its lines slide in with the scroll like on the other pages */
      page('.call', 'top bottom', 'clamp(top top)').put('.call > .veil', { scaleY: 1 }, { scaleY: 0 }, H * 0.1, H * 0.92, 'power1.inOut').put(deep.call, { wall: -far * 0.34 }, { wall: 0 }, 0, H);
    }
  }

  /* Built for one screen size. Another size: take everything back and build again. (The address bar of a phone coming and going is not another size) */
  let size = [innerWidth, innerHeight], later, ctx = gsap.context(build);
  const settle = () => { for (const t of ScrollTrigger.getAll()) if (t.animation && t.vars.id !== 'fall') { t.animation.progress(t.progress); const go = t.getTween && t.getTween(); if (go) go.progress(1); } };
  addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => {
    if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < (innerWidth <= 820 ? 120 : 1)) return; size = [innerWidth, innerHeight];
    ctx.revert(); for (const o of Object.values(deep)) for (const k in o) o[k] = 0; ctx = gsap.context(build); ScrollTrigger.refresh(); settle();
  }, 160); });
  addEventListener('load', () => { ScrollTrigger.refresh(); settle(); });
  window.NomiLayers.settle = settle;
})();
