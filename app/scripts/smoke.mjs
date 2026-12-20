// Emulator check for the debug build: connects to the app's WebView over adb
// and reports what a person would notice (scrolling, errors, booked alerts).
// Usage: node smoke.mjs <devtools port> <out dir>
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const [,, port, out] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A lost connection must fail the call, not leave the check waiting for hours.
const adb = (cmd) => execSync(`adb ${cmd}`, { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL' });
// Connect again after a lost connection, and print what the host sees: the device, the emulator, the memory.
// Restarting adb drops the first page's forward; nothing needs it once the app has been closed.
const reconnect = (why) => {
  console.log('adb connection lost:', String(why).slice(0, 300));
  for (const c of ['adb devices', 'ps -eo pid,stat,etime,pcpu,rss,args | grep -i [q]emu | cut -c1-120', 'free -m', 'adb kill-server', 'adb start-server', 'adb wait-for-device', 'adb devices', 'adb shell uptime']) {
    try { console.log(`$ ${c}\n${execSync(c, { encoding: 'utf8', timeout: 45000, killSignal: 'SIGKILL' }).trim()}`); } catch (e) { console.log(`$ ${c}\nfailed: ${String(e).slice(0, 200)}`); }
  }
};

let targets = [];
for (let i = 0; i < 40 && !targets.length; i++) {
  try { targets = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page'); } catch { /* not up yet */ }
  if (!targets.length) await sleep(500);
}
if (!targets.length) { console.log('No WebView page found'); process.exit(1); }
const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console: ' + m.params.args.map((a) => a.value || a.description || (a.preview && JSON.stringify(a.preview.properties.map((p) => p.name + '=' + p.value)))).join(' '));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
// Every call gives up after 20 s, so a page that went away fails the check instead of hanging it.
const timed = (p) => Promise.race([p, sleep(20000).then(() => null)]);
const js = async (e) => { const r = await timed(send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })); return r && r.result && r.result.value; };
await send('Runtime.enable');
await send('Page.enable');
// Record every task that blocks the page for more than 50 ms.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => __csp.push(e.violatedDirective + ' ' + e.blockedURI));
  window.__long = [];
  window.__ac = []; { const A = window.AudioContext; if (A) window.AudioContext = class extends A { constructor(...x) { super(...x); __ac.push(this); } }; }
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => __long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}` });
// The first opening is in the phone's own language (the emulator's is English); the checks below
// look for the Arabic words, so the app is turned to Arabic for them.
const firstLanguage = await js('document.documentElement.lang');
await js("localStorage.setItem('noon-sweep-lang', 'ar'); localStorage.setItem('noon-onboarding', '0'); localStorage.setItem('noon-home', '{\"hero\":\"prayer\"}'); true"); // as the language step does: the steps go on
await send('Page.reload'); await sleep(8000);

const report = { firstLanguage };
report.timing = await js(`(() => { const n = performance.getEntriesByType('navigation')[0]; const f = performance.getEntriesByName('first-contentful-paint')[0];
  return { firstPaintMs: f && Math.round(f.startTime), readyMs: Math.round(n.domContentLoadedEventEnd), loadMs: Math.round(n.loadEventEnd) }; })()`);
await send('Performance.enable');
const metric = async () => (await send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value;
const m0 = await metric(); await sleep(5000);
report.busyWhileIdlePercent = Math.round((await metric() - m0) / 5 * 100);
// The first launch asks for location and notifications first (a card), then the welcome steps
// open; choose the city by hand here, since "Allow" opens Android's own permission dialog.
report.permCard = await js(`(async () => {
  for (let k = 0; k < 20 && !document.querySelector('.st-perm'); k++) await new Promise((r) => setTimeout(r, 300));
  const card = document.querySelector('.st-perm');
  // The page was reloaded at the start (timings): the card showed on the first load, and it is
  // asked once only, so after the reload it is remembered rather than shown again.
  if (!card) return localStorage.getItem('noon-perm-asked') === '1' ? 'shown, closed' : 'not shown';
  card.querySelectorAll('button')[1].click();
  await new Promise((r) => setTimeout(r, 900));
  return document.querySelector('.st-perm') ? 'stuck' : 'shown, closed';
})()`);
console.log('permission card:', report.permCard);
// Then the welcome steps; go through them like a new user.
report.welcome = await js(`(async () => {
  const st = document.getElementById('settingsScreen');
  if (!st || st.hidden || !st.classList.contains('is-wizard')) return 'not shown';
  const seen = [];
  for (let k = 0; k < 8 && !st.hidden; k++) { seen.push(st.dataset.page); document.querySelector('#settingsScreen .st-next').click(); await new Promise((r) => setTimeout(r, 700)); }
  return seen.join(' > ') + (st.hidden ? ' > done' : ' > STUCK');
})()`);
console.log('welcome:', report.welcome);
report.page = await js(`({
  ua: navigator.userAgent.replace(/^.*(Chrome\/[0-9.]+).*$/, '$1'),
  classes: document.documentElement.className, native: !!window.noonNative,
  innerHeight, scrollHeight: document.documentElement.scrollHeight,
  htmlOverflow: getComputedStyle(document.documentElement).overflowY, bodyOverflow: getComputedStyle(document.body).overflowY,
  bodyHeight: getComputedStyle(document.body).height, bodyDisplay: getComputedStyle(document.body).display,
  scrollingElement: document.scrollingElement && document.scrollingElement.tagName,
  insetTop: getComputedStyle(document.body).paddingTop
})`);
const size = adb('shell wm size').match(/(\d+)x(\d+)/g).pop().split('x').map(Number);
const [w, h] = size;
adb(`shell input swipe ${Math.round(w / 12)} ${Math.round(h * 0.8)} ${Math.round(w / 12)} ${Math.round(h * 0.2)} 600`);
await sleep(2000);
report.scrollAfterEdgeSwipe = await js('scrollY');
await js('scrollTo(0, 0); true'); await sleep(500);
adb(`shell input swipe ${Math.round(w / 2)} ${Math.round(h * 0.8)} ${Math.round(w / 2)} ${Math.round(h * 0.2)} 600`);
await sleep(2000);
report.scrollAfterMiddleSwipe = await js('scrollY');
report.scrollByScript = await js('scrollTo(0, 400), scrollY');
await js('scrollTo(0, 0); true');
report.alerts = await js(`(async () => {
  const LN = Capacitor.Plugins.LocalNotifications;
  const p = await LN.getPending();
  let exact = null; try { exact = (await LN.checkExactNotificationSetting()).exact_alarm; } catch (e) { exact = 'n/a'; }
  const n = p.notifications || [];
  return { pending: n.length, exactAlarms: exact, first: n.slice(0, 3).map((x) => x.title + ' @ ' + new Date(x.schedule.at).toISOString()) };
})()`);

// Your own reminder ("remind me" on a task, an hour from now): booked with the phone, so it rings with the app closed.
report.reminder = await js(`(async () => {
  const RM = window.noonReminders, LN = Capacitor.Plugins.LocalNotifications;
  if (!RM) return 'no reminders module';
  const t = window.noonTasks.add('Smoke test reminder');
  RM.ask({ kind: 'task', ref: String(t.id), title: t.title });
  await new Promise((r) => setTimeout(r, 400));
  const sheet = document.querySelector('.rm-sheet');
  const hour = [...sheet.querySelectorAll('.rm-chips .chip')].find((c) => /^(بعد ساعة|In an hour)$/.test(c.textContent));
  if (!hour) return 'no "in an hour" choice';
  hour.click();
  sheet.querySelector('.form-actions .btn-primary').click();
  await new Promise((r) => setTimeout(r, 4000));
  const booked = ((await LN.getPending()).notifications || []).filter((n) => n.id >= 5000 && n.id < 5500);
  const mine = booked.find((n) => n.title === 'Smoke test reminder');
  RM.dropFor('task', String(t.id));
  return mine ? { booked: true, inMinutes: Math.round((new Date(mine.schedule.at) - Date.now()) / 60000), rid: !!(mine.extra && mine.extra.rid) } : { booked: false, pending: booked.length };
})()`);
console.log('reminder:', JSON.stringify(report.reminder));
// The clock's rules (js/clock-core.js) are in the app and load before the clock.
report.clockCore = await js("window.noonClockCore && typeof window.noonClockCore.slotRects === 'function' ? window.noonClockCore.slotRects('modern', 100, 100, 100).length : 'missing'");
// The page-turning Mushaf: page 3 opens whole (no line cut off), and ← turns to page 4.
report.mushafBook = await js(`(async () => {
  if (!window.noonMushafBook) return 'missing';
  await window.noonMushafBook.open(3);
  const t = document.querySelector('#mushafBook .mb-slot .mb-page:last-child .mb-text');
  if (!t) return 'no page';
  const whole = t.scrollHeight <= t.clientHeight + 1;
  document.getElementById('mushafBook').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  await new Promise((r) => setTimeout(r, 900));
  const after = window.noonMushafBook.page();
  window.noonMushafBook.close();
  return { whole, after, books: (window.NOON_BOOKS || { books: [] }).books.length, rules: window.noonTajweedCore ? window.noonTajweedCore.rules('مِ[f:18[ن ق]َبْلِكَ').length : 0 };
})()`);
console.log('page-turning Mushaf:', JSON.stringify(report.mushafBook));
// The same by hand, with real touches (adb): open it from the Mushaf tab, drag a page, tap «next», tap the left edge.
{
  const at = async (sel, text) => js(`(() => { const n = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => ${text ? `x.textContent.includes(${JSON.stringify(text)})` : 'true'} && x.offsetParent);
    if (!n) return null; n.scrollIntoView({ block: 'center' }); const r = n.getBoundingClientRect(), d = devicePixelRatio;
    return [Math.round((r.left + r.width / 2) * d), Math.round((r.top + r.height / 2 + (window.visualViewport ? visualViewport.offsetTop : 0)) * d)]; })()`);
  // CSS px → screen px: the WebView may start below the status bar, by what is left of the screen's height.
  const off = await js(`Math.max(0, Math.round(${h} - innerHeight * devicePixelRatio - (screen.height - innerHeight) * 0))`) || 0;
  const tap = (p) => adb(`shell input tap ${p[0]} ${p[1] + Math.min(off, 200)}`);
  const pageNow = () => js('window.noonMushafBook ? window.noonMushafBook.page() + (document.getElementById("mushafBook") && !document.getElementById("mushafBook").hidden ? "" : " closed") : "missing"');
  const t = { steps: [] };
  // A reminder card that comes due meanwhile (a prayer time) would sit over the pages: close it as it shows.
  await js("window.__noCards = setInterval(() => { if (window.noonCard && document.querySelector('.rc:not([hidden])')) window.noonCard.close(); }, 250); true");
  try {
    await js("window.noonUI.go('quran'); true"); await sleep(1500);
    const mode = await at('.q-mode.is-main');
    t.modeAt = mode;
    if (mode) { await sleep(600); tap(await at('.q-mode.is-main')); await sleep(3000); }
    t.opened = await pageNow();
    // The whole page shows: its last verse's number is inside the page (the first opening, with the fonts just loaded).
    t.whole = await js(`(() => { const b = document.querySelector('#mushafBook .mb-slot .mb-text'); const n = [...b.querySelectorAll('.ay-n')].pop(); return Math.round(n.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom); })()`);
    t.layout = await js(`(() => { const s = document.querySelector('#mushafBook .mb-stage'); const p = document.querySelector('#mushafBook .mb-slot .mb-page:last-child'); const b = document.querySelector('#mushafBook .mb-bar');
      const r = (n) => n ? [Math.round(n.getBoundingClientRect().left), Math.round(n.getBoundingClientRect().top), Math.round(n.getBoundingClientRect().width), Math.round(n.getBoundingClientRect().height)] : null;
      const hit = p ? document.elementFromPoint(innerWidth / 2, innerHeight / 2) : null;
      return { stage: r(s), page: r(p), bar: r(b), dpr: devicePixelRatio, inner: [innerWidth, innerHeight], hit: hit ? hit.className || hit.tagName : null, lite: matchMedia('(pointer: coarse)').matches }; })()`);
    // What the drag starts on (in CSS px), and the screen just before it, for when it does not turn.
    t.dragFrom = await js(`(() => { const d = devicePixelRatio, x = ${Math.round(w * 0.15)} / d, y = ${Math.round(h * 0.5)} / d - (screen.height - innerHeight) / 2;
      const n = document.elementFromPoint(x, y); return [Math.round(x), Math.round(y), n ? (n.className || n.tagName) + '' : null, (getSelection() + '').slice(0, 20), document.activeElement && document.activeElement.tagName]; })()`);
    adb(`exec-out screencap -p > ${out}/3-mushaf-before-drag.png`);
    const p0 = await pageNow();
    adb(`shell input swipe ${Math.round(w * 0.15)} ${Math.round(h * 0.5)} ${Math.round(w * 0.85)} ${Math.round(h * 0.5)} 350`); await sleep(1500);
    t.steps.push(['drag right', await pageNow()]);
    if (String(await pageNow()) === String(p0)) t.dragAgain = await (async () => { adb(`shell input swipe ${Math.round(w * 0.2)} ${Math.round(h * 0.45)} ${Math.round(w * 0.8)} ${Math.round(h * 0.45)} 500`); await sleep(1500); return pageNow(); })();
    // A touch in the middle shows the bars; the index goes to the page after this one.
    const bars = () => js("document.getElementById('mushafBook').classList.contains('mu-on')");
    await sleep(3000); t.barsLeft = !(await bars());
    adb(`shell input tap ${Math.round(w * 0.5)} ${Math.round(h * 0.5)}`); await sleep(900); t.barsShown = await bars();
    const next = await at('#mushafBook [data-mu="index"]');
    if (next) { tap(next); await sleep(900); await js(`(() => { const f = document.querySelector('#mushafBook .mu-go'); f.querySelector('input').value = String(window.noonMushafBook.page() + 1); f.requestSubmit(); return true; })()`); await sleep(1200); }
    t.steps.push(['tap next', await pageNow(), next]);
    adb(`shell input tap ${Math.round(w * 0.06)} ${Math.round(h * 0.5)}`); await sleep(1500);
    t.steps.push(['tap left edge', await pageNow()]);
    adb(`exec-out screencap -p > ${out}/3-mushaf-touch.png`);
    await js('window.noonMushafBook.close(); true'); await sleep(800);
    // From inside the scroll reader, its «تقليب الصفحات» chip (2.4.0 shipped with it broken).
    await js('window.noonQuran.openSurah(2); true'); await sleep(3000);
    await sleep(4000); await js("document.querySelectorAll('.toast').forEach((n) => n.remove()); true"); // a passing toast can sit over the chip
    // The scrolling reader: its bars, its index, and from there to turning pages.
    if (!(await js("document.getElementById('quranReader').classList.contains('mu-on')"))) { adb(`shell input tap ${Math.round(w * 0.5)} ${Math.round(h * 0.5)}`); await sleep(900); } // they left by themselves
    const inReader = await at('#quranReader [data-mu="index"]');
    if (inReader) { tap(inReader); await sleep(900); }
    const chip = await at('#quranReader .mu-other', 'تقليب الصفحات');
    if (chip) { tap(chip); await sleep(2500); }
    t.readerIndex = !!inReader; t.readerSwitch = !!chip;
    t.fromReader = await pageNow();
    await js('window.noonMushafBook.close(); true'); await sleep(800);
    // «أذكار المساء» on the day's line opens its section at the top of the screen.
    await js('window.noonUI.home(); true'); await sleep(900); await js('scrollTo(0, 0); true'); await sleep(500);
    const tab = await at('.day .day-adhkar');
    if (tab) { tap(tab); await sleep(2000); }
    t.adhkarTop = await js("(() => { const b = document.querySelector('.screen-bar'); return Math.round(document.getElementById('view-adhkar').getBoundingClientRect().top - (b && b.offsetParent ? b.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(b, '::after').height) || 0) : 0)); })()");
    // 2.6.0: a section opens as a screen of its own; the phone's back key returns home, and the app stays open.
    t.screenBack = await js("document.body.dataset.screen");
    adb('shell input keyevent BACK'); await sleep(1500);
    t.screenBack += ' > ' + await js("document.body.dataset.screen");
    t.screenBackAppOpen = (() => { try { return adb(`shell pidof io.github.micro4tricks.muslimtodo`).trim() !== ''; } catch { return false; } })();
  } catch (e) { t.error = String(e.message || e).slice(0, 200); }
  await js("clearInterval(window.__noCards); true");
  report.mushafTouch = t;
  console.log('page-turning Mushaf by touch:', JSON.stringify(t));
}
// The home screen's cards (2.5.0): each one, tapped for real, opens its place; the cards page in
// Settings; and the phone's compass (CompassPlugin) sending readings.
{
  const centre = async (sel) => js(`(() => { const n = document.querySelector(${JSON.stringify(sel)});
    if (!n) return null; n.scrollIntoView({ block: 'center' }); const r = n.getBoundingClientRect(), d = devicePixelRatio;
    return [Math.round((r.left + r.width / 2) * d), Math.round((r.top + r.height / 2) * d)]; })()`);
  const off = await js(`Math.max(0, Math.round(${h} - innerHeight * devicePixelRatio))`) || 0;
  const tapAt = (p) => adb(`shell input tap ${p[0]} ${p[1] + Math.min(off, 200)}`);
  // What is on screen: the section at the top, and any full-screen page or panel that is open.
  const where = () => js(`(() => {
    const v = [...document.querySelectorAll('.view')].find((x) => !x.hidden);
    const open = ['quranReader', 'mushafBook', 'settingsScreen'].filter((id) => { const n = document.getElementById(id); return n && !n.hidden; });
    if (document.querySelector('.qb:not([hidden])')) open.push('qibla');
    if (document.querySelector('.kh:not([hidden])')) open.push('khatma');
    if (document.querySelector('.br:not([hidden])')) open.push('bookReader');
    const bar = document.querySelector('.screen-bar'), under = bar && bar.offsetParent ? bar.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(bar, '::after').height) || 0) : 0; // the bar ends with its row of arches
    return { view: v ? v.dataset.view : null, top: v ? Math.round(v.getBoundingClientRect().top - under) : null, open, screen: document.body.dataset.screen };
  })()`);
  const c = { taps: {} };
  try {
    // Every card on, a book pinned and one read, so each has something to show.
    await js(`(() => { const C = window.noonTodayCore; const on = {}; C.ALL.forEach((id) => { on[id] = true; });
      localStorage.setItem('noon-sweep-today', JSON.stringify({ on, max: 0, book: 'al-arbain-an-nawawiyyah' }));
      const L = JSON.parse(localStorage.getItem('noon-sweep-library') || '{}'); L.books = { 'tawhid': { f: 0, p: 1, at: Date.now(), label: 'x' } };
      localStorage.setItem('noon-sweep-library', JSON.stringify(L)); return true; })()`);
    await send('Page.reload'); await sleep(8000);
    c.shown = await js('window.noonToday ? window.noonToday.cards() : null');
    // The day's line holds the prayer, the qibla, the Mushaf and the adhkar; the other cards follow it.
    c.rendered = await js("[...document.querySelectorAll('.day [data-day], .today .td-card')].map((n) => n.dataset.day || n.dataset.card)");
    await js("scrollTo(0, 0); true"); await sleep(600);
    adb(`exec-out screencap -p > ${out}/4-cards.png`);
    for (const id of ['prayer', 'qibla', 'quran', 'adhkar', 'library', 'hadith', 'book', 'tasbih', 'khatma', 'radio']) {
      const p = await centre(`.day [data-day="${id}"], .today .td-card[data-card="${id}"]`);
      if (!p) { c.taps[id] = 'not shown'; continue; }
      const before = id === 'tasbih' ? await js('window.noonAdhkar.tasbeeh().n') : null;
      await sleep(400); tapAt(p); await sleep(2500);
      c.taps[id] = id === 'tasbih' ? { before, after: await js('window.noonAdhkar.tasbeeh().n') } : await where();
      // Back to a clean home screen for the next card.
      await send('Page.reload'); await sleep(7000);
    }
    // Settings › «كروت يومي».
    await js("window.noonSettings.open('today'); true"); await sleep(1500);
    c.settingsRows = await js("document.querySelectorAll('#settingsScreen .td-set-row').length");
    adb(`exec-out screencap -p > ${out}/5-cards-settings.png`);
    await js("window.noonSettings.close(); true"); await sleep(800);
    // The phone's compass.
    c.compass = await js(`(async () => {
      const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Compass;
      if (!P) return 'no plugin';
      const a = await P.available();
      if (!a.available) return { available: false };
      let n = 0, last = null;
      const hnd = await P.addListener('heading', (d) => { n++; last = d; });
      const s = await P.start({ lat: 26.43, lon: 50.1 });
      await new Promise((r) => setTimeout(r, 2500));
      await P.stop(); hnd.remove();
      return { available: true, events: n, declination: s.declination, last };
    })()`);
    // The modern face with its qibla slot (the live needle itself needs a real phone's compass).
    await js(`(() => { const L = JSON.parse(localStorage.getItem('noon-sweep-look') || '{}'); L.face = 'modern'; // its first slot is the qibla by default localStorage.setItem('noon-sweep-look', JSON.stringify(L)); return true; })()`);
    await send('Page.reload'); await sleep(8000);
    await js("window.noonUI.go('clock'); true"); // the clock's own screen
    await sleep(1800);
    adb(`exec-out screencap -p > ${out}/6-clock-qibla.png`);
    c.needleLayer = await js("!!document.querySelector('.clock-needles')");
    await js("window.noonUI.home(); true"); await sleep(500);
  } catch (e) { c.error = String(e.message || e).slice(0, 200); }
  report.cards = c;
  console.log('cards:', JSON.stringify(c));
}


// ---- A few minutes of normal use, measuring memory, freezes and crashes ----
const pkg = 'io.github.micro4tricks.muslimtodo';
const memory = () => {
  const lines = adb('shell dumpsys meminfo').split('\n').filter((l) => /K: .*(muslimtodo|webview|sandboxed_process)/i.test(l));
  return lines.map((l) => l.trim().replace(/\s*\(pid.*$/, '').replace(/org\.chromium\S*/, '')).slice(0, 4);
};
const alive = () => { try { return adb(`shell pidof ${pkg}`).trim() !== ''; } catch { return false; } };
const lag = async () => { const t0 = Date.now(); await js('1'); return Date.now() - t0; };
const gesture = (e) => timed(send('Runtime.evaluate', { expression: e, userGesture: true, awaitPromise: true, returnByValue: true }));
let seen = await js('__long.length');
report.phases = [];
async function phase(name, run, waitMs) {
  let error = null;
  try { await run(); } catch (e) { error = String(e); }
  const lags = [];
  for (let t = 0; t < waitMs; t += 2000) { await sleep(2000); lags.push(await Promise.race([lag(), sleep(10000).then(() => 10000)])); }
  const all = (await Promise.race([js('__long'), sleep(10000).then(() => null)])) || [];
  const fresh = all.slice(seen); seen = all.length;
  report.phases.push({ name, error, appRunning: alive(), worstResponseMs: Math.max(0, ...lags),
    freezes: fresh.length, longestFreezeMs: Math.max(0, ...fresh.map((x) => x[1])), memory: memory() });
  console.log(JSON.stringify(report.phases.at(-1)));
}
await phase('idle', async () => {}, 8000);
await phase('switch every tab', async () => {
  for (const v of ['quran', 'listen', 'library', 'calendar', 'notes', 'cards', 'habits', 'adhkar', 'report', 'tasks']) { await gesture(`document.querySelector('.views [data-view="${v}"]').click()`); await sleep(1200); }
}, 4000);
await phase('open adhkar list', async () => {
  await gesture(`document.querySelector('.views [data-view="adhkar"]').click()`); await sleep(500);
  await gesture(`document.querySelector('.adhkar-cat').click()`); await sleep(500);
  await js('scrollTo(0, document.documentElement.scrollHeight); true');
}, 6000);
await phase('Mushaf: al-Baqarah, scroll through', async () => {
  await gesture('window.noonQuran.openSurah(2)'); await sleep(3000);
  for (let k = 0; k < 6; k++) { await js("document.querySelector('.qr-body').scrollBy(0, 2500); true"); await sleep(700); }
}, 8000);
await phase('Mushaf: close', async () => { await js("history.back(); true"); }, 4000);
await phase('Library: Sahih al-Bukhari, first book', async () => {
  await gesture("window.noonLibrary.open('home')"); await sleep(500);
  await gesture("document.querySelector('.lib-book').click()"); await sleep(500);
  await gesture("document.querySelector('.lib-sec').click()"); await sleep(4000);
  await js('scrollTo(0, document.documentElement.scrollHeight); true');
}, 6000);
// The book reader (2.7.0): a book opens, the next parts load as it scrolls, the page bar jumps,
// a word is found and marked, and the place is kept.
await phase('Book reader: scroll through parts, jump, search', async () => {
  report.bookReader = await js(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      window.noonBookReader.open('ad-da-wad-dawa', { f: 0 }); await wait(4000);
      const body = document.querySelector('.br-body');
      for (let k = 0; k < 8; k++) { body.scrollTop = body.scrollHeight; await wait(700); }
      const parts = document.querySelectorAll('.br-part').length;
      window.noonBookReader.jump(100); await wait(2500);
      const at = window.noonBookReader.current();
      document.querySelector('.br-search input').value = 'الدعاء';
      document.querySelector('.br-search').requestSubmit(); await wait(4000);
      const results = document.querySelectorAll('.br-hitrow').length;
      document.querySelector('.br-hitrow') && document.querySelector('.br-hitrow').click(); await wait(2500);
      const marked = document.querySelectorAll('mark.br-hit').length;
      window.noonBookReader.close(); await wait(800);
      const kept = (JSON.parse(localStorage.getItem('noon-sweep-library') || '{}').books || {})['ad-da-wad-dawa'];
      return { parts, ord: at && at.ord, results, marked, kept: !!(kept && kept.p) };
    } catch (e) { return 'ERR ' + e.message; }
  })()`);
  // A hadith book (2.7.1): Sahih Muslim's introduction, without the numbers that have no text.
  const hadith = await js(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      window.noonBookReader.open('h:muslim', { f: 0 }); await wait(7000);
      const hp = [...document.querySelectorAll('.br-pg')];
      const out = { pages: hp.length, empty: hp.filter((p) => !(p.querySelector('p[data-i]') || {}).textContent).length, num: !!document.querySelector('.br-pgn.is-head') };
      window.noonBookReader.close(); await wait(800);
      return out;
    } catch (e) { return 'ERR ' + e.message; }
  })()`);
  if (report.bookReader && typeof report.bookReader === 'object') report.bookReader.hadith = hadith;
  console.log('book reader:', JSON.stringify(report.bookReader));
}, 4000);
// The Shamela library on the phone (2.7.3): the smallest shelf downloads, unpacks and one of its books reads.
await phase('Shamela library: download a shelf, read a book', async () => {
  report.shamela = await js(`(async () => {
    try {
      const P = Capacitor.Plugins.Shamela;
      const c = await P.catalog();
      const s = c.shelves.slice().sort((x, y) => x.size - y.size)[0];
      await P.install({ cat: s.id });
      const base = Capacitor.convertFileSrc(c.base.endsWith('/') ? c.base : c.base + '/');
      const list = await (await fetch(base + 'cat-' + s.id + '.json')).json();
      const bytes = (await (await fetch(base + 'books/' + list[0].slug + '/0.json.gz')).arrayBuffer()).byteLength;
      const after = await P.catalog();
      await P.remove({ cat: s.id });
      const gone = (await P.catalog()).installed.indexOf(s.id) < 0;
      return { shelves: c.shelves.length, shelf: s.id, books: list.length, bytes, installed: after.installed.indexOf(s.id) >= 0, removed: gone };
    } catch (e) { return 'ERR ' + (e.code || '') + ' ' + e.message; }
  })()`);
  console.log('shamela:', JSON.stringify(report.shamela));
}, 4000);
// The Listen tab: the mp3quran.net lists load, a station plays, and the adhan can reach the page.
await phase('Listen: the Quran radios on the native player', async () => {
  await gesture("window.noonUI.go('listen')"); await sleep(1500);
  await gesture("[...document.querySelectorAll('#view-listen .ls-tabs .chip')][0].click()"); await sleep(6000);
  report.listen = await js(`({ stations: document.querySelectorAll('#view-listen .ls-row').length,
    live: [...document.querySelectorAll('#view-listen .ls-live-t')].map((n) => n.textContent),
    nativePlayer: !!Capacitor.Plugins.Player, nativeHttp: !!Capacitor.Plugins.CapacitorHttp })`);
  report.listen.radios = [];
  // The featured stations (Cairo, then Saudi Arabia: both on radiojar, which redirects to http),
  // then the first reciter's station.
  const picks = ["document.querySelectorAll('#view-listen .ls-live')[0]", "document.querySelectorAll('#view-listen .ls-live')[1]", "document.querySelector('#view-listen .ls-pick')"];
  for (const p of picks) {
    await gesture(`${p} && ${p}.click()`); await sleep(14000);
    const st = await js("document.querySelector('.lp').dataset.state + ' | ' + document.querySelector('.lp-title').textContent");
    const ms = adb('shell dumpsys media_session').split('\n').filter((l) => /state=PlaybackState|muslimtodo/.test(l)).slice(0, 2).map((x) => x.trim());
    report.listen.radios.push({ state: st, mediaSession: ms });
  }
  report.listen.playerLog = adb('logcat -d -s NoonPlayer:*').split('\n').filter(Boolean).slice(-6);
  // Downloads for listening offline: one short surah (al-Fatiha, al-Afasy; the server redirects) in and out.
  report.listen.download = await js(`(async () => {
    try {
      const P = Capacitor.Plugins.Player;
      const got = await P.download({ id: 'smoke_test', url: 'https://server8.mp3quran.net/afs/001.mp3' });
      const list = await P.downloads();
      const there = (list.items || []).some((x) => x.id === 'smoke_test');
      await P.remove({ id: 'smoke_test' });
      return { size: got.size, listed: there, local: /^file:/.test(got.path) };
    } catch (e) { return 'ERR ' + (e.code || '') + ' ' + e.message; }
  })()`);
  console.log('listen:', JSON.stringify(report.listen));
  await gesture('window.noonListen.stop()'); await sleep(1500);
  // Live TV: in the app the broadcaster's own stream (Aloula, HLS up to 1080p) plays first, in the
  // WebView; the next source, YouTube, must open inside the app, not in the browser.
  await gesture("[...document.querySelectorAll('#view-listen .ls-tabs .chip')][1].click()"); await sleep(3000);
  await js("window.__tv = []; addEventListener('message', (e) => { if (e.data && e.data.noonTv) __tv.push(e.data.noonTv + (e.data.code !== undefined ? ':' + e.data.code : '')); }); true");
  const tvInfo = `(() => { const v = document.querySelector('#view-listen video');
    return { video: v && !v.hidden ? { time: Math.round(v.currentTime), width: v.videoWidth, height: v.videoHeight, paused: v.paused, error: v.error && v.error.code } : 'hidden',
      youtube: !!document.querySelector('#view-listen .tv-yt'), note: document.querySelector('#view-listen .tv-frame + .hint').textContent,
      swap: document.querySelector('#view-listen button.tv-swap').textContent }; })()`;
  // The channels draw once live.json and mp3quran.net answer; wait for them rather than a fixed time.
  report.tvReadyMs = await js(`(async () => { const t0 = Date.now(); while (!document.querySelector('#view-listen .tv-chan') && Date.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 250)); return document.querySelector('#view-listen .tv-chan') ? Date.now() - t0 : -1; })()`);
  await gesture("document.querySelector('#view-listen .tv-chan').click()"); await sleep(25000);
  report.liveTv = await js(tvInfo);
  console.log('live TV (official stream):', JSON.stringify(report.liveTv));
  await gesture("document.querySelector('#view-listen button.tv-swap').click()"); await sleep(15000);
  const top = adb('shell dumpsys activity activities').split('\n').find((l) => /ResumedActivity/.test(l)) || '';
  report.liveTvNext = Object.assign(await js(tvInfo), { appInFront: top.includes(pkg), said: await js('window.__tv') });
  console.log('live TV (next source):', JSON.stringify(report.liveTvNext));
  if (!top.includes(pkg)) { adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(3000); }
  await gesture("window.noonUI.go('tasks')");
}, 4000);
// Settings: every page opens, a font applies, and the phone's back key steps back out of it.
await phase('Settings: every page, a font, the back key', async () => {
  await gesture("document.getElementById('quickSettings').click()"); await sleep(1500);
  report.settings = { pages: {} };
  const ids = await js("[...document.querySelectorAll('#settingsScreen .st-row[data-page]')].map((r) => r.dataset.page)");
  for (const id of ids || []) {
    await gesture(`document.querySelector('#settingsScreen .st-row[data-page="${id}"]').click()`); await sleep(1200);
    report.settings.pages[id] = await js("document.querySelector('#settingsScreen .st-title').textContent + ' | ' + Math.round(document.querySelector('#settingsScreen .st-body').scrollHeight) + 'px'");
    // The account page: which of its parts shows (none at all = a blank page).
    if (id === 'account') adb(`exec-out screencap -p > ${out}/7-account.png`);
    if (id === 'account') report.settings.account = await js("(() => { const g = (i) => document.getElementById(i); return { off: g('syncOff').hidden, offText: g('syncOffText').textContent, signedOut: g('syncSignedOut').hidden, signedIn: g('syncSignedIn').hidden, label: g('syncLabel').textContent, supabase: typeof window.supabase, failed: window.__syncFailed || null }; })()");
    adb('shell input keyevent BACK'); await sleep(1200);
  }
  await gesture("document.querySelector('#settingsScreen .st-row[data-page=\"fonts\"]').click()"); await sleep(1200);
  await gesture("[...document.querySelectorAll('#settingsScreen .st-choice')][1].click()"); await sleep(2500);
  report.settings.font = await js("getComputedStyle(document.body).fontFamily + ' | loaded: ' + [...document.fonts].some((f) => f.family === 'Cairo' && f.status === 'loaded')");
  await gesture("[...document.querySelectorAll('#settingsScreen .st-choice')][0].click()"); await sleep(800);
  adb('shell input keyevent BACK'); await sleep(1000);
  adb('shell input keyevent BACK'); await sleep(1500);
  // The account page opened from another section's screen (a phone rule once hid it there: a blank page).
  report.settings.accountElsewhere = await js(`(async () => {
    window.noonUI.go('library'); await new Promise((r) => setTimeout(r, 600));
    window.noonSettings.open('account'); await new Promise((r) => setTimeout(r, 800));
    const p = document.getElementById('syncPanel'), out = { screen: document.body.dataset.screen, display: getComputedStyle(p).display, height: Math.round(p.getBoundingClientRect().height) };
    history.back(); await new Promise((r) => setTimeout(r, 300)); history.back(); await new Promise((r) => setTimeout(r, 300));
    window.noonUI.go('tasks');
    return out;
  })()`);
  report.settings.closedByBack = await js("document.getElementById('settingsScreen').hidden");
  report.settings.appStillOpen = alive() && (adb('shell dumpsys activity activities').split('\n').find((l) => /ResumedActivity/.test(l)) || '').includes(pkg);
  // Reliability: what the phone allows, as the adhan page shows it.
  report.settings.device = await js("(async () => { try { return await Capacitor.Plugins.Device.status(); } catch (e) { return 'ERR ' + e.message; } })()");
  // Do Not Disturb for focus sessions (QuietPlugin): reachable, and asks before it may act.
  report.settings.quiet = await js("(async () => { try { return Object.assign(await Capacitor.Plugins.Quiet.status(), { button: !!document.querySelector('.fm-dnd') }); } catch (e) { return 'ERR ' + e.message; } })()");
  report.settings.reliabilityCard = await js("(document.querySelector('.rel .rel-head b') || {}).textContent || 'none'");
  // A minute added to Fajr moves Fajr by exactly one minute, then back.
  report.settings.offset = await js(`(async () => {
    const t = Date.now(), before = window.noonAstro.snapshot(t).today.fajr;
    window.noonSettings.open('place'); await new Promise((r) => setTimeout(r, 800));
    const plus = [...document.querySelectorAll('#ppOffsets .pp-off')][0].querySelectorAll('button')[1];
    plus.click(); await new Promise((r) => setTimeout(r, 300));
    const after = window.noonAstro.snapshot(t).today.fajr;
    [...document.querySelectorAll('#ppOffsets .pp-off')][0].querySelectorAll('button')[0].click();
    history.back(); await new Promise((r) => setTimeout(r, 300)); history.back();
    return Math.round((after - before) * 60);
  })()`);
  // The new books open.
  await gesture("window.noonUI.go('library')"); await sleep(1200);
  report.settings.books = await js("document.querySelectorAll('#view-library .lib-book').length");
  console.log('settings:', JSON.stringify(report.settings));
}, 3000);
// The native adhan player: it must start (a foreground service), play, and stop cleanly.
await phase('Adhan player: play, then stop', async () => {
  // Call the plugin directly, so any error is reported instead of swallowed.
  report.adhanCall = await js(`(async () => {
    try {
      const C = window.Capacitor;
      const A = C.Plugins.Adhan, W = C.Plugins.WidgetBridge;
      if (!A || !W) return 'ERR plugins missing: Adhan ' + !!A + ', WidgetBridge ' + !!W;
      await A.test({ sound: 'adhan_azeez', title: 'test', body: 'test', stop: 'Stop' });
      return 'ok';
    } catch (e) { return 'ERR ' + (e && (e.code || '') + ' ' + e.message); }
  })()`);
  console.log('adhan call:', report.adhanCall);
  // The widget's data and the booked adhan times, as the app saved them (debug builds allow run-as).
  const prefs = (f) => { try { return adb(`shell run-as ${pkg} cat shared_prefs/${f}.xml`); } catch (e) { return ''; } };
  const w = prefs('noon_widget'), a = prefs('noon_adhan');
  report.widgetHasTimes = /&quot;at&quot;/.test(w);
  report.verseWidget = /name="verse"/.test(w);
  report.qiblaWidget = /name="qibla"/.test(w) && /bearing/.test(w);
  report.autoCatalog = /folders/.test(prefs('noon_auto'));
  report.adhanBooked = Number((a.match(/name="count" value="(\d+)"/) || [])[1] || 0);
  console.log('widget has prayer times:', report.widgetHasTimes, '| adhan alarms booked:', report.adhanBooked);
  await sleep(3000);
  const services = adb(`shell dumpsys activity services ${pkg}`);
  report.adhanServiceRunning = /AdhanService/.test(services);
  // What the player said (AdhanService logs as NoonAdhan); the emulator here usually has no sound card.
  report.adhanLog = adb('logcat -d -s NoonAdhan:* AndroidRuntime:E').split('\n').filter((l) => /NoonAdhan|AndroidRuntime/.test(l)).slice(-8);
  console.log('adhan service running:', report.adhanServiceRunning, JSON.stringify(report.adhanLog));
  await gesture('window.noonNative && window.noonNative.adhanStop()'); await sleep(1500);
}, 4000);
await phase('Tools and my prayers', async () => {
  await gesture("window.noonLibrary.open('tool', 'zakat')"); await sleep(800);
  await gesture("window.noonUI.go('habits')"); await sleep(800);
}, 4000);
await phase('play mix: rain + fire', async () => { await js('scrollTo(0, 0); true'); await gesture(`document.getElementById('dockToggle').click(); document.querySelector('.preset').click()`); }, 30000);
// The app doesn't carry the focus sounds: the ones just played came from the website and are kept.
report.soundsKept = await js("(async () => { try { const b = await caches.open('sounds-v1'); return (await b.keys()).length; } catch (e) { return 'ERR ' + e.message; } })()");
console.log('focus sounds kept on the phone:', report.soundsKept);
await phase('play mix: 3 sounds', async () => { await gesture(`document.querySelectorAll('.preset')[2].click()`); }, 30000);
// The focus sounds with the app in the background and the screen off: the page notes the sound's own
// clock twice a second, and the gaps tell whether it went on (the emulator can't be listened to).
await phase('sounds with the screen off', async () => {
  await js(`(() => { window.__beat = []; window.__beatTimer = setInterval(() => __beat.push([Date.now(), __ac.reduce((m, a) => Math.max(m, a.currentTime), 0)]), 500); return true; })()`);
  await sleep(8000); // in the foreground first, to know the clock runs here at all
  const off = Date.now();
  adb('shell input keyevent HOME'); await sleep(1500); adb('shell input keyevent KEYCODE_SLEEP');
  await sleep(150000);
  const procs = adb(`shell dumpsys activity processes ${pkg}`).split('\n').filter((l) => /frozen|curProcState|setAdj|oom adj|curAdj/i.test(l)).map((l) => l.trim()).slice(0, 8);
  const service = /FocusSoundService/.test(adb(`shell dumpsys activity services ${pkg}`));
  const players = adb('shell dumpsys audio').split('\n').filter((l) => /AudioPlaybackConfiguration/.test(l)).map((l) => l.trim()).slice(-4);
  const on = Date.now();
  adb('shell input keyevent KEYCODE_WAKEUP'); adb('shell wm dismiss-keyguard'); adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(4000);
  const beat = await js('clearInterval(__beatTimer); __beat') || [];
  const part = (from, to) => { const b = beat.filter((x) => x[0] >= from && x[0] <= to); let gap = 0; b.forEach((x, i) => { if (i) gap = Math.max(gap, x[0] - b[i - 1][0]); });
    return { beats: b.length, seconds: Math.round((to - from) / 1000), soundSeconds: b.length ? Math.round(b[b.length - 1][1] - b[0][1]) : 0, longestGapMs: gap }; };
  report.screenOff = { before: part(off - 8000, off), off: part(off + 3000, on), service, procs, players, wakeLock: await js("'wakeLock' in navigator"),
    wakeLockWorks: await js("navigator.wakeLock ? navigator.wakeLock.request('screen').then((l) => { l.release(); return true; }, (e) => e.message) : false") };
  console.log('sounds, screen off:', JSON.stringify(report.screenOff));
}, 4000);
await phase('focus mode with sound', async () => { await gesture(`window.noonFocusMode.open()`); }, 15000);
await phase('close focus mode, stop sound', async () => { await gesture(`window.noonFocusMode.close(); document.getElementById('sndPlay').click()`); }, 8000);
// The running focus session in the notifications (FocusPlugin): its countdown, and its buttons with the app in the background.
const press = (act) => adb(`shell 'run-as ${pkg} am broadcast --user 0 -n ${pkg}/.FocusPlugin\\$Press -a noon.focus.${act}'`);
const focusNote = () => { const d = adb('shell dumpsys notification --noredact'); const at = d.indexOf('channel=focus-live'); if (at < 0) return null;
  const rec = d.slice(d.lastIndexOf('NotificationRecord(', at), at + 4000); return { countdown: /android\.chronometerCountDown=Boolean \(true\)/.test(rec), actions: (rec.match(/actions=(\d+)/) || rec.match(/actions=\{/) || [])[0] || '' }; };
const focusState = `(() => { const s = noonFocusControl.state(); return { mode: s.mode, running: s.running, paused: s.paused, left: Math.round(s.remaining / 1000) }; })()`;
await phase('focus session in the notifications', async () => {
  const f = report.focusNote = {};
  await gesture('noonFocusControl.setMode("focus"); noonFocusControl.setMinutes(25); noonFocusControl.toggle(); true'); await sleep(3000);
  f.running = focusNote();
  adb('shell input keyevent HOME'); await sleep(1500);
  adb('shell cmd statusbar expand-notifications'); await sleep(2000);
  execSync(`adb exec-out screencap -p > ${out}/focus-notification.png`);
  adb('shell cmd statusbar collapse');
  f.said = press('pause').trim().split('\n').pop(); await sleep(3000);
  f.paused = await js(focusState); f.pausedNote = focusNote();
  press('plus'); await sleep(1500); press('resume'); await sleep(3000);
  f.resumed = await js(focusState);
  adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(2000);
  await gesture('noonFocusControl.reset(); true'); await sleep(2000);
  f.gone = focusNote() === null;
  f.log = adb('logcat -d -s NoonFocus:*').split('\n').filter((l) => /NoonFocus/.test(l)).slice(-10);
  // One that runs to its end in the background gives its notice, once.
  await gesture('noonFocusControl.setMinutes(1); noonFocusControl.toggle(); true'); await sleep(1000);
  adb('shell input keyevent HOME'); await sleep(66000);
  f.endNotice = adb('shell dumpsys notification --noredact').includes('channel=focus-v2');
  f.endTimes = adb('logcat -d -s NoonFocus:*').split('\n').filter((l) => /: ended/.test(l)).length;
  adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(2000);
  await gesture('noonFocusControl.reset(); noonFocusControl.setMode("focus"); noonFocusControl.setMinutes(25); true');
  console.log('focus notification:', JSON.stringify(f));
}, 2000);
// Paused, then resumed by a real tap on the notification: the sounds must come back and go on with the screen off.
await phase('resume from the notification, screen off', async () => {
  const f = report.resumeTap = {};
  await gesture('noonFocusControl.toggle(); true'); await sleep(4000);
  adb('shell input keyevent HOME'); await sleep(1500);
  press('pause'); await sleep(3000);
  adb('shell cmd statusbar expand-notifications'); await sleep(2000);
  const nodes = () => { try { adb('shell uiautomator dump /sdcard/ui.xml'); return [...adb('shell cat /sdcard/ui.xml').matchAll(/<node [^>]*>/g)].map((m) => m[0]); } catch { return []; } };
  const tap = (n) => { const b = n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number); adb(`shell input tap ${(b[0] + b[2]) >> 1} ${(b[1] + b[3]) >> 1}`); };
  const button = (l) => l.find((n) => /text="(استئناف|Resume)"/i.test(n));
  let list = nodes();
  for (let k = 0; k < 12 && !button(list); k++) { // the silent ones are last: scroll down and open the lowest one
    const e = list.filter((n) => /expand_button/.test(n) && /content-desc="Expand"/i.test(n)).pop();
    if (k % 2 && e) tap(e); else adb('shell input swipe 160 560 160 320 400');
    await sleep(1500); list = nodes();
  }
  f.found = !!button(list);
  execSync(`adb exec-out screencap -p > ${out}/focus-paused.png`);
  if (f.found) tap(button(list)); else writeFileSync(`${out}/shade.txt`, list.join('\n'));
  await sleep(4000);
  adb('shell cmd statusbar collapse');
  await js(`(() => { window.__beat = []; window.__beatTimer = setInterval(() => __beat.push([Date.now(), __ac.reduce((m, a) => Math.max(m, a.currentTime), 0)]), 500); return true; })()`);
  adb('shell input keyevent KEYCODE_SLEEP'); await sleep(140000);
  f.service = /FocusSoundService/.test(adb(`shell dumpsys activity services ${pkg}`));
  f.log = adb('logcat -d -s NoonFocus:*').split('\n').filter((l) => /NoonFocus/.test(l)).slice(-8);
  const on = Date.now();
  adb('shell input keyevent KEYCODE_WAKEUP'); adb('shell wm dismiss-keyguard'); adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(4000);
  const b = (await js('clearInterval(__beatTimer); __beat') || []).filter((x) => x[0] <= on);
  f.state = await js(focusState); f.playing = await js("document.getElementById('sndPlay').getAttribute('aria-pressed')");
  f.seconds = b.length ? Math.round((on - b[0][0]) / 1000) : 0; f.soundSeconds = b.length ? Math.round(b[b.length - 1][1] - b[0][1]) : 0;
  f.longestGapMs = b.reduce((m, x, i) => (i ? Math.max(m, x[0] - b[i - 1][0]) : 0), 0);
  await gesture('noonFocusControl.reset(); true');
  console.log('resumed from the notification:', JSON.stringify(f));
}, 2000);
await phase('app in background 20s, then back', async () => {
  adb('shell input keyevent HOME'); await sleep(20000);
  adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(3000);
}, 6000);
report.errors = errors;

// ---- If Android stops the page's renderer, the app must reopen its screen, not close ----
send('Page.crash').catch(() => {});
await sleep(12000);
let pagesAfter = [];
try { pagesAfter = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page'); } catch { /* none */ }
let reopened = null;
if (pagesAfter.length) {
  const w2 = new WebSocket(pagesAfter[0].webSocketDebuggerUrl);
  await new Promise((r) => w2.addEventListener('open', r));
  reopened = await new Promise((r) => {
    w2.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === 1) r(m.result && m.result.result && m.result.result.value); });
    w2.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `document.title + ' | tabs: ' + document.querySelectorAll('.views button').length`, returnByValue: true } }));
    setTimeout(() => r('no answer'), 5000);
  });
  w2.close();
}
report.afterRendererCrash = { appRunning: alive(), page: reopened };

// ---- A focus session paused from its notification after the app was closed for good ----
// A new page each time: forward to the running process and talk to its page once.
async function freshPage(expression) {
  let p = '';
  for (let i = 0; i < 3 && !p; i++) { try { p = adb(`shell pidof ${pkg}`).trim().split(/\s+/)[0]; } catch (e) { reconnect(e); await sleep(2000); } } // adb itself drops a call now and then
  const to = Number(port) + 1;
  adb(`forward tcp:${to} localabstract:webview_devtools_remote_${p}`);
  let t = [];
  for (let i = 0; i < 30 && !t.length; i++) { try { t = (await (await fetch(`http://127.0.0.1:${to}/json`)).json()).filter((x) => x.type === 'page'); } catch { /* not up yet */ } if (!t.length) await sleep(500); }
  if (!t.length) return 'no page';
  const w = new WebSocket(t[0].webSocketDebuggerUrl);
  await new Promise((r) => w.addEventListener('open', r));
  const v = await new Promise((r) => {
    w.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === 1) r(m.result && m.result.result && m.result.result.value); });
    w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true, userGesture: true } }));
    setTimeout(() => r('no answer'), 10000);
  });
  w.close();
  return v;
}
try {
  const f = report.focusDead = {};
  await sleep(4000);
  // Without sounds: while they play, the app is kept running and can't be closed this way.
  f.start = await freshPage(`(() => { const y = document.getElementById('sndSync'); if (y.checked) y.click(); noonFocusControl.setMode('focus'); noonFocusControl.setMinutes(25); noonFocusControl.toggle(); return ${focusState}; })()`);
  await sleep(6000);
  adb('shell input keyevent HOME'); await sleep(3000);
  adb(`shell am kill ${pkg}`); await sleep(2000);
  f.killed = !alive();
  f.noteStays = focusNote();
  press('pause'); await sleep(20000);
  f.kept = /&quot;act&quot;:&quot;pause&quot;/.test(adb(`shell run-as ${pkg} cat shared_prefs/noon_focus.xml`));
  adb(`shell am start -n ${pkg}/.MainActivity`); await sleep(12000);
  f.after = await freshPage(focusState);
  f.ended = adb('logcat -d -s NoonFocus:*').split('\n').filter((l) => /: ended/.test(l)).length - ((report.focusNote || {}).endTimes || 0);
} catch (e) { report.focusDead = Object.assign(report.focusDead || {}, { error: String(e) }); }
console.log('focus, app closed:', JSON.stringify(report.focusDead));
// What a person would call broken; the workflow fails when this list isn't empty.
report.cspBlocked = await js('window.__csp || []');
const problems = [];
if ((report.cspBlocked || []).length) problems.push(`the content security policy blocked: ${report.cspBlocked.slice(0, 5).join(' | ')}`);
report.phases.forEach((p) => { if (!p.appRunning) problems.push(`app not running after "${p.name}"`); if (p.error) problems.push(`${p.name}: ${p.error}`); });
((report.listen && report.listen.radios) || []).forEach((r) => { if (!/^playing/.test(r.state)) problems.push(`radio not playing: ${r.state}`); });
if (!report.listen || !report.listen.radios) problems.push('the radio check did not run');
{ const sh = report.shamela; if (!sh || typeof sh !== 'object' || !(sh.shelves > 30) || !(sh.bytes > 100) || !sh.installed || !sh.removed) problems.push(`Shamela library on the phone: ${JSON.stringify(sh)}`); }
if (!report.listen || !report.listen.download || !report.listen.download.listed || !(report.listen.download.size > 10000)) problems.push(`download: ${JSON.stringify(report.listen && report.listen.download)}`);
if (!report.liveTv || !report.liveTv.video || report.liveTv.video.paused !== false) problems.push('live TV did not play');
const ac = (report.settings || {}).account || {};
const ae = (report.settings || {}).accountElsewhere || {};
if (ae.display === 'none' || !(ae.height > 100)) problems.push(`the account page is blank when opened from another screen: ${JSON.stringify(ae)}`);
if (ac.off !== false && ac.signedOut !== false && ac.signedIn !== false) problems.push(`the account page is blank: ${JSON.stringify(ac)}`);
if (!report.settings || report.settings.closedByBack !== true) problems.push('the back key did not close Settings');
if (!report.settings || report.settings.appStillOpen !== true) problems.push('the back key closed the app');
if (report.permCard !== 'shown, closed') problems.push(`first-launch permission card: ${report.permCard}`);
if (!/> done$/.test(report.welcome || '')) problems.push(`welcome steps: ${report.welcome}`);
if (report.adhanCall !== 'ok') problems.push(`adhan: ${report.adhanCall}`);
if (!report.settings || !report.settings.quiet || typeof report.settings.quiet !== 'object' || !report.settings.quiet.button) problems.push(`Do Not Disturb for focus: ${JSON.stringify(report.settings && report.settings.quiet)}`);
if (!report.settings || !report.settings.device || typeof report.settings.device !== 'object') problems.push(`device status: ${report.settings && report.settings.device}`);
if (!report.settings || report.settings.offset !== 1) problems.push(`a minute added to Fajr moved it by ${report.settings && report.settings.offset}`);
if (!report.widgetHasTimes) problems.push('the widget has no prayer times');
if (!(report.soundsKept > 0)) problems.push(`focus sounds were not downloaded and kept: ${report.soundsKept}`);
if (!report.verseWidget) problems.push('the verse widget got no verse');
if (!report.qiblaWidget) problems.push('the qibla widget got no direction');
if (!report.autoCatalog) problems.push('Android Auto got no station list');
if (report.firstLanguage !== 'en') problems.push(`the first opening on an English phone was in: ${report.firstLanguage}`);
if (report.clockCore !== 3) problems.push(`clock rules missing in the app: ${report.clockCore}`);
const mb = report.mushafBook || {};
if (mb.whole !== true || mb.after !== 4 || !(mb.books >= 100) || mb.rules !== 1) problems.push(`page-turning Mushaf, books or tajweed rules: ${JSON.stringify(report.mushafBook)}`);
const mt = report.mushafTouch || {}, st = (k) => ((mt.steps || []).find((x) => x[0] === k) || [])[1];
if (mt.screenBack !== 'adhkar > home' || mt.screenBackAppOpen !== true) problems.push(`the back key on a section's screen: ${mt.screenBack}, app open: ${mt.screenBackAppOpen}`);
if (!/^\d+$/.test(String(mt.opened)) || Number(st('drag right')) !== Number(mt.opened) + 1 || Number(st('tap next')) !== Number(mt.opened) + 2) problems.push(`page-turning Mushaf by touch: ${JSON.stringify(mt)}`);
if (!(mt.whole <= 1)) problems.push(`the Mushaf page is cut at its foot by ${mt.whole}px`);
if (!mt.barsLeft || !mt.barsShown) problems.push(`the Mushaf's bars: left by themselves ${mt.barsLeft}, shown by a touch ${mt.barsShown}`);
if (!/^\d+$/.test(String(mt.fromReader))) problems.push(`the reader's «تقليب الصفحات» button did not open the page-turning Mushaf: ${mt.fromReader}`);
const cd = report.cards || {}, tp = cd.taps || {}, near = (x, v) => x && x.view === v && Math.abs(x.top) <= 12, isOpen = (x, id) => x && (x.open || []).includes(id);
const cardFails = [];
if (!isOpen(tp.prayer, 'settingsScreen')) cardFails.push('prayer');
if (!isOpen(tp.qibla, 'qibla')) cardFails.push('qibla');
if (!(isOpen(tp.quran, 'quranReader') || isOpen(tp.quran, 'mushafBook') || near(tp.quran, 'quran'))) cardFails.push('quran');
if (!near(tp.adhkar, 'adhkar')) cardFails.push('adhkar');
['hadith', 'book'].forEach((k) => { if (!near(tp[k], 'library')) cardFails.push(k); });
if (!(isOpen(tp.library, 'bookReader') || near(tp.library, 'library'))) cardFails.push('library');
if (!(tp.radio && tp.radio.view === 'listen')) cardFails.push('radio');
if (!(tp.tasbih && tp.tasbih.after === tp.tasbih.before + 1)) cardFails.push('tasbih');
if (!isOpen(tp.khatma, 'khatma')) cardFails.push('khatma');
if (cardFails.length || cd.error) problems.push(`home cards that did not open their place: ${cardFails.join(', ')} ${cd.error || ''} ${JSON.stringify(tp).slice(0, 400)}`);
if (!(cd.settingsRows >= 15)) problems.push(`the «كروت يومي» settings page shows ${cd.settingsRows} rows`);
if (cd.compass && cd.compass.available && !(cd.compass.events > 0)) problems.push(`the phone's compass sent no readings: ${JSON.stringify(cd.compass)}`);
if (!(Math.abs(mt.adhkarTop) <= 12)) problems.push(`the bottom bar's «الأذكار» left its section at ${mt.adhkarTop}px from the top`);
if (!report.reminder || report.reminder.booked !== true || !(report.reminder.inMinutes >= 55 && report.reminder.inMinutes <= 61)) problems.push(`a reminder was not booked with the phone: ${JSON.stringify(report.reminder)}`);
if (!report.afterRendererCrash.appRunning) problems.push('the app closed after the renderer crash');
const br = report.bookReader || {};
if (!(br.parts >= 2 && br.ord === 100 && br.results > 0 && br.marked > 0 && br.kept && br.hadith && br.hadith.pages > 2 && !br.hadith.empty && br.hadith.num)) problems.push(`the book reader: ${JSON.stringify(report.bookReader)}`);
const fn = report.focusNote || {}, fd = report.focusDead || {};
if (!fn.running || !fn.running.countdown) problems.push(`no countdown notification for the focus session: ${JSON.stringify(fn)}`);
else if (!fn.paused || !fn.paused.paused || !(fn.paused.left > 1400) || !fn.resumed || !fn.resumed.running || !(fn.resumed.left > fn.paused.left + 280) || !fn.gone) problems.push(`the focus notification's buttons: ${JSON.stringify(fn)}`);
// Paused about 10 s in; opened again over 30 s later.
if (fn.endNotice !== true || fn.endTimes !== 1) problems.push(`the notice at the end of a focus session: shown ${fn.endNotice}, ${fn.endTimes} times`);
const so = (report.screenOff || {}).off || {};
if (!(so.seconds > 100) || so.longestGapMs > 3000 || so.soundSeconds < so.seconds - 5) problems.push(`the focus sounds stopped with the screen off: ${JSON.stringify(report.screenOff)}`);
if (fd.ended || fd.error || !fd.killed || !fd.kept || !fd.after || !fd.after.paused || !(fd.after.left >= 1480 && fd.after.left < 1500)) problems.push(`a focus session paused with the app closed: ${JSON.stringify(fd)}`);
const rt = report.resumeTap || {};
if (!rt.found || !rt.state || !rt.state.running || rt.playing !== 'true' || !rt.service || !(rt.seconds > 100) || rt.longestGapMs > 3000 || rt.soundSeconds < rt.seconds - 5) problems.push(`the sounds after resuming from the notification: ${JSON.stringify(rt)}`);
report.problems = problems;
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
