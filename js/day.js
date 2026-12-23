// ---------- «يومي»: the phone's home screen ----------
// At its head the view from the mihrab (js/day-scene.js), holding what the person chose to see first:
// the next prayer, the clock, or the Mushaf. Under it the five prayers, each a small niche with its
// own sky, then the Quran, the adhkar and the tasks, in the order the person gave them («شكل واجهتك»).
// On wide screens the home is an arcade of three arches on one wall: what the person chose stands in
// the middle, the other two beside it; under them the prayers, then the tasks, the day's portion and
// the focus timer side by side. The other sections keep the same bar at the top, and beside them the
// chosen arch with the timer. The page's own parts (the tabs, the clock, the tasks, the timer) are
// moved into these places, and back to their own when the window becomes a phone's width.
// The choice is kept in noon-home on this device; everything else is read from, and saved by, the
// file it belongs to.
(() => {
  'use strict';
  const { T, I, el, button, go, load, store } = window.noonUI;
  const Scene = window.noonDayScene, M = window.NOON_QURAN_META;
  const PRAYERS = [['fajr', 'الفجر', 'fajr'], ['dhuhr', 'الظهر', 'noon'], ['asr', 'العصر', 'asr'], ['maghrib', 'المغرب', 'dusk'], ['isha', 'العشاء', 'night']];
  const STATES = [['jamaah', 'جماعة'], ['ontime', 'في وقتها'], ['late', 'متأخرة'], ['missed', 'فاتتني']];
  const PHONE = matchMedia('(max-width: 860px)'), pane = document.querySelector('.todo-pane');
  const head = document.querySelector('.todo-head');
  if (!head || !Scene) return;

  // ---- what the person chose ----
  const KEY = 'noon-home';
  const HEROES = [['prayer', 'الصلاة'], ['clock', 'الساعة'], ['quran', 'المصحف']];
  const PARTS = [['prayers', 'الصلوات الخمس'], ['quran', 'القرآن'], ['adhkar', 'الأذكار'], ['tasks', 'المهام'], ['cards', 'كروت يومي']];
  // H.hero is the person's own choice and nothing else: while it is empty the head follows the screen
  // (a computer shows the clock in the middle, a phone the next prayer) and nothing is written for it.
  const H = Object.assign({ order: [], off: [] }, load(KEY, {}));
  if (!HEROES.some(([k]) => k === H.hero)) delete H.hero;
  const heroNow = () => H.hero || (PHONE.matches ? 'prayer' : 'clock');
  // A tablet held upright keeps the phone's order, with the arch whole in the middle of its wall (CSS draws the wall).
  const TABLET = matchMedia('(min-width: 484px) and (max-width: 860px)');
  const order = () => (H.order || []).filter((k) => PARTS.some((p) => p[0] === k)).concat(PARTS.map((p) => p[0]).filter((k) => !(H.order || []).includes(k)));
  const save = () => store(KEY, H);

  const ICONS = {
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
    gear: '<path d="M4 8h7M16 8h4M4 16h3M12 16h8"/><circle cx="13.5" cy="8" r="2.4"/><circle cx="9.5" cy="16" r="2.4"/>',
    brush: '<path d="M14.5 4.5l5 5L11 18l-5-5zM6 13l-1.6 5.2a1.2 1.2 0 0 0 1.5 1.5L11 18M12.2 6.8l5 5"/>',
    qibla: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    up: '<path d="M6 14.5l6-6 6 6"/>', down: '<path d="M6 9.5l6 6 6-6"/>'
  };
  function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'day-i');
    s.innerHTML = ICONS[name]; // constant shapes only
    return s;
  }
  const round = (name, label, run, cls) => { const b = button(`day-round ${cls || ''}`, '', run, T(label)); b.title = T(label); b.append(icon(name)); return b; };
  function duration(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return h ? I.dur(h, m) : `${I.num(m)} ${T('دقيقة')}`;
  }
  const surahName = (s) => I.surah(s) || (I.latin ? M.surahs[s][1] : M.surahs[s][0].replace(/^سُورَةُ\s*/, ''));

  const root = el('section', 'day');
  root.setAttribute('aria-label', T('يومي'));
  root.dir = I.dir;
  const hero = el('div', 'day-hero'), art = el('div', 'day-art'), face = el('div', 'day-face'), clockAt = el('div', 'day-clock');
  const qibla = round('qibla', 'القبلة', () => window.noonQibla && window.noonQibla.open(), 'is-low-start');
  qibla.dataset.day = 'qibla';
  hero.append(art, clockAt, face,
    round('gear', 'الإعدادات', () => window.noonSettings && window.noonSettings.open(), 'is-start'),
    round('bell', 'تذكيراتي', () => window.noonReminders && window.noonReminders.open(), 'is-end'),
    round('brush', 'شكل واجهتك', () => customize(), 'is-low-end'), qibla);
  const body = el('div', 'day-body');
  const extra = el('div', 'day-extra');
  root.append(hero, body);
  head.before(root);
  // '' on a phone; on a wide screen 'home', or 'side' beside any other section.
  const layout = () => (PHONE.matches ? '' : window.noonUI.currentView() === 'tasks' ? 'home' : 'side');
  let laid = '';
  const isWide = () => laid === 'home';

  // ---- the head: the prayer, the clock or the Mushaf ----
  function nextLine(snap) {
    const iq = window.noonPrayerAlerts && window.noonPrayerAlerts.iqamahNow && window.noonPrayerAlerts.iqamahNow();
    if (iq) return { iq: true, name: `${T('الإقامة')}${I.sep}${iq.name}`, time: '', left: duration(iq.left), to: 'adhan' };
    if (!snap.next) return null;
    return { name: snap.next.name, time: snap.next.time, left: duration(Math.max(1, Math.round(snap.next.inH * 60))), to: 'place' };
  }
  function lastRead() {
    const Q = window.noonQuran, last = Q && Q.last && Q.last();
    const p = !Q || !last ? 1 : last.mode === 'book' ? Q.book.page() : Q.book.pageOf(last.i);
    return { Q, last, p, s: Q && last ? Q.book.surahOf(last.mode === 'book' ? M.pages[p - 1] : last.i) : 0 };
  }
  const read = () => { const r = lastRead(); if (r.last) r.Q.resume(); else go('quran'); };
  let artFor = '', faceFor = '';
  const CLOCK = document.getElementById('clockPane'), LEFT = document.querySelector('.left-pane');
  // The two side arches of a wide screen.
  const sides = [0, 1].map(() => {
    const box = el('div', 'day-hero day-side'), a = el('div', 'day-art'), at = el('div', 'day-clock'), f = el('div', 'day-face');
    box.append(a, at, f);
    return { box, art: a, clockAt: at, face: f, for: '' };
  });
  function drawSides(snap, n) {
    const rest = HEROES.map(([k]) => k).filter((k) => k !== heroNow());
    const pane = CLOCK;
    sides.forEach((s, i) => {
      const kind = rest[i], r = kind === 'quran' ? lastRead() : null;
      if (kind === 'clock' && pane && pane.parentNode !== s.clockAt) s.clockAt.append(pane);
      const sig = JSON.stringify([kind, Scene.part(snap), Math.round(Scene.place(snap).x / 3), kind === 'prayer' && n, r && [r.s, r.p, !!r.last]]);
      if (sig === s.for) return;
      s.for = sig;
      s.box.dataset.hero = kind;
      s.art.innerHTML = Scene.draw(snap, { hero: kind, id: `dw${i}`, bare: true }); // shapes and numbers only
      s.face.replaceChildren(...(kind === 'prayer' && n ? [nextFace(n)] : kind === 'quran' ? [pageFace(r)] : []));
    });
  }
  const openTimes = (n) => window.noonSettings && window.noonSettings.open(n ? n.to : 'place');
  function nextFace(n) {
    const b = button('day-next', '', () => openTimes(n));
    b.dataset.day = 'prayer';
    b.append(el('span', 'day-next-name', `${n.name}${n.time ? ` ${n.time}` : ''}`), el('strong', 'day-left', n.left),
      el('span', 'day-next-cap', T(n.iq ? 'بقي على الإقامة' : 'بقي على الصلاة')));
    return b;
  }
  function pageFace(r) {
    const b = button('day-page', '', read);
    const name = el('span', 'day-page-name', M.surahs[r.s][0]); name.lang = 'ar'; name.dir = 'rtl';
    b.append(el('span', 'day-page-cap', T(r.last ? 'أكمل القراءة' : 'ابدأ القراءة')), name, el('span', 'day-page-no', `${T('صفحة')} ${I.num(r.p)}`));
    return b;
  }
  function drawHero(snap) {
    // The clock itself moves here from its own screen while it is the chosen face.
    const pane = CLOCK, left = LEFT;
    if (pane && left) {
      const here = heroNow() === 'clock' && document.body.dataset.screen === 'home';
      if (here && pane.parentNode !== clockAt) clockAt.append(pane);
      else if (!here && !isWide() && pane.parentNode !== left) left.prepend(pane); // hidden there, so it rests
    }
    const n = nextLine(snap);
    if (isWide()) drawSides(snap, n);
    const key = `${laid}|${TABLET.matches}|${heroNow()}|${Scene.part(snap)}|${Math.round(Scene.place(snap).x / 3)}`;
    if (key !== artFor) {
      artFor = key;
      hero.dataset.hero = heroNow();
      art.innerHTML = Scene.draw(snap, { hero: heroNow(), bare: !!laid || TABLET.matches }); // shapes and numbers only
    }
    const r = heroNow() === 'quran' ? lastRead() : null;
    const date = String(snap.hijriFull || '').replace(/[،,]?\s*[\d٠-٩۰-۹]{4}\s*\D{0,3}$/, '');
    const sig = JSON.stringify([heroNow(), n, date, snap.place.name, r && [r.s, r.p, !!r.last]]);
    if (sig === faceFor) return;
    faceFor = sig;
    fitSoon();
    const dateB = button('day-date', `${date}${I.sep}${snap.place.name}`, () => go('calendar'));
    const slim = () => {
      const t = button('day-slim', n ? `${n.name}${n.time ? ` ${n.time}` : ''}${I.sep}${n.left}` : '', () => openTimes(n));
      t.dataset.day = 'prayer';
      return t;
    };
    if (heroNow() === 'prayer' && n) {
      face.replaceChildren(dateB, nextFace(n));
    } else if (heroNow() === 'quran') {
      face.replaceChildren(dateB, pageFace(r), slim());
    } else face.replaceChildren(dateB, slim());
  }

  // ---- the five prayers: small niches, each with the sky of its time ----
  let openRow = '';
  const NICHES = {};
  function prayers(snap, log) {
    const box = el('div', 'day-prayers'), row = el('div', 'day-niches');
    PRAYERS.forEach(([k, name, sky]) => {
      const past = snap.nowH >= snap.today[k], isNext = !past && snap.next && snap.next.key === k, done = log[k];
      const b = past ? button('day-n', '', () => { openRow = openRow === k ? '' : k; render(); }) : el('div', 'day-n');
      b.dataset.prayer = k;
      b.classList.toggle('is-past', past); b.classList.toggle('is-next', !!isNext);
      if (done) b.classList.add(`is-${done}`);
      if (past) b.setAttribute('aria-expanded', String(openRow === k));
      const pic = el('span', 'day-n-art'); pic.innerHTML = (NICHES[sky] = NICHES[sky] || Scene.niche(sky));
      if (done) { const m = el('span', 'day-n-mark'); m.append(icon(done === 'missed' ? 'x' : 'check')); pic.append(m); }
      const full = snap.fmtHM(snap.today[k]);
      b.append(pic, el('b', '', T(name)), el('time', '', (String(full).match(/[\d٠-٩۰-۹]+[:.٫][\d٠-٩۰-۹]+/) || [full])[0]));
      if (past) b.setAttribute('aria-label', `${T(name)} ${full}: ${T(done ? STATES.find(([s]) => s === done)[1] : 'سجّل صلاتك')}`);
      row.append(b);
    });
    box.append(row);
    if (openRow) {
      const name = PRAYERS.find(([k]) => k === openRow)[1];
      const q = el('div', 'day-states');
      q.append(el('p', '', `${T('كيف صلّيت؟')} ${T(name)}`));
      STATES.forEach(([s, label]) => {
        const b = button('day-state', T(label), () => {
          const k = openRow;
          openRow = '';
          window.noonPrayers.mark(k, s);
          if (window.noonBuzz) window.noonBuzz(15);
          render();
        }, `${T(name)}: ${T(label)}`);
        b.setAttribute('aria-pressed', String(log[openRow] === s));
        q.append(b);
      });
      box.append(q);
    }
    return box;
  }

  // ---- the Quran: a panel in the colours of an illuminated page ----
  function quran() {
    const r = lastRead();
    if (!r.Q) return null;
    const p = r.Q.progress();
    const b = button('day-quran', '', read);
    b.dataset.day = 'quran';
    const orn = el('span', 'day-orn');
    orn.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="#E7C479"><path d="${Scene.star(60, 60, 54)}" stroke-width="1.4"/><path d="${Scene.star(60, 60, 43)}" stroke-width=".9"/><circle cx="60" cy="60" r="27" stroke-width="1.4"/></g></svg>`;
    orn.append(el('b', 'day-orn-n', I.num(r.p)));
    const t = el('span', 'day-quran-t');
    const name = el('span', 'day-quran-name', M.surahs[r.s][0].replace(/^سُورَةُ\s*/, '')); name.lang = 'ar'; name.dir = 'rtl';
    t.append(el('small', '', T(r.last ? 'أكمل القراءة' : 'ابدأ القراءة')), name,
      el('small', '', `${I.foreign ? `${surahName(r.s)}${I.sep}` : ''}${I.num(p.today)} / ${I.num(p.goal)} ${T('صفحات')}`));
    const bar = el('span', 'day-leaves'); // today's portion, a leaf for each page
    const n = Math.min(20, Math.max(1, p.goal)), done = Math.round((Math.min(p.today, p.goal) / Math.max(1, p.goal)) * n);
    for (let k = 0; k < n; k++) bar.append(el('i', k < done ? 'on' : ''));
    b.append(orn, t, bar);
    return b;
  }
  // ---- the adhkar: a string of beads that fills as they are said ----
  function adhkar() {
    const Z = window.noonAdhkar;
    if (!Z || !Z.period) return null;
    const p = Z.progress('am-pm'), share = p.total ? p.done / p.total : 0;
    const b = button('day-adhkar', '', () => Z.open('am-pm'));
    b.dataset.day = 'adhkar';
    const t = el('span', 'day-adhkar-t');
    t.append(el('b', '', T(Z.period() === 'am' ? 'أذكار الصباح' : 'أذكار المساء')),
      el('small', '', p.complete ? T('تقبّل الله.') : p.done ? `${I.num(p.done)} / ${I.num(p.total)}` : T('لم تبدأ بعد')));
    const N = 15, beads = el('span', `day-beads${I.rtl ? ' is-rtl' : ''}`);
    let line = '', dots = '';
    for (let k = 0; k < N; k++) {
      const x = 14 + k * 22, y = 14 + Math.sin((k / (N - 1)) * Math.PI) * 22;
      line += `${k ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
      dots += `<circle cx="${x}" cy="${y.toFixed(1)}" r="8.6"${p.complete || (k + 0.5) / N < share ? ' class="on"' : ''}/><circle cx="${x - 2.6}" cy="${(y - 3).toFixed(1)}" r="2" class="shine"/>`;
    }
    beads.innerHTML = `<svg viewBox="0 0 336 60" aria-hidden="true"><path d="${line}"/>${dots}<path class="tassel" d="M168 45v5M164 50h8l1.5 9h-11z"/></svg>`;
    b.append(t, beads);
    return b;
  }
  // ---- the tasks of this hour ----
  function tasks(cur) {
    const box = el('div', 'day-tasks');
    const open = window.noonTasks ? window.noonTasks.get().filter((t) => !t.completed) : [];
    const mine = open.filter((t) => t.slot === cur).concat(open.filter((t) => !t.slot));
    const h = el('div', 'day-tasks-h');
    const add = button('day-add', '', () => { toTasks(); const b = document.getElementById('addBtn'); if (b) b.click(); }, T('إضافة مهمة'));
    add.append(icon('plus'));
    h.append(button('day-tasks-all', T('المهام'), toTasks), add);
    box.append(h);
    mine.slice(0, 3).forEach((t) => {
      const b = button('day-task', '', toTasks);
      b.append(el('i'), el('span', '', t.title));
      box.append(b);
    });
    if (!mine.length) box.append(el('p', 'day-none', T('لا مهام لهذا الوقت.')));
    return box;
  }
  const toTasks = () => go('todo'); // the whole list has a screen of its own (js/views.js)
  function focusNow() {
    const F = window.noonFocusControl && window.noonFocusControl.state();
    if (!F || !(F.running || F.paused)) return null;
    const b = button('day-focus', '', () => go('clock'));
    b.dataset.day = 'focus';
    b.style.setProperty('--p', Math.min(1, Math.max(0, 1 - F.remaining / F.total)).toFixed(2));
    b.append(icon('clock'), el('span', '', `${T(F.running ? 'جلسة التركيز تعمل' : 'جلسة التركيز متوقفة')}${I.sep}${duration(Math.max(1, Math.ceil(F.remaining / 60000)))}`));
    return b;
  }

  let drawn = '';
  function render() {
    if (!window.noonAstro) return;
    const snap = window.noonAstro.snapshot(Date.now());
    if (!snap) return;
    drawHero(snap);
    if (document.body.dataset.screen !== 'home' || laid === 'side') return;
    const log = window.noonPrayers ? window.noonPrayers.get(window.noonUI.dayKey()) : {};
    let cur = 'isha';
    PRAYERS.forEach(([k]) => { if (snap.nowH >= snap.today[k]) cur = k; });
    const MAKE = { prayers: () => prayers(snap, log), quran: () => (heroNow() === 'quran' ? null : quran()), adhkar, tasks: () => tasks(cur), cards: () => extra };
    if (isWide()) { MAKE.quran = quran; MAKE.tasks = () => null; } // the whole list stands beside it
    const parts = [isWide() ? null : focusNow()].concat(order().filter((k) => !(H.off || []).includes(k)).map((k) => MAKE[k]())).filter(Boolean);
    const now = parts.map((x) => (x === extra ? 'cards' : x.outerHTML)).join('');
    if (now === drawn) return;
    const all = () => [...root.querySelectorAll('.day-five button, .day-body button')];
    const at = all().includes(document.activeElement) ? all().indexOf(document.activeElement) : -1;
    drawn = now;
    if (isWide()) {
      const five = parts.filter((x) => x.classList.contains('day-prayers'));
      fiveAt.replaceChildren(...five);
      body.replaceChildren(...parts.filter((x) => !five.includes(x)));
    } else body.replaceChildren(...parts);
    if (at >= 0) { const b = all()[at]; if (b) b.focus({ preventScroll: true }); }
    fit();
  }
  // ---- names that fit their places ----
  // A phone's large text enlarges the letters and not their places: the five names share one row, and
  // the slim line stands between two round buttons. Each is brought down to the width it has.
  function fit() {
    root.querySelectorAll('.day-niches').forEach((row) => {
      row.style.removeProperty('--fit-b'); row.style.removeProperty('--fit-t');
      if (!row.offsetWidth) return;
      [['b', '--fit-b'], ['time', '--fit-t']].forEach(([tag, name]) => {
        let k = 1;
        row.querySelectorAll(`.day-n > ${tag}`).forEach((t) => {
          const cell = t.parentNode, own = cell.querySelector('.day-n-art');
          // On a wide screen the name stands beside its niche; on a phone, under it.
          const room = cell.clientWidth - (getComputedStyle(cell).display === 'grid' && own ? own.offsetWidth + 14 : 0) - 5, w = t.getBoundingClientRect().width;
          if (w > room && w > 0) k = Math.min(k, room / w);
        });
        if (k < 1) row.style.setProperty(name, Math.max(0.5, k).toFixed(3));
      });
    });
    const slim = face.querySelector('.day-slim');
    if (slim && slim.offsetWidth) {
      slim.style.removeProperty('--fit');
      const a = hero.querySelector('.day-round.is-low-start').getBoundingClientRect(), b = hero.querySelector('.day-round.is-low-end').getBoundingClientRect();
      const line = document.createRange(); line.selectNodeContents(slim);
      const s = slim.getBoundingClientRect(), text = line.getBoundingClientRect().width, beside = s.bottom > a.top && s.top < a.bottom;
      const room = (beside ? Math.abs(b.left + b.right - a.left - a.right) / 2 - a.width - 12 : face.clientWidth * 0.9), cs = getComputedStyle(slim), pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      if (text + pad > room && room > pad) slim.style.setProperty('--fit', Math.max(0.45, (room - pad) / text).toFixed(3));
    }
  }
  let fitTimer = 0;
  const fitSoon = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fit, 30); };
  addEventListener('resize', fitSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  // A face that arrives later (a slow first visit) changes the widths.
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fitSoon);
  addEventListener('noon-textsize', fitSoon); // js/nav.js: the phone's text size changed while the app was open

  // ---- «شكل واجهتك»: what comes first, and the order of the rest ----
  let sheet = null;
  function customize() {
    closeCustomize();
    const veil = el('div', 'day-veil'), box = el('div', 'day-sheet');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T('شكل واجهتك'));
    box.dir = I.dir;
    const snap = window.noonAstro.snapshot(Date.now());
    const again = () => { save(); drawn = ''; render(); };
    const paint = () => {
      const h = el('div', 'day-sheet-h');
      h.append(el('b', '', T('شكل واجهتك')), round('x', 'إغلاق', closeCustomize));
      const pick = el('div', 'day-picks');
      HEROES.forEach(([k, label]) => {
        const b = button('day-pick', '', () => { H.hero = k; artFor = faceFor = ''; again(); paint(); if (window.noonBuzz) window.noonBuzz(10); });
        b.setAttribute('aria-pressed', String(heroNow() === k));
        const a = el('span', 'day-pick-art');
        a.innerHTML = Scene.draw(snap, { hero: k, id: `dp${k}`, sample: true });
        b.append(a, el('span', '', T(label)));
        pick.append(b);
      });
      const list = el('div', 'day-order'), ids = order().filter((k) => k !== 'tasks' || !laid);
      ids.forEach((k, i) => {
        const row = el('div', 'day-order-row'), lab = el('label'), cb = el('input');
        cb.type = 'checkbox'; cb.checked = !(H.off || []).includes(k);
        cb.addEventListener('change', () => { H.off = (H.off || []).filter((x) => x !== k).concat(cb.checked ? [] : [k]); again(); });
        lab.append(cb, el('span', '', T(PARTS.find((p) => p[0] === k)[1])));
        const move = (d) => { const a = order(), x = a.indexOf(k), y = a.indexOf(ids[i + d]); a[x] = ids[i + d]; a[y] = k; H.order = a; again(); paint(); };
        const up = round('up', 'أظهره قبل', () => move(-1)), down = round('down', 'أظهره بعد', () => move(1));
        up.disabled = i === 0; down.disabled = i === ids.length - 1;
        row.append(lab, up, down);
        list.append(row);
      });
      box.replaceChildren(h, el('p', 'day-sheet-p', T('ماذا تحب أن ترى أولاً؟')), pick, el('p', 'day-sheet-p', T('وما يأتي بعده، بترتيبك:')), list,
        button('btn btn-primary day-done', T('تم'), closeCustomize));
    };
    paint();
    veil.addEventListener('click', closeCustomize);
    document.body.append(veil, box);
    sheet = [veil, box];
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  }
  function closeCustomize() {
    if (!sheet) return false;
    sheet.forEach((n) => n.remove());
    sheet = null;
    return true;
  }
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && closeCustomize()) ev.stopPropagation(); }, true);
  const before = window.noonBack;
  window.noonBack = () => (closeCustomize() ? true : before ? before() : false);

  // ---- wide screens: the page's parts come into the home, and go back for the other sections ----
  const fiveAt = el('div', 'day-five'), wall = el('div', 'day-wall'), top = el('div', 'day-top'), arcade = el('div', 'day-arcade');
  const brand = el('span', 'day-brand'), acts = el('div', 'day-acts'), cols = el('div', 'day-cols'), colTasks = el('div', 'day-col is-tasks'), colFocus = el('div', 'day-col is-focus');
  const mark = el('img'); mark.src = 'icons/icon-192.png'; mark.alt = ''; mark.width = mark.height = 38;
  brand.append(mark, el('b', '', T('محراب')));
  const aside = el('aside', 'day day-aside');
  aside.setAttribute('aria-label', T('يومي')); aside.dir = I.dir;
  const homes = new Map();
  const borrow = (n, to) => { if (!n) return; if (!homes.has(n)) { const c = document.createComment(''); n.before(c); homes.set(n, c); } to.append(n); };
  function lay(to) {
    if (to === laid) return;
    const from = laid, $ = (q) => document.querySelector(q);
    laid = to;
    document.body.classList.toggle('wide', !!to);
    document.body.classList.toggle('wide-home', to === 'home');
    document.body.classList.toggle('wide-side', to === 'side');
    root.classList.toggle('is-wide', !!to); aside.classList.toggle('is-wide', !!to);
    drawn = artFor = faceFor = '';
    sides.forEach((s) => { s.for = ''; });
    if (!to) {
      homes.forEach((c, n) => c.after(n));
      aside.remove();
      root.replaceChildren(hero, body);
      return;
    }
    if (!from) { // the bar, once: it stays in its place from one section to the next
      top.append(brand); borrow($('.views'), top); top.append(acts);
      ['#syncBtn', '#installBtn', '#langBtn', '#remindersBtn', '#settingsBtn'].forEach((q) => borrow($(q), acts));
      borrow($('#addBtn'), $('#view-tasks .list-head')); borrow($('#view-tasks'), colTasks); borrow($('#focus'), colFocus);
      cols.append(colTasks, body);
      wall.append(top, arcade);
      root.replaceChildren(wall, fiveAt, cols);
      root.after(aside);
    }
    if (to === 'home') { arcade.append(sides[0].box, hero, sides[1].box); cols.append(colFocus); }
    else aside.append(hero, colFocus, extra);
  }

  // The person's other cards follow on phones and stay under the clock elsewhere.
  function settle() {
    closeCustomize();
    lay(layout());
    const cards = document.querySelector('.today');
    if (cards && cards.parentNode !== extra) extra.append(cards);
    if (window.noonToday) window.noonToday.render();
    render();
  }
  settle();
  // Asked once, the first time the home shows after the welcome steps: what to see first.
  function askOnce() {
    let due = false;
    try { due = !localStorage.getItem(KEY) && localStorage.getItem('noon-onboarded') === '1'; } catch (_) {}
    if (!due || !PHONE.matches || document.body.dataset.screen !== 'home' || /(^| )(st|qr|br|fm)-open( |$)/.test(document.body.className)) return;
    save();
    customize();
  }
  setTimeout(askOnce, 1200);
  window.addEventListener('noon-onboarded', () => setTimeout(askOnce, 900));
  PHONE.addEventListener('change', settle);
  TABLET.addEventListener('change', () => { artFor = ''; render(); });
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(render, 40); };
  ['noon-place', 'noon-storage', 'noon-adhkar-done', 'noon-prayers', 'noon-habit', 'noon-reminders'].forEach((e) => window.addEventListener(e, later));
  window.addEventListener('noon-view', () => { // at once, so the clock is in its place when a screen shows
    if (layout() === laid) render(); else settle();
    if (laid) pane.scrollTop = 0; // a section opens at its top
  });
  addEventListener('popstate', later);
  // Tasks and focus sessions redraw their own list; this follows it.
  const list = document.getElementById('list');
  if (list) new MutationObserver(later).observe(list, { childList: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  setInterval(() => { if (!document.hidden) render(); }, 15000);
  window.noonDay = { render, customize };
})();
