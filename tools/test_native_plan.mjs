// Tests for the phone's booking of the adhan and the widget's days (js/native-plan-core.js and
// js/native.js) around clock changes: every prayer of the next 7 calendar days is booked once,
// at the right instant. Run: node --test tools/test_native_plan.mjs
// MIHRAB_NATIVE_JS=<path> runs the same tests against another copy of native.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const ASTRO = read('../js/astro.js');
const CORE = read('../js/native-plan-core.js');
const NATIVE = process.env.MIHRAB_NATIVE_JS ? readFileSync(process.env.MIHRAB_NATIVE_JS, 'utf8') : read('../js/native.js');

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const DAYS = 7;
const CAIRO = { country: 'EG', tz: 'Africa/Cairo' };
const LONDON = { country: 'GB', tz: 'Europe/London' };
const MAKKAH = { country: 'SA', tz: 'Asia/Riyadh' };

// ---- the zone's clock, worked out here with Intl alone (not with the code under test) ----
function wall(tz, t) {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t)) p[x.type] = +x.value;
  return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, min: p.minute };
}
// The instant at which the zone's clock shows this date and time (none of the cases is in a skipped hour).
function instant(tz, y, m, d, h, min) {
  const want = Date.UTC(y, m - 1, d, h, min);
  for (const off of [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    const t = want - off * 3600e3, w = wall(tz, t);
    if (Date.UTC(w.y, w.m - 1, w.d, w.h, w.min) === want) return t;
  }
  throw new Error(`no such time in ${tz}`);
}

const dummy = () => {
  const d = new Proxy(function () {}, { get: (t, k) => (k === 'hidden' ? true : k === Symbol.toPrimitive ? () => '' : d), set: () => true, apply: () => d });
  return d;
};
// A browser page for the scripts: the DOM stubbed, the place saved, the clock stopped at `now`.
function page(place, now, alerts) {
  const d = dummy();
  const store = { 'noon-sweep-place': JSON.stringify({ country: place.country, city: 0, method: '', asr: 1, custom: null }) };
  class FixedDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(now); }
    static now() { return now; }
  }
  const ctx = {
    Intl, Date: FixedDate, Math, JSON, Number, String, Object, Array, Proxy, Promise, CustomEvent: class {},
    console: { error() {}, log() {} },
    setInterval() {}, setTimeout() {}, addEventListener() {}, dispatchEvent() {},
    document: { getElementById: () => d, createElement: () => d, addEventListener() {}, documentElement: d, hidden: true },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: {}
  };
  ctx.window = ctx;
  ctx.noonI18n = { t: (s) => s, num: String, tp: (a, s) => s, dur: (h, m) => `${h}:${m}`, days: String, isEn: false, hijriLocale: 'ar-SA-u-ca-islamic-umalqura', locale: 'ar' };
  ctx.noonUI = { T: (s) => s, I: { num: String, sep: ' · ' }, load: (k, def) => (k === 'noon-sweep-prayer-alerts' && alerts ? alerts : def) };
  return ctx;
}
function astro(place, now) {
  const ctx = page(place, now);
  vm.runInNewContext(ASTRO, ctx);
  return ctx.noonAstro;
}

// What must be booked: each prayer of each of the 7 dates, from astro.js asked at that date's
// local noon. Checked against the zone's clock too: the instant shows that date and that time.
function expected(place, now) {
  const A = astro(place, now), today = wall(place.tz, now), list = [];
  for (let dd = 0; dd < DAYS; dd++) {
    const date = new Date(Date.UTC(today.y, today.m - 1, today.d + dd));
    const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate();
    const noon = instant(place.tz, y, m, d, 12, 0);
    const snap = A.snapshot(noon);
    assert.equal(snap.nowH, 12);
    for (const k of PRAYERS) {
      const h = snap.today[k];
      assert.ok(Number.isFinite(h) && h > 0 && h < 24, `${k} ${h}`);
      const at = Math.round((noon + (h - 12) * 3600e3) / 60000) * 60000;
      const w = wall(place.tz, at), mins = Math.round(h * 60);
      assert.deepEqual([w.y, w.m, w.d, w.h, w.min], [y, m, d, Math.floor(mins / 60), mins % 60], `${k} on ${y}-${m}-${d}`);
      list.push({ dd, k, at });
    }
  }
  assert.equal(list.length, DAYS * PRAYERS.length);
  return list;
}

// js/native.js run as in the app, with the phone's plugins recording what they are given.
async function booked(place, now, alerts) {
  const got = { adhan: null, notices: [], widget: null };
  const ctx = page(place, now, alerts);
  const listen = () => Promise.resolve({ remove() {} });
  ctx.Capacitor = { isNativePlatform: () => true, Plugins: {
    LocalNotifications: {
      deleteChannel: async () => {}, createChannel: async () => {}, registerActionTypes: async () => {}, addListener: listen,
      checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: [] }), cancel: async () => {},
      schedule: async ({ notifications }) => { got.notices.push(...notifications); }
    },
    Adhan: { schedule: async ({ items }) => { got.adhan = JSON.parse(items); }, addListener: listen },
    WidgetBridge: { update: async ({ data }) => { got.widget = JSON.parse(data); } }
  } };
  vm.runInNewContext(ASTRO, ctx);
  vm.runInNewContext(CORE, ctx);
  vm.runInNewContext(NATIVE, ctx);
  assert.ok(ctx.noonNative, 'native.js did not start');
  // It books by itself when it loads; wait for that round to end.
  for (let i = 0; i < 50 && !got.notices.length; i++) await new Promise((r) => setImmediate(r));
  return got;
}
const stamp = (tz, t) => { const w = wall(tz, t); return `${w.y}-${w.m}-${w.d} ${w.h}:${String(w.min).padStart(2, '0')}`; };
const times = (tz, list) => list.map((t) => stamp(tz, t));

async function check(place, y, m, d, h, min) {
  const now = instant(place.tz, y, m, d, h, min);
  const want = expected(place, now);
  // The adhan: every prayer still ahead, once each, nothing else.
  const got = await booked(place, now);
  assert.ok(Array.isArray(got.adhan), 'the adhan was not booked');
  assert.deepEqual(times(place.tz, got.adhan.map((a) => a.at).sort((a, b) => a - b)),
    times(place.tz, want.filter((x) => x.at > now + 5000).map((x) => x.at)), 'the adhan');
  // The notice 10 minutes before each of them.
  assert.deepEqual(times(place.tz, got.notices.map((n) => n.schedule.at.getTime()).sort((a, b) => a - b)),
    times(place.tz, want.map((x) => x.at - 600000).filter((t) => t > now + 5000)), 'the notices before');
  assert.equal(new Set(got.notices.map((n) => n.id)).size, got.notices.length, 'a notice id is used twice');
  // The widget: the 7 dates, each with its five prayers.
  assert.ok(got.widget, 'the widget was not filled');
  assert.deepEqual(got.widget.days.map((day) => times(place.tz, day.map((p) => p.at))),
    Array.from({ length: DAYS }, (_, dd) => times(place.tz, want.filter((x) => x.dd === dd).map((x) => x.at))), 'the widget');
}

for (const [h, min] of [[19, 0], [22, 0], [23, 0], [23, 59]]) {
  test(`Cairo, 29 Apr 2027 at ${h}:${String(min).padStart(2, '0')} (the clock goes forward at midnight)`, () => check(CAIRO, 2027, 4, 29, h, min));
}
test('London, 27 Mar 2027 at 21:00 (the evening before the clock goes forward)', () => check(LONDON, 2027, 3, 27, 21, 0));
test('London, 27 Mar 2027 at 23:30', () => check(LONDON, 2027, 3, 27, 23, 30));
test('London, 28 Mar 2027 at 00:30 (half an hour before the change)', () => check(LONDON, 2027, 3, 28, 0, 30));
test('London, 31 Oct 2027 at 00:30 (the night the clock goes back)', () => check(LONDON, 2027, 10, 31, 0, 30));
test('Makkah (no clock change), 27 Mar 2027 at 23:30', () => check(MAKKAH, 2027, 3, 27, 23, 30));
test('Makkah, 15 Jul 2027 at 03:00 (before Fajr)', () => check(MAKKAH, 2027, 7, 15, 3, 0));

test('with the chime in place of the adhan, the notices at the prayer times are booked the same way', async () => {
  const now = instant(CAIRO.tz, 2027, 4, 29, 23, 0);
  const want = expected(CAIRO, now).filter((x) => x.at > now + 5000);
  const got = await booked(CAIRO, now, { sound: 'chime', before: 0 });
  assert.deepEqual(got.adhan, []);
  assert.deepEqual(times(CAIRO.tz, got.notices.map((n) => n.schedule.at.getTime()).sort((a, b) => a - b)), times(CAIRO.tz, want.map((x) => x.at)));
  assert.equal(new Set(got.notices.map((n) => n.id)).size, got.notices.length);
});

test('the core: 7 dates in a row from today at the place, each from its own noon', () => {
  const now = instant(CAIRO.tz, 2027, 4, 29, 23, 0);
  const ctx = page(CAIRO, now);
  vm.runInNewContext(ASTRO, ctx);
  vm.runInNewContext(CORE, ctx);
  const days = ctx.noonNativePlanCore.days(ctx.noonAstro, now, DAYS);
  assert.deepEqual(Array.from(days, (x) => stamp(CAIRO.tz, x.noon)), ['2027-4-29', '2027-4-30', '2027-5-1', '2027-5-2', '2027-5-3', '2027-5-4', '2027-5-5'].map((s) => `${s} 12:00`));
  assert.equal(days[1].noon - days[0].noon, 23 * 3600e3); // the short day
  assert.ok(Number.isNaN(days[0].at(NaN)));
});

test('without the core nothing is booked and nothing is cancelled', async () => {
  const now = instant(CAIRO.tz, 2027, 4, 29, 19, 0);
  const got = { calls: 0 };
  const ctx = page(CAIRO, now);
  const count = async () => { got.calls++; };
  const listen = () => Promise.resolve({ remove() {} });
  ctx.Capacitor = { isNativePlatform: () => true, Plugins: {
    LocalNotifications: { deleteChannel: async () => {}, createChannel: async () => {}, registerActionTypes: async () => {}, addListener: listen,
      checkPermissions: async () => ({ display: 'granted' }), getPending: async () => ({ notifications: [] }), cancel: count, schedule: count },
    Adhan: { schedule: count, addListener: listen }, WidgetBridge: { update: count }
  } };
  vm.runInNewContext(ASTRO, ctx);
  vm.runInNewContext(NATIVE, ctx);
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  // One cancel is the old focus notice (FOCUS_ID) that native.js always clears when it starts.
  assert.equal(got.calls, 1);
});

// The page and the offline copy must carry the core, before js/native.js.
const html = read('../index.html'), sw = read('../sw.js');
const at = (f) => html.indexOf(`<script src="${f}?v=`);
const wired = at('js/native-plan-core.js') >= 0;
test('index.html loads js/native-plan-core.js before js/native.js, and sw.js keeps it offline',
  { todo: wired ? false : 'add the script tag to index.html and the file to FILES in sw.js' }, () => {
    assert.ok(wired && at('js/native-plan-core.js') < at('js/native.js'), 'index.html');
    assert.ok(sw.includes("'js/native-plan-core.js'"), 'sw.js');
  });
