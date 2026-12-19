// ---------- Phones and narrow windows: the bottom navigation and the "More" sheet ----------
// Four places at the thumb (my day, Mushaf, Listen, every section) instead of the grid of ten tabs;
// "More" holds the other sections and tools. The sound bar appears only while a sound plays or
// when opened from here. Wide screens keep the tabs and show none of this (CSS).
(() => {
  'use strict';
  const { T, I, el, button, show, go } = window.noonUI;
  const SVG = {
    group: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3A4.5 4.5 0 0 1 20.5 19"/></g>',
    home: '<path d="M4 11l8-6.5 8 6.5V20h-5.5v-5.5h-5V20H4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
    more: '<g fill="currentColor"><circle cx="6" cy="6" r="1.9"/><circle cx="12" cy="6" r="1.9"/><circle cx="18" cy="6" r="1.9"/><circle cx="6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18" cy="12" r="1.9"/><circle cx="6" cy="18" r="1.9"/><circle cx="12" cy="18" r="1.9"/><circle cx="18" cy="18" r="1.9"/></g>',
    qibla: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor"/>',
    sounds: '<path d="M4 13v-1a8 8 0 0 1 16 0v1M4 13h3v6H4zM17 13h3v6h-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    focus: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M9.5 3h5"/></g>',
    bell: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></g>',
    gear: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.8l1.6 2.3 2.7-.6.6 2.7 2.3 1.6-1.2 2.5 1.2 2.5-2.3 1.6-.6 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.6-2.7-2.3-1.6L6 12.7 4.8 10.2l2.3-1.6.6-2.7 2.7.6z"/><circle cx="12" cy="12" r="3"/></g>'
  };
  // A tab's own icon, copied from the tab bar, so both always match.
  const tabIcon = (view) => {
    const s = document.querySelector(`.views [data-view="${view}"] svg`);
    return s ? s.cloneNode(true) : null;
  };
  const svg = (name) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = SVG[name];
    return s;
  };

  // ---- the bar ----
  const nav = el('nav', 'bnav');
  nav.setAttribute('aria-label', T('التنقل'));
  nav.dir = I.dir;
  const ITEMS = [['home', 'يومي'], ['quran', 'المصحف'], ['listen', 'استماع'], ['more', 'كل الأقسام']];
  ITEMS.forEach(([id, label]) => {
    const b = button('bnav-item', '', () => pick(id));
    b.dataset.to = id;
    b.append(id === 'home' || id === 'more' ? svg(id) : tabIcon(id) || svg('more'), el('span', '', T(label)));
    nav.append(b);
  });
  document.body.append(nav);

  function mark(id) {
    nav.querySelectorAll('.bnav-item').forEach((b) => b.setAttribute('aria-current', String(b.dataset.to === id)));
  }
  function pick(id) {
    if (id === 'more') { openSheet(); return; }
    closeSheet();
    if (id === 'home') {
      // Already home: back to its top. From another screen: back home (a step back in the history).
      if (document.body.dataset.screen === 'home') scrollTo({ top: 0, behavior: (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm')) ? 'auto' : 'smooth' });
      else window.noonUI.home();
      mark('home');
      return;
    }
    go(id);
  }
  const current = () => (window.noonUI.currentView ? window.noonUI.currentView() : 'tasks');
  // The bar shows where you are: a section from «المزيد» lights «المزيد», and the sheet marks it too.
  const markCurrent = () => {
    const v = current();
    mark(['quran', 'listen'].includes(v) ? v : v === 'tasks' ? 'home' : 'more');
    grid.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.view === v)));
  };
  window.addEventListener('noon-view', markCurrent);

  // ---- the "More" sheet ----
  const veil = el('div', 'more-veil'); veil.hidden = true;
  const sheet = el('div', 'more'); sheet.hidden = true;
  sheet.dir = I.dir;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', T('كل الأقسام'));
  const grid = el('div', 'more-groups');
  SVG.full = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>';
  // Every section and tool, by what it is for. A name with «!» is a tool opened from here, not a section.
  const GROUPS = [
    ['العبادة', [['adhkar', 'الأذكار'], ['habits', 'عادات وصلواتي'], ['!qibla', 'القبلة'], ['calendar', 'التقويم'], ['tools', 'الأدوات'], ['!group', 'تحدٍّ جماعي']]],
    ['القراءة والحفظ', [['library', 'المكتبة'], ['cards', 'كروت'], ['notes', 'ملاحظات']]],
    ['المهام والتركيز', [['tasks', 'المهام'], ['!focus', 'الساعة والتركيز'], ['!sounds', 'أصوات التركيز'], ['!full', 'وضع التركيز'], ['!bell', 'تذكيراتي'], ['report', 'تقرير']]],
    ['التطبيق', [['!gear', 'الإعدادات']]]
  ];
  const RUN = {
    qibla: () => window.noonQibla && window.noonQibla.open(),
    group: () => window.noonChallenge && window.noonChallenge.open(),
    focus: () => go('clock'),
    sounds: () => openSounds(),
    full: () => window.noonFocusMode && window.noonFocusMode.open(),
    bell: () => window.noonReminders && window.noonReminders.open(),
    gear: () => window.noonSettings && window.noonSettings.open()
  };
  // The tasks are the lower part of the home screen.
  function toTasks() {
    if (document.body.dataset.screen !== 'home') window.noonUI.home();
    setTimeout(() => { const h = document.querySelector('.todo-head'); if (h) h.scrollIntoView({ block: 'start' }); }, 150);
  }
  GROUPS.forEach(([name, items]) => {
    const g = el('div', 'more-grid');
    items.forEach(([id, label]) => {
      const own = id[0] === '!' ? id.slice(1) : '';
      const b = button('more-item', '', () => { closeSheet(); if (own) RUN[own](); else if (id === 'tasks') toTasks(); else go(id); });
      if (!own) b.dataset.view = id;
      b.append(own ? svg(own) : tabIcon(id) || svg('more'), el('span', '', T(label)));
      g.append(b);
    });
    grid.append(el('h3', 'more-name', T(name)), g);
  });
  const grab = el('span', 'more-grab');
  sheet.append(grab, el('h2', 'more-title', T('كل الأقسام')), grid);
  document.body.append(veil, sheet);
  markCurrent();
  let sheetOpen = false;
  function openSheet() {
    sheetOpen = true;
    veil.hidden = sheet.hidden = false;
    document.body.classList.add('more-open');
    mark('more');
  }
  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false;
    veil.hidden = sheet.hidden = true;
    document.body.classList.remove('more-open');
    markCurrent();
  }
  veil.addEventListener('click', closeSheet);
  document.addEventListener('keydown', (ev) => { if (sheetOpen && ev.key === 'Escape') { ev.stopPropagation(); closeSheet(); } }, true);
  // The phone's back key closes the sheet first.
  const before = window.noonBack;
  window.noonBack = () => { if (sheetOpen) { closeSheet(); return true; } return before ? before() : false; };

  // ---- home: when the clock scrolls away, a slim bar keeps the time and the next prayer ----
  const mini = button('mini-clock', '', () => scrollTo({ top: 0, behavior: (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm')) ? 'auto' : 'smooth' }), T('العودة إلى الساعة'));
  mini.dir = I.dir;
  const miniTime = el('b', 'mini-time'), miniNext = el('span', 'mini-next');
  mini.append(miniTime, miniNext);
  mini.hidden = true;
  document.body.append(mini);
  const pane = document.querySelector('.day-next') || document.getElementById('clockPane');
  const PHONE = matchMedia('(max-width: 860px)');
  let clockSeen = true, miniTimer = 0;
  function paintMini() {
    const snap = window.noonAstro && window.noonAstro.snapshot(Date.now());
    if (!snap) return;
    miniTime.textContent = snap.timeHere;
    const iq = window.noonPrayerAlerts && window.noonPrayerAlerts.iqamahNow && window.noonPrayerAlerts.iqamahNow();
    if (iq) { miniNext.textContent = `${T('الإقامة')}: ${iq.name} · ${iq.leftText}`; return; }
    miniNext.textContent = snap.next ? `${T('الصلاة القادمة')}: ${snap.next.name} ${snap.next.time}${snap.next.inText ? ` · ${snap.next.inText}` : ''}` : '';
  }
  function updateMini() {
    const on = PHONE.matches && !clockSeen && document.body.dataset.screen === 'home';
    mini.hidden = !on;
    clearInterval(miniTimer);
    if (on) { paintMini(); miniTimer = setInterval(paintMini, 15000); }
  }
  if (pane && window.IntersectionObserver) {
    new IntersectionObserver((entries) => { clockSeen = entries[entries.length - 1].isIntersecting; updateMini(); }, { rootMargin: '-80px 0px 0px 0px' }).observe(pane);
  }
  window.addEventListener('noon-view', updateMini);
  PHONE.addEventListener('change', updateMini);

  // ---- the sound bar: shown while a sound plays, or when opened from "More" ----
  function openSounds() {
    document.body.classList.add('dock-open');
    const t = document.getElementById('dockToggle');
    if (t && t.getAttribute('aria-expanded') !== 'true') t.click();
  }
  const toggle = document.getElementById('dockToggle');
  if (toggle) toggle.addEventListener('click', () => setTimeout(() => {
    if (toggle.getAttribute('aria-expanded') !== 'true') document.body.classList.remove('dock-open');
  }, 0));
})();
