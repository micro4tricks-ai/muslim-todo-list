// ---------- «المكتبة المختارة»: the library by scholar, the six books with their commentaries, a student's path ----------
// Lays an order over the books the app already has (tools/build_curated.py -> books/curated.json). It holds no
// text of its own: a book opens on its usual page (js/library.js), from the website's books or from a shelf of
// the Shamela library kept on this device (js/shamela.js). A book in a shelf not yet downloaded says so.
(() => {
  'use strict';
  let data = null, asked = null;
  const load = (base) => (asked = asked || fetch(`${base}curated.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { data = d; return d; }).catch((e) => { asked = null; throw e; }));

  // ui: what js/library.js lends: { T, I, el, button, back, go, shelfBook, deathText, booksN, skeleton, base }
  function render(root, ui, screen) {
    const { T, I, el, button, back, go, shelfBook, deathText, booksN, skeleton } = ui;
    if (screen.name !== 'search' && screen.name !== 'fatawa') stop();
    const SH = window.noonShamela;
    const head = (title, sub, to) => {
      const h = el('div', 'view-head');
      h.append(back(to ? to[0] : 'المكتبة', to ? to[1] : { name: 'home' }), el('h2', '', title));
      root.append(h);
      if (sub) root.append(el('p', 'view-sub', sub));
    };
    if (!data) {
      head(T('المكتبة المختارة'));
      const wait = skeleton ? skeleton(T('جارٍ التحميل…'), 4) : el('p', 'hint', T('جارٍ التحميل…'));
      root.append(wait);
      load(ui.base).then(() => { if (root.isConnected && wait.isConnected) ui.redraw(); })
        .catch(() => { wait.replaceWith(el('p', 'hint', T('تعذّر تحميل الفهرس. تأكد من الاتصال ثم أعد المحاولة.')), button('btn btn-quiet', T('إعادة المحاولة'), () => ui.redraw())); });
      return;
    }
    const subject = (k) => { const s = data.subjects.find((x) => x.k === k); return s ? (I.latin ? s.en : s.ar) : T('متفرقات'); };
    // Where an edition can be read now: [Shamela id, edition, shelf, website folder].
    const where = (e) => {
      if (e[3]) return { slug: e[3], open: true };
      if (SH && SH.book(`s${e[0]}`)) return { slug: `s${e[0]}`, open: true };
      if (SH && e[2]) return { shelf: e[2] };
      return {};
    };
    const openBook = (slug) => (slug.startsWith('h:') ? go({ name: 'book', book: 'ahmad' }) : go({ name: 'shelf', slug }));
    const editionText = (e) => String(e || '').trim().replace(/^ت\s+/, `${T('تحقيق')}: `).replace(/^ط\s+/, `${T('طبعة')} `).replace(/^ن\s+/, `${T('نشر')} `);
    const title = (w, e) => { const b = e[3] && !e[3].startsWith('h:') ? shelfBook(e[3]) : null; return b ? I.pick(b) : w.t; };
    // One work: its best edition that can be read here first; the others under it.
    function workRow(w, by) {
      const eds = w.e.map((e) => ({ e, at: where(e) }));
      const first = eds.find((x) => x.at.open) || eds.find((x) => x.at.shelf) || eds[0];
      const row = el('div', 'cur-work');
      const main = button(`cur-book${first.at.open ? '' : ' is-away'}`, '', () => {
        if (first.at.open) openBook(first.at.slug);
        else if (first.at.shelf) go({ name: 'shamela', shelf: first.at.shelf });
      });
      if (!first.at.open && !first.at.shelf) main.disabled = true;
      const line = [by, editionText(first.e[1])].filter(Boolean).join(I.sep);
      main.append(el('b', '', title(w, first.e)));
      if (line) main.append(el('span', '', line));
      if (!first.at.open) main.append(el('small', '', first.at.shelf ? `${T('في قسم لم يُحمَّل بعد:')} ${SH.shelfName(first.at.shelf) || ''}` : T('في تطبيق الهاتف والكمبيوتر')));
      row.append(main);
      const rest = eds.filter((x) => x !== first && (x.at.open || x.at.shelf));
      if (rest.length) {
        const more = el('details', 'cur-more');
        more.append(el('summary', '', `${T('طبعات أخرى')} (${I.num(rest.length)})`));
        rest.forEach((x) => {
          const b = button(`link-btn${x.at.open ? '' : ' is-away'}`, editionText(x.e[1]) || title(w, x.e), () => (x.at.open ? openBook(x.at.slug) : go({ name: 'shamela', shelf: x.at.shelf })));
          more.append(b);
        });
        row.append(more);
      }
      return row;
    }
    const readable = (w) => w.e.some((e) => { const a = where(e); return a.open || a.shelf; });

    if (screen.name === 'scholars') {
      head(T('المكتبة المختارة'), T('كتب الأئمة والعلماء، مرتبةً بحسب العالِم ثم الموضوع، والطبعة المقدَّمة أولاً.'));
      const grid = el('div', 'cur-scholars');
      data.scholars.forEach((s) => {
        const n = s.works.filter(readable).length;
        if (!n) return;
        const b = button('cur-scholar', '', () => go({ name: 'scholar', k: s.k }));
        b.append(el('b', '', I.latin ? s.en : s.ar), el('span', '', [deathText(s.death), booksN(n)].filter(Boolean).join(I.sep)));
        grid.append(b);
      });
      root.append(grid);
      return;
    }
    if (screen.name === 'scholar') {
      const s = data.scholars.find((x) => x.k === screen.k);
      if (!s) { go({ name: 'scholars' }); return; }
      const here = s.works.filter(readable), away = s.works.filter((w) => !readable(w));
      head(I.latin ? s.en : s.ar, [deathText(s.death), booksN(here.length)].filter(Boolean).join(I.sep), ['المكتبة المختارة', { name: 'scholars' }]);
      let last = null, box = null;
      here.forEach((w) => {
        if (w.s !== last) { last = w.s; root.append(el('h3', 'lib-h', subject(w.s))); box = el('div', 'cur-list'); root.append(box); }
        box.append(workRow(w, ''));
      });
      if (away.length) {
        const more = el('details', 'lib-shelf');
        const sum = el('summary');
        sum.append(el('b', '', T('في تطبيق الهاتف والكمبيوتر')), el('span', 'hint', booksN(away.length)));
        const list = el('ul', 'cur-away');
        away.forEach((w) => list.append(el('li', '', w.t)));
        more.append(sum, el('p', 'hint', T('هذه الكتب ضمن المكتبة الشاملة التي تُحمَّل في تطبيق الهاتف وبرنامج الكمبيوتر.')), list);
        root.append(more);
      }
      return;
    }
    if (screen.name === 'six') {
      head(T('الكتب الستة وشروحها'), T('كل كتاب بأبوابه وأحكام أحاديثه، ثم طبعاته الكاملة وشروحه.'));
      data.six.forEach((x) => {
        const box = el('section', 'cur-six');
        box.append(el('h3', 'lib-h', I.latin ? x.en : x.ar));
        const acts = el('div', 'cur-list');
        const b = button('cur-book', '', () => go({ name: 'book', book: x.k }));
        b.append(el('b', '', T('اقرأه بالأبواب')), el('span', '', T('بحث في الأحاديث، وحكم كل حديث إن وُجد')));
        acts.append(b);
        const eds = x.e.filter((e) => !e[3].startsWith('h:'));
        if (eds.some((e) => { const a = where(e); return a.open || a.shelf; })) acts.append(workRow({ t: T('النص الكامل'), e: eds }, ''));
        box.append(acts);
        const sh = x.c.filter(readable);
        if (sh.length) {
          box.append(el('p', 'view-sub', T('الشروح')));
          const list = el('div', 'cur-list');
          sh.forEach((w) => list.append(workRow(w, [w.a, deathText(w.d)].filter(Boolean).join(I.sep))));
          box.append(list);
        }
        root.append(box);
      });
      return;
    }
    if (screen.name === 'search') {
      head(T('ابحث في نصوص الكتب'), T('يتجاوز البحث التشكيل وصور الهمزة والألف. اختر أين تبحث، فكلما ضاق المجال كان أسرع.'));
      // Where to look: a scholar's books, a subject, or the books read on this device. Only books that open here.
      const scopes = [];
      const mine = ui.mine().map((k) => shelfBook(k)).filter(Boolean);
      if (mine.length) scopes.push({ k: 'mine', name: T('كتبي التي قرأتها'), books: mine });
      data.scholars.forEach((s) => {
        const books = s.works.map((w) => w.e.map(where).find((a) => a.open)).filter(Boolean).map((a) => shelfBook(a.slug)).filter((b) => b && b.files);
        if (books.length) scopes.push({ k: `a:${s.k}`, group: T('العلماء'), name: I.latin ? s.en : s.ar, books });
      });
      ui.web.cats.forEach(([c, ar, en]) => {
        const books = ui.web.books.filter((b) => b.cat === c);
        if (books.length) scopes.push({ k: `s:${c}`, group: T('الموضوعات'), name: I.latin ? en : ar, books });
      });
      const form = el('form', 'lib-tools cur-search');
      const q = el('input'); q.type = 'search'; q.className = 'lib-book-q'; q.placeholder = T('كلمة أو جملة'); q.setAttribute('aria-label', T('ابحث في نصوص الكتب')); q.value = screen.q || '';
      const sel = el('select', 'ls-select'); sel.setAttribute('aria-label', T('أين تبحث'));
      let group = null, box = sel;
      scopes.forEach((s) => {
        if (s.group !== group) { group = s.group; box = group ? el('optgroup') : sel; if (group) { box.label = group; sel.append(box); } }
        const o = el('option', '', s.name); o.value = s.k; box.append(o);
      });
      if (screen.scope && scopes.some((s) => s.k === screen.scope)) sel.value = screen.scope;
      const goBtn = button('btn btn-primary', T('بحث')); goBtn.type = 'submit';
      const note = el('p', 'hint'), out = el('div', 'lib-results');
      const scopeNow = () => scopes.find((s) => s.k === sel.value) || scopes[0];
      const size = () => { const s = scopeNow(); if (!s) return; const bytes = s.books.reduce((a, b) => a + (b.size || 0), 0); note.textContent = `${booksN(s.books.length)}${I.sep}${ui.sizeText(bytes)}${window.noonShamela ? '' : ` (${T('ما لم يُفتح منها من قبل يُحمَّل عند أول بحث')})`}`; };
      sel.addEventListener('change', size); size();
      form.append(q, sel, goBtn);
      root.append(form, note, out);
      form.addEventListener('submit', (ev) => { ev.preventDefault(); const s = scopeNow(); if (s) run(q.value.trim(), s, out, ui); });
      if (!scopes.length) { form.hidden = true; note.textContent = T('لا كتب هنا للبحث فيها بعد.'); }
      return;
    }
    if (screen.name === 'fatawa') {
      head(T('الفتاوى'), T('بحث في فتاوى منشورة لأهل العلم، تُعرض بنصّها كما نُشرت. لا يكتب التطبيق جواباً من عنده.'));
      const books = ui.web.books.filter((b) => b.cat === 'fatawa');
      const form = el('form', 'lib-tools cur-search');
      const q = el('input'); q.type = 'search'; q.className = 'lib-book-q'; q.placeholder = T('اكتب سؤالك أو كلمات منه'); q.setAttribute('aria-label', T('اكتب سؤالك أو كلمات منه'));
      q.autocomplete = 'off'; // a question is not kept: not in the address, not in storage, not by the browser's own memory of forms
      const sel = el('select', 'ls-select'); sel.setAttribute('aria-label', T('أين تبحث'));
      const all = el('option', '', T('كل كتب الفتاوى')); all.value = ''; sel.append(all);
      books.forEach((b) => { const o = el('option', '', `${I.pick(b)}${I.sep}${I.ref(b, 'author', 'authorEn')}`); o.value = b.slug; sel.append(o); });
      const goBtn = button('btn btn-primary', T('بحث')); goBtn.type = 'submit';
      form.append(q, sel, goBtn);
      const out = el('div', 'lib-results');
      const notes = el('div', 'cur-fatwa-notes');
      notes.append(el('p', '', T('سؤالك لا يُحفظ ولا يُرسل إلى أي جهة: البحث يجري على هذا الجهاز في كتب الفتاوى نفسها.')),
        el('p', '', T('للحالات الخاصة كالطلاق والميراث والنزاع، اسأل عالماً تثق به أو دار الإفتاء في بلدك مباشرة.')));
      root.append(form, notes, out);
      form.addEventListener('submit', (ev) => { ev.preventDefault(); runFatwa(q.value.trim(), sel.value ? books.filter((b) => b.slug === sel.value) : books, out, ui); });
      if (!books.length) { form.hidden = true; out.append(el('p', 'hint', T('لا كتب هنا للبحث فيها بعد.'))); }
      root.append(sites(ui));
      return;
    }
    if (screen.name === 'path') {
      head(T('منهج طالب العلم'), T('متون مختصرة يُبدأ بها في كل علم، ثم ما بعدها. الترتيب اقتراح، والأصل أن يُقرأ العلم على شيخ.'));
      data.path.forEach((p) => {
        const levels = p.l.map((l) => ({ n: l.n, b: l.b.filter(readable) })).filter((l) => l.b.length);
        if (!levels.length) return;
        root.append(el('h3', 'lib-h', subject(p.s)));
        levels.forEach((l) => {
          root.append(el('p', 'view-sub', `${T('المستوى')} ${T(l.n)}`));
          const list = el('div', 'cur-list');
          l.b.forEach((w) => list.append(workRow(w, [w.a, deathText(w.d)].filter(Boolean).join(I.sep))));
          root.append(list);
        });
      });
    }
  }
  // ---- a search across the books of one scope: book after book, part after part, results as they are found ----
  let job = 0;
  const stop = () => { job++; };
  // The parts of the books of a search, in order. While one is searched the next few are already on their way:
  // a first search that must download its books waits for one connection's worth of time, not for each part in turn.
  function parts(books, ui, ahead = 5) {
    const list = books.flatMap((b, n) => Array.from({ length: b.files }, (_, f) => ({ b, n, f, p: null })));
    const ask = (i) => { const x = list[i]; if (x && !x.p) { x.p = ui.gzOnce(`${x.b.slug}/${x.f}.json.gz`, x.b.v); x.p.catch(() => {}); } return x; };
    return { list, get(i) { for (let k = 1; k <= ahead; k++) ask(i + k); return ask(i).p; }, drop(i) { list[i].p = null; } };
  }
  const PER_BOOK = 12, ALL = 300;
  async function run(text, scope, out, ui) {
    const { T, I, el, button, norm } = ui;
    const needle = norm(text).trim(), mine = ++job;
    out.replaceChildren();
    if (needle.length < 3) { out.append(el('p', 'hint', T('اكتب ثلاثة أحرف على الأقل.'))); return; }
    const status = el('p', 'view-sub'), halt = button('link-btn', T('إيقاف'), () => { stop(); status.textContent = `${I.num(found)} ${T('نتيجة')}`; halt.remove(); });
    const top = el('div', 'cur-status'); top.append(status, halt); out.append(top);
    let found = 0, failed = 0;
    const P = parts(scope.books, ui, 3);
    const live = () => mine === job && out.isConnected && ui.on().name === 'search';
    for (let n = 0; n < scope.books.length && found < ALL; n++) {
      const b = scope.books[n];
      let inBook = 0, box = null;
      for (let f = 0; f < b.files && inBook < PER_BOOK && found < ALL; f++) {
        if (!live()) return;
        status.textContent = `${T('جارٍ البحث…')} ${I.num(n + 1)} / ${I.num(scope.books.length)}${found ? `${I.sep}${I.num(found)} ${T('نتيجة')}` : ''}`;
        let part;
        const at0 = P.list.findIndex((x) => x.b === b && x.f === f);
        try { part = await P.get(at0); } catch (_) { failed++; break; } finally { P.drop(at0); }
        if (!live()) return;
        for (const pg of part) {
          for (const x of pg[3]) {
            const t = typeof x === 'string' ? x : x[1], at = norm(t).indexOf(needle);
            if (at < 0) continue;
            if (!box) { box = el('section', 'cur-hits'); const h = button('link-btn cur-hits-book', I.pick(b), () => ui.go({ name: 'shelf', slug: b.slug })); box.append(h); out.append(box); }
            // The words round the match, cut at word ends; the fold drops marks, so the place is near enough for a line of context.
            const from = Math.max(0, t.lastIndexOf(' ', Math.max(0, at - 50)) + 1), line = t.slice(from, from + 170);
            const r = button('lib-hit', '', () => ui.read({ slug: b.slug, f, page: pg[0], q: text }));
            r.append(el('b', '', ui.pageLabel(pg) || T('نتيجة')), el('span', '', `${from ? '…' : ''}${line}${from + 170 < t.length ? '…' : ''}`));
            r.lastChild.lang = 'ar'; r.lastChild.dir = 'rtl';
            box.append(r);
            inBook++; found++;
            if (inBook >= PER_BOOK || found >= ALL) break;
          }
          if (inBook >= PER_BOOK || found >= ALL) break;
        }
        await new Promise((ok) => setTimeout(ok, 0)); // the page stays alive between parts
      }
      if (box && inBook >= PER_BOOK) box.append(button('link-btn', T('المزيد في صفحة الكتاب'), () => ui.go({ name: 'shelf', slug: b.slug })));
    }
    if (!live()) return;
    halt.remove();
    status.textContent = found ? `${I.num(found)}${found >= ALL ? '+' : ''} ${T('نتيجة')}` : T('لا نتائج. جرّب كلمة أخرى.');
    if (failed) out.append(el('p', 'hint', T('تعذّر فتح بعض الكتب: البحث فيها يحتاج اتصالاً بالإنترنت أول مرة.')));
  }
  // ---- «الفتاوى»: published fatwas only, found by the words of the question, shown whole with who gave them ----
  // The official sites, opened as they are: the question is not passed to them (it is typed there by the reader).
  const SITES = [['الرئاسة العامة للبحوث العلمية والإفتاء', 'https://www.alifta.gov.sa/'], ['الموقع الرسمي للشيخ ابن باز', 'https://binbaz.org.sa/fatwas'],
    ['موقع الشيخ ابن عثيمين', 'https://binothaimeen.net/'], ['الإسلام سؤال وجواب', 'https://islamqa.info/ar']];
  function sites(ui) {
    const { T, el } = ui, box = el('section', 'cur-sites');
    box.append(el('h3', 'lib-h', T('ابحث بنفسك في المواقع الرسمية')), el('p', 'hint', T('تُفتح في المتصفح، ولا يُرسَل إليها سؤالك من هنا.')));
    const row = el('div', 'hadith-acts');
    SITES.forEach(([name, url]) => { const a = el('a', 'btn btn-quiet', T(name)); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); });
    box.append(row);
    return box;
  }
  // Words that say nothing of the subject: the question's own frame.
  const STOP = new Set('ما ماذا هل هو هي هم في من عن على علي الي الى ان انه انها اذا اذ او ام ثم قد لقد لا لم لن ليس كان كانت يكون تكون هذا هذه ذلك تلك التي الذي الذين كيف لماذا متي متى اين حكم الحكم يجوز تجوز يصح بعد قبل عند مع كل بعض غير حتي حتى لو لي له لها لهم انا نحن هناك وما وهل فهل فما'.split(' '));
  const FATWA = /^(?:السؤال\s+\S+(?:\s+\S+)?\s+من\s+)?الفتوى\s+رقم\s*\(?\s*([٠-٩0-9]+)/, ASK = /^(?:س\s*[٠-٩0-9]*\s*[:：\-]|س[٠-٩0-9]+\s|سؤال\s*[٠-٩0-9]*\s*[:：]|السؤال\s*[:：]|سئل\s)/;
  // The question's words as they are looked for: folded, without «ال» and the letters joined before a word.
  function words(text, norm) {
    const out = [];
    for (let w of norm(text).replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/)) {
      if (!w || STOP.has(w)) continue;
      w = w.replace(/^[وفبلك]?ال(?=.{3})/, '').replace(/^[وف](?=.{4})/, '');
      if (w.length >= 3 && !STOP.has(w) && !out.includes(w)) out.push(w);
    }
    return out.slice(0, 8);
  }
  async function runFatwa(text, books, out, ui) {
    const { T, I, el, button, norm } = ui, mine = ++job;
    out.replaceChildren();
    const ws = words(text, norm);
    if (!ws.length) { out.append(el('p', 'hint', T('اكتب كلمات من موضوع سؤالك: «زكاة الذهب»، «صلاة المسافر»…'))); return; }
    const status = el('p', 'view-sub'), halt = button('link-btn', T('إيقاف'), () => { stop(); finish(); });
    const top = el('div', 'cur-status'); top.append(status, halt); out.append(top);
    const live = () => mine === job && out.isConnected && ui.on().name === 'fatawa';
    const strong = [], weak = [];
    const P = parts(books, ui);
    let failed = 0, done = false;
    // One fatwa: from its heading, its number or its question to the next one.
    const close = (u) => {
      if (!u) return;
      // The number of the next fatwa is printed above its heading: it is not the end of this one.
      while (u.paras.length && /^[\s٠-٩0-9.\-–ـ]+$/.test(u.paras[u.paras.length - 1])) u.paras.pop();
      if (!u.paras.length) return;
      const head = norm(`${u.title} ${u.ask}`), body = norm(u.paras.join(' '));
      const inHead = ws.filter((w) => head.includes(w)).length, inAll = ws.filter((w) => head.includes(w) || body.includes(w)).length;
      if (inAll < Math.min(ws.length, Math.max(1, Math.ceil(ws.length * 0.6)))) return;
      const title = norm(u.title), inTitle = ws.filter((w) => title.includes(w)).length;
      // First the fatwa whose own heading names the subject, and of two such the one with the shorter heading.
      const all = inAll === ws.length, score = inTitle * 4 + inHead * 2 + inAll + (all ? 4 : 0) - Math.min(u.title.length || 200, 200) / 200;
      // Strong: every word of the question is in the fatwa, and its heading or its own question speaks of the subject.
      const list = all && inHead >= Math.ceil(ws.length / 2) ? strong : weak;
      if (list === weak && (ws.length < 2 || !inHead)) return;
      list.push(Object.assign(u, { score })); list.sort((a, b) => b.score - a.score); if (list.length > 30) list.pop();
    };
    for (let n = 0; n < books.length; n++) {
      const b = books[n];
      let u = null, heading = '';
      for (let f = 0; f < b.files; f++) {
        if (!live()) return;
        status.textContent = `${T('جارٍ البحث…')} ${I.num(n + 1)} / ${I.num(books.length)}`;
        let part;
        const at0 = P.list.findIndex((x) => x.b === b && x.f === f);
        try { part = await P.get(at0); } catch (_) { failed++; break; } finally { P.drop(at0); }
        if (!live()) return;
        for (const pg of part) {
          for (const x of pg[3]) {
            const isHead = typeof x !== 'string', t = isHead ? x[1] : x, num = !isHead && FATWA.exec(t);
            if (isHead || num || (ASK.test(t) && u && u.paras.length > 1)) {
              close(u);
              if (isHead) heading = t;
              u = { b, f, page: pg[0], where: ui.pageLabel(pg), title: heading, num: num ? num[1] : '', ask: '', paras: [] };
              if (isHead) continue;
            }
            if (!u) u = { b, f, page: pg[0], where: ui.pageLabel(pg), title: heading, num: '', ask: '', paras: [] };
            if (!u.ask && ASK.test(t)) u.ask = t;
            if (u.paras.length < 80) u.paras.push(t);
          }
        }
        await new Promise((ok) => setTimeout(ok, 0));
      }
      close(u);
    }
    finish();
    function card(u) {
      const box = el('article', 'cur-fatwa');
      box.append(el('h4', '', u.title || u.ask.slice(0, 90) || T('فتوى')));
      const by = [I.ref(u.b, 'author', 'authorEn'), u.num ? `${T('الفتوى رقم')} ${u.num}` : '', I.pick(u.b), u.where].filter(Boolean).join(I.sep);
      box.append(el('p', 'cur-fatwa-by', by));
      const first = el('p', 'cur-fatwa-text', u.paras.slice(0, 2).join('\n').slice(0, 420)); first.lang = 'ar'; first.dir = 'rtl';
      box.append(first);
      const whole = el('details', 'cur-more');
      whole.append(el('summary', '', T('نص الفتوى كاملاً')));
      whole.addEventListener('toggle', () => { if (whole.open && whole.children.length === 1) u.paras.forEach((p) => { const e = el('p', 'cur-fatwa-text', p); e.lang = 'ar'; e.dir = 'rtl'; whole.append(e); }); });
      const acts = el('div', 'hadith-acts');
      acts.append(button('btn btn-quiet', T('افتحها في الكتاب'), () => ui.read({ slug: u.b.slug, f: u.f, page: u.page })));
      const id = /^s(\d+)$/.exec(u.b.slug);
      if (id) { const a = el('a', 'link-btn', T('المصدر في المكتبة الشاملة')); a.href = `https://shamela.ws/book/${id[1]}/${u.page}`; a.target = '_blank'; a.rel = 'noopener noreferrer'; acts.append(a); }
      box.append(whole, acts);
      return box;
    }
    function finish() {
      if (done || (!live() && mine === job)) return;
      done = true; halt.remove();
      if (strong.length) {
        status.textContent = `${I.num(strong.length)}${strong.length >= 30 ? '+' : ''} ${T('فتوى في موضوع سؤالك')}`;
        strong.forEach((u) => out.append(card(u)));
      } else {
        status.textContent = T('لم نجد في هذه الكتب فتوى قوية الصلة بسؤالك.');
        out.append(el('p', 'hint', T('جرّب كلمات أخرى من الموضوع، أو ابحث في المواقع الرسمية أدناه، أو اسأل أهل العلم مباشرة.')));
        if (weak.length) { out.append(el('h3', 'lib-h', T('قد يتصل بسؤالك'))); weak.slice(0, 8).forEach((u) => out.append(card(u))); }
      }
      if (failed) out.append(el('p', 'hint', T('تعذّر فتح بعض الكتب: البحث فيها يحتاج اتصالاً بالإنترنت أول مرة.')));
    }
  }
  window.noonCurated = { render, load, _words: words };
})();
