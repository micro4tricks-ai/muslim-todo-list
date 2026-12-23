// ---------- Tasks + focus timer ----------
// Task model ported from nagesh882/to-do-list-project (title unique, description,
// completed, created_at; add / update / delete). Time tracking, focus (Pomodoro)
// sessions, sub-tasks and estimates follow super-productivity/super-productivity.
// Everything is stored in this browser.
(() => {
  'use strict';
  const STORE_KEY = 'noon-sweep-v2';
  const SEEDED_KEY = 'noon-sweep-v2-seeded';
  const LEGACY_KEY = 'noon-sweep-todos';
  const LONG_EVERY = 4;

  const $ = (id) => document.getElementById(id);
  const list = $('list'), form = $('taskForm');
  const fTitle = $('fTitle'), fDesc = $('fDesc'), fDone = $('fDone'), fEst = $('fEst'), fSubs = $('fSubs'), fSlot = $('fSlot');
  const eTitle = $('eTitle');

  // ---- formatting ----
  const I = window.noonI18n, T = I.t;
  const ar = I.num;
  const pad = (n) => String(n).padStart(2, '0');
  const fmtTimer = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return ar(`${pad(Math.floor(s / 60))}:${pad(s % 60)}`);
  };
  const fmtDur = (ms) => {
    const mins = Math.floor(ms / 60000);
    const h = Math.floor(mins / 60), m = mins % 60;
    return I.dur(h, m);
  };
  const dayKey = (t = Date.now()) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const dateFmt = new Intl.DateTimeFormat(I.locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const uid = () => Date.now() + Math.floor(Math.random() * 1000);

  // ---- state ----
  function defaults() {
    return {
      tasks: [],
      track: { taskId: null, since: null },
      focus: { mode: 'focus', running: false, startEpoch: 0, endEpoch: 0, remainingMs: 25 * 60000, durations: { focus: 25, short: 5, long: 15 }, day: dayKey(), count: 0 },
      filter: 'open'
    };
  }
  function normalizeTask(t) {
    return {
      id: t.id, title: t.title, description: t.description || '',
      estimateMin: t.estimateMin || 0, subtasks: t.subtasks || [],
      completed: !!t.completed, createdAt: t.createdAt || Date.now(),
      completedAt: t.completedAt || (t.completed ? t.createdAt : null),
      timeSpent: t.timeSpent || {},
      slot: t.slot || '', // prayer-time slot: '', fajr, dhuhr, asr, maghrib or isha
      updatedAt: t.updatedAt || 0 // set by sync when the task changes
    };
  }
  function load() {
    const s = defaults();
    let raw = null;
    try {
      raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        Object.assign(s, saved, { focus: Object.assign(s.focus, saved.focus || {}) });
        s.tasks = (saved.tasks || []).map(normalizeTask);
        if (saved.focus && saved.focus.lenMin && !saved.focus.durations) s.focus.durations.focus = saved.focus.lenMin;
        return s;
      }
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]');
      s.tasks = legacy.filter((t) => !/^Example:/.test(t.title)).map(normalizeTask);
      if (!s.tasks.length && !localStorage.getItem(SEEDED_KEY)) {
        localStorage.setItem(SEEDED_KEY, '1');
        seededNow = true;
        const now = Date.now();
        s.tasks = [
          normalizeTask({
            id: 1, title: T('مثال: ترتيب أولويات الأسبوع'), description: T('مهمة تجريبية، عدّلها أو احذفها.'),
            estimateMin: 30, createdAt: now - 3600e3, timeSpent: { [dayKey()]: 12 * 60000 },
            subtasks: [{ id: 11, title: T('مراجعة البريد'), done: true }, { id: 12, title: T('تحديد أهم ٣ مهام'), done: false }]
          }),
          normalizeTask({
            id: 2, title: T('مثال: قراءة ٢٠ صفحة'), description: T('مهمة تجريبية مكتملة.'),
            estimateMin: 25, completed: true, completedAt: now - 1800e3, createdAt: now - 7200e3,
            timeSpent: { [dayKey()]: 27 * 60000 }
          })
        ];
      }
    } catch (err) {
      // Unreadable tasks: keep the raw text aside (one copy) before the next save replaces it.
      if (raw) {
        console.warn('tasks: stored data unreadable, kept a copy before starting fresh', err);
        unreadable = true;
        try { localStorage.setItem(UNREADABLE_KEY, '1'); } catch (_) {}
        try {
          Object.keys(localStorage).filter((k) => k.startsWith(STORE_KEY + '-corrupt-')).forEach((k) => localStorage.removeItem(k));
          localStorage.setItem(`${STORE_KEY}-corrupt-${Date.now()}`, raw);
        } catch (_) {}
        return defaults();
      }
      /* storage unavailable: start fresh */
    }
    return s;
  }
  // unreadable: the saved tasks could not be read and this device started empty: sync must not take the
  // missing tasks for deletions (js/sync-core.js). seededNow: the two sample tasks were just written.
  // Kept across reloads until a sync has brought the account's copy back: the empty list saved meanwhile reads well.
  const UNREADABLE_KEY = 'noon-sweep-unreadable';
  let unreadable = false, seededNow = false;
  try { unreadable = localStorage.getItem(UNREADABLE_KEY) === '1'; } catch (_) {}
  const SEEDS_KEY = 'noon-sweep-seeds'; // the sample tasks as first written: untouched, they are not this device's edits
  const S = load();
  if (seededNow) { try { localStorage.setItem(SEEDS_KEY, JSON.stringify(S.tasks)); } catch (_) {} }
  let lastSave = 0, lastRaw = null;
  try { lastRaw = localStorage.getItem(STORE_KEY); } catch (_) {}
  function save() {
    lastSave = Date.now();
    try { const raw = JSON.stringify(S); localStorage.setItem(STORE_KEY, raw); lastRaw = raw; } catch (_) { if (window.noonUI && window.noonUI.storeFailed) window.noonUI.storeFailed(); }
  }
  const taskById = (id) => S.tasks.find((t) => t.id === id);
  const spentToday = (t) => t.timeSpent[dayKey()] || 0;
  const spentTotal = (t) => Object.values(t.timeSpent).reduce((a, b) => a + b, 0);

  // ---- time tracking ----
  const isTracking = () => S.track.taskId !== null && S.track.since !== null;
  // at: when it happened, for a press on the phone's notification that reached the page later. Time
  // credited after that moment is taken back; the time before this page opened was never credited.
  const opened = Date.now();
  function commitTracking(at) {
    if (!isTracking()) return;
    const t = taskById(S.track.taskId);
    // While a focus session runs, its task is credited up to the session's end at most: time away
    // after it ended (the screen off, the app in the background) is not work on the task.
    const F0 = S.focus;
    let now = at ? Math.max(at, opened) : Date.now();
    if (F0 && F0.running && F0.mode === 'focus' && F0.endEpoch) now = Math.min(now, F0.endEpoch);
    if (t) {
      const k = dayKey(), add = now - S.track.since;
      t.timeSpent[k] = Math.max(0, (t.timeSpent[k] || 0) + (at ? add : Math.max(0, add)));
    }
    S.track.since = now;
  }
  function startTracking(id, at) {
    commitTracking(at);
    S.track = { taskId: id, since: at ? Math.max(at, opened) : Date.now() };
  }
  function stopTracking(at) {
    commitTracking(at);
    S.track.since = null;
  }
  function clearCurrent() {
    stopTracking();
    S.track.taskId = null;
  }

  // ---- focus timer ----
  const F = S.focus;
  const modeMs = (mode) => F.durations[mode] * 60000;
  // The length of the session on the clock: the set minutes plus any "+5" added since it began.
  if (!(F.totalMs > 0)) F.totalMs = Math.max(modeMs(F.mode), F.remainingMs || 0);
  const MODE_LABEL = { focus: T('جلسة تركيز'), short: T('استراحة قصيرة'), long: T('استراحة طويلة') };
  if (F.day !== dayKey()) { F.day = dayKey(); F.count = 0; }

  // Exposed to the clock script, which draws the session on the dial.
  window.noonFocus = () => ({ running: F.running, mode: F.mode === 'focus' ? 'focus' : 'break', startEpoch: F.startEpoch, endEpoch: F.endEpoch });
  // The clock's focus slot starts and stops the timer.
  window.noonFocusToggle = () => toggleFocus();

  let audio = null;
  function chime() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((hz, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        const t0 = audio.currentTime + i * 0.22;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        o.connect(g).connect(audio.destination);
        o.start(t0); o.stop(t0 + 0.65);
      });
    } catch (_) { /* sound unavailable */ }
  }

  // Choices of this device only (Settings › Focus session).
  const OPTS_KEY = 'noon-focus-opts';
  const opts = { auto: false, awake: true }; // auto: the next focus session starts by itself after a break
  try { Object.assign(opts, JSON.parse(localStorage.getItem(OPTS_KEY) || '{}')); } catch (_) {}

  // Every focus session of a minute or more goes to the log (js/focus-plus.js), also one that was
  // skipped, reset or left for another kind of session: the report shows the time really spent.
  function logSession(minutes, done) {
    const cur = taskById(S.track.taskId);
    const detail = { start: F.startEpoch, minutes, done, taskId: cur ? cur.id : null, taskTitle: cur ? cur.title : '' };
    const send = () => window.dispatchEvent(new CustomEvent('noon-focus-done', { detail }));
    // js/focus-plus.js, which keeps the log, loads after this file.
    if (window.noonFocusPlus) send(); else addEventListener('load', send, { once: true });
  }
  function logUnfinished() {
    if (F.mode !== 'focus') return;
    const ms = F.totalMs - (F.running ? Math.max(0, F.endEpoch - Date.now()) : F.remainingMs);
    if (ms >= 60000) logSession(Math.round(ms / 60000), false);
  }

  function focusStart(at) {
    const now = at || Date.now();
    // Anchor the start so the dial ring shows elapsed time across pauses.
    F.startEpoch = now - Math.max(0, F.totalMs - F.remainingMs);
    F.endEpoch = now + F.remainingMs;
    F.running = true;
    if (F.mode === 'focus' && S.track.taskId !== null && !isTracking()) startTracking(S.track.taskId, at);
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
  }
  function focusPause(at) {
    if (F.mode === 'focus') stopTracking(at);
    F.remainingMs = Math.max(0, F.endEpoch - (at || Date.now()));
    F.running = false;
  }
  function setMode(mode, autoStart) {
    F.mode = mode;
    F.remainingMs = F.totalMs = modeMs(mode);
    F.running = false;
    if (autoStart) focusStart();
  }
  // late: the session ran out a while ago, unseen (the app was in the background): the break after it
  // waits for a press, as after the page was closed, instead of starting now as if just ended.
  function focusFinish(counted, late) {
    if (F.mode === 'focus') {
      if (counted) {
        F.count += 1;
        logSession(Math.round((F.endEpoch - F.startEpoch) / 60000), true);
      } else logUnfinished();
      stopTracking(); // credited up to the session's end (commitTracking)
      setMode(F.count > 0 && F.count % LONG_EVERY === 0 && counted ? 'long' : 'short', !late);
    } else {
      setMode('focus', opts.auto && !late);
    }
  }
  // One press on a task's ▶: its time is counted and the focus timer runs. Pressed again, both pause.
  function workOn(id) {
    if (isTracking() && S.track.taskId === id) {
      if (F.running && F.mode === 'focus') focusPause(); else stopTracking();
      return;
    }
    if (F.mode !== 'focus') setMode('focus', false);
    startTracking(id);
    if (F.running) return; // the session goes on, with this task from now
    focusStart();
    window.noonUI.toast(`${T('بدأت جلسة تركيز:')} ${I.num(Math.max(1, Math.round(F.remainingMs / 60000)))} ${T('دقيقة')}`,
      window.noonFocusMode ? { label: T('وضع التركيز'), run: () => window.noonFocusMode.open() } : null);
  }

  // ---- rendering ----
  const CHECK_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.6 3.6" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PLAY_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.8v8.4L10 6z" fill="currentColor"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.8h2.4v8.4H2.5zM7.1 1.8h2.4v8.4H7.1z" fill="currentColor"/></svg>';

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function fillMeta(li, t) {
    const meta = li.querySelector('.task-meta');
    meta.replaceChildren();
    const tracking = isTracking() && S.track.taskId === t.id;
    const today = el('span', tracking ? 'live' : '', `${T('اليوم')} ${fmtDur(spentToday(t))}`);
    meta.append(today, el('span', '', `${T('الإجمالي')} ${fmtDur(spentTotal(t))}`), el('span', '', `${T('أُنشئت')} ${dateFmt.format(t.createdAt)}`));
    const est = li.querySelector('.est');
    if (est) {
      const total = spentTotal(t), estMs = t.estimateMin * 60000;
      const bar = est.querySelector('.est-bar');
      bar.classList.toggle('over', total > estMs);
      bar.firstChild.style.width = Math.min(100, (total / estMs) * 100) + '%';
      est.querySelector('.est-text').textContent = `${fmtDur(total)} ${T('من')} ${fmtDur(estMs)}`;
    }
  }

  function renderTask(t) {
    const li = el('li', 'task');
    li.dataset.id = t.id;
    li.classList.toggle('is-done', t.completed);
    li.classList.toggle('is-current', S.track.taskId === t.id);
    li.classList.toggle('is-tracking', isTracking() && S.track.taskId === t.id);

    const status = el('button', 'status');
    status.type = 'button';
    status.dataset.act = 'toggle';
    status.setAttribute('aria-pressed', String(t.completed));
    status.setAttribute('aria-label', t.completed ? `${T('إلغاء إكمال')} «${t.title}»` : (I.isAr ? `تعليم «${t.title}» كمكتملة` : `${T('تعليم كمكتملة:')} «${t.title}»`));
    status.innerHTML = CHECK_SVG;

    const body = el('div', 'task-body');
    body.append(el('p', 'task-title', T(t.title)));
    const RM = window.noonReminders;
    const rmBadge = RM && !t.completed && RM.badge('task', String(t.id));
    if (rmBadge) body.append(rmBadge);
    if (t.description) body.append(el('p', 'task-desc', T(t.description)));

    if (t.subtasks.length) {
      const ul = el('ul', 'subtasks');
      for (const s of t.subtasks) {
        const item = el('li', s.done ? 'sub-done' : '');
        const lab = el('label');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = s.done;
        cb.dataset.act = 'sub';
        cb.dataset.sub = s.id;
        cb.id = `sub-${s.id}`;
        lab.htmlFor = cb.id;
        lab.append(cb, el('span', '', T(s.title)));
        item.append(lab);
        ul.append(item);
      }
      body.append(ul);
    }
    if (!t.completed) {
      const add = el('div', 'sub-add');
      const inp = el('input');
      inp.id = `subadd-${t.id}`;
      inp.placeholder = T('+ مهمة فرعية (اضغط Enter)');
      inp.setAttribute('aria-label', `${T('إضافة مهمة فرعية إلى')} «${t.title}»`);
      inp.dataset.act = 'subadd';
      add.append(inp);
      body.append(add);
    }
    if (t.estimateMin > 0) {
      const est = el('div', 'est');
      const bar = el('div', 'est-bar');
      bar.append(el('span'));
      est.append(bar, el('span', 'est-text'));
      body.append(est);
    }
    body.append(el('p', 'task-meta'));

    const actions = el('div', 'task-actions');
    if (!t.completed) {
      const tracking = isTracking() && S.track.taskId === t.id;
      const play = el('button', 'play');
      play.type = 'button';
      play.dataset.act = 'track';
      play.innerHTML = tracking ? PAUSE_SVG : PLAY_SVG;
      play.setAttribute('aria-label', tracking ? T('إيقاف التركيز على هذه المهمة مؤقتاً') : T('ابدأ التركيز على هذه المهمة'));
      play.title = play.getAttribute('aria-label');
      actions.append(play);
      if (RM) actions.append(RM.button('task', String(t.id), T(t.title)));
    }
    const edit = el('button', 'link-btn', T('تعديل'));
    edit.type = 'button'; edit.dataset.act = 'edit';
    const del = el('button', 'link-btn danger', T('حذف'));
    del.type = 'button'; del.dataset.act = 'delete';
    actions.append(edit, del);

    li.append(status, body, actions);
    fillMeta(li, t);
    return li;
  }

  function render() {
    const visible = S.tasks
      .filter((t) => S.filter === 'all' || (S.filter === 'done' ? t.completed : !t.completed))
      .sort((a, b) => (S.filter === 'done' ? (b.completedAt || 0) - (a.completedAt || 0) : b.createdAt - a.createdAt));
    document.querySelectorAll('.filter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === S.filter)));
    list.replaceChildren();
    if (!visible.length) {
      const msg = T(S.filter === 'done' ? 'لا توجد مهام مكتملة بعد.' : S.filter === 'open' && S.tasks.length ? 'أنجزت كل المهام. أحسنت!' : 'لا توجد مهام بعد. اضغط «إضافة مهمة» لإنشاء أول مهمة.');
      list.append(el('li', 'empty', msg));
    } else if (S.filter === 'done') {
      for (const t of visible) list.append(renderTask(t));
    } else {
      renderGrouped(visible);
    }
    renderLive();
    window.dispatchEvent(new CustomEvent('noon-focus', { detail: { mode: F.mode, running: F.running } }));
  }

  // ---- prayer-time slots ----
  const SLOTS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const SLOT_LABEL = { '': 'في أي وقت', fajr: 'بعد الفجر', dhuhr: 'بعد الظهر', asr: 'بعد العصر', maghrib: 'بعد المغرب', isha: 'بعد العشاء' };
  // The slot we're in now, and each slot's [start, end) in local hours.
  function slotTimes() {
    const snap = window.noonAstro && window.noonAstro.snapshot(Date.now());
    if (!snap) return null;
    const d = snap.today, ranges = {};
    SLOTS.forEach((k, i) => { ranges[k] = [d[k], i < 4 ? d[SLOTS[i + 1]] : d.fajr + 24]; });
    let current = 'isha';
    for (const k of SLOTS) if (snap.nowH >= ranges[k][0] && snap.nowH < ranges[k][1]) current = k;
    if (snap.nowH < d.fajr) current = 'isha';
    return { ranges, current, fmt: snap.fmtHM };
  }
  function renderGrouped(visible) {
    const times = slotTimes();
    // Start from the current slot so what's next is on top.
    const order = [''].concat(times ? SLOTS.slice(SLOTS.indexOf(times.current)).concat(SLOTS.slice(0, SLOTS.indexOf(times.current))) : SLOTS);
    const anySlot = visible.some((t) => t.slot);
    for (const key of order) {
      const group = visible.filter((t) => (t.slot || '') === key);
      if (!group.length) continue;
      if (anySlot) {
        const head = el('li', 'slot-head');
        head.append(el('span', 'slot-name', T(SLOT_LABEL[key])));
        if (key && times) {
          const [a, b] = times.ranges[key];
          head.append(el('span', 'slot-time', `${times.fmt(a)} – ${times.fmt(b)}`));
          if (key === times.current) head.append(el('span', 'slot-now', T('الآن')));
        }
        list.append(head);
      }
      for (const t of group) list.append(renderTask(t));
    }
  }

  function renderSummary() {
    const open = S.tasks.filter((t) => !t.completed).length;
    const today = dayKey();
    const doneToday = S.tasks.filter((t) => t.completed && t.completedAt && dayKey(t.completedAt) === today).length;
    const worked = S.tasks.reduce((sum, t) => sum + spentToday(t), 0);
    const parts = [
      [ar(open), T('مهام حالية')],
      [ar(doneToday), T('أُنجزت اليوم')],
      [fmtDur(worked), T('وقت العمل اليوم')],
      [ar(F.count), T('جلسات تركيز')]
    ];
    const box = $('summary');
    box.replaceChildren(...parts.map(([v, label]) => {
      const s = el('span');
      s.append(el('b', 'num', v), ' ' + label);
      return s;
    }));
  }

  // ---- focus dial (a 60-minute "time timer": the arc is the time left) ----
  const DIAL_C = 120, DIAL_R = 74;
  const focusEl = $('focus'), dial = $('dial'), dialArc = $('dialArc'), knob = $('dialKnob'), grip = $('dialGrip');
  const polar = (deg, r, c = DIAL_C) => {
    const a = (deg - 90) * Math.PI / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  function arcPath(deg) {
    if (deg <= 0.05) return '';
    const [x0, y0] = polar(0, DIAL_R);
    if (deg >= 359.95) {
      const [xh, yh] = polar(180, DIAL_R);
      return `M${x0} ${y0}A${DIAL_R} ${DIAL_R} 0 1 1 ${xh} ${yh}A${DIAL_R} ${DIAL_R} 0 1 1 ${x0} ${y0}`;
    }
    const [x1, y1] = polar(deg, DIAL_R);
    return `M${x0} ${y0}A${DIAL_R} ${DIAL_R} 0 ${deg > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  }
  const NS = 'http://www.w3.org/2000/svg';
  // The round view: a dot for each minute and the minutes 0-55 around the ring, as on a desk timer.
  (function buildTicks() {
    const g = $('dialTicks');
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const [x, y] = polar(i * 6, 90);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      dot.setAttribute('r', major ? 1.6 : 0.8);
      dot.setAttribute('class', 'tick');
      g.append(dot);
      if (!major) continue;
      const [tx, ty] = polar(i * 6, 102);
      const n = document.createElementNS(NS, 'text');
      n.setAttribute('x', tx); n.setAttribute('y', ty);
      n.setAttribute('class', 'dial-num');
      n.textContent = ar(String(i));
      g.append(n);
    }
  })();
  // The digital view: 24 lit segments around the screen, red, orange, green and blue by quarter.
  const CUBE_N = 24, CUBE_COLORS = ['#F0441C', '#FF9F1A', '#8FD14F', '#35B8F0'];
  const cubeSegs = (function buildCube() {
    const svg = $('cubeRing'), r = 45, out = [];
    for (let i = 0; i < CUBE_N; i++) {
      const a0 = i * 15 + 2, a1 = (i + 1) * 15 - 2;
      const [x0, y0] = polar(a0, r, 50), [x1, y1] = polar(a1, r, 50);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`);
      const c = CUBE_COLORS[Math.floor(i / 6)];
      p.setAttribute('stroke', c);
      p.style.color = c;
      svg.append(p);
      out.push(p);
    }
    return out;
  })();
  const cubeDay = (d) => {
    try { return new Intl.DateTimeFormat(I.lang === 'en' ? 'en' : 'ar', { weekday: 'short' }).format(d); } catch (_) { return ''; }
  };

  let noteTimer = null;
  function note(msg) {
    $('focusNote').textContent = msg;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { $('focusNote').textContent = ''; }, 2500);
  }

  // Round dial or large digits: a choice of this device only (like the rest of the focus timer).
  const VIEW_KEY = 'noon-focus-view';
  function setView(v) {
    focusEl.dataset.view = v;
    const b = $('focusView');
    b.setAttribute('aria-pressed', String(v === 'digital'));
    b.textContent = T(v === 'digital' ? 'عرض دائري' : 'عرض رقمي');
  }
  let savedView = 'dial';
  try { savedView = localStorage.getItem(VIEW_KEY) === 'digital' ? 'digital' : 'dial'; } catch (_) {}
  setView(savedView);
  $('focusView').addEventListener('click', () => {
    const v = focusEl.dataset.view === 'digital' ? 'dial' : 'digital';
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch (_) {}
  });

  function renderFocus() {
    const remaining = F.running ? Math.max(0, F.endEpoch - Date.now()) : F.remainingMs;
    const deg = Math.min(360, (remaining / 3600000) * 360);
    focusEl.dataset.mode = F.mode;
    focusEl.classList.toggle('is-running', F.running);
    dialArc.setAttribute('d', arcPath(deg));
    const [kx, ky] = polar(deg, DIAL_R);
    knob.setAttribute('cx', kx);
    knob.setAttribute('cy', ky);
    grip.style.left = `${(kx / 240) * 100}%`;
    grip.style.top = `${(ky / 240) * 100}%`;
    const mins = F.durations[F.mode];
    knob.setAttribute('aria-valuenow', String(mins));
    knob.setAttribute('aria-valuetext', `${ar(mins)} ${T('دقيقة')}`);
    knob.setAttribute('aria-disabled', String(F.running));
    $('focusTime').textContent = fmtTimer(remaining);
    const left = remaining / Math.max(F.totalMs, remaining, 1);
    $('focusBar').style.width = `${Math.min(100, left * 100)}%`;
    const lit = remaining > 0 ? Math.ceil(left * CUBE_N - 1e-9) : 0;
    cubeSegs.forEach((p, i) => p.classList.toggle('on', i < lit));
    const now = new Date();
    $('cubeSub').textContent = `${cubeDay(now)} ⁦${ar(`${pad(now.getHours())}:${pad(now.getMinutes())}`)}⁩`;
    const paused = !F.running && F.remainingMs < F.totalMs;
    focusEl.classList.toggle('is-paused', paused);
    paintPresets();
    for (const b of presetBtns) b.setAttribute('aria-pressed', String(!paused && !F.running && b.dataset.min * 60000 === F.totalMs));
    $('dialHint').textContent = T(F.running ? 'اضغط للإيقاف المؤقت' : paused ? 'اضغط للاستئناف' : 'اضغط للبدء');
    $('focusToggle').setAttribute('aria-label', T(F.running ? 'إيقاف مؤقت' : paused ? 'استئناف' : 'ابدأ الجلسة'));
    $('focusMode').textContent = MODE_LABEL[F.mode];
    document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === F.mode)));
    const cyc = $('cycle');
    const filled = F.count % LONG_EVERY || (F.count ? LONG_EVERY : 0);
    cyc.replaceChildren(...Array.from({ length: LONG_EVERY }, (_, i) => el('i', i < filled ? 'on' : '')));
    const cur = taskById(S.track.taskId);
    $('focusTask').textContent = F.mode !== 'focus'
      ? T('خذ استراحة بعيداً عن الشاشة.')
      : cur ? `${T('تعمل على:')} ${cur.title}` : T('اضغط ▶ بجانب أي مهمة لتبدأ التركيز عليها.');
  }

  function renderLive() {
    renderSummary();
    renderFocus();
    if (S.track.taskId !== null) {
      const li = list.querySelector(`.task[data-id="${S.track.taskId}"]`);
      const t = taskById(S.track.taskId);
      if (li && t) fillMeta(li, t);
    }
  }

  // ---- form ----
  let editingId = null;
  function openForm(task) {
    if (window.noonUI) window.noonUI.show('todo');
    editingId = task ? task.id : null;
    $('formTitle').textContent = T(task ? 'تعديل المهمة' : 'إضافة مهمة');
    $('submitBtn').textContent = T(task ? 'حفظ التعديلات' : 'إضافة المهمة');
    fTitle.value = task ? task.title : '';
    fDesc.value = task ? task.description : '';
    fEst.value = task && task.estimateMin ? task.estimateMin : '';
    fSubs.value = task ? task.subtasks.map((s) => s.title).join('\n') : '';
    fDone.checked = task ? task.completed : false;
    fSlot.value = task ? task.slot : '';
    showError('');
    form.hidden = false;
    fTitle.focus();
  }
  function closeForm() { form.hidden = true; editingId = null; }
  function showError(msg) {
    eTitle.textContent = msg;
    eTitle.hidden = !msg;
    fTitle.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function setCompleted(t, done) {
    t.completed = done;
    t.completedAt = done ? Date.now() : null;
    if (done && S.track.taskId === t.id) clearCurrent();
    // A finished task needs no more reminding.
    if (done && window.noonReminders) window.noonReminders.dropFor('task', String(t.id));
  }

  $('addBtn').addEventListener('click', () => openForm(null));
  $('langBtn').addEventListener('click', () => (window.noonSettings && window.noonSettings.open ? window.noonSettings.open('lang') : I.setLang(I.isAr ? 'en' : 'ar')));
  $('cancelBtn').addEventListener('click', closeForm);

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const title = fTitle.value.trim();
    if (!title) return showError(T('اكتب عنواناً للمهمة.'));
    if (S.tasks.some((t) => t.id !== editingId && t.title.toLowerCase() === title.toLowerCase())) {
      return showError(T('توجد مهمة بنفس العنوان. اختر عنواناً مختلفاً.'));
    }
    const estimateMin = Math.max(0, Math.round(Number(fEst.value) || 0));
    const subTitles = fSubs.value.split('\n').map((s) => s.trim()).filter(Boolean);
    const existing = editingId !== null ? taskById(editingId) : null;
    const subtasks = subTitles.map((st, i) => {
      const prev = existing && existing.subtasks.find((s) => s.title === st);
      return prev || { id: uid() + i, title: st, done: false };
    });
    if (existing) {
      Object.assign(existing, { title, description: fDesc.value.trim(), estimateMin, subtasks, slot: fSlot.value });
      if (existing.completed !== fDone.checked) setCompleted(existing, fDone.checked);
    } else {
      const t = normalizeTask({ id: uid(), title, description: fDesc.value.trim(), estimateMin, subtasks, slot: fSlot.value, createdAt: Date.now() });
      if (fDone.checked) setCompleted(t, true);
      S.tasks.push(t);
    }
    save(); closeForm(); render();
  });

  // ---- list interactions ----
  let confirmTimer = null;
  list.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.closest('.task').dataset.id);
    const t = taskById(id);
    if (!t) return;
    const act = btn.dataset.act;
    if (act === 'toggle') {
      setCompleted(t, !t.completed);
    } else if (act === 'track') {
      workOn(id);
    } else if (act === 'edit') {
      openForm(t);
      form.scrollIntoView({ behavior: window.noonA11y.scroll(), block: 'nearest' });
      return;
    } else if (act === 'delete') {
      if (!btn.classList.contains('confirming')) {
        list.querySelectorAll('.confirming').forEach((b) => { b.classList.remove('confirming'); b.textContent = T('حذف'); });
        btn.classList.add('confirming');
        btn.textContent = T('تأكيد الحذف');
        clearTimeout(confirmTimer);
        confirmTimer = setTimeout(() => { btn.classList.remove('confirming'); btn.textContent = T('حذف'); }, 3000);
        return;
      }
      clearTimeout(confirmTimer);
      if (S.track.taskId === id) clearCurrent();
      S.tasks = S.tasks.filter((x) => x.id !== id);
      if (window.noonReminders) window.noonReminders.dropFor('task', String(id));
      if (editingId === id) closeForm();
    }
    save(); render();
  });

  list.addEventListener('change', (ev) => {
    const cb = ev.target;
    if (cb.dataset.act !== 'sub') return;
    const t = taskById(Number(cb.closest('.task').dataset.id));
    const s = t && t.subtasks.find((x) => String(x.id) === cb.dataset.sub);
    if (!s) return;
    s.done = cb.checked;
    cb.closest('li').className = s.done ? 'sub-done' : '';
    save();
  });

  list.addEventListener('keydown', (ev) => {
    const inp = ev.target;
    if (inp.dataset.act !== 'subadd' || ev.key !== 'Enter') return;
    ev.preventDefault();
    const title = inp.value.trim();
    const t = taskById(Number(inp.closest('.task').dataset.id));
    if (!title || !t) return;
    t.subtasks.push({ id: uid(), title, done: false });
    save(); render();
    const again = $(`subadd-${t.id}`);
    if (again) again.focus();
  });

  document.querySelector('.filter').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-filter]');
    if (!b) return;
    S.filter = b.dataset.filter;
    save(); render();
  });

  // ---- focus controls ----
  function toggleFocus() {
    if (F.running) focusPause(); else focusStart();
    save(); render();
  }
  // Sessions can be up to three hours ("+5" past the dial's hour); the clock's ring shows each
  // hour after the first on its own ring further in (js/clock.js).
  const MAX_FOCUS_MIN = 180;
  function setDuration(m) {
    m = Math.min(MAX_FOCUS_MIN, Math.max(1, Math.round(m)));
    if (isPaused()) logUnfinished(); // a new length starts the session over
    F.durations[F.mode] = m;
    F.remainingMs = F.totalMs = m * 60000;
    save(); renderFocus();
  }
  // A paused session keeps the time already done: only what is left grows or shrinks.
  function nudgePaused(min) {
    const add = Math.max(60000 - F.remainingMs, Math.min(MAX_FOCUS_MIN * 60000 - F.remainingMs, min * 60000));
    F.remainingMs += add;
    F.totalMs += add;
    save(); renderFocus();
  }
  const isPaused = () => !F.running && F.remainingMs < F.totalMs;
  const blockedWhileRunning = () => {
    if (!F.running) return false;
    note(T('أوقف المؤقت أولاً لتغيير المدة.'));
    return true;
  };

  $('focusToggle').addEventListener('click', toggleFocus);
  function skipFocus() { focusFinish(false); save(); render(); }
  function resetFocus() {
    logUnfinished();
    if (F.running && F.mode === 'focus') stopTracking();
    F.running = false;
    F.remainingMs = F.totalMs = modeMs(F.mode);
    save(); render();
  }
  function switchMode(mode) {
    if (mode === F.mode) return;
    logUnfinished();
    if (F.running) focusPause();
    setMode(mode, false);
    save(); render();
  }
  function plusFive(at) {
    if (F.running) {
      const end = Math.min(F.endEpoch + 5 * 60000, (at || Date.now()) + MAX_FOCUS_MIN * 60000);
      F.totalMs += end - F.endEpoch;
      F.endEpoch = end;
      // render() also sends 'noon-focus', which moves the phone's end-of-session notice (js/native.js).
      save(); render();
    } else if (isPaused()) {
      nudgePaused(5);
    } else {
      setDuration(Math.round(F.remainingMs / 60000) + 5);
    }
  }
  // Quick lengths for each kind of session, with − and + around them.
  const PRESETS = { focus: [15, 25, 45, 60, 90], short: [3, 5, 10], long: [15, 20, 30] };
  const presetBox = $('focusPresets');
  let presetBtns = [], presetMode = null;
  function stepDuration(sign) {
    const step = F.mode === 'focus' ? 5 : 1;
    if (isPaused()) return nudgePaused(sign * step);
    const m = F.durations[F.mode];
    // From 23 the + goes to 25 and the − to 20: steps land on round numbers.
    setDuration(sign > 0 ? Math.floor(m / step) * step + step : Math.ceil(m / step) * step - step);
  }
  function paintPresets() {
    if (presetMode === F.mode) return;
    presetMode = F.mode;
    const mk = (cls, text, label, fn) => {
      const b = el('button', cls, text);
      b.type = 'button';
      if (label) b.setAttribute('aria-label', label);
      b.addEventListener('click', fn);
      return b;
    };
    presetBtns = PRESETS[F.mode].map((m) => {
      const b = mk('', ar(m), `${ar(m)} ${T('دقيقة')}`, () => { if (!blockedWhileRunning()) setDuration(m); });
      b.dataset.min = m;
      return b;
    });
    presetBox.replaceChildren(
      mk('preset-step', '−', T('أقل'), () => { if (!blockedWhileRunning()) stepDuration(-1); }),
      ...presetBtns,
      mk('preset-step', '+', T('أكثر'), () => { if (!blockedWhileRunning()) stepDuration(1); }));
  }
  $('focusSkip').addEventListener('click', skipFocus);
  $('focusReset').addEventListener('click', resetFocus);
  $('focusPlus').addEventListener('click', () => plusFive());

  // Used by the full-screen focus mode and the prayer alerts.
  window.noonFocusControl = {
    toggle: toggleFocus,
    pause() { if (F.running) { focusPause(); save(); render(); } },
    skip: skipFocus,
    reset: resetFocus,
    plus5: () => plusFive(),
    setMode: switchMode,
    opts: () => Object.assign({}, opts),
    setOpt(k, on) { opts[k] = !!on; try { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); } catch (_) {} window.dispatchEvent(new CustomEvent('noon-focus-opts')); },
    takePresses: () => heard(() => {}),
    toggleSubtask(taskId, subId) {
      const t = taskById(taskId);
      const s = t && t.subtasks.find((x) => x.id === subId);
      if (!s) return;
      s.done = !s.done;
      save(); render();
    },
    setMinutes(m) { if (!F.running) setDuration(m); },
    step(sign) { if (!F.running) stepDuration(sign); },
    presets: () => PRESETS[F.mode].slice(),
    state() {
      const total = Math.max(F.totalMs, 1);
      const remaining = F.running ? Math.max(0, F.endEpoch - Date.now()) : F.remainingMs;
      const cur = taskById(S.track.taskId);
      return {
        mode: F.mode, running: F.running, paused: isPaused(), remaining, total, minutes: F.durations[F.mode], count: F.count, every: LONG_EVERY,
        label: MODE_LABEL[F.mode],
        task: cur ? { id: cur.id, title: cur.title, subtasks: cur.subtasks.map((x) => ({ id: x.id, title: x.title, done: x.done })) } : null
      };
    }
  };
  document.querySelector('.modes').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-mode]');
    if (b) switchMode(b.dataset.mode);
  });

  // Drag the knob (or anywhere on the ring) to set the minutes, like a kitchen timer.
  let dragging = false, lastMin = null;
  function minutesAt(ev) {
    const r = dial.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 240 - DIAL_C;
    const y = ((ev.clientY - r.top) / r.height) * 240 - DIAL_C;
    let deg = Math.atan2(x, -y) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    let m = Math.round(deg / 6);
    // Don't jump across 12 o'clock: stick at 60 or 1 when the drag wraps.
    if (lastMin !== null) {
      if (lastMin >= 45 && m <= 15) m = 60;
      else if (lastMin <= 15 && m >= 45) m = 1;
    }
    if (m === 0) m = lastMin !== null && lastMin >= 30 ? 60 : 1;
    return m;
  }
  // On touch screens a swipe across the dial scrolls the page: fingers drag the
  // knob (through a larger invisible grip) and a tap on the ring sets the minutes.
  let touchTap = false;
  function startDrag(ev, target) {
    if (blockedWhileRunning()) return;
    dragging = true;
    // The press itself goes where it lands; only a drag that then crosses 12 o'clock sticks at 60 or 1.
    lastMin = null;
    target.setPointerCapture(ev.pointerId);
    dial.classList.add('dragging');
    const m = minutesAt(ev);
    lastMin = m;
    setDuration(m);
    ev.preventDefault();
  }
  dial.addEventListener('pointerdown', (ev) => {
    touchTap = ev.pointerType === 'touch';
    if (!touchTap) startDrag(ev, dial);
  });
  dial.addEventListener('click', (ev) => {
    if (!touchTap || blockedWhileRunning()) return;
    touchTap = false;
    lastMin = null;
    setDuration(minutesAt(ev));
  });
  grip.addEventListener('pointerdown', (ev) => startDrag(ev, grip));
  const moveDrag = (ev) => {
    if (!dragging) return;
    const m = minutesAt(ev);
    if (m !== lastMin) { lastMin = m; setDuration(m); }
  };
  const endDrag = () => { dragging = false; lastMin = null; dial.classList.remove('dragging'); };
  for (const t of [dial, grip]) {
    t.addEventListener('pointermove', moveDrag);
    t.addEventListener('pointerup', endDrag);
    t.addEventListener('pointercancel', endDrag);
  }

  $('dialWrap').addEventListener('wheel', (ev) => {
    ev.preventDefault();
    if (blockedWhileRunning()) return;
    const d = ev.deltaY < 0 ? 1 : -1;
    if (isPaused()) nudgePaused(d); else setDuration(F.durations[F.mode] + d);
  }, { passive: false });

  knob.addEventListener('keydown', (ev) => {
    const steps = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 };
    let m = null;
    if (ev.key in steps) m = F.durations[F.mode] + steps[ev.key];
    else if (ev.key === 'Home') m = 1;
    else if (ev.key === 'End') m = 60;
    if (m === null) return;
    ev.preventDefault();
    if (blockedWhileRunning()) return;
    setDuration(m);
  });

  // ---- keyboard shortcuts ----
  document.addEventListener('keydown', (ev) => {
    const tag = ev.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (ev.key === 'Escape' && !form.hidden) { closeForm(); return; }
    if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.code === 'KeyN') { ev.preventDefault(); openForm(null); }
    // Space starts/pauses the timer only from the tasks tab or the timer itself: elsewhere
    // (the Mushaf, a book) it keeps scrolling the page.
    else if (ev.code === 'Space' && tag !== 'BUTTON' && !document.querySelector('[aria-modal="true"]:not([hidden])')) {
      const tab = document.querySelector('.views [aria-selected="true"]');
      if (!focusEl.contains(ev.target) && tab && tab.dataset.view !== 'tasks') return;
      ev.preventDefault(); toggleFocus();
    }
  });

  // ---- buttons on the phone's running notification (FocusPlugin, in the app) ----
  // Pressed while the page slept, they wait on the phone with their time. They are applied before a
  // session counts as finished: one paused from the notification an hour ago did not run to its end.
  const Phone = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Focus) || null;
  let hearing = false, again = false;
  function heard(then) {
    if (!Phone) { then(); return; }
    if (hearing) { again = true; return; } // asked once more after this answer
    hearing = true;
    const session = () => `${F.mode} ${F.startEpoch} ${F.running}`, asked = session();
    let gone = false; // a phone that is slow to answer must not hold the timer
    const on = () => { if (gone) return; gone = true; hearing = false; then(); if (again) { again = false; heard(() => {}); } };
    const go = (r) => {
      if (gone && session() !== asked) return; // too late: they were for a session that is over
      const list = (r && r.presses) || [];
      const now = (p) => p.at >= F.startEpoch && p.at < F.endEpoch; // pressed during the session that runs
      for (const p of list) {
        if (p.act === 'pause' && F.running && now(p)) focusPause(p.at);
        else if (p.act === 'resume' && !F.running && F.remainingMs > 0) focusStart(p.at);
        else if (p.act === 'plus' && (!F.running || now(p))) plusFive(p.at);
      }
      if (list.length) { window.dispatchEvent(new CustomEvent('noon-focus-presses')); save(); render(); }
      on();
    };
    setTimeout(on, 3000);
    Phone.take().then(go, on);
  }
  function finishDue() {
    if (!F.running || Date.now() < F.endEpoch) return;
    const late = Date.now() > F.endEpoch + 60000;
    focusFinish(true, late);
    if (!late) chime(); // no chime for a session that ended long ago
    save(); render();
  }

  // ---- tick ----
  let lastSlot = null, lastLive = 0;
  function tick() {
    if (F.day !== dayKey()) { F.day = dayKey(); F.count = 0; }
    if (F.running && Date.now() >= F.endEpoch) { heard(finishDue); return; }
    commitTracking();
    // Move the "now" label when the next prayer comes in.
    const slotNow = (slotTimes() || {}).current;
    if (slotNow !== lastSlot) { lastSlot = slotNow; render(); return; }
    // Nothing running: no figure on the screen moves by the second and there is nothing to save.
    if (!F.running && !isTracking() && Date.now() - lastLive < 30000) return;
    lastLive = Date.now();
    if (!document.hidden) renderLive();
    if ((F.running || isTracking()) && Date.now() - lastSave > 5000) save();
  }
  setInterval(tick, 500);
  // Another tab or window of the app saved the tasks: this one takes them (its own timer and form stay), so the
  // next save here does not write an older list over a task added there.
  function adopt() {
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (_) {}
    if (raw === null || raw === lastRaw) return;
    let saved = null;
    try { saved = JSON.parse(raw); } catch (_) { return; }
    if (!saved || !Array.isArray(saved.tasks)) return;
    lastRaw = raw;
    S.tasks = saved.tasks.map(normalizeTask);
    if (S.track.taskId !== null && !taskById(S.track.taskId)) clearCurrent();
    if (editingId !== null && !taskById(editingId)) closeForm();
    render();
  }
  window.addEventListener('storage', (ev) => { if (ev.key === STORE_KEY) adopt(); });
  // Coming back to this tab: first what another tab saved meanwhile, and no save of this tab's older copy.
  document.addEventListener('visibilitychange', () => { if (document.hidden) { commitTracking(); save(); } else adopt(); });
  window.addEventListener('pagehide', () => { commitTracking(); save(); });

  // Resuming after the page was closed: don't credit the closed period as work,
  // and drop a focus session that ended long ago.
  if (isTracking()) S.track.since = Date.now();
  // A focus session that ran to its end while the page was closed still counts (in the report too);
  // the break after it waits for a press instead of having run out unseen.
  heard(() => {
    if (!F.running || Date.now() <= F.endEpoch + 60000) return;
    if (F.mode === 'focus') {
      if (dayKey(F.endEpoch) === dayKey()) F.count += 1;
      logSession(Math.round((F.endEpoch - F.startEpoch) / 60000), true);
      stopTracking();
      setMode(F.count > 0 && F.count % LONG_EVERY === 0 ? 'long' : 'short', false);
    } else setMode('focus', false);
    if (Phone) { save(); render(); } // in the app the answer comes after the first drawing
  });

  // Used by sync.js to read the task list and to swap in a merged one.
  window.noonTasks = {
    get: () => S.tasks,
    add(title, extra) {
      title = String(title || '').trim().slice(0, 255);
      if (!title) return null;
      let name = title, n = 2;
      while (S.tasks.some((t) => t.title.toLowerCase() === name.toLowerCase())) name = `${title} (${n++})`;
      const t = normalizeTask(Object.assign({ id: uid(), title: name, createdAt: Date.now() }, extra || {}));
      S.tasks.push(t);
      save(); render();
      return t;
    },
    // For js/sync.js: was the saved list unreadable, and the sample tasks as this device first wrote them.
    unreadable: () => unreadable,
    recovered() { unreadable = false; try { localStorage.removeItem(UNREADABLE_KEY); } catch (_) {} },
    seeds() { try { const l = JSON.parse(localStorage.getItem(SEEDS_KEY)); return Array.isArray(l) ? l : []; } catch (_) { return []; } },
    set(tasks) {
      S.tasks = tasks.map(normalizeTask);
      if (S.track.taskId !== null && !taskById(S.track.taskId)) clearCurrent();
      if (editingId !== null && !taskById(editingId)) closeForm();
      save(); render();
    }
  };

  // Reminders (js/reminders.js) load after this file: draw the ⏰ buttons once they are there.
  window.addEventListener('noon-reminders', () => render());
  render();
})();
