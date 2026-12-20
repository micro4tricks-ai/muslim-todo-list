// ---------- The Mushaf on a phone: the page fills the screen, and a touch brings the controls ----------
// Shared by both ways of reading: scrolling (js/quran.js) and turning pages (js/mushaf-book.js).
// A touch on the page shows a bar above it (back, the surah, a bookmark on this page) and four large
// buttons under it: the index, listen, night, tools. They lie over the page, so nothing is laid out
// again. While they show, a touch on a verse opens that verse as before; turning, scrolling or a
// touch beside the text puts them away. Wide screens keep their toolbars and use none of this.
// The page's colour follows the app's light or dark mode until one is chosen in the Mushaf.
(() => {
  'use strict';
  const { T, I, el, button, toast } = window.noonUI;
  const M = window.NOON_QURAN_META;
  const PHONE = matchMedia('(max-width: 860px)');
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const D = {
    back: 'M15 5l-7 7 7 7', mark: 'M7 4h10v16l-5-4-5 4z', index: 'M5 7h14M5 12h14M5 17h9', play: 'M8 5v14l11-7z', pause: 'M8 5v14M16 5v14',
    moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
    tools: 'M4 8h7M16 8h4M4 16h3M12 16h8M13.5 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM9.5 13.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z', x: 'M6 6l12 12M18 6L6 18'
  };

  // ---- the colour of the page ----
  // Which device chose a colour by hand is kept on that device only; the colour itself is the reader's own setting.
  const CHOSEN = 'noon-mushaf-colour';
  const chosen = () => { try { return localStorage.getItem(CHOSEN) === '1'; } catch (_) { return false; } };
  const theme = {
    // What to show for the saved colour: the plain page turns dark with the app until a colour is chosen.
    now: (saved) => (!chosen() && saved === 'paper' && document.documentElement.dataset.mode === 'dark' ? 'night' : saved),
    choose() { try { localStorage.setItem(CHOSEN, '1'); } catch (_) {} }
  };

  // ---- the bars ----
  // o: { tools, onTools, back, page, title, go(verse), listen, playing, theme, setTheme, verseSheet, other: [label, run] }
  function dress(box, o) {
    const q = () => window.noonQuran.book;
    const top = el('div', 'mu-top'), bar = el('div', 'mu-bar'), index = el('div', 'mu-sheet mu-index');
    top.dir = bar.dir = index.dir = I.dir;
    const round = (d, label, run) => { const b = button('mu-round', '', run, T(label)); b.innerHTML = svg(d); return b; };
    const big = (id, d, label, run) => {
      const b = button('mu-big', '', run);
      b.dataset.mu = id;
      b.innerHTML = svg(d);
      b.append(el('span', '', T(label)));
      bar.append(b);
      return b;
    };
    const back = round(D.back, 'رجوع', () => o.back());
    back.classList.add('mu-back');
    const name = button('mu-title', '', () => sheet('index'), T('الفهرس'));
    const nB = el('b'), nS = el('small');
    name.append(nB, nS);
    const mark = round(D.mark, 'علامة على هذه الصفحة', () => {
      const i = M.pages[o.page() - 1];
      q().toggleMark(i);
      if (window.noonBuzz) window.noonBuzz(15);
      toast(T(q().isMarked(i) ? 'حُفظت العلامة.' : 'أُزيلت العلامة.'));
      sync();
    });
    mark.classList.add('mu-mark');
    top.append(back, name, mark);
    big('index', D.index, 'الفهرس', () => sheet('index'));
    const listen = big('listen', D.play, 'استمع', () => { o.listen(); setTimeout(sync, 60); });
    const night = big('night', D.moon, 'ليلي', () => {
      const dark = o.theme() === 'night';
      theme.choose();
      o.setTheme(dark ? lightOne : 'night');
      sync();
    });
    let lightOne = 'paper'; // the light colour to go back to
    big('tools', D.tools, 'أدوات', () => sheet('tools'));
    index.hidden = true;
    box.append(top, bar, index);

    // The tools are the reader's own panel, shown here as a sheet with a way to close it.
    const headOf = (label) => {
      const h = el('div', 'mu-head');
      h.append(el('b', '', T(label)), round(D.x, 'إغلاق', () => sheet('')));
      return h;
    };
    o.tools.prepend(headOf('أدوات'));
    o.tools.classList.add('mu-sheet');

    function buildIndex() {
      const here = o.page();
      const go = (i) => { sheet(''); show(false); o.go(i); };
      const form = el('form', 'mu-go');
      const num = el('input'); num.type = 'text'; num.inputMode = 'numeric'; num.maxLength = 3; num.placeholder = `${T('رقم الصفحة')} (${I.num(here)})`;
      num.setAttribute('aria-label', T('رقم الصفحة'));
      const ok = button('btn btn-primary', T('انتقال')); ok.type = 'submit';
      form.append(num, ok);
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const n = Number(String(num.value).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
        if (n >= 1 && n <= M.pages.length) go(M.pages[n - 1]); else toast(T('اكتب رقم صفحة من ١ إلى ٦٠٤.'));
      });
      const pick = (label, list, at) => {
        const w = el('label', 'mu-pick');
        const s = el('select');
        list.forEach((t, k) => s.append(new Option(t, String(k))));
        s.value = String(at);
        s.addEventListener('change', () => go(label === 'السورة' ? q().starts[Number(s.value)] : M.juz[Number(s.value)]));
        w.append(el('span', '', T(label)), s);
        return w;
      };
      const first = M.pages[here - 1];
      index.replaceChildren(headOf('الفهرس'),
        pick('السورة', M.surahs.map((s, k) => `${I.num(k + 1)}. ${I.surah(k) || (I.latin ? s[1] : s[0].replace(/^سُورَةُ\s*/, ''))}`), q().surahOf(first)),
        pick('الجزء', M.juz.map((_, k) => `${T('الجزء')} ${I.num(k + 1)}`), q().juzOf(first) - 1), form);
      const marks = q().marks();
      index.append(el('b', 'mu-sub', T('العلامات')));
      if (!marks.length) index.append(el('p', 'hint', T('اضغط علامة الشريط أعلى الصفحة لتحفظها هنا.')));
      const list = el('div', 'mu-marks');
      marks.forEach((m) => {
        const b = button('mu-mark-row', '', () => go(m.i));
        b.append(el('b', '', q().ref(m.i)), el('small', '', `${T('صفحة')} ${I.num(q().pageOf(m.i))}`));
        list.append(b);
      });
      index.append(list);
      if (o.other) index.append(button('btn btn-quiet mu-other', T(o.other[0]), () => { sheet(''); o.other[1](); }));
    }

    let on = false, open = '', timer = 0;
    function sheet(which) {
      open = which === open ? '' : which;
      clearTimeout(timer);
      if (open === 'index') buildIndex();
      index.hidden = open !== 'index';
      box.classList.toggle('mu-tools', open === 'tools');
      if (o.onTools) o.onTools(open === 'tools');
      if (open) { const f = box.querySelector(open === 'index' ? '.mu-index .mu-round' : '.mu-sheet:not(.mu-index) .mu-round'); if (f) f.focus({ preventScroll: true }); }
    }
    function show(want, forMs) {
      clearTimeout(timer);
      on = !!want;
      box.classList.toggle('mu-on', on);
      if (!on && open) sheet('');
      if (on) { sync(); if (forMs) timer = setTimeout(() => { if (!open && !top.contains(document.activeElement)) show(false); }, forMs); }
    }
    function sync() {
      if (!PHONE.matches || !window.noonQuran) return;
      const [t, s] = o.title();
      nB.textContent = t; nS.textContent = s;
      mark.setAttribute('aria-pressed', String(q().isMarked(M.pages[o.page() - 1])));
      const playing = o.playing();
      listen.innerHTML = svg(playing ? D.pause : D.play);
      listen.append(el('span', '', T(playing ? 'إيقاف' : 'استمع')));
      listen.setAttribute('aria-pressed', String(playing));
      const dark = o.theme() === 'night';
      if (!dark) lightOne = o.theme();
      night.innerHTML = svg(dark ? D.sun : D.moon);
      night.append(el('span', '', T(dark ? 'فاتح' : 'ليلي')));
    }
    window.addEventListener('noon-ayah', () => { if (!box.hidden) setTimeout(sync, 0); });
    const ui = {
      show, sync, isOn: () => on, phone: () => PHONE.matches,
      // One step back for the phone's back key: a sheet, then an open verse.
      back() {
        if (box.hidden) return false;
        if (open) { sheet(''); return true; }
        return !!(o.closeVerse && o.closeVerse());
      },
      // The first few times, how it works, in words over the page.
      hint() {
        if (!PHONE.matches) return; // on a wide screen the bars are always there
        let n = 0;
        try { n = Number(localStorage.getItem('noon-mushaf-hint')) || 0; localStorage.setItem('noon-mushaf-hint', String(n + 1)); } catch (_) {}
        if (n < 2) toast(T('المس الصفحة لإظهار الأزرار أو إخفائها.'));
      }
    };
    all.push(ui);
    return ui;
  }
  const all = [];
  const before = window.noonBack;
  window.noonBack = () => (all.some((u) => u.back()) ? true : before ? before() : false);

  window.noonMushafUI = { dress, theme };
})();
