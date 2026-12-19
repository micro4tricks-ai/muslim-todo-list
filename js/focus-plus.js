// ---------- Focus helpers: distraction box, session log, useful breaks ----------
(() => {
  'use strict';
  const { T, I, el, button, load, store, uid, toast, onRemote } = window.noonUI;
  const DKEY = 'noon-sweep-distractions', LKEY = 'noon-sweep-focuslog';
  const $ = (id) => document.getElementById(id);

  // ---- distraction box: park a stray thought without leaving the session ----
  let D = load(DKEY, { items: [] });
  if (!Array.isArray(D.items)) D = { items: [] };
  const saveD = () => { D.updatedAt = Date.now(); store(DKEY, D); window.dispatchEvent(new CustomEvent('noon-distractions')); };
  function addDistraction(text) {
    text = String(text || '').trim();
    if (!text) return false;
    const item = { id: uid(), text, at: Date.now(), done: false };
    D.items.unshift(item);
    D.items = D.items.slice(0, 200);
    saveD();
    return item;
  }
  const form = $('distractForm'), input = $('distractInput');
  $('distractBtn').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) input.focus(); });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const item = addDistraction(input.value);
    if (item) {
      input.value = '';
      form.hidden = true;
      const RM = window.noonReminders;
      toast(T('حُفظت في صندوق المشتتات. أكمل تركيزك.'), RM ? { label: `⏰ ${T('ذكّرني بها')}`, run: () => RM.ask({ kind: 'thought', ref: item.id, title: item.text }) } : null);
    }
  });
  form.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { form.hidden = true; ev.stopPropagation(); } });

  // ---- focus log: one entry per focus session of a minute or more; done: false when it was cut short ----
  let L = load(LKEY, { sessions: [] });
  if (!Array.isArray(L.sessions)) L = { sessions: [] };
  window.addEventListener('noon-focus-done', (ev) => {
    const d = ev.detail;
    const s = { start: d.start, minutes: d.minutes, task: d.taskTitle || '' };
    if (d.taskId != null) s.taskId = d.taskId;
    if (d.done === false) s.done = false;
    L.sessions.push(s);
    // Keep a year of history.
    const cutoff = Date.now() - 366 * 864e5;
    L.sessions = L.sessions.filter((s) => s.start >= cutoff);
    L.updatedAt = Date.now();
    store(LKEY, L);
    window.dispatchEvent(new CustomEvent('noon-focuslog'));
  });

  // ---- useful breaks: a suggestion (dhikr, movement, water, eyes) each break ----
  const TIPS = [
    { kind: 'dhikr', text: 'سبحان الله وبحمده، سبحان الله العظيم', count: 33, note: 'كلمتان خفيفتان على اللسان، ثقيلتان في الميزان.' },
    { kind: 'dhikr', text: 'أستغفر الله وأتوب إليه', count: 33, note: 'الاستغفار يمحو الذنوب ويشرح الصدر.' },
    { kind: 'dhikr', text: 'لا حول ولا قوة إلا بالله', count: 33, note: 'كنز من كنوز الجنة.' },
    { kind: 'dhikr', text: 'اللهم صلِّ وسلم على نبينا محمد', count: 10, note: 'من صلى عليه واحدة صلى الله عليه بها عشراً.' },
    { kind: 'move', text: 'قم وامشِ دقيقتين، وحرّك رقبتك وكتفيك ببطء.', note: 'الحركة تنشّط الدورة الدموية وتعيد التركيز.' },
    { kind: 'water', text: 'اشرب كوب ماء.', note: 'قلة الماء تُضعف التركيز حتى لو لم تشعر بالعطش.' },
    { kind: 'eyes', text: 'انظر إلى شيء بعيد لمدة ٢٠ ثانية.', note: 'قاعدة ٢٠-٢٠-٢٠ تريح عينيك من الشاشة.' },
    { kind: 'breath', text: 'خذ ٥ أنفاس عميقة: شهيق ٤ ثوانٍ، وزفير ٦.', note: 'التنفس البطيء يهدّئ التوتر قبل الجلسة التالية.' },
    { kind: 'wudu', text: 'جدّد وضوءك إن استطعت.', note: 'الوضوء يجدد النشاط، وتبقى على طهارة.' }
  ];
  const tipBox = $('breakTip');
  let tipIndex = Math.floor(Math.random() * TIPS.length), tipCount = 0, lastMode = null;
  // One count, shown both here and in the full-screen focus mode.
  function tapTip() {
    const tip = TIPS[tipIndex];
    if (!tip.count) return;
    tipCount = Math.min(tip.count, tipCount + 1);
    window.noonBuzz(10);
    renderTip(lastMode);
  }
  function renderTip(mode) {
    const onBreak = mode && mode !== 'focus';
    tipBox.hidden = !onBreak;
    if (!onBreak) return;
    const tip = TIPS[tipIndex];
    tipBox.replaceChildren();
    tipBox.append(el('p', 'tip-kind', T({ dhikr: 'ذكر للاستراحة', move: 'حركة', water: 'ماء', eyes: 'راحة للعين', breath: 'تنفس', wudu: 'وضوء' }[tip.kind])));
    const text = el('p', 'tip-text', T(tip.text));
    if (tip.kind === 'dhikr' && I.isAr) text.lang = 'ar';
    tipBox.append(text, el('p', 'tip-note', T(tip.note)));
    const row = el('div', 'tip-row');
    if (tip.count) {
      const tap = button(`tip-count${tipCount === tip.count ? ' is-done' : ''}`, `${I.num(tipCount)} / ${I.num(tip.count)}`, () => {
        tapTip();
        const again = tipBox.querySelector('.tip-count');
        if (again) again.focus({ preventScroll: true });
      }, T('عدّ'));
      row.append(tap);
    }
    row.append(button('link-btn', T('اقتراح آخر'), () => { tipIndex = (tipIndex + 1) % TIPS.length; tipCount = 0; renderTip(mode); }));
    tipBox.append(row);
  }
  window.addEventListener('noon-focus', (ev) => {
    const mode = ev.detail.mode;
    if (mode !== lastMode) {
      if (mode !== 'focus') { tipIndex = (tipIndex + 1) % TIPS.length; tipCount = 0; }
      lastMode = mode;
      renderTip(mode);
    }
  });

  onRemote(DKEY, () => { D = load(DKEY, { items: [] }); window.dispatchEvent(new CustomEvent('noon-distractions')); });
  onRemote(LKEY, () => { L = load(LKEY, { sessions: [] }); window.dispatchEvent(new CustomEvent('noon-focuslog')); });
  window.noonFocusPlus = {
    addDistraction,
    distractions: () => D.items,
    setDistraction(id, patch) {
      const d = D.items.find((x) => x.id === id);
      if (!d) return;
      Object.assign(d, patch);
      saveD();
      if (d.done && window.noonReminders) window.noonReminders.dropFor('thought', id);
    },
    removeDistraction(id) {
      D.items = D.items.filter((x) => x.id !== id);
      saveD();
      if (window.noonReminders) window.noonReminders.dropFor('thought', id);
    },
    sessions: () => L.sessions,
    tip: () => ({ tip: TIPS[tipIndex], count: tipCount }),
    tapTip
  };
})();
