/* The form in the popup of an agent: the request for a live demo call. Fields, choices, checks, messages and flow follow BeanOrbit's own form ("Talk to Priya" on its landing page):
   now, or a day and a quarter of an hour from 15 minutes ahead, chosen from a calendar and a list, in the visitor's own time; every field explains what is wrong with it; then a confirmation.
   Nothing here pretends: without an address in data-endpoint (index.html) the visitor is told that calls are not open yet, and nothing is sent. */
(() => {
  const box = document.querySelector('.dir-pop'), form = document.querySelector('#demo'); if (!form) return;
  const $ = (s) => box.querySelector(s), f = Object.fromEntries(['name', 'phone', 'country', 'email', 'company', 'scenario', 'lang', 'consent'].map((k) => [k, $('#demo-' + k)]));
  const later = $('.demo-later'), now = $('.demo-now'), go = form.querySelector('.demo-go'), goText = go.querySelector('span'), goIcon = go.querySelector('svg'), alert = $('.demo-alert'), done = $('.demo-done');
  const SLOT = 15, LEAD = 15 * 60e3, FAILED = "We couldn't schedule your call right now. Please try again in a moment.", UNREACHED = "We couldn't reach our scheduling service. Please try again in a moment.";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '', short = (new Intl.DateTimeFormat('en-IN', { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName') || {}).value;
  const HOME = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Muscat': 'OM', 'Asia/Kuwait': 'KW', 'Asia/Bahrain': 'BH', 'Europe/London': 'GB', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Europe/Berlin': 'DE', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU' };
  let agent = 'Nomi', sending = false, booked = false;

  /* ---------- Days and times that can be booked ---------- */
  const two = (n) => String(n).padStart(2, '0'), iso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const long = (d) => d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function slots(day) {
    const soon = new Date(Date.now() + LEAD), from = iso(soon) === day ? soon.getHours() * 60 + soon.getMinutes() : day < iso(soon) ? Infinity : 0, out = [];
    for (let m = 0; m < 1440; m += SLOT) if (m >= from) { const t = new Date(); t.setHours(Math.floor(m / 60), m % 60, 0, 0); out.push([t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), `${two(Math.floor(m / 60))}:${two(m % 60)}`]); }
    return out;
  }
  /* The calendar: one month, the next 14 days in it can be chosen; and beside it the times of the chosen day. pick: what is chosen, as 2026-12-27 and 10:00 */
  const pick = { day: "", time: "" }, grid = $(".cal-days"), list = $(".clock-list"), FIRST = (() => { try { const l = new Intl.Locale(navigator.language), w = l.getWeekInfo ? l.getWeekInfo() : l.weekInfo; return w.firstDay % 7; } catch { return 0; } })();
  let month = null, open = []; /* month: the first of the month on show; open: the days that still have a time */
  const date = (s) => new Date(s + "T00:00"), full = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  $(".cal-week").innerHTML = Array.from({ length: 7 }, (_, i) => `<span>${new Date(2023, 0, 1 + FIRST + i).toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span>`).join("");
  function fillDays() {
    const d = new Date(); d.setHours(0, 0, 0, 0); open = []; for (let i = 0; i < 14; i++, d.setDate(d.getDate() + 1)) if (slots(iso(d)).length) open.push(iso(d));
    if (!open.includes(pick.day)) pick.day = open[0]; month = date(pick.day); month.setDate(1); showMonth(); fillTimes();
  }
  function showMonth() {
    const y = month.getFullYear(), m = month.getMonth(), lead = (month.getDay() - FIRST + 7) % 7, days = new Date(y, m + 1, 0).getDate(), today = iso(new Date());
    $(".cal-month").textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    grid.innerHTML = Array.from({ length: days }, (_, i) => { const d = new Date(y, m, i + 1), s = iso(d); return `<button type="button" data-day="${s}" aria-label="${d.toLocaleDateString(undefined, full)}" aria-pressed="${s === pick.day}"${s === today ? " aria-current=\"date\"" : ""}${open.includes(s) ? "" : " disabled"}${i ? "" : ` style="grid-column:${lead + 1}"`}>${i + 1}</button>`; }).join("");
    const key = `${y}-${two(m + 1)}`; $("[data-step=\"-1\"]").disabled = open[0].slice(0, 7) >= key; $("[data-step=\"1\"]").disabled = open[open.length - 1].slice(0, 7) <= key; roam(grid);
  }
  function fillTimes() { /* the time chosen before, or 10:00, or the first one after that */
    const all = slots(pick.day); if (!all.some((o) => o[1] === pick.time)) pick.time = ((all.find((o) => o[1] >= "10:00") || all[0]) || [])[1] || "";
    list.innerHTML = all.map(([t, v]) => `<button type="button" data-time="${v}" aria-pressed="${v === pick.time}">${t}</button>`).join(""); roam(list); reveal();
  }
  const reveal = () => { const b = list.querySelector("[aria-pressed=true]"); if (b) list.scrollTop = b.offsetTop - (list.clientHeight - b.offsetHeight) / 2; };
  const roam = (el) => { const all = [...el.querySelectorAll("button:not(:disabled)")], at = all.find((b) => b.getAttribute("aria-pressed") === "true") || all[0]; all.forEach((b) => { b.tabIndex = b === at ? 0 : -1; }); }; /* one stop for the Tab key, the arrow keys do the rest */
  const press = (el, b) => { el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); roam(el); };
  function step(by) { month.setMonth(month.getMonth() + by); showMonth(); }
  later.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; if (b.dataset.step) { step(+b.dataset.step); return; }
    if (b.dataset.day) { pick.day = b.dataset.day; press(grid, b); fillTimes(); } else { pick.time = b.dataset.time; press(list, b); } wrong("day", ""); say(""); label();
  });
  later.addEventListener("keydown", (e) => {
    const b = e.target, day = b.dataset.day, across = day ? 7 : getComputedStyle(list).gridTemplateColumns.split(" ").length, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }[e.key]; if (!by || !(day || b.dataset.time)) return; e.preventDefault();
    if (day) { const d = date(day); d.setDate(d.getDate() + by); const to = iso(d); if (!open.includes(to)) return; if (to.slice(0, 7) !== day.slice(0, 7)) step(by < 0 ? -1 : 1); grid.querySelector(`[data-day="${to}"]`).focus(); }
    else { const all = [...list.children], to = all[all.indexOf(b) + by]; if (to) to.focus(); }
  });

  /* ---------- What was entered ---------- */
  const mode = () => form.elements.mode.value, digits = () => f.phone.value.replace(/\D/g, '').replace(/^0+/, ''), dial = () => f.country.selectedOptions[0].dataset.dial;
  const start = () => (mode() === 'later' && pick.day && pick.time ? new Date(`${pick.day}T${pick.time}`) : null), tooSoon = (d) => !!d && d < Date.now() + LEAD - 60e3;
  function wrong(key, text) {
    const el = $(`#demo-${key}-error`); el.textContent = text; el.hidden = !text;
    for (const i of key === 'day' ? later.querySelectorAll('[role=group]') : [f[key]]) if (text) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', el.id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
  }
  const say = (text) => { alert.textContent = text; alert.hidden = !text; };
  function label() { /* the button says what will happen */
    const at = start(); goIcon.style.display = mode() === 'now' && !sending ? '' : 'none';
    goText.textContent = sending ? 'Booking…' : mode() === 'now' ? 'Call me now' : at && !tooSoon(at) ? `Book for ${long(at)}` : 'Book my call';
  }
  function when() { now.hidden = mode() !== 'now'; later.hidden = mode() !== 'later'; if (mode() === 'later') fillDays(); wrong('day', ''); label(); }
  function wait(on) { sending = on; form.querySelector('fieldset').disabled = go.disabled = on; form.setAttribute('aria-busy', on); label(); }

  form.addEventListener('input', (e) => {
    say(''); const key = Object.keys(f).find((k) => f[k] === e.target); if ($(`#demo-${key}-error`)) wrong(key, '');
    if (key === 'phone') { /* a pasted international number brings its own country along */
      const v = f.phone.value.trim(); if (!/^(\+|00)/.test(v)) return; const all = v.replace(/^00/, '+').replace(/[^\d+]/g, '');
      const hit = [...f.country.options].sort((a, b) => b.dataset.dial.length - a.dataset.dial.length).find((o) => all.startsWith(o.dataset.dial)); if (!hit) return;
      let rest = v.replace(/^(\+|00)/, ''); for (let n = hit.dataset.dial.length - 1; n && rest; rest = rest.slice(1)) if (/\d/.test(rest[0])) n--;
      f.country.value = hit.value; f.phone.value = rest.trim();
    }
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'mode') when(); label(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (sending) return; const at = start(), n = digits().length, mail = f.email.value.trim();
    const found = { name: f.name.value.trim() ? '' : 'Please enter your name.', phone: n < 6 || n > 14 ? 'Please enter a valid phone number.' : '', email: mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? "That email doesn't look right." : '',
      day: mode() === 'later' && !at ? 'Please pick a day and time.' : tooSoon(at) ? `Please pick a time at least ${SLOT} minutes from now.` : '', consent: f.consent.checked ? '' : 'Please agree so we can call you.' };
    for (const k in found) wrong(k, found[k]); say(''); const first = Object.keys(found).find((k) => found[k]); if (first) { (first === 'day' ? grid.querySelector('[tabindex="0"]') || list.firstElementChild : f[first]).focus(); return; }
    const url = form.dataset.endpoint; if (!url) { say('Everything looks right, but demo calls are not open yet. Your details were not sent or saved.'); alert.scrollIntoView({ block: 'nearest' }); return; }
    const from = at || new Date(), stop = new AbortController(), slow = setTimeout(() => stop.abort(), 25e3); let error = '';
    const body = JSON.stringify({ mode: mode(), startsAt: from.toISOString(), timezone: zone, name: f.name.value.trim(), phone: dial() + digits(), email: mail, company: f.company.value.trim(), scenario: f.scenario.value, language: f.lang.value, consent: true, agent });
    wait(true);
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: stop.signal }), d = await r.json().catch(() => null); if (!r.ok || !d || !d.ok) error = (d && d.message) || FAILED; } catch { error = UNREACHED; }
    clearTimeout(slow); wait(false); if (error) say(error); else finish(from);
  });

  /* ---------- The confirmation ---------- */
  function finish(at) {
    const late = mode() === 'later', num = document.createElement('strong'); num.textContent = `${dial()} ${digits()}`; booked = true;
    done.querySelector('h4').textContent = late ? "You're booked" : "We're calling you shortly"; $('.demo-at').textContent = late ? long(at) : 'Within the next few minutes';
    $('.demo-text').replaceChildren(`${agent} from BeanOrbit will call `, num, ` in ${f.lang.value} about ${f.scenario.selectedOptions[0].text.toLowerCase()}. Keep your phone close.`);
    const cal = $('.demo-cal'), utc = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''); cal.hidden = !late;
    cal.href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Live call with BeanOrbit', dates: `${utc(at)}/${utc(+at + 30 * 60e3)}`, details: 'BeanOrbit will call you to show the AI Business Suite live.' });
    form.hidden = true; done.hidden = false; box.scrollTop = 0; done.querySelector('h4').focus({ preventScroll: true });
  }
  $('.demo-close').addEventListener('click', () => box.close());

  /* Called when a popup has opened. What was typed stays while the visitor looks at other agents; after a booking the form starts afresh */
  const home = HOME[zone] || (zone.startsWith('America/') ? 'US' : 'IN'); f.country.value = home; $('.demo-zone').textContent = 'Your local time' + (short ? ` (${short})` : '');
  window.NomiDemo = { open(name) {
    agent = name; if (booked) { booked = false; form.reset(); pick.day = pick.time = ''; f.country.value = home; } form.hidden = false; done.hidden = true;
    $('.demo-lede').textContent = `${agent} will call you and show BeanOrbit working on your use case. About 30 minutes, free.`;
    for (const k of ['name', 'phone', 'email', 'consent']) wrong(k, ''); say(''); when(); if (matchMedia('(hover: hover) and (pointer: fine)').matches) f.name.focus({ preventScroll: true }); /* not on phones: the keyboard would cover the card */
  } };
})();
