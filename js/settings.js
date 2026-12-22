// ---------- Settings: one screen for everything the app can be set to, laid out like Android's ----------
// The existing panels (location and prayer times, the adhan and alerts, appearance, account sync,
// the version) move into its pages, each keeping its own code; this file arranges and navigates.
// The phone's back button steps back through the pages (browser history).
(() => {
  'use strict';
  const { T, I, $, el, button } = window.noonUI;

  const ICONS = {
    timer: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.8h5M12 2.8V6"/></g>',
    eye: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></g>',
    globe: '<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/></g>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.4" fill="currentColor"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5zM10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.3 0 2-.9 1.6-2-.4-1.2.3-2.4 1.6-2.4H17a4 4 0 0 0 4-4C21 7 17 3 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="11.5" r="1.3" fill="currentColor"/><circle cx="10" cy="7.5" r="1.3" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1.3" fill="currentColor"/>',
    font: '<path d="M4 19L9.5 5h1L16 19M6.2 14h7.6M16.5 19c0-2.4 1.2-3.6 3.2-3.6 1 0 1.8.3 2.3.8V19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-8A6 6 0 0 0 6.4 9.2 4.7 4.7 0 0 0 7 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    info: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/></g>',
    back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    chevron: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    cards: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="4" width="7.5" height="7" rx="2"/><rect x="13" y="4" width="7.5" height="7" rx="2"/><rect x="3.5" y="13" width="7.5" height="7" rx="2"/><rect x="13" y="13" width="7.5" height="7" rx="2"/></g>',
    gear: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.8l1.6 2.3 2.7-.6.6 2.7 2.3 1.6-1.2 2.5 1.2 2.5-2.3 1.6-.6 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.6-2.7-2.3-1.6L6 12.7 4.8 10.2l2.3-1.6.6-2.7 2.7.6z"/><circle cx="12" cy="12" r="3"/></g>'
  };
  function icon(name, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = ICONS[name];
    return s;
  }

  // ---- the screen ----
  const root = el('div', 'st');
  root.id = 'settingsScreen';
  root.hidden = true;
  root.dir = I.dir;
  root.lang = I.lang;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  const barTitle = el('h2', 'st-title');
  const backBtn = button('st-back', '', () => history.back(), T('رجوع'));
  backBtn.append(icon('back'));
  const bar = el('header', 'st-bar');
  bar.append(backBtn, barTitle);
  const body = el('div', 'st-body');
  const store = el('div'); store.hidden = true; // pages not on screen keep their panels here
  // The welcome steps' footer: where you are, and the way on.
  const foot = el('footer', 'st-foot'); foot.hidden = true;
  const dots = el('span', 'st-dots');
  const skip = button('link-btn st-skip', T('تخطي'), () => finishWizard());
  const next = button('btn btn-primary st-next', T('التالي'), () => nextStep());
  foot.append(skip, dots, next);
  root.append(bar, body, foot, store);
  document.body.append(root);

  // The panels that move in. The adhan settings leave the location panel for a page of their own.
  const pa = document.querySelector('#placePanel .pa-box');
  const versionLine = document.querySelector('.app-version');
  const shortcuts = document.querySelector('.shortcuts');
  [pa, $('placePanel'), $('lookPanel'), $('syncPanel'), versionLine, shortcuts].forEach((n) => { if (n) store.append(n); });

  const lookName = () => {
    const m = (window.noonLook && window.noonLook.get().mode) || 'auto';
    return T({ auto: 'تلقائي (حسب الجهاز)', light: 'فاتح', dark: 'داكن' }[m] || 'تلقائي (حسب الجهاز)');
  };
  const fontNames = () => {
    const L = window.noonLook, g = L.get();
    const ar = (L.fonts.ar.find((f) => f[0] === g.fontAr) || L.fonts.ar[0]);
    const en = (L.fonts.en.find((f) => f[0] === g.fontEn) || L.fonts.en[0]);
    return `${I.latin ? ar[1] : ar[2]}${I.sep}${en[1] || T('مثل الخط العربي')}`;
  };
  const PAGES = {
    lang: { title: 'اللغة', icon: 'globe', sub: () => I.langs.find((l) => l.code === I.lang).name, build: buildLang },
    place: { title: 'الموقع ومواقيت الصلاة', icon: 'pin', sub: () => $('placeName').textContent, node: () => $('placePanel'), open: () => window.noonPlace && window.noonPlace.open() },
    adhan: { title: 'الأذان والتنبيهات', icon: 'bell', node: () => pa,
      sub: () => (window.noonDevice && window.noonDevice.status() && !window.noonDevice.ok() ? `⚠ ${T('يحتاج ضبطاً')}` : T($('paEnabled').checked ? 'مفعّلة' : 'متوقفة')) },
    look: { title: 'المظهر والساعة', icon: 'palette', sub: lookName, node: () => $('lookPanel'), open: () => window.noonLook.open() },
    fonts: { title: 'الخطوط', icon: 'font', sub: fontNames, build: buildFonts },
    a11y: { title: 'سهولة الاستخدام', icon: 'eye', sub: a11yName, build: buildA11y },
    focus: { title: 'جلسة التركيز', icon: 'timer', sub: () => T(window.noonFocusControl.opts().auto ? 'الجلسات تتتابع تلقائياً' : 'كل جلسة تبدأ بضغطة'), build: buildFocus },
    today: { title: 'كروت يومي', icon: 'cards', sub: () => (window.noonToday ? `${I.num(window.noonToday.cards().length)} ${T('كروت ظاهرة')}` : ''), build: (box) => window.noonToday && window.noonToday.buildSettings(box) },
    account: { title: 'الحساب والمزامنة', icon: 'cloud', sub: () => $('syncLabel').textContent, node: () => $('syncPanel') },
    about: { title: 'حول التطبيق', icon: 'info', sub: () => $('appVersion').textContent, build: buildAbout },
    credits: { title: 'المصادر والتراخيص', icon: 'info', sub: () => '', build: buildCredits },
    welcome: { title: 'أهلاً بك', icon: 'info', sub: () => '', build: buildWelcome }
  };
  const GROUPS = [['عام', ['lang', 'place', 'adhan', 'focus']], ['المظهر', ['look', 'today', 'fonts', 'a11y']], ['الحساب', ['account']], ['', ['about']]];

  let page = null; // null = closed, 'home', or a page id
  let depth = 0;   // our steps in the history, so back closes the screen at the right one
  function show(id) {
    // Panels on screen go back to the store before the page changes (the about page borrows two).
    [...body.querySelectorAll(':scope > .st-hosted')].forEach((n) => { n.classList.remove('st-hosted'); store.append(n); });
    [versionLine, shortcuts].forEach((n) => { if (n && n.parentNode !== store) store.append(n); });
    body.replaceChildren();
    page = id;
    root.dataset.page = id;
    if (id === 'home') { barTitle.textContent = T('الإعدادات'); renderHome(); }
    else {
      const P = PAGES[id];
      barTitle.textContent = T(P.title);
      if (P.node) {
        const n = P.node();
        n.hidden = false;
        n.classList.add('st-hosted');
        body.append(n);
        if (P.open) P.open();
        n.hidden = false;
      } else P.build(body);
    }
    body.scrollTop = 0;
    paintWizard(id);
  }
  function renderHome() {
    const head = el('div', 'st-hero');
    head.append(icon('gear', 'st-hero-icon'), el('b', '', T('مِحراب')), el('span', '', T('كل إعدادات التطبيق في مكان واحد')));
    body.append(head);
    GROUPS.forEach(([name, ids]) => {
      const g = el('section', 'st-group');
      if (name) g.append(el('h3', 'st-group-name', T(name)));
      const list = el('div', 'st-list');
      ids.forEach((id) => {
        const P = PAGES[id];
        const r = button('st-row', '', () => go(id));
        const txt = el('span', 'st-row-text');
        let sub = '';
        try { sub = P.sub(); } catch (_) {}
        txt.append(el('b', '', T(P.title)), el('small', '', sub));
        r.append(el('span', `st-ico st-ico-${id}`), txt, icon('chevron', 'st-chev'));
        r.querySelector('.st-ico').append(icon(P.icon));
        r.dataset.page = id;
        list.append(r);
      });
      g.append(list);
      body.append(g);
    });
  }

  // ---- navigation: each page is a step in the history, so the phone's back button works ----
  function open(id) {
    const wasClosed = page === null;
    if (wasClosed) {
      root.hidden = false;
      document.body.classList.add('st-open');
      history.pushState({ st: 'home' }, '');
      depth = 1;
      show('home');
    }
    if (id && id !== 'home') go(id);
    else if (!wasClosed) show('home');
  }
  function go(id) { history.pushState({ st: id }, ''); depth++; show(id); }
  function close() {
    wiz = null;
    show('home');
    [...body.children].forEach((n) => n.remove());
    page = null;
    depth = 0;
    root.hidden = true;
    document.body.classList.remove('st-open');
  }
  addEventListener('popstate', (ev) => {
    if (page === null) return;
    depth--;
    const st = ev.state && ev.state.st;
    if (depth <= 0) { if (wiz) markDone(); close(); } else show(st && PAGES[st] ? st : 'home');
  });
  document.addEventListener('keydown', (ev) => {
    if (page !== null && ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); history.back(); }
  }, true);

  // The old ways in now lead here: the clock's location and look chips, and the sync button.
  const redirect = (id, to) => {
    const b = $(id);
    if (b) b.addEventListener('click', (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); open(to); }, true);
  };
  redirect('placeChip', 'place');
  redirect('lookChip', 'look');
  redirect('syncBtn', 'account');
  ['settingsBtn', 'quickSettings'].forEach((id) => { const b = $(id); if (b) b.addEventListener('click', () => open('home')); });

  // ---- pages built here ----
  function choice(label, sample, on, pick, sampleFont) {
    const b = button('st-choice', '', pick);
    b.setAttribute('aria-pressed', String(on));
    const t = el('span', 'st-choice-text');
    t.append(el('b', '', label));
    if (sample) { const s = el('span', 'st-sample', sample); if (sampleFont) s.style.fontFamily = sampleFont; t.append(s); }
    const mark = el('span', 'st-radio'); if (on) mark.append(icon('check'));
    b.append(t, mark);
    return b;
  }
  function buildLang(box) {
    const list = el('div', 'st-list');
    list.append(
      ...I.langs.map((l) => {
        const b = choice(l.name, '', l.code === I.lang, () => { if (l.code !== I.lang) { keepStep(); I.setLang(l.code); } });
        const name = b.querySelector('b'); name.lang = l.code; name.dir = l.dir;
        return b;
      })
    );
    box.append(list, el('p', 'st-note', T('تُعاد الصفحة بعد تغيير اللغة.')));
  }
  function buildFonts(box) {
    const L = window.noonLook;
    const preview = el('div', 'st-preview');
    const pv1 = el('b', '', 'مهام اليوم · Today’s tasks');
    const pv2 = el('span', '', 'سبحان الله وبحمده، سبحان الله العظيم — 1447 ١٤٤٧');
    preview.append(pv1, pv2);
    const lists = el('div', 'st-stack');
    box.append(preview, lists);
    const draw = () => {
      lists.replaceChildren();
      const g = L.get();
      const arG = el('section', 'st-group');
      arG.append(el('h3', 'st-group-name', T('الخط العربي')));
      const arL = el('div', 'st-list');
      L.fonts.ar.forEach(([id, family, name]) => arL.append(choice(I.latin ? family : name, 'بسم الله الرحمن الرحيم · مهام اليوم ١٢٣', g.fontAr === id,
        () => { L.setFont('ar', id); draw(); }, `"${family}", sans-serif`)));
      arG.append(arL);
      const enG = el('section', 'st-group');
      enG.append(el('h3', 'st-group-name', T('الخط الإنجليزي')));
      const enL = el('div', 'st-list');
      L.fonts.en.forEach(([id, family, name]) => enL.append(choice(family ? name : T(name), 'Today’s tasks · Quran 123', g.fontEn === id,
        () => { L.setFont('en', id); draw(); }, family ? `"${family}", sans-serif` : '')));
      enG.append(enL);
      lists.append(arG, enG);
    };
    draw();
    box.append(el('p', 'st-note', T('الخط الإنجليزي يُستخدم للحروف اللاتينية، والعربي لما سواها. خط المصحف والأحاديث يبقى كما هو.')));
  }
  // Text size, stronger contrast, less motion and vibration (js/a11y.js, js/look.js).
  const SIZES = [[0.9, 'صغير'], [1, 'عادي'], [1.12, 'كبير'], [1.25, 'أكبر']];
  function a11yName() {
    const L = window.noonLook, A = window.noonA11y ? window.noonA11y.get() : {};
    const s = SIZES.find(([v]) => v === (L && L.scale ? L.scale() : 1));
    const parts = [s ? `${T('الخط')}: ${T(s[1])}` : ''];
    if (A.contrast) parts.push(T('تباين عالٍ'));
    if (A.motion) parts.push(T('حركة أقل'));
    return parts.filter(Boolean).join(I.sep);
  }
  function buildA11y(box) {
    const L = window.noonLook, X = window.noonA11y;
    const draw = () => {
      box.replaceChildren();
      const sizeG = el('section', 'st-group');
      sizeG.append(el('h3', 'st-group-name', T('حجم الخط')));
      const sizeL = el('div', 'st-list');
      SIZES.forEach(([v, label]) => sizeL.append(choice(T(label), T('مهام اليوم · سبحان الله وبحمده'), L.scale() === v, () => { L.setScale(v); draw(); })));
      const sample = sizeL.querySelectorAll('.st-sample');
      SIZES.forEach(([v], i) => { if (sample[i]) sample[i].style.fontSize = Math.round(14 * v) + 'px'; });
      sizeG.append(sizeL);
      const A = X.get();
      const optG = el('section', 'st-group');
      optG.append(el('h3', 'st-group-name', T('العرض واللمس')));
      const optL = el('div', 'st-list');
      [['contrast', 'تباين عالٍ', 'نص أغمق وحدود أوضح لتسهل القراءة.'],
        ['motion', 'حركة أقل', 'يوقف الحركات والانتقالات في الصفحة.'],
        ['haptics', 'اهتزاز خفيف عند اللمس', 'عند إتمام مهمة أو التسبيح أو التنقل بين الشاشات.']].forEach(([k, label, sub]) => {
        optL.append(choice(T(label), T(sub), !!A[k], () => { X.set(k, !A[k]); draw(); }));
      });
      optG.append(optL);
      box.append(sizeG, optG, el('p', 'st-note', T('هذه الإعدادات خاصة بهذا الجهاز، ولا تنتقل مع المزامنة.')));
    };
    draw();
  }
  function buildFocus(box) {
    const X = window.noonFocusControl;
    const draw = () => {
      const o = X.opts(), list = el('div', 'st-list is-wrap');
      [['auto', T('ابدأ جلسة التركيز التالية تلقائياً'), T('عند انتهاء الاستراحة تبدأ الجلسة دون ضغطة. إذا انتهت الاستراحة والتطبيق مغلق، ينتظر ضغطتك.')],
        ['awake', T('إبقاء الشاشة مضاءة'), T('أثناء الجلسة، ما دام وضع التركيز مفتوحاً بملء الشاشة.')]].forEach(([k, label, sub]) => {
        list.append(choice(label, sub, o[k], () => { X.setOpt(k, !o[k]); draw(); }));
      });
      const g = el('section', 'st-group');
      g.append(list);
      box.replaceChildren(g, el('p', 'st-note', T('هذه الإعدادات خاصة بهذا الجهاز، ولا تنتقل مع المزامنة.')));
    };
    draw();
  }
  function buildAbout(box) {
    const card = el('div', 'st-about');
    const logo = el('img', 'st-logo'); logo.src = 'icons/icon-192.png'; logo.alt = '';
    card.append(logo, el('b', '', T('مِحراب')), el('span', '', T('صدقة جارية: مجاني بالكامل، دون إعلانات ودون جمع بيانات.')));
    box.append(card);
    const host = el('div', 'st-list st-pad');
    if (versionLine) { versionLine.hidden = false; host.append(versionLine); }
    box.append(host);
    const links = el('div', 'st-list');
    [['موقع التطبيق', 'https://micro4tricks-ai.github.io/mihrab/'], ['الكود المصدري على GitHub', 'https://github.com/micro4tricks-ai/mihrab']].forEach(([t, href]) => {
      const a = el('a', 'st-row'); a.href = href; a.target = '_blank'; a.rel = 'noopener';
      const txt = el('span', 'st-row-text'); txt.append(el('b', '', T(t)), el('small', '', href.replace('https://', '')));
      a.append(txt, icon('chevron', 'st-chev'));
      links.append(a);
    });
    // The sources and their licences: a page of its own, one step further in.
    const more = el('div', 'st-list');
    const cr = button('st-row', '', () => go('credits'));
    const crText = el('span', 'st-row-text');
    crText.append(el('b', '', T('المصادر والتراخيص')), el('small', '', T('من أين جاءت النصوص والتسجيلات والخطوط والمكتبات')));
    cr.append(crText, icon('chevron', 'st-chev'));
    cr.dataset.page = 'credits';
    more.append(cr);
    box.append(links, more);
    if (shortcuts && !matchMedia('(pointer: coarse)').matches) { shortcuts.hidden = false; box.append(shortcuts); }
  }
  // ---- sources and licences: the list is in js/credits.js, fetched the first time the page opens ----
  let creditsFile = null;
  const loadCredits = () => window.noonCredits ? Promise.resolve(window.noonCredits) : (creditsFile = creditsFile || new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'js/credits.js';
    s.onload = () => ok(window.noonCredits);
    s.onerror = () => { creditsFile = null; s.remove(); no(); };
    document.head.append(s);
  }));
  const outside = (label, href, cls) => {
    const a = el('a', cls, label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.dir = 'ltr';
    return a;
  };
  function buildCredits(box) {
    const wait = el('p', 'st-note', T('جارٍ التحميل…'));
    box.append(wait);
    loadCredits().then((C) => {
      if (page !== 'credits' || !wait.isConnected) return;
      wait.remove();
      box.append(el('p', 'st-note', C.intro));
      C.groups.forEach((G) => {
        const g = el('section', 'st-group st-credits');
        g.append(el('h3', 'st-group-name', G.name));
        if (G.note) g.append(el('p', 'st-note', G.note));
        const list = el('div', 'st-list');
        G.rows.forEach((r) => {
          const row = el('div', 'st-row');
          const txt = el('span', 'st-row-text');
          // Titles and notices kept in their own words read left to right, on the page's side.
          const asIs = (s) => { const x = el('small'), t = el('bdi', '', s); t.dir = 'ltr'; t.lang = 'en'; x.append(t); return x; };
          txt.append(el('b', '', r.n));
          if (r.work) txt.append(asIs(r.work));
          txt.append(r.ltr ? asIs(r.c) : el('small', '', r.c));
          if (r.note) txt.append(asIs(r.note));
          const meta = el('span', 'st-cr-meta');
          if (r.lic) meta.append(r.lic[1] ? outside(r.lic[0], r.lic[1], 'st-cr-lic') : el('span', 'st-cr-lic', r.lic[0]));
          (r.links || []).forEach(([label, href]) => meta.append(outside(label, href, 'st-cr-link')));
          if (meta.firstChild) txt.append(meta);
          row.append(txt);
          list.append(row);
        });
        g.append(list);
        box.append(g);
      });
    }).catch(() => { wait.textContent = T('تعذّر التحميل. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.'); });
  }
  // ---- the welcome steps, the first time the app opens ----
  // The same pages as Settings, one after another, with "Next" at the bottom.
  const STEPS = ['welcome', 'lang', 'place', 'adhan', 'fonts'];
  const DONE = 'noon-onboarded', AT = 'noon-onboarding';
  let wiz = null; // { at }
  const store2 = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} };
  const read2 = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  function wizard(at) {
    at = Math.max(0, Math.min(STEPS.length - 1, at || 0));
    if (page !== null) close();
    wiz = { at };
    root.hidden = false;
    document.body.classList.add('st-open');
    history.pushState({ st: STEPS[at] }, '');
    depth = 1;
    show(STEPS[at]);
  }
  function paintWizard(id) {
    const i = wiz ? STEPS.indexOf(id) : -1;
    root.classList.toggle('is-wizard', i >= 0);
    foot.hidden = i < 0;
    if (i < 0) return;
    wiz.at = i;
    dots.replaceChildren(...STEPS.map((_, k) => el('i', k === i ? 'on' : k < i ? 'done' : '')));
    next.textContent = T(i === STEPS.length - 1 ? 'ابدأ الاستخدام' : i === 0 ? 'لنبدأ' : 'التالي');
    barTitle.textContent = i === 0 ? T('أهلاً بك') : `${T(PAGES[id].title)}${I.sep}${I.num(i)}/${I.num(STEPS.length - 1)}`;
  }
  function nextStep() {
    if (!wiz) return;
    if (wiz.at >= STEPS.length - 1) { finishWizard(); return; }
    go(STEPS[wiz.at + 1]);
  }
  function keepStep() { if (wiz) store2(AT, String(wiz.at + 1)); }
  function markDone() { store2(DONE, '1'); store2(AT, null); window.dispatchEvent(new Event('noon-onboarded')); }
  function finishWizard() {
    markDone();
    const d = depth;
    close();
    if (d > 0) history.go(-d);
    if (window.noonToday) window.noonToday.render();
  }
  // ---- before the welcome: location and notifications, asked once with a tap ----
  // A tap is needed anyway: browsers ignore or hide a permission request that comes without one.
  const PERM = 'noon-perm-asked';
  function askPermissions() {
    store2(PERM, '1');
    const veil = el('div', 'st-perm-veil');
    const card = el('div', 'st-perm');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', T('نحتاج إذنين'));
    card.dir = I.dir;
    const logo = el('img', 'st-logo'); logo.src = 'icons/icon-192.png'; logo.alt = '';
    const list = el('ul', 'st-perm-list');
    [['📍', 'موقعك', 'لمواقيت الصلاة واتجاه القبلة بدقة. يبقى على جهازك.'],
      ['🔔', 'الإشعارات', 'للأذان وتذكيراتك في وقتها.']].forEach(([icon, title, why]) => {
      const li = el('li');
      const txt = el('span');
      txt.append(el('b', '', T(title)), el('small', '', T(why)));
      li.append(el('span', 'st-perm-icon', icon), txt);
      list.append(li);
    });
    const msg = el('p', 'hint');
    msg.setAttribute('aria-live', 'polite');
    // Once only: "choose myself" can be tapped while the browser still asks about the location;
    // a late answer then neither changes the city chosen by hand nor reopens the welcome.
    let finished = false;
    const done = () => { if (finished) return; finished = true; veil.remove(); card.remove(); store2(AT, '0'); wizard(0); };
    const allow = button('btn btn-primary', T('السماح'), async () => {
      allow.disabled = true;
      msg.textContent = T('جارٍ تحديد موقعك…');
      try { if (window.noonPlace && window.noonPlace.locate) await window.noonPlace.locate(() => finished); } catch (_) {}
      if (finished) return;
      try {
        if (window.noonNative) await window.noonNative.permit(true);
        else if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
      } catch (_) {}
      done();
    });
    card.append(logo, el('h3', '', T('نحتاج إذنين')), list, msg, allow, button('link-btn', T('اختيار المدينة يدوياً'), done));
    card.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); done(); } });
    document.body.append(veil, card);
    setTimeout(() => allow.focus(), 50);
  }
  function buildWelcome(box) {
    const hero = el('div', 'st-welcome');
    const logo = el('img', 'st-logo'); logo.src = 'icons/icon-192.png'; logo.alt = '';
    hero.append(logo, el('b', 'st-welcome-salam', 'السلام عليكم ورحمة الله'), el('h3', '', T('أهلاً بك في مِحراب')),
      el('p', '', T('رفيقك اليومي حول الصلاة: مجاني بالكامل، دون إعلانات، صدقة جارية.')));
    const feats = el('div', 'st-feats');
    [['📖', 'المصحف بتسعة تفاسير'], ['🕌', 'الأذان في وقته'], ['📻', 'إذاعات القرآن والبث المباشر'], ['📿', 'الأذكار والأدعية'], ['📚', 'مكتبة الحديث'], ['✅', 'المهام والتركيز']]
      .forEach(([e, t]) => { const f = el('span', 'st-feat'); f.append(el('span', '', e), el('span', '', T(t))); feats.append(f); });
    box.append(hero, feats, el('p', 'st-note', T('نجهّز التطبيق معك في أقل من دقيقة: اللغة، ومدينتك، والأذان، والخط.')));
  }
  (() => {
    const resume = read2(AT);
    if (resume !== null) { setTimeout(() => wizard(Number(resume) || 0), 300); return; }
    if (read2(DONE) === '1') return;
    // Someone who has used the app already isn't shown the welcome.
    const used = ['noon-sweep-place', 'noon-sweep-look', 'noon-sweep-sync-meta']
      .some((k) => read2(k) !== null);
    if (used) { markDone(); return; }
    setTimeout(() => (read2(PERM) ? wizard(0) : askPermissions()), 700);
  })();

  window.noonSettings = {
    wizard: () => wizard(0), open, close: () => { if (page !== null) history.back(); } };
})();
