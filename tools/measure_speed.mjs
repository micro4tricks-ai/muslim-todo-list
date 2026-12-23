// Speed baseline: how long the site takes to show, and how long the Mushaf and Listen tabs take to fill.
// Phase 0 of the improvement plan; every later phase runs it again and compares the medians.
//
//   node tools/measure_speed.mjs [--url URL] [--runs 5] [--out file.json] [--label name]
//
// Default URL: the live site. To measure a branch, serve the repository root
// (python -m http.server 8765) and pass --url http://localhost:8765/ . Local numbers are
// only comparable with other local numbers: a local server is HTTP/1.1 with no real network.
//
// The profile is fixed so runs can be compared: a 412x900 phone, the CPU slowed 4x,
// and a slow-4G network (150 ms round trip, 1.6 Mbps down), as Lighthouse's mobile profile.
// Every run starts in a new browser profile (a first visit), then reloads with the
// service worker in control (a return visit), then opens the English page, the Mushaf and Listen.
//
// Playwright is not a dependency of this project: the script looks for it in
// PLAYWRIGHT_PATH, the global npm folder, or @playwright/mcp's copy there.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const URL0 = opt('url', 'https://micro4tricks-ai.github.io/mihrab/');
const RUNS = Number(opt('runs', '5'));
const OUT = opt('out', '');
const LABEL = opt('label', URL0);
const WAIT = 30000; // the most a tab is given to fill before it counts as stuck

function findPlaywright() {
  const tries = [];
  if (process.env.PLAYWRIGHT_PATH) tries.push(process.env.PLAYWRIGHT_PATH);
  try {
    const root = execSync('npm root -g', { encoding: 'utf8' }).trim();
    tries.push(path.join(root, 'playwright'), path.join(root, '@playwright', 'mcp', 'node_modules', 'playwright'));
  } catch (_) {}
  const req = createRequire(import.meta.url);
  for (const t of tries) { try { return req(t); } catch (_) {} }
  throw new Error('Playwright not found: set PLAYWRIGHT_PATH to a folder holding the playwright package');
}
const { chromium } = findPlaywright();

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
};

// Read in the page: paint and load times, and how many scripts were downloading at once at most
// (1 means they came one after another, which is the pattern to rule out).
const pageNumbers = () => {
  const n = performance.getEntriesByType('navigation')[0];
  const fcp = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
  const res = performance.getEntriesByType('resource');
  const scripts = res.filter((r) => r.initiatorType === 'script');
  const edges = [];
  for (const s of scripts) { edges.push([s.startTime, 1], [s.responseEnd, -1]); }
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0, most = 0;
  for (const [, d] of edges) { now += d; most = Math.max(most, now); }
  // The same for the scripts that block the page (no defer/async): the deferred ones all start
  // together at the end and would hide a one-after-another pattern among the others.
  const later = new Set([...document.scripts].filter((s) => s.defer || s.async).map((s) => s.src));
  const blocking = scripts.filter((s) => !later.has(s.name));
  const bEdges = [];
  for (const s of blocking) { bEdges.push([s.startTime, 1], [s.responseEnd, -1]); }
  bEdges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let bNow = 0, bMost = 0;
  for (const [, d] of bEdges) { bNow += d; bMost = Math.max(bMost, bNow); }
  // Sum of the blocking downloads over the time they span: about 1 when they come one by one.
  const span = blocking.length ? Math.max(...blocking.map((s) => s.responseEnd)) - Math.min(...blocking.map((s) => s.startTime)) : 0;
  const serial = span ? Math.round((blocking.reduce((t, s) => t + (s.responseEnd - s.startTime), 0) / span) * 100) / 100 : null;
  const kb = Math.round(res.reduce((t, r) => t + (r.transferSize || 0), 0) / 1024);
  return {
    fcp: fcp ? Math.round(fcp.startTime) : null,
    dcl: Math.round(n.domContentLoadedEventEnd),
    load: Math.round(n.loadEventEnd),
    scripts: scripts.length,
    maxScriptsAtOnce: most,
    blockingScripts: blocking.length,
    maxBlockingAtOnce: bMost,
    blockingOverlap: serial, // ~1 = one after another; higher = downloaded in parallel
    transferKB: kb,
  };
};

async function settle(page) {
  await page.waitForLoadState('load', { timeout: 120000 });
  await page.waitForTimeout(500);
}

async function throttle(context, page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
  });
}

// Tap a bottom-bar item and time until the tab has what the owner expects to see.
async function timeTab(page, to, ready) {
  const t0 = Date.now();
  await page.click(`.bnav-item[data-to="${to}"]`);
  try {
    await page.waitForFunction(ready, null, { timeout: WAIT, polling: 100 });
    return Date.now() - t0;
  } catch (_) { return null; } // null = still not there after WAIT: stuck
}

async function oneRun(browser, i) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar',
  });
  // Skip the welcome, the permission card and «شكل واجهتك» (asked once on a first visit): they cover the page and are not what is measured.
  await context.addInitScript(() => {
    try { localStorage.setItem('noon-onboarded', '1'); localStorage.setItem('noon-perm-asked', '1'); localStorage.setItem('noon-home', '{"hero":"prayer"}'); } catch (_) {}
  });
  const page = await context.newPage();
  await throttle(context, page);
  const out = { run: i + 1 };

  await page.goto(URL0, { waitUntil: 'load', timeout: 180000 });
  await settle(page);
  out.cold = await page.evaluate(pageNumbers);

  // Return visit: wait for the service worker to take over (at most 60 s), then load again.
  out.swControlled = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const inTime = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r('timeout'), 60000))]);
    if (await inTime(navigator.serviceWorker.ready) === 'timeout') return false;
    if (!navigator.serviceWorker.controller) {
      await inTime(new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })));
    }
    return !!navigator.serviceWorker.controller;
  }).catch(() => false);
  await page.reload({ waitUntil: 'load', timeout: 180000 });
  await settle(page);
  out.warm = await page.evaluate(pageNumbers);

  // The day's reminder card opens over the page a moment after it loads: closed, as a reader would, before the taps.
  for (let k = 0; k < 3; k++) { const x = await page.$('.rc button'); if (!x) break; await x.click({ force: true }).catch(() => {}); await page.waitForTimeout(300); }

  // The Mushaf tab: the index with «المصحف المعلّم» and «مصاحف مترجمة ومصوّرة» on it.
  out.mushafTab = await timeTab(page, 'quran', () => {
    const v = document.getElementById('view-quran');
    if (!v || v.hidden) return false;
    const modes = [...v.querySelectorAll('.q-mode b')].map((b) => b.textContent);
    return modes.some((t) => /المعلّم/.test(t)) && modes.some((t) => /مترجمة/.test(t));
  });
  out.mushafModes = await page.evaluate(() => [...document.querySelectorAll('#view-quran .q-mode b')].map((b) => b.textContent));
  out.mushafSkeleton = await page.evaluate(() => !!document.querySelector('#view-quran .skel, #view-quran [aria-busy="true"]'));

  // The translated Mushafs list: the covers, or a skeleton that never goes.
  const flip = await page.$('#view-quran .q-mode:has-text("مترجمة")');
  if (flip) {
    // Brought to the middle of the screen first: at the foot it lies under the bar, where a tap cannot reach it.
    await flip.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const t0 = Date.now();
    await flip.evaluate((e) => e.click()); // the page's own click: the slowed browser kept scrolling the long page under the tap
    try {
      await page.waitForSelector('#view-quran .fb-card', { timeout: WAIT });
      out.flipList = Date.now() - t0;
    } catch (_) {
      out.flipList = null;
      out.flipStuckText = await page.evaluate(() => document.getElementById('view-quran').innerText.slice(0, 200));
    }
  }

  // A page far into a translated Mushaf, as when returning to where one stopped: until its image shows.
  if (out.flipList) {
    const pageShows = (n) => page.waitForFunction((want) => {
      const img = [...document.querySelectorAll('.fb-page')].filter((d) => d.offsetParent && d.querySelector('img'))
        .find((d) => Number(d.querySelector('.fb-pg-n').textContent.replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))) === want)?.querySelector('img');
      return !!img && img.complete && img.naturalWidth > 0;
    }, n, { timeout: WAIT, polling: 50 });
    try {
      await page.evaluate(() => window.noonFlipbook.open('madinah-hafs-1441'));
      await pageShows(1);
      const t0 = Date.now();
      await page.evaluate(() => { const r = document.querySelector('.fb-range'); r.value = '100'; r.dispatchEvent(new Event('change')); });
      await pageShows(100);
      out.flipPage = Date.now() - t0;
    } catch (_) { out.flipPage = null; }
    if (await page.isVisible('.fb-x')) await page.click('.fb-x');
    await page.waitForTimeout(500);
  }

  // Listen: the list of stations in place of «جارٍ التحميل…».
  out.listenTab = await timeTab(page, 'listen', () => {
    const v = document.getElementById('view-listen');
    if (!v || v.hidden) return false;
    const busy = !!v.querySelector('.skel') || [...v.querySelectorAll('p.hint')].some((p) => /جارٍ التحميل/.test(p.textContent));
    return !busy && v.querySelectorAll('button').length > 15;
  });

  // The English page (lang=en adds its translation file while the page loads).
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'lang=en', { waitUntil: 'load', timeout: 180000 });
  await settle(page);
  out.warmEn = await page.evaluate(pageNumbers);

  await context.close();
  return out;
}

// Its own browser, else any Chromium Playwright downloaded before, else the installed Chrome.
async function launch() {
  try { return await chromium.launch(); } catch (_) {}
  const base = path.join(process.env.LOCALAPPDATA || path.join(process.env.HOME || '', '.cache'), 'ms-playwright');
  const { readdirSync, existsSync } = await import('node:fs');
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) {
    for (const exe of [['chrome-win64', 'chrome.exe'], ['chrome-win', 'chrome.exe'], ['chrome-linux', 'chrome'], ['chrome-linux64', 'chrome']]) {
      const p = path.join(base, d, ...exe);
      if (existsSync(p)) return chromium.launch({ executablePath: p });
    }
  }
  return chromium.launch({ channel: 'chrome' });
}
const browser = await launch();
const runs = [];
for (let i = 0; i < RUNS; i++) {
  try {
    const r = await oneRun(browser, i);
    runs.push(r);
    console.log(`run ${i + 1}: cold DCL ${r.cold.dcl} ms, warm DCL ${r.warm.dcl} ms, scripts at once ${r.cold.maxScriptsAtOnce}, Mushaf ${r.mushafTab ?? 'STUCK'} ms, list ${r.flipList ?? 'STUCK'} ms, page 100 ${r.flipPage ?? 'STUCK'} ms, Listen ${r.listenTab ?? 'STUCK'} ms`);
  } catch (e) {
    console.log(`run ${i + 1} failed: ${e.message.split('\n')[0]}`);
  }
}
await browser.close();

const pick = (k, f) => median(runs.map((r) => r[k] && r[k][f]));
const summary = {
  label: LABEL, url: URL0, when: new Date().toISOString(), runs: runs.length,
  profile: 'Chromium 412x900, CPU 4x slower, 150 ms RTT, 1.6 Mbps down',
  median: {
    cold: { fcp: pick('cold', 'fcp'), dcl: pick('cold', 'dcl'), load: pick('cold', 'load'), maxScriptsAtOnce: pick('cold', 'maxScriptsAtOnce'), transferKB: pick('cold', 'transferKB') },
    warm: { fcp: pick('warm', 'fcp'), dcl: pick('warm', 'dcl'), load: pick('warm', 'load'), maxScriptsAtOnce: pick('warm', 'maxScriptsAtOnce') },
    warmEn: { fcp: pick('warmEn', 'fcp'), dcl: pick('warmEn', 'dcl'), load: pick('warmEn', 'load') },
    mushafTab: median(runs.map((r) => r.mushafTab)),
    flipList: median(runs.map((r) => r.flipList)),
    flipPage: median(runs.map((r) => r.flipPage)),
    listenTab: median(runs.map((r) => r.listenTab)),
  },
  stuck: {
    mushafTab: runs.filter((r) => r.mushafTab === null).length,
    flipList: runs.filter((r) => 'flipList' in r && r.flipList === null).length,
    flipPage: runs.filter((r) => r.flipPage === null).length,
    listenTab: runs.filter((r) => r.listenTab === null).length,
  },
  runsDetail: runs,
};
console.log(JSON.stringify({ ...summary, runsDetail: undefined }, null, 2));
if (OUT) writeFileSync(OUT, JSON.stringify(summary, null, 2));
