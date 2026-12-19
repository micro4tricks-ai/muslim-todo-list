// ---------- «يومي»: the phone's home screen, the day on a line ----------
// The next prayer and the time left to it, then the five prayers in order. Under the prayer whose
// time it is now sit the things that belong to it: the adhkar, today's Quran portion and the tasks.
// The clock and the focus timer have a screen of their own («الساعة والتركيز», js/views.js). Wide
// screens keep the clock beside the tasks and show none of this (CSS).
// Nothing is stored here: each thing is read from, and saved by, the file it belongs to.
(() => {
  'use strict';
  const { T, I, el, button, go } = window.noonUI;
  const PRAYERS = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  const STATES = [['jamaah', 'جماعة'], ['ontime', 'في وقتها'], ['late', 'متأخرة'], ['missed', 'فاتتني']];
  const PHONE = matchMedia('(max-width: 860px)');
  const head = document.querySelector('.todo-head');
  if (!head) return;

  const ICONS = {
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
    gear: '<path d="M4 8h7M16 8h4M4 16h3M12 16h8"/><circle cx="13.5" cy="8" r="2.4"/><circle cx="9.5" cy="16" r="2.4"/>',
    qibla: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    task: '<path d="M4 6.5l1.8 1.8L9 5M4 14.5l1.8 1.8L9 13M12 7h8M12 15h8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    go: '<path d="M14.5 5l-7 7 7 7"/>'
  };
  function icon(name, cls) {
    const tab = document.querySelector(`.views [data-view="${name}"] svg`); // a section's own icon
    if (tab) { const c = tab.cloneNode(true); c.setAttribute('class', cls || ''); return c; }
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', `day-i${cls ? ` ${cls}` : ''}`);
    s.innerHTML = ICONS[name];
    return s;
  }

  const root = el('section', 'day');
  root.setAttribute('aria-label', T('يومي'));
  root.dir = I.dir;
  const top = el('div', 'day-top'), next = el('div', 'day-next'), line = el('div', 'day-line'), extra = el('div', 'day-extra');
  root.append(top, next, line, extra);
  head.before(root);

  // ---- the date and the place, the reminders and the settings ----
  const date = button('day-date', '', () => go('calendar'));
  const place = button('day-place', '', () => window.noonSettings && window.noonSettings.open('place'));
  const where = el('div', 'day-where');
  where.append(date, place);
  const round = (name, label, run) => { const b = button('day-round', '', run, T(label)); b.title = T(label); b.append(icon(name)); return b; };
  top.append(where,
    round('bell', 'تذكيراتي', () => window.noonReminders && window.noonReminders.open()),
    round('gear', 'الإعدادات', () => window.noonSettings && window.noonSettings.open()));

  // ---- the next prayer, in the niche ----
  const niche = button('day-niche', '', () => window.noonSettings && window.noonSettings.open(niche.dataset.to || 'place'));
  niche.dataset.day = 'prayer';
  niche.innerHTML = '<svg viewBox="130 78 252 346" preserveAspectRatio="none" aria-hidden="true"><path d="M130 424V264.9A201.6 201.6 0 0 1 256 78A201.6 201.6 0 0 1 382 264.9V424Z"/></svg>';
  const nName = el('span', 'day-n-name'), nTime = el('b', 'day-n-time');
  niche.append(nName, nTime);
  const side = el('div', 'day-side');
  const leftCap = el('span', 'day-left-cap'), left = el('strong', 'day-left');
  const pill = (name, label, run) => { const b = button('day-pill', '', run); b.dataset.day = name; b.append(icon(name), el('span', '', T(label))); return b; };
  const pills = el('div', 'day-pills');
  pills.append(pill('qibla', 'القبلة', () => window.noonQibla && window.noonQibla.open()), pill('clock', 'الساعة', () => go('clock')));
  side.append(leftCap, left, pills);
  next.append(niche, side);

  function duration(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return h ? I.dur(h, m) : `${I.num(m)} ${T('دقيقة')}`;
  }

  // ---- the line ----
  let openRow = ''; // the prayer whose four answers are showing
  function prayerRow(key, name, snap, log) {
    const h = snap.today[key], done = log[key], past = snap.nowH >= h;
    const isNext = !past && snap.next && snap.next.key === key;
    const wrap = el('div', `day-row${past ? ' is-past' : ''}${isNext ? ' is-next' : ''}${done ? ` is-${done}` : ''}`);
    const text = el('span', 'day-row-text');
    text.append(el('b', '', T(name)));
    const note = [];
    if (done) note.push(T((STATES.find(([s]) => s === done) || [])[1] || ''));
    else if (past) note.push(T('سجّل صلاتك'));
    if (key === 'fajr' && Number.isFinite(snap.today.sunrise)) note.push(`${T('الشروق')} ${snap.fmtHM(snap.today.sunrise)}`);
    if (note.length) text.append(el('small', '', note.join(' · ')));
    const dot = el('span', 'day-dot');
    if (done && done !== 'missed') dot.append(icon('check'));
    let row;
    if (past) { // its time has come: it can be marked
      row = button('day-row-b', '', () => { openRow = openRow === key ? '' : key; render(); });
      row.setAttribute('aria-expanded', String(openRow === key));
    } else row = el('div', 'day-row-b');
    row.append(el('time', '', snap.fmtHM(h)), dot, text);
    wrap.append(row);
    if (past && openRow === key) {
      const box = el('div', 'day-states');
      STATES.forEach(([s, label]) => {
        const b = button('day-state', T(label), () => {
          openRow = '';
          window.noonPrayers.mark(key, s);
          if (window.noonBuzz) window.noonBuzz(15);
          render();
        }, `${T(name)}: ${T(label)}`);
        b.setAttribute('aria-pressed', String(done === s));
        box.append(b);
      });
      wrap.append(box);
    }
    return wrap;
  }
  // One thing to do: what it is, where it stands, and how much of it is done (`share`, 0 to 1).
  function act(id, iconName, title, sub, run, share) {
    const b = button('day-act', '', run);
    b.dataset.day = id;
    const t = el('span', 'day-act-t');
    t.append(el('b', '', title));
    if (sub) t.append(el('small', '', sub));
    b.append(icon(iconName, 'day-act-i'), t);
    if (share === undefined) { b.append(icon('go', 'day-go')); return b; }
    const ring = el('span', `day-ring${share >= 1 ? ' is-full' : ''}`);
    if (share >= 1) ring.append(icon('check')); else ring.style.setProperty('--p', String(share));
    b.append(ring);
    return b;
  }
  function nowCard(cur) {
    const box = el('div', 'day-now');
    box.append(el('p', 'day-now-cap', T('وقتك الآن')));
    const F = window.noonFocusControl && window.noonFocusControl.state();
    if (F && (F.running || F.paused)) {
      const mins = Math.max(1, Math.ceil(F.remaining / 60000));
      box.append(act('focus', 'clock', T(F.running ? 'جلسة التركيز تعمل' : 'جلسة التركيز متوقفة'),
        `${F.task ? `${F.task.title} · ` : ''}${T('بقي')} ${duration(mins)}`, () => go('clock'), Math.min(0.99, Math.max(0, 1 - F.remaining / F.total))));
    }
    const Z = window.noonAdhkar;
    if (Z && Z.period) {
      const p = Z.progress('am-pm');
      box.append(act('adhkar', 'adhkar', T(Z.period() === 'am' ? 'أذكار الصباح' : 'أذكار المساء'),
        p.complete ? T('تقبّل الله.') : p.done ? `${I.num(p.done)} / ${I.num(p.total)}` : T('لم تبدأ بعد'),
        () => Z.open('am-pm'), p.complete ? 1 : p.total ? Math.min(0.99, p.done / p.total) : 0));
    }
    const Q = window.noonQuran;
    if (Q) {
      const p = Q.progress(), last = Q.last && Q.last();
      box.append(act('quran', 'quran', T(last ? 'أكمل القراءة' : 'ابدأ القراءة'),
        `${last ? `${last.label} · ` : ''}${I.num(p.today)} / ${I.num(p.goal)} ${T('صفحات')}`,
        () => (last ? Q.resume() : go('quran')), p.goal ? Math.min(1, p.today / p.goal) : 0));
    }
    const open = window.noonTasks ? window.noonTasks.get().filter((t) => !t.completed) : [];
    const mine = open.filter((t) => t.slot === cur).concat(open.filter((t) => !t.slot));
    mine.slice(0, 2).forEach((t) => box.append(act('task', 'task', t.title, T(t.slot ? 'مهمة لهذا الوقت' : 'مهمة اليوم'), toTasks)));
    if (!mine.length) box.append(act('add', 'plus', T('إضافة مهمة'), '', () => { const b = document.getElementById('addBtn'); if (b) b.click(); }));
    return box;
  }
  const still = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function toTasks() { head.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); }

  let drawn = ''; // what the line shows now; it is drawn again only when that changes
  function render() {
    if (!PHONE.matches || document.body.dataset.screen !== 'home' || !window.noonAstro) return;
    const snap = window.noonAstro.snapshot(Date.now());
    if (!snap) return;
    date.textContent = String(snap.hijriFull || '').replace(/\s*(هـ|AH)\s*$/, '');
    place.textContent = `${snap.place.name} · ${new Date().toLocaleDateString(I.locale, { day: 'numeric', month: 'long' })}`;
    const iq = window.noonPrayerAlerts && window.noonPrayerAlerts.iqamahNow && window.noonPrayerAlerts.iqamahNow();
    if (iq) {
      nName.textContent = T('الإقامة'); nTime.textContent = iq.name; niche.dataset.to = 'adhan'; nTime.style.fontSize = '';
      leftCap.textContent = T('بقي على الإقامة'); left.textContent = duration(iq.left);
    } else if (snap.next) {
      nName.textContent = snap.next.name; nTime.textContent = snap.next.time; niche.dataset.to = 'place'; nTime.style.fontSize = snap.next.time.length > 7 ? '19px' : '';
      leftCap.textContent = T('بقي على الصلاة'); left.textContent = duration(Math.max(1, Math.round(snap.next.inH * 60)));
    }
    const log = window.noonPrayers ? window.noonPrayers.get(window.noonUI.dayKey()) : {};
    let cur = -1;
    PRAYERS.forEach(([k], i) => { if (snap.nowH >= snap.today[k]) cur = i; });
    // The column of times is as wide as this language's times need ("11:51 a. m.").
    root.style.setProperty('--tw', `${Math.min(100, Math.max(70, 4 + 8.6 * Math.max(...PRAYERS.map(([k]) => snap.fmtHM(snap.today[k]).length))))}px`);
    const rows = PRAYERS.map(([k, n]) => prayerRow(k, n, snap, log));
    rows.splice(cur + 1, 0, nowCard(cur < 0 ? 'isha' : PRAYERS[cur][0]));
    const html = rows.map((r) => r.outerHTML).join('');
    if (html === drawn) return;
    const at = line.contains(document.activeElement) ? [...line.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    drawn = html;
    line.replaceChildren(...rows);
    if (at >= 0) { const b = line.querySelectorAll('button')[at]; if (b) b.focus({ preventScroll: true }); }
  }

  // The person's other cards («كروت يومي») follow the line on phones and stay under the clock elsewhere.
  function settle() {
    const cards = document.querySelector('.today'), quick = document.querySelector('.quick');
    if (cards) { if (PHONE.matches) extra.append(cards); else if (quick) quick.after(cards); }
    if (window.noonToday) window.noonToday.render();
    render();
  }
  settle();
  PHONE.addEventListener('change', settle);
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(render, 40); };
  ['noon-view', 'noon-place', 'noon-storage', 'noon-adhkar-done', 'noon-prayers', 'noon-habit', 'noon-reminders'].forEach((e) => window.addEventListener(e, later));
  addEventListener('popstate', later);
  // Tasks and focus sessions redraw their own list; the line follows it.
  const list = document.getElementById('list');
  if (list) new MutationObserver(later).observe(list, { childList: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  setInterval(() => { if (!document.hidden) render(); }, 15000);
  window.noonDay = { render };
})();
