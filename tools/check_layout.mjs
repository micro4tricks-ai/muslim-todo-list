// Do the names stay inside their buttons, and does the clock stand in its arch?
//   node tools/check_layout.mjs [--url=http://localhost:8000/] [--quick]
// Without --url the repository is served from a local port for the run. Needs Playwright: the package
// `playwright` beside the project or globally (PLAYWRIGHT_DIR names another folder), and a browser:
// MIHRAB_BROWSER = chromium (default: Playwright's own) | msedge | chrome.
//
// Phones (320/360/412 wide x the phone's text size 100/130/200 % x ar,en,tr,es,id,ur, and a 768 tablet):
// the bar at the foot, the «كل الأقسام» sheet, the tools grid and the row of five prayers.
// Computers (1040/1366/1920): the clock stands in the middle arch by default, whole inside the arch's
// outline, and draws no text cut with "…".
// Rules: a label's every line lies inside its button's box (and inside the niche's arch when the button
// is the current one); no label is clipped or cut with an ellipsis; no word is broken in the middle; names
// in the prayer row neither touch (< 4 px) nor cross. Exit code 1 on any failure.
// Run by .github/workflows/layout.yml on every push and pull request.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
async function loadPlaywright() {
  try { return await import('playwright').then((m) => m.default || m); } catch (_) {}
  const dirs = [process.env.PLAYWRIGHT_DIR, process.env.APPDATA && path.join(process.env.APPDATA, 'npm/node_modules')].filter(Boolean);
  for (const R of dirs) {
    const require = createRequire(path.join(R, 'x.js'));
    for (const m of ['playwright', '@playwright/mcp/node_modules/playwright']) { try { return require(path.join(R, m)); } catch (_) {} }
  }
  throw new Error('Playwright not found: npm i --no-save playwright, or set PLAYWRIGHT_DIR');
}
async function launch() {
  const pw = await loadPlaywright();
  const ch = process.env.MIHRAB_BROWSER || 'chromium';
  return pw.chromium.launch(ch === 'chromium' ? { headless: true } : { channel: ch, headless: true });
}
// The repository itself on a free local port.
function serve() {
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
  const srv = http.createServer((q, s) => {
    let f = decodeURIComponent(new globalThis.URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(ROOT, f);
    if (!p.startsWith(ROOT) || !existsSync(p) || !statSync(p).isFile()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); s.end(readFileSync(p));
  });
  return new Promise((ok) => srv.listen(0, 'localhost', () => ok({ url: `http://localhost:${srv.address().port}/`, close: () => srv.close() })));
}

// ---- Android WebView text zoom ----
// The Capacitor WebView keeps WebSettings.textZoom at its default, which follows the phone's font
// scale (Settings > Display > Font size). In Chromium that is LocalFrame::SetTextZoomFactor: every
// computed font-size, and every fixed (px) line-height, is multiplied by the factor; widths, heights,
// paddings and border-radii in px stay as they are. This init script reproduces that inside the page:
//  - every author rule's font-size / px line-height becomes calc((value) * var(--tzk));
//    relative values (em, %, smaller, larger, inherit) are left alone because the parent is scaled;
//  - the root font-size and the UA size of form controls (13.33px) are scaled, so rem/em follow;
//  - inline sizes the app's scripts set (el.style.fontSize = ...) are wrapped the same way, so a
//    script that fits text to a box (the Mushaf page) measures zoomed text, as it would on Android.
// --tzk can be changed later without reloading.
const TEXTZOOM_INIT = (k) => {
  const K = Number(k) || 1;
  const KW = { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32, 'xxx-large': 48 };
  // rem follows the (scaled) root, em and % follow the (scaled) parent: those are already zoomed.
  const relative = (v) => /^(inherit|initial|unset|revert|revert-layer|smaller|larger)$/.test(v) || /\d(r?em|ex|ch|r?lh)\b|%/.test(v);
  const wrap = (v) => {
    if (v == null) return v;
    v = String(v).trim();
    if (!v || v.includes('--tzk') || relative(v)) return v;
    if (KW[v]) v = KW[v] + 'px';
    return `calc((${v}) * var(--tzk, 1))`;
  };
  const wrapLH = (v) => {
    if (v == null) return v;
    v = String(v).trim();
    if (!v || v.includes('--tzk') || !/px/.test(v) || /\d(r?em|ex|ch)\b|%/.test(v)) return v;
    return `calc((${v}) * var(--tzk, 1))`;
  };
  window.__tzWrap = wrap;
  const fix = (st) => {
    if (!st) return;
    const fs = st.getPropertyValue('font-size');
    if (fs) { const w = wrap(fs); if (w !== fs) proto.setProperty.call(st, 'font-size', w, st.getPropertyPriority('font-size')); }
    const lh = st.getPropertyValue('line-height');
    if (lh) { const w = wrapLH(lh); if (w !== lh) proto.setProperty.call(st, 'line-height', w, st.getPropertyPriority('line-height')); }
  };
  const walk = (rules) => { for (const r of rules) { if (r.style) fix(r.style); if (r.cssRules) walk(r.cssRules); } };
  const done = new WeakSet();
  const sheets = () => { for (const s of document.styleSheets) { if (done.has(s)) continue; try { walk(s.cssRules); done.add(s); } catch (_) { /* not loaded yet */ } } };
  // Inline sizes set from scripts.
  const proto = CSSStyleDeclaration.prototype;
  const origSet = proto.setProperty;
  proto.setProperty = function (name, value, prio) {
    if (name === 'font-size') value = wrap(value); else if (name === 'line-height') value = wrapLH(value);
    return origSet.call(this, name, value, prio);
  };
  for (const [js, css, w] of [['fontSize', 'font-size', wrap], ['lineHeight', 'line-height', wrapLH]]) {
    const d = Object.getOwnPropertyDescriptor(proto, js);
    if (d && d.set) Object.defineProperty(proto, js, { configurable: true, enumerable: d.enumerable, get() { return d.get.call(this); }, set(v) { origSet.call(this, css, w(v), ''); } });
    // Where the browser keeps no such accessor (Chromium: the names are answered by the object itself), one is
    // given, so a size a script sets is zoomed at once and a measurement on the next line reads the zoomed text.
    else if (!d) Object.defineProperty(proto, js, { configurable: true, enumerable: true, get() { return this.getPropertyValue(css); }, set(v) { origSet.call(this, css, w(v), ''); } });
  }
  const inline = (root) => { for (const e of (root.querySelectorAll ? root.querySelectorAll('[style]') : [])) fix(e.style); if (root.style) fix(root.style); };
  const base = document.createElement('style');
  base.id = 'tz-base';
  base.textContent = `:root{--tzk:${K};font-size:calc(16px * var(--tzk))} :where(button,input,select,textarea){font-size:calc(13.3333px * var(--tzk))}`;
  const start = () => {
    (document.head || document.documentElement).prepend(base);
    sheets(); inline(document.documentElement);
    new MutationObserver((ms) => {
      let s = false;
      for (const m of ms) {
        if (m.type === 'attributes') { fix(m.target.style); continue; }
        for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.tagName === 'STYLE' || n.tagName === 'LINK') { s = true; n.addEventListener('load', sheets); } inline(n); }
      }
      if (s) sheets();
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    // The page's styles are files now and each is zoomed as it arrives; a real phone zooms from the first
    // frame. Once all are in, the page is told to measure again, as after a turn of the screen.
    addEventListener('load', () => { sheets(); dispatchEvent(new Event('resize')); setTimeout(() => dispatchEvent(new Event('resize')), 400); });
  };
  if (document.documentElement) start(); else document.addEventListener('readystatechange', start, { once: true });
  window.__tzSet = (k2) => document.documentElement.style.setProperty('--tzk', String(k2));
};


// A fresh page for one configuration. home = the noon-home hero; lang = ar|en|...; dark = boolean.
async function openPage(browser, cfg, url) {
  const phone = cfg.w <= 860;
  const ctx = await browser.newContext({
    viewport: { width: cfg.w, height: cfg.h }, locale: cfg.lang === 'ar' ? 'ar' : 'en', timezoneId: 'Asia/Riyadh',
    colorScheme: cfg.dark ? 'dark' : 'light', serviceWorkers: 'block', deviceScaleFactor: 1,
    isMobile: cfg.w <= 412, hasTouch: phone, reducedMotion: 'reduce'
  });
  await ctx.addInitScript(({ hero, lang }) => {
    if (localStorage.getItem('noon-onboarded')) return;
    localStorage.setItem('noon-onboarded', '1');
    localStorage.setItem('noon-perm-asked', '1');
    localStorage.setItem('noon-sweep-place', '{"country":"SA","city":2,"method":"","asr":1,"custom":null}');
    localStorage.setItem('noon-home', JSON.stringify({ hero: hero || 'prayer' }));
    localStorage.setItem('noon-sweep-lang', lang);
  }, { hero: cfg.hero, lang: cfg.lang });
  await ctx.addInitScript(TEXTZOOM_INIT, cfg.k);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date('2026-12-19T16:10:00+03:00') });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors, url: url + (cfg.lang && cfg.lang !== 'ar' ? `?lang=${cfg.lang}` : '') };
}

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const own = arg('url', '') ? null : await serve();
const URL = arg('url', '') || own.url, QUICK = process.argv.includes('--quick');
const LANGS = QUICK ? ['ar', 'tr'] : ['ar', 'en', 'tr', 'es', 'id', 'ur'];
const b = await launch();
const bad = []; let checks = 0;
const note = (cfg, list) => { checks++; if (list.length) { bad.push([cfg, list]); console.log('FAIL', cfg, JSON.stringify(list)); } };

// Runs in the page: every button of `sel`, its label inside it.
const inPage = (sel) => {
  const out = [], ARCH = 'M0 100V42C0 26 24 12 50 0C76 12 100 26 100 42V100Z';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:100px;visibility:hidden';
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', ARCH); svg.append(path); document.body.append(svg);
  const inArch = (box, x, y) => path.isPointInFill(new DOMPoint(((x - box.left) / box.width) * 100, ((y - box.top) / box.height) * 100));
  const btns = [...document.querySelectorAll(sel)].filter((e) => e.offsetWidth);
  if (!btns.length) out.push(`nothing matches ${sel}`);
  for (const btn of btns) {
    const box = btn.getBoundingClientRect(), label = btn.lastElementChild, name = label.textContent.trim().slice(0, 24);
    const arched = getComputedStyle(btn, '::before').maskImage !== 'none' && getComputedStyle(btn, '::before').opacity !== '0' && getComputedStyle(btn, '::before').content !== 'none';
    const r = document.createRange(); r.selectNodeContents(label);
    const lines = [...r.getClientRects()].filter((q) => q.width > 0.5);
    for (const q of lines) {
      if (q.left < box.left - 0.5 || q.right > box.right + 0.5 || q.top < box.top - 0.5 || q.bottom > box.bottom + 0.5) out.push(`"${name}" leaves its button by ${Math.round(Math.max(box.left - q.left, q.right - box.right, box.top - q.top, q.bottom - box.bottom))}px`);
      else if (arched && ![[q.left, q.top + 2], [q.right, q.top + 2]].every(([x, y]) => inArch(box, x, y))) out.push(`"${name}" leaves the niche's arch`);
      if (q.right > innerWidth + 0.5 || q.left < -0.5) out.push(`"${name}" leaves the screen`);
    }
    const icon = btn.firstElementChild.getBoundingClientRect();
    if (icon.left < box.left - 0.5 || icon.right > box.right + 0.5 || icon.top < box.top - 0.5 || icon.bottom > box.bottom + 0.5) out.push(`"${name}" icon leaves its button`);
    for (const e of [btn, label]) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`"${name}" clipped sideways (${e.scrollWidth} > ${e.clientWidth})`);
    if (getComputedStyle(label).textOverflow === 'ellipsis') out.push(`"${name}" may be cut with an ellipsis`);
    // a word broken in the middle: more lines than words can explain
    const p = document.createElement('span'); p.style.cssText = 'position:absolute;visibility:hidden;width:min-content;white-space:normal;overflow-wrap:normal'; p.textContent = label.textContent; label.after(p);
    if (p.offsetWidth > label.getBoundingClientRect().width + 1.5) out.push(`"${name}" has a word broken in the middle (word ${p.offsetWidth}px, room ${Math.round(label.getBoundingClientRect().width)}px)`);
    p.remove();
    if (box.bottom > innerHeight + 0.5 && getComputedStyle(btn.parentNode).position === 'fixed') out.push(`"${name}" button below the screen`);
  }
  svg.remove();
  return out;
};
const prayerRow = () => {
  const out = [], rects = [];
  for (const t of document.querySelectorAll('.day-niches .day-n > b, .day-niches .day-n > time')) {
    if (!t.offsetWidth) continue;
    const r = document.createRange(); r.selectNodeContents(t);
    for (const q of r.getClientRects()) rects.push({ q, t: t.textContent, tag: t.tagName });
    if (t.scrollWidth > t.clientWidth + 1) out.push(`"${t.textContent}" clipped`);
  }
  if (rects.length < 10) out.push(`prayer row: only ${rects.length} texts`);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i].q, c = rects[j].q;
    if (Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) < Math.min(a.height, c.height) * 0.5) continue; // not on one line
    const gap = Math.max(a.left, c.left) - Math.min(a.right, c.right);
    if (gap < 4) out.push(`"${rects[i].t}" and "${rects[j].t}" ${gap < 0 ? 'cross' : 'touch'} (${gap.toFixed(1)}px)`);
  }
  for (const { q, t } of rects) if (q.left < 0 || q.right > innerWidth) out.push(`"${t}" leaves the screen`);
  return out;
};

async function phone(w, k, lang, dark) {
  const cfg = `${w} x${k} ${lang}${dark ? ' dark' : ''}`;
  const o = await openPage(b, { w, h: 780, lang, k, dark }, URL);
  try {
    await o.page.goto(o.url); await o.page.waitForTimeout(2300);
    note(`${cfg} bar`, await o.page.evaluate(inPage, '.bnav-item'));
    note(`${cfg} prayers`, await o.page.evaluate(prayerRow));
    await o.page.click('.bnav-item[data-to="more"]'); await o.page.waitForTimeout(300);
    note(`${cfg} sheet`, await o.page.evaluate(inPage, '.more-item'));
    note(`${cfg} bar (sheet open)`, await o.page.evaluate(inPage, '.bnav-item'));
    await o.page.keyboard.press('Escape');
    await o.page.evaluate(() => window.noonUI.go('tools')); await o.page.waitForTimeout(600);
    note(`${cfg} tools`, await o.page.evaluate(inPage, '.tool-btn'));
    note(`${cfg} bar (tools)`, await o.page.evaluate(inPage, '.bnav-item'));
    await o.page.evaluate(() => window.noonUI.go('calendar')); await o.page.waitForTimeout(500);
    note(`${cfg} calendar moon`, await o.page.evaluate(() => {
      const m = document.querySelector('.cal-moon'), d = document.querySelector('.cal-today-date'); if (!m || !d) return ['no moon card'];
      const a = m.getBoundingClientRect(), out = [], r = document.createRange(); r.selectNodeContents(d);
      for (const q of r.getClientRects()) if (q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top) out.push('the moon covers the date');
      return [...new Set(out)];
    }));
    if (o.errors.length) note(`${cfg} page errors`, o.errors);
  } catch (e) { note(`${cfg} run`, [e.message.split('\n')[0]]); }
  await o.ctx.close();
}
async function wide(w, h, lang) {
  const cfg = `${w}x${h} ${lang}`;
  const o = await openPage(b, { w, h, lang, k: 1 }, URL);
  await o.ctx.addInitScript(() => {
    if (!sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); localStorage.removeItem('noon-home'); } // nothing chosen yet
    window.__cut = new Set();
    for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) {
      if (!C) continue; const f = C.prototype.fillText;
      C.prototype.fillText = function (t, ...a) { window.__drawn = (window.__drawn || 0) + 1; if (/…/.test(String(t))) window.__cut.add(String(t)); return f.call(this, t, ...a); };
    }
  });
  try {
    await o.page.goto(o.url); await o.page.waitForTimeout(3000);
    // Only what the settled clock draws counts: the first frames are drawn while the arches are still taking their size.
    await o.page.evaluate(() => { window.__cut.clear(); window.__drawn = 0; dispatchEvent(new Event('resize')); }); await o.page.waitForTimeout(2200);
    note(`${cfg} clock`, await o.page.evaluate(() => {
      const out = [], mid = document.querySelector('.day-arcade .day-hero:not(.day-side)');
      if (!mid) return ['no arcade'];
      if (mid.dataset.hero !== 'clock') out.push(`the middle arch shows "${mid.dataset.hero}", not the clock`);
      if (localStorage.getItem('noon-home')) out.push('a choice was written to storage: ' + localStorage.getItem('noon-home'));
      const kinds = [...document.querySelectorAll('.day-arcade .day-side')].map((s) => s.dataset.hero).sort().join();
      if (kinds !== 'prayer,quran') out.push('side arches: ' + kinds);
      const canvas = mid.querySelector('#clock'); if (!canvas) return out.concat('no clock canvas in the middle arch');
      const c = canvas.getBoundingClientRect(), arch = mid.querySelector('.day-art svg > path[fill="none"]'), svg = arch.ownerSVGElement;
      // the dial as js/clock.js sizes it: R = min(W*.92, H)*.38; the case reaches 1.2 R (the crown 1.3 R at three o'clock)
      const R = Math.min(c.width * 0.92, c.height) * 0.38, cx = c.left + c.width / 2 - Math.min(c.width, c.height) * 0.02, cy = c.top + c.height / 2;
      const m = svg.getScreenCTM().inverse(); let outside = 0;
      for (let a = 0; a < 360; a += 3) { const r = (a === 0 ? 1.3 : 1.2) * R, pt = new DOMPoint(cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r).matrixTransform(m); if (!arch.isPointInFill(pt)) outside++; }
      if (outside) out.push(`the clock's case crosses the arch at ${outside} of 120 points (R ${R.toFixed(0)}px)`);
      if (R < 100) out.push(`the dial is small: R ${R.toFixed(0)}px`);
      if (!window.__drawn) out.push('the clock drew no text after the page settled: the check saw nothing');
      return out.concat([...window.__cut].map((t) => `clock text cut: ${t}`));
    }));
    if (o.errors.length) note(`${cfg} page errors`, o.errors);
  } catch (e) { note(`${cfg} run`, [e.message.split('\n')[0]]); }
  await o.ctx.close();
}
const jobs = [];
for (const lang of LANGS) for (const w of [320, 360, 412]) for (const k of [1, 1.3, 2]) jobs.push(() => phone(w, k, lang, false));
for (const lang of ['ar', 'en']) jobs.push(() => phone(768, 1, lang, false));
jobs.push(() => phone(360, 1, 'ar', true), () => phone(360, 1.3, 'en', true));
for (const lang of LANGS) for (const [w, h] of [[1040, 720], [1366, 768], [1920, 1080]]) jobs.push(() => wide(w, h, lang));
let i = 0;
await Promise.all([0, 1, 2].map(async () => { for (;;) { const j = jobs[i++]; if (!j) return; await j(); } }));
await b.close();
if (own) own.close();
console.log(bad.length ? `PROBLEMS: ${bad.length} of ${checks} checks` : `ALL OK: ${checks} checks`);
process.exit(bad.length ? 1 : 0);
