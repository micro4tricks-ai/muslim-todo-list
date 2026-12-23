// ---------- Android app (Capacitor): notifications that fire even when the app is closed ----------
// On the website this file does nothing. Inside the app it books the prayer alerts
// for the coming days with the phone itself, and a notice for the end of a focus session.
(() => {
  'use strict';
  const C = window.Capacitor;
  const LN = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.LocalNotifications;
  window.noonNative = null;
  if (!LN) return;
  document.documentElement.classList.add('is-native', 'is-app');
  const { T, I, load } = window.noonUI;
  const PA_KEY = 'noon-sweep-prayer-alerts';
  const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const NAMES = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  const DAYS = 7;
  const PRAYER_IDS = [1000, 2000], FOCUS_ID = 2000, SUNNAH_IDS = [3000, 4000];
  const SUNNAH_DAYS = 21;
  // Your own reminders (js/reminders.js): the rings of the next two weeks.
  const REMIND_IDS = [5000, 5500], REMIND_DAYS = 14;
  const quiet = (p) => Promise.resolve(p).catch(() => {});

  // Channels carry their own sound (a chime bundled in res/raw), because Android keeps a
  // channel's sound from the day it was made. The first channels had none, so they were
  // silent on many phones: v2 channels replace them.
  const CHIME = 'noon_chime.wav';
  const channels = (async () => {
    let cleaned = false;
    try { cleaned = localStorage.getItem('noon-channels') === 'v2'; } catch (_) {}
    if (!cleaned) {
      for (const id of ['prayer', 'focus', 'sunnah', 'adhan-madinah', 'adhan-fakhri', 'adhan-beautiful', 'adhan-azeez']) await quiet(LN.deleteChannel({ id }));
      try { localStorage.setItem('noon-channels', 'v2'); } catch (_) {}
    }
    await Promise.all([
      quiet(LN.createChannel({ id: 'alerts-v2', name: T('تنبيهات الصلاة'), importance: 5, visibility: 1, vibration: true, sound: CHIME })),
      quiet(LN.createChannel({ id: 'focus-v2', name: T('مؤقت التركيز'), importance: 4, visibility: 1, vibration: true, sound: CHIME })),
      quiet(LN.createChannel({ id: 'sunnah-v2', name: T('الصيام والمواسم والأذكار'), importance: 4, visibility: 1, vibration: true, sound: CHIME })),
      quiet(LN.createChannel({ id: 'reminders-v1', name: T('تذكيراتي'), importance: 5, visibility: 1, vibration: true, sound: CHIME })),
      // The two buttons under each of your reminders.
      quiet(LN.registerActionTypes({ types: [{ id: 'remind', actions: [{ id: 'done', title: T('تم') }, { id: 'snooze', title: T('بعد ١٠ دقائق') }] }] }))
    ]);
  })();
  // The adhan itself is played by the app's own player (AdhanService.java) through the
  // alarm volume, so a quiet notification sound can't swallow it.
  // Plugins added by the app itself (MainActivity.registerPlugin) show up in Capacitor.Plugins,
  // like the npm ones; Capacitor.registerPlugin only exists when @capacitor/core is bundled.
  const plugin = (name) => (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null);
  const Adhan = plugin('Adhan');
  // Tapping a reminder opens its card (or its section).
  quiet(LN.addListener('localNotificationActionPerformed', (a) => {
    const x = (a && a.notification && a.notification.extra) || {};
    setTimeout(() => {
      if (x.rid) window.dispatchEvent(new CustomEvent('noon-my-reminder', { detail: Object.assign({ action: a.actionId }, x) }));
      else if (x.key) window.dispatchEvent(new CustomEvent('noon-reminder-tap', { detail: x }));
      else if (x.view && window.noonUI.go) window.noonUI.go(x.view);
    }, 400);
  }));

  async function permit(ask) {
    try {
      let p = await LN.checkPermissions();
      if (p.display !== 'granted' && ask) { try { localStorage.setItem('noon-native-asked', '1'); } catch (_) {} p = await LN.requestPermissions(); }
      return p.display === 'granted';
    } catch (_) { return false; }
  }

  // ---- prayers: the next few days, rebooked whenever the times or settings change ----
  const settings = () => Object.assign({ enabled: true, notify: true, before: 10, sound: 'madinah', fajrSound: '', iqamah: 0, silentOk: false }, load(PA_KEY, {}));
  // The coming calendar dates with their times as instants (js/native-plan-core.js, loaded before
  // this file). Without it nothing is booked or cancelled (what the phone holds stays), and it is said.
  let coreMissing = false;
  function comingDays(A, now, count) {
    const core = window.noonNativePlanCore;
    if (core) return core.days(A, now, count);
    if (!coreMissing) { coreMissing = true; console.error('js/native-plan-core.js is not loaded: prayer alerts cannot be booked'); }
    return null;
  }
  // Notifications for the chime and the reminders (out), and the adhan times for the player (adhan).
  function plan() {
    const S = settings(), A = window.noonAstro;
    const out = [], adhan = [];
    if (!S.enabled || !S.notify || !A) return { out, adhan };
    const now = Date.now();
    // Calendar dates at the place, not steps of 24 hours: a clock change must not skip or shift a day.
    const coming = comingDays(A, now, DAYS);
    if (!coming) return null;
    coming.forEach((day, d) => {
      PRAYERS.forEach((k, i) => {
        const h = day.today[k];
        if (!Number.isFinite(h)) return;
        const at = day.at(h);
        const name = T(NAMES[k]);
        const id = PRAYER_IDS[0] + d * 20 + i * 3; // due, before, iqamah
        const sound = k === 'fajr' && S.fajrSound ? S.fajrSound : S.sound;
        if (at > now + 5000 && sound !== 'chime') {
          adhan.push({ at, sound: `adhan_${sound}`, title: `${T('حان وقت صلاة')} ${name}`, body: T('حيّ على الصلاة'), stop: T('إيقاف الأذان'), silentOk: !!S.silentOk });
        } else if (at > now + 5000) {
          out.push({ id, channelId: 'alerts-v2', title: `${T('حان وقت صلاة')} ${name}`, body: T('حيّ على الصلاة'),
            schedule: { at: new Date(at), allowWhileIdle: true } });
        }
        const early = at - S.before * 60000;
        if (S.before > 0 && early > now + 5000) {
          out.push({ id: id + 1, channelId: 'alerts-v2', title: `${T('اقتربت صلاة')} ${name}`,
            body: `${T('باقي')} ${I.num(S.before)} ${T('دقيقة على صلاة')} ${name}. ${T('اختم ما بين يديك.')}`.trim(),
            schedule: { at: new Date(early), allowWhileIdle: true } });
        }
        const iqMins = S.iqamahBy && Number.isFinite(S.iqamahBy[k]) ? S.iqamahBy[k] : (S.iqamah || 0);
        const iq = at + iqMins * 60000;
        if (iqMins > 0 && iq > now + 5000) {
          out.push({ id: id + 2, channelId: 'alerts-v2', title: `${T('الإقامة')}: ${name}`, body: T('قد قامت الصلاة، استووا واعتدلوا.'),
            schedule: { at: new Date(iq), allowWhileIdle: true } });
        }
      });
    });
    return { out, adhan };
  }
  let lastSig = null, busy = false, lastAdhan = '';
  async function schedulePrayers(force) {
    if (busy) return;
    busy = true;
    try {
      await channels;
      const planned = plan();
      if (!planned) return;
      const { out: list, adhan } = planned;
      updateWidget();
      const adhanJson = JSON.stringify(adhan);
      if (Adhan && adhanJson !== lastAdhan) { await quiet(Adhan.schedule({ items: adhanJson })); lastAdhan = adhanJson; }
      const sig = list.map((n) => n.id + '@' + n.schedule.at.getTime() + n.title).join('|');
      if (sig === lastSig && !force) return;
      if (list.length && !(await permit(false))) return;
      await channels;
      const pending = await LN.getPending();
      const old = (pending.notifications || []).filter((n) => n.id >= PRAYER_IDS[0] && n.id < PRAYER_IDS[1]).map((n) => ({ id: n.id }));
      if (old.length) await LN.cancel({ notifications: old });
      if (list.length) await LN.schedule({ notifications: list });
      lastSig = sig;
    } catch (_) {
      lastSig = null; // try again on the next round
    } finally { busy = false; }
  }

  // ---- the home-screen widget (PrayerWidget.java): the next seven days of prayer times ----
  const Widget = plugin('WidgetBridge');
  let widgetSig = '';
  function updateWidget() {
    const A = window.noonAstro;
    if (!Widget || !A) return;
    const now = Date.now(), days = [];
    let place = '';
    const coming = comingDays(A, now, 7);
    if (!coming) return;
    for (const day of coming) {
      const snap = day.snap;
      place = place || snap.place.name;
      days.push(PRAYERS.filter((k) => Number.isFinite(snap.today[k])).map((k) => ({
        name: T(NAMES[k]), at: day.at(snap.today[k]), time: snap.fmtHM(snap.today[k])
      })));
    }
    const data = JSON.stringify({ title: `${place}${I.sep}${T('مواقيت الصلاة')}`, next: T('القادمة:'), empty: T('افتح التطبيق لتحديث المواقيت.'), days });
    if (data === widgetSig) return;
    widgetSig = data;
    quiet(Widget.update({ data }));
  }

  // The verse-of-the-day widget (VerseWidget.java), refreshed when the day changes.
  let verseSig = '';
  function updateVerse() {
    const N = window.noonSunnah;
    if (!Widget || !Widget.verse || !N || !N.verseOfDay) return;
    const v = N.verseOfDay();
    if (!v) return;
    const data = JSON.stringify({ title: T('آية اليوم'), text: I.pick(v), ref: I.ref(v) });
    if (data === verseSig) return;
    verseSig = data;
    quiet(Widget.verse({ data }));
  }
  // The qibla widget (QiblaWidget.java): the bearing from the place set here, refreshed when it changes.
  let qiblaSig = '';
  function updateQibla() {
    const Q = window.noonQibla, A = window.noonAstro, CC = window.noonClockCore;
    if (!Widget || !Widget.qibla || !Q || !A) return;
    const q = Q.bearing();
    if (!q || !Number.isFinite(q.bearing)) return;
    const deg = Math.round(q.bearing);
    const point = CC ? T(CC.POINTS[CC.compassPoint(q.bearing)]) : '';
    const data = JSON.stringify({ title: T('اتجاه القبلة'), bearing: q.bearing, text: `${I.num(deg)}°${point ? `${I.sep}${point}` : ''}`,
      place: A.snapshot(Date.now()).place.name, hint: T('من الشمال مع عقارب الساعة. اضغط للبوصلة.'), north: I.compass[0] });
    if (data === qiblaSig) return;
    qiblaSig = data;
    quiet(Widget.qibla({ data }));
  }
  window.addEventListener('noon-place', updateQibla);
  // A widget or an icon shortcut opened the app on a section (MainActivity keeps it until asked).
  function openSection(view) {
    if (view === 'qibla') { const q = document.getElementById('qiblaBtn'); if (q) q.click(); return; }
    if (['quran', 'listen', 'adhkar', 'library', 'calendar'].includes(view)) window.noonUI.go(view);
  }
  window.noonTakeAction = async () => {
    if (!Widget || !Widget.takeAction) return;
    try { const r = await Widget.takeAction(); if (r && r.view) openSection(r.view); } catch (_) {}
  };
  addEventListener('load', () => setTimeout(() => { window.noonTakeAction(); updateVerse(); updateQibla(); }, 600));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { window.noonTakeAction(); updateVerse(); } });
  setInterval(updateVerse, 30 * 60000);

  // ---- fasts, seasons, Friday, adhkar and wird (js/sunnah.js decides what and when) ----
  let sunnahSig = null, sunnahBusy = false;
  async function scheduleSunnah(force) {
    if (sunnahBusy || !window.noonSunnah) return;
    sunnahBusy = true;
    try {
      const now = Date.now();
      const list = window.noonSunnah.plan(now, SUNNAH_DAYS).filter((r) => r.at > now + 5000)
        .slice(0, SUNNAH_IDS[1] - SUNNAH_IDS[0])
        .map((r, k) => ({ id: SUNNAH_IDS[0] + k, channelId: 'sunnah-v2', title: r.title, body: r.body,
          largeBody: r.body, extra: { view: r.view || 'calendar', key: r.key }, schedule: { at: new Date(r.at), allowWhileIdle: true } }));
      const sig = list.map((n) => n.schedule.at.getTime() + n.title).join('|');
      if (sig === sunnahSig && !force) return;
      if (list.length && !(await permit(false))) return;
      await channels;
      const pending = await LN.getPending();
      const old = (pending.notifications || []).filter((n) => n.id >= SUNNAH_IDS[0] && n.id < SUNNAH_IDS[1]).map((n) => ({ id: n.id }));
      if (old.length) await LN.cancel({ notifications: old });
      if (list.length) await LN.schedule({ notifications: list });
      sunnahSig = sig;
    } catch (_) {
      sunnahSig = null;
    } finally { sunnahBusy = false; }
  }
  window.addEventListener('noon-sunnah', () => scheduleSunnah(true));

  // ---- your reminders: booked with the phone, so they ring with the app closed ----
  let remindSig = null, remindBusy = false, remindAgain = false;
  async function scheduleReminders(force) {
    if (!window.noonReminders) return;
    if (remindBusy) { remindAgain = true; return; }
    remindBusy = true;
    try {
      const now = Date.now();
      const list = window.noonReminders.plan(now + 5000, now + REMIND_DAYS * 864e5)
        .slice(0, REMIND_IDS[1] - REMIND_IDS[0])
        .map((r, k) => ({ id: REMIND_IDS[0] + k, channelId: 'reminders-v1', actionTypeId: 'remind', title: r.title, body: r.body,
          extra: { rid: r.rid, t: r.t }, schedule: { at: new Date(r.t), allowWhileIdle: true } }));
      const sig = list.map((n) => n.extra.rid + '@' + n.extra.t + n.title).join('|');
      if (sig === remindSig && !force) return;
      if (list.length && !(await permit(false))) return;
      await channels;
      const pending = await LN.getPending();
      const old = (pending.notifications || []).filter((n) => n.id >= REMIND_IDS[0] && n.id < REMIND_IDS[1]).map((n) => ({ id: n.id }));
      if (old.length) await LN.cancel({ notifications: old });
      if (list.length) await LN.schedule({ notifications: list });
      remindSig = sig;
    } catch (_) {
      remindSig = null;
    } finally {
      remindBusy = false;
      if (remindAgain) { remindAgain = false; scheduleReminders(); }
    }
  }
  window.addEventListener('noon-reminders', () => scheduleReminders());
  window.addEventListener('noon-place', () => { schedulePrayers(true); scheduleSunnah(true); });

  // ---- focus: Do Not Disturb while a focus session runs, if the person turned it on (QuietPlugin) ----
  const Quiet = plugin('Quiet');
  const QUIET_KEY = 'noon-focus-dnd'; // this phone only
  let quietSig = '';
  function applyQuiet() {
    const ctl = window.noonFocusControl;
    if (!Quiet || !ctl) return;
    let want = false;
    try { want = localStorage.getItem(QUIET_KEY) === '1'; } catch (_) {}
    const s = ctl.state();
    const until = want && s.running && s.mode === 'focus' && s.remaining > 3000 ? Date.now() + s.remaining : 0;
    const sig = until ? String(Math.round(until / 5000)) : 'off';
    if (sig === quietSig) return;
    quietSig = sig;
    quiet(until ? Quiet.start({ until }) : Quiet.stop());
  }
  window.addEventListener('noon-focus', applyQuiet);
  window.noonQuiet = Quiet && {
    on: () => { try { return localStorage.getItem(QUIET_KEY) === '1'; } catch (_) { return false; } },
    // Turning it on asks Android for the right first (a screen of its own, once).
    async set(on) {
      if (on) {
        const st = await Quiet.status().catch(() => ({ allowed: false }));
        if (!st.allowed) {
          window.noonUI.toast(T('اسمح للتطبيق بالوصول إلى «عدم الإزعاج» في الشاشة التالية، ثم ارجع وفعّله.'));
          await quiet(Quiet.openAccess());
          return false;
        }
      }
      try { localStorage.setItem(QUIET_KEY, on ? '1' : '0'); } catch (_) {}
      quietSig = '';
      applyQuiet();
      return on;
    }
  };

  // ---- focus: the running session in the notifications, counting down, with its buttons (FocusPlugin) ----
  const Focus = plugin('Focus');
  // Up to 2.21 the notice at the session's end was booked here; one left over must not ring.
  quiet(LN.cancel({ notifications: [{ id: FOCUS_ID }] }));
  let liveSig = '', ran = false; // ran: the session ran while this page was open
  async function showLive() {
    const ctl = window.noonFocusControl;
    if (!Focus || !ctl) return;
    const s = ctl.state(), focus = s.mode === 'focus', name = focus && s.task ? s.task.title : '';
    const end = Date.now() + s.remaining;
    if (s.running) ran = true;
    // One paused before the app was opened (yesterday's, say) is not brought back as a notification.
    const on = (s.running && s.remaining > 2000) || (s.paused && ran);
    const sounds = focus && !!window.noonSoundsFollow && window.noonSoundsFollow();
    const sig = on ? [s.mode, sounds, s.running ? Math.round(end / 2000) : `paused ${s.remaining}`, name].join('|') : 'off';
    if (sig === liveSig) return;
    liveSig = sig;
    if (!on) { await quiet(Focus.hide()); return; }
    if (!(await permit(false)) || sig !== liveSig) return;
    await channels;
    await quiet(Focus.show({
      running: s.running, end, remaining: s.remaining, title: name || s.label, text: name ? s.label : '',
      paused: T('متوقفة مؤقتاً، المتبقي'), pause: T('إيقاف مؤقت'), resume: T('استئناف'), plus: T('+٥ دقائق'),
      channel: T('جلسة التركيز'), locale: I.locale, dnd: focus && !!window.noonQuiet && window.noonQuiet.on(), sounds,
      // The phone gives this notice at the end by itself.
      endTitle: T(focus ? 'انتهت جلسة التركيز' : 'انتهت الاستراحة'),
      endBody: T(focus ? 'خذ استراحة قصيرة، ثم ابدأ الجلسة التالية.' : 'جاهز لجلسة تركيز جديدة؟')
    }));
  }
  window.addEventListener('noon-focus', showLive);
  // Pressed on the notification: the timer (js/tasks.js) takes the presses with their times. The phone
  // has meanwhile moved or dropped what was booked for the old end, so all of it is booked again.
  window.addEventListener('noon-focus-presses', () => { liveSig = quietSig = ''; });
  if (Focus) {
    const take = () => { if (window.noonFocusControl) window.noonFocusControl.takePresses(); };
    quiet(Focus.addListener('press', take));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) take(); });
  }

  // Ask for notifications once, since prayer alerts are the point: when «Allow» is tapped on the
  // welcome card, or else when the welcome steps are over, never on top of them by itself.
  async function askOnce() {
    let due = false;
    try { due = localStorage.getItem('noon-native-asked') !== '1' && localStorage.getItem('noon-onboarded') === '1'; } catch (_) {}
    if (due) await permit(true);
  }
  window.addEventListener('noon-onboarded', async () => { await askOnce(); schedulePrayers(true); scheduleSunnah(true); });
  (async () => {
    await askOnce();
    schedulePrayers(true);
    // js/sunnah.js loads after this file.
    setTimeout(() => scheduleSunnah(true), 1500);
  })();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { schedulePrayers(); scheduleSunnah(); } });
  setInterval(() => schedulePrayers(), 60000);
  setInterval(() => scheduleSunnah(), 15 * 60000);
  // Repeating reminders reach further than two weeks: top the list up now and then.
  setInterval(() => scheduleReminders(), 15 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleReminders(); });
  setTimeout(() => scheduleReminders(true), 2500);

  // Hear the adhan now through the app's player (from the prayer settings), or silence it.
  const adhanTest = (sound) => (Adhan ? quiet(Adhan.test({ sound: `adhan_${sound}`, title: T('الأذان'), body: T('تجربة صوت الأذان'), stop: T('إيقاف الأذان') })) : null);
  const adhanStop = () => (Adhan ? quiet(Adhan.stop()) : null);
  // While the adhan plays and the app is open, a double tap anywhere silences it, like the
  // volume and power keys (AdhanService.java). Taps are timed by hand: a WebView may not send dblclick.
  let adhanOn = false, lastTap = null;
  const adhanState = (d) => { adhanOn = !!(d && d.playing); lastTap = null; };
  if (Adhan && Adhan.addListener) quiet(Adhan.addListener('adhan', adhanState));
  // The page may open (from the adhan's notice) while it already plays.
  const askAdhan = () => { try { if (Adhan && Adhan.playing) quiet(Adhan.playing().then(adhanState)); } catch (_) {} };
  askAdhan();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) askAdhan(); });
  document.addEventListener('pointerup', (e) => {
    if (!adhanOn) return;
    const t = { at: e.timeStamp, x: e.clientX, y: e.clientY };
    if (lastTap && t.at - lastTap.at < 400 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 40) { lastTap = null; adhanStop(); }
    else lastTap = t;
  }, true);
  // A test notification in five seconds, asking for permission first if needed.
  async function testNotify() {
    if (!(await permit(true))) return false;
    await channels;
    await quiet(LN.schedule({ notifications: [{ id: 2999, channelId: 'alerts-v2', title: T('تجربة التنبيهات'), body: T('إذا ظهر هذا الإشعار بصوت، فالتنبيهات تعمل.'),
      schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] }));
    schedulePrayers(true);
    scheduleSunnah(true);
    return true;
  }
  window.noonNative = { permit, schedulePrayers, scheduleSunnah, scheduleReminders, adhanTest, adhanStop, testNotify };
})();
