// ---------- Listen: Quran radio, live TV, whole-surah recitations and audio tafsir ----------
// The lists come from the open API of mp3quran.net. The copy kept on the device shows at once and is
// refreshed on every visit, so their fixes arrive by themselves. live.json on the
// website adds the TV channels and backup links, so a dead link is fixed there without an app
// update. One player bar serves the audio and keeps playing while other tabs are open.
(() => {
  'use strict';
  const { T, I, $, el, button, load, store, toast, skeleton } = window.noonUI;
  const M = window.NOON_QURAN_META;
  const API = 'https://www.mp3quran.net/api/v3/';
  const KEY = 'noon-sweep-listen';
  const root = $('view-listen');
  let S = Object.assign({ tab: 'radio', cat: 'all', riwaya: 0, fav: [], favRec: [], last: null }, load(KEY, {}));
  const save = () => { S.updatedAt = Date.now(); store(KEY, S); };
  const pad3 = (n) => String(n).padStart(3, '0');
  const surahName = (k) => (I.surah(k) || (I.latin ? M.surahs[k][1] : M.surahs[k][0].replace(/^سُورَةُ\s*/, '')));
  const norm = (s) => String(s).toLowerCase().replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  const clean = (s) => String(s || '').replace(/^[\s*\-–—]+|[\s*\-–—]+$/g, '').replace(/\s+/g, ' ');

  // Constant icons only.
  const ICONS = {
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/>',
    next: '<path d="M6 6v12l8.5-6zM16 6h2.2v12H16z" fill="currentColor"/>',
    prev: '<path d="M18 6v12l-8.5-6zM8 6H5.8v12H8z" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    star: '<path d="M12 3.8l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6-5.1-2.8-5.1 2.8 1.1-5.6-4.2-3.9 5.7-.7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    radio: '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="9" width="17" height="11" rx="2.5"/><path d="M7 9l9-5"/><circle cx="15.5" cy="14.5" r="2.5"/><path d="M7 13h3M7 16h3"/></g>'
  };
  function icon(name, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = ICONS[name];
    return s;
  }
  function iconBtn(name, label, onClick, cls) {
    const b = button(`ls-ib${cls ? ' ' + cls : ''}`, '', onClick, T(label));
    b.title = T(label);
    b.append(icon(name));
    return b;
  }

  // ================= data =================
  function api(path, lang) {
    return kept(`${API}${path}${path.includes('?') ? '&' : '?'}language=${lang || ({ en: 'eng' }[I.lang] || I.lang)}`);
  }
  // The copy saved on the device at once, while the network brings a newer one for the next time the
  // list is drawn. With `wait`, the network is given that long (ms) first. Nothing saved: the network.
  const asked = new Map(); // address -> this visit's download; a failed one is asked for again
  const here = new Map();  // address -> the newest copy read so far
  async function kept(url, wait = 0) {
    if (!asked.has(url)) {
      const p = download(url);
      asked.set(url, p);
      p.then((d) => here.set(url, d), () => asked.delete(url));
    }
    const fresh = asked.get(url);
    fresh.catch(() => {}); // the saved copy may already have been handed out
    if (!here.has(url)) {
      const old = await savedCopy(url);
      if (old && !here.has(url)) here.set(url, old);
    }
    if (!here.has(url)) return fresh;
    if (wait) await Promise.race([fresh.catch(() => {}), new Promise((r) => setTimeout(r, wait))]);
    return here.get(url);
  }
  // What a list can do without: `other` in its place when it fails or takes over `ms`.
  const within = (p, ms, other) => Promise.race([p.catch(() => other), new Promise((r) => setTimeout(r, ms, other))]);
  async function savedCopy(url) {
    try { const hit = await (await caches.open('listen-v1')).match(url); return hit ? await hit.json() : null; } catch (_) { return null; }
  }
  // At most 20 s: on a stalled connection the list says so and offers another try.
  async function download(url) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) throw new Error(r.status);
      const copy = r.clone();
      const d = await r.json(); // saved only when it reads as a list
      try { await (await caches.open('listen-v1')).put(url, copy); } catch (_) { /* no Cache API, or no room */ }
      return d;
    } finally { clearTimeout(timer); }
  }

  // live.json from the website, or the copy built in here when it can't be reached.
  const SITE = 'https://micro4tricks-ai.github.io/mihrab/';
  // Only addresses that stay the same are written here. A YouTube live video gets a new id whenever
  // the broadcast restarts, so an id kept in the app goes stale within months and then costs every
  // viewer a failed attempt first: the ids come from live.json alone (refreshed daily).
  const GLOBECAST = (name) => `https://cdn-globecast.akamaized.net/live/eds/saudi_${name}/hls_roku/index.m3u8`;
  const BUILT_IN = {
    tv: [
      { id: 'quran', ar: 'قناة القرآن الكريم — من المسجد الحرام', en: 'Quran TV — live from al-Masjid al-Haram',
        urls: [GLOBECAST('quran')], aspect: { [GLOBECAST('quran')]: '16:9' }, official: 'https://aloula.sba.sa/ar/live/quran', aloula: 7 },
      { id: 'sunnah', ar: 'قناة السنة النبوية — من المسجد النبوي', en: 'Sunnah TV — live from the Prophet\'s Mosque',
        urls: [GLOBECAST('sunnah')], aspect: { [GLOBECAST('sunnah')]: '16:9' }, official: 'https://aloula.sba.sa/ar/live/sunna', aloula: 6 }
    ],
    radios: []
  };
  const liveCfg = (wait) => within(kept(`${SITE}live.json`, wait).then((d) => (d && Array.isArray(d.tv) ? d : BUILT_IN)), 5000, BUILT_IN);

  // Stations: the reciters' own, then mixed and adhkar, lessons and tafsir, and translations.
  const slug = (u) => (String(u).match(/\/radio\/([^/?#]+)/) || [])[1] || '';
  const TOPICS = /^(tafseer|mukhtasartafsir|tabri|gareeb-quran|fatwa|sahabah|fi_zilal_alsiyra|almukhtasar_fi_alsiyra|alaikhtiarat_alfiqhayh_bin_baz|saheh-muslim|saheh-bokharee|alanbiya|riyad|shmaeel|ramadan)$/i;
  const MIXED = /^(mix|salma|eid|roqiah|albaqarah|tarateel|sakeenah|athkar_sabah|athkar_masa|surah_al-mulk)$/i;
  const STYLE = [[/mojawwad/i, 'مجوّد'], [/warsh/i, 'رواية ورش'], [/qalon/i, 'رواية قالون'], [/assosi/i, 'رواية السوسي'],
    [/dora?i/i, 'رواية الدوري'], [/_khalaf$/i, 'رواية خلف'], [/albizi/i, 'رواية البزي'], [/thakwan/i, 'رواية ابن ذكوان'], [/asbahani/i, 'رواية الأصبهاني']];
  function kindOf(u) {
    const s = slug(u);
    if (!s) return 'live';
    if (/^translation_quran/i.test(s)) return 'trans';
    if (TOPICS.test(s)) return 'topics';
    if (MIXED.test(s)) return 'mixed';
    return 'reciters';
  }
  // The API names backup.qurango.net, which is often down (HTTP 500) while qurango.net plays:
  // try the main server first and keep the other as the fallback.
  const hosts = (u) => { const m = String(u).replace('//backup.qurango.net/', '//qurango.net/'); return m === u ? [u] : [m, u]; };
  async function radios() {
    const [d, cfg] = await Promise.all([api('radios'), liveCfg()]);
    const extra = (cfg.radios || []).map((r) => ({ id: r.id, name: I.pick(r), note: '', urls: r.urls, kind: 'live' }));
    const all = d.radios.map((r) => {
      const style = STYLE.find(([re]) => re.test(slug(r.url)));
      return { id: r.id, name: clean(r.name).replace(/^Radio\s+/i, ''), note: style ? T(style[1]) : '', urls: hosts(r.url), kind: kindOf(r.url) };
    });
    // Makkah (in the mp3quran.net list), then live.json's in its order: Cairo first, then the other countries.
    return all.filter((r) => r.kind === 'live').concat(extra, all.filter((r) => r.kind !== 'live'));
  }
  async function reciters() {
    const d = await api('reciters');
    return d.reciters.map((r) => ({
      id: r.id, name: clean(r.name),
      moshaf: r.moshaf.map((m) => ({ id: m.id, name: [...new Set(clean(m.name).split(/\s+-\s+/))].join(' - '), riwaya: m.rewaya_id, server: m.server,
        list: String(m.surah_list).split(',').map(Number).filter((n) => n >= 1 && n <= 114) }))
    })).filter((r) => r.moshaf.length);
  }
  const riwayat = async () => (await api('riwayat')).riwayat;
  // The audio tafsir (a summary of at-Tabari), in parts of a surah; Arabic only.
  async function tafsir() {
    const d = await api('tafsir?tafsir=1', 'ar');
    return d.tafasir.soar.map((x) => {
      const m = String(x.url).match(/(\d{3})(?:-(\d+)-(\d+))?\.mp3$/) || [];
      return { id: x.id, s: x.sura_id - 1, from: Number(m[2]) || 0, to: Number(m[3]) || 0, url: x.url };
    }).filter((x) => x.s >= 0 && x.s < 114);
  }
  const partName = (x) => (x.from ? `${surahName(x.s)}: ${T('الآيات')} ${I.num(x.from)}–${I.num(x.to)}` : surahName(x.s));

  // ================= the player =================
  // In the app the native player plays (PlayerPlugin, Media3): it keeps going with the screen off,
  // shows the media notification and lock-screen controls, gives way to calls and the adhan, and
  // follows the stations' https-to-http redirects, which the app's web view refuses.
  // The <audio> element serves the website.
  const NP = window.noonNative && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Player;
  const audio = new Audio();
  audio.preload = 'none';
  let Q = [], at = -1, state = 'off'; // off | loading | playing | paused
  let paused4adhan = false, startLimit = 0, limitFor = '', startedAt = 0;

  const bar = el('div', 'lp');
  bar.hidden = true;
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', T('مشغّل الاستماع'));
  bar.dir = I.dir;
  const eq = el('span', 'lp-eq'); eq.append(el('i'), el('i'), el('i'));
  const tt = el('div', 'lp-text');
  const tTitle = el('b', 'lp-title'), tSub = el('span', 'lp-sub');
  tt.append(tTitle, tSub);
  tt.addEventListener('click', () => window.noonUI.go('listen'));
  const bPrev = iconBtn(I.rtl ? 'next' : 'prev', 'السابق', () => step(-1));
  const bPlay = iconBtn('play', 'تشغيل', () => toggle(), 'lp-main');
  const bNext = iconBtn(I.rtl ? 'prev' : 'next', 'التالي', () => step(1));
  const bSleep = iconBtn('moon', 'مؤقت النوم', () => cycleSleep(), 'lp-sleep');
  const sleepLbl = el('small', 'lp-sleep-min');
  bSleep.append(sleepLbl);
  const bClose = iconBtn('close', 'إيقاف وإغلاق', () => stop(true));
  const prog = el('div', 'lp-prog'); const progIn = el('span'); prog.append(progIn);
  const bRetry = button('btn btn-primary lp-retry', T('إعادة المحاولة'), () => start(Q, at, Q[at].live ? 0 : S.last && S.last.pos));
  bRetry.hidden = true;
  bar.append(prog, eq, tt, bRetry, bPrev, bPlay, bNext, bSleep, bClose);
  document.body.append(bar);

  function paint() {
    const it = Q[at];
    bar.hidden = !it || state === 'off';
    document.body.classList.toggle('lp-on', !bar.hidden);
    root.querySelectorAll('.ls-continue').forEach((n) => { n.hidden = state !== 'off'; });
    root.classList.toggle('ls-playing', state === 'playing');
    if (!it) return;
    const bad = !!it.failed && state === 'paused';
    bar.dataset.state = bad ? 'failed' : state;
    bRetry.hidden = !bad;
    // A link that neither plays nor fails: 10 s when another link waits behind it (a working stream
    // starts within a few seconds), 30 s for the last one, which may only be slow. Counted once from
    // when the link began to load. In the app the native player moves between the links itself, at
    // the same pace (PlayerService), so its limit covers them all.
    const waits = state === 'loading' ? `${it.key}|${it.tried || 0}` : '';
    if (waits !== limitFor) {
      limitFor = waits;
      clearTimeout(startLimit);
      const behind = it.urls.length - 1 - (NP ? 0 : it.tried || 0);
      const ms = NP ? 30000 + 10000 * behind : behind > 0 ? 10000 : 30000;
      if (waits) startLimit = setTimeout(() => { if (state !== 'loading' || Q[at] !== it) return; if (NP) { NP.pause(); failed(); } else broken(); }, ms);
    }
    bar.classList.toggle('is-live', !!it.live);
    tTitle.textContent = it.title;
    tSub.textContent = bad ? trouble(it) : state === 'loading' ? T('جارٍ التحميل…') : it.sub;
    bPlay.replaceChildren(icon(state === 'playing' || state === 'loading' ? 'pause' : 'play'));
    bPlay.setAttribute('aria-label', T(state === 'playing' ? 'إيقاف مؤقت' : 'تشغيل'));
    bPrev.hidden = bNext.hidden = Q.length < 2;
    root.querySelectorAll('[data-play]').forEach((n) => n.classList.toggle('is-on', n.dataset.play === it.key));
  }

  function start(queue, i, pos) {
    Q = queue; at = i;
    const it = Q[at];
    it.failed = false;
    startedAt = Date.now();
    if (NP) {
      state = 'loading'; paint();
      NP.play({ items: Q.map((x) => ({ key: x.key, title: x.title, sub: x.sub, urls: x.urls, live: !!x.live })), index: i, position: pos || 0 })
        .catch(() => failed());
      window.dispatchEvent(new CustomEvent('noon-recitation', { detail: { from: 'listen' } }));
      S.last = Object.assign({ pos: pos || 0, title: it.title, sub: it.sub }, it.last);
      save();
      return;
    }
    it.tried = 0;
    const loading = setSrc(it.urls[0]);
    if (pos) audio.addEventListener('loadedmetadata', () => { if (audio.src === it.urls[it.tried]) try { audio.currentTime = pos; } catch (_) {} }, { once: true });
    state = 'loading'; paint();
    loading.then(tryPlay);
    // Other players (the Mushaf, the focus sounds) fall quiet.
    window.dispatchEvent(new CustomEvent('noon-recitation', { detail: { from: 'listen' } }));
    S.last = Object.assign({ pos: pos || 0, title: it.title, sub: it.sub }, it.last);
    save();
    session(it);
  }
  // Some national stations broadcast only as HLS (.m3u8). hls.js plays them wherever it can run,
  // as it does for the TV: Chromium and Edge now say they play HLS by themselves, but their own
  // player stalls on some stations (Jordan's, which carries an empty picture track). The browser's
  // own player is for where hls.js can't run (iPhone), and for a station hls.js couldn't begin.
  let aHls = null, srcRun = 0;
  function clearSrc() {
    srcRun++;
    if (aHls) { aHls.destroy(); aHls = null; }
    audio.removeAttribute('src'); audio.load();
  }
  function setSrc(url) {
    const mine = ++srcRun;
    if (aHls) { aHls.destroy(); aHls = null; }
    if (!/\.m3u8(\?|$)/i.test(url)) { audio.src = url; return Promise.resolve(); }
    const own = () => !!audio.canPlayType('application/vnd.apple.mpegurl');
    return loadHls().catch(() => null).then((Hls) => {
      if (mine !== srcRun) return;
      if (!Hls || !Hls.isSupported()) { if (!own()) throw new Error('no HLS'); audio.src = url; return; }
      const h = aHls = new Hls({ maxBufferLength: 20 });
      let got = false;
      h.on(Hls.Events.FRAG_BUFFERED, () => { got = true; });
      h.on(Hls.Events.ERROR, (e, d) => {
        if (!d.fatal || aHls !== h) return;
        // Nothing arrived at all (say, a server that won't let another website read it): the browser's own player.
        if (!got && own()) { h.destroy(); aHls = null; audio.src = url; tryPlay(); } else broken();
      });
      h.loadSource(url); h.attachMedia(audio);
    }).catch(() => { if (mine === srcRun) broken(); });
  }
  // The source failed: the backup link, else the notice.
  function broken() {
    const it = Q[at];
    if (it && it.tried + 1 < it.urls.length) { setSrc(it.urls[++it.tried]).then(tryPlay); state = 'loading'; paint(); return; } // paint: the next link's own time limit
    failed();
  }
  // A broken source reports through the 'error' event; here only a play the browser refused.
  const tryPlay = () => audio.play().catch((e) => { if (e && e.name === 'NotAllowedError') { state = 'paused'; paint(); } });
  function failed() {
    const it = Q[at];
    if (it) it.failed = true;
    if (!NP) clearSrc();
    state = 'paused'; paint();
  }
  // Shown in the player bar, beside the button that tries again.
  const trouble = (it) => T(navigator.onLine === false ? 'لا يوجد اتصال بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.'
    : it.live ? 'تعذّر تشغيل الإذاعة الآن. قد تكون متوقفة مؤقتاً أو الاتصال ضعيف.' : 'تعذّر التشغيل. الاستماع يحتاج اتصالاً بالإنترنت.');
  function pause() {
    if (!Q[at]) return;
    if (NP) { NP.pause(); state = 'paused'; paint(); return; }
    if (Q[at].live) clearSrc(); // a live stream resumes at "now", not where it stopped
    else audio.pause();
    state = 'paused'; paint();
  }
  function resume() {
    const it = Q[at];
    if (!it) return;
    if (NP) {
      if (!nativeUp) { start(Q, at, it.live ? 0 : S.last && S.last.pos); return; } // the service has gone
      state = 'loading'; paint();
      NP.resume();
      window.dispatchEvent(new CustomEvent('noon-recitation', { detail: { from: 'listen' } }));
      return;
    }
    if (it.live || !audio.src) { start(Q, at, it.live ? 0 : S.last && S.last.pos); return; }
    state = 'loading'; paint();
    tryPlay();
    window.dispatchEvent(new CustomEvent('noon-recitation', { detail: { from: 'listen' } }));
    session(it);
  }
  const toggle = () => (state === 'playing' || state === 'loading' ? pause() : resume());
  function step(d) { const n = at + d; if (n >= 0 && n < Q.length) start(Q, n); }
  function stop(close) {
    if (NP) NP.stop();
    audio.pause(); clearSrc();
    setSleep(0);
    state = close ? 'off' : 'paused';
    paint();
  }

  audio.addEventListener('playing', () => { state = 'playing'; paint(); });
  audio.addEventListener('waiting', () => { if (state === 'playing') { state = 'loading'; paint(); } });
  audio.addEventListener('pause', () => { if (state === 'playing' && !audio.ended) { state = 'paused'; paint(); } });
  audio.addEventListener('error', () => {
    if (audio.getAttribute('src') && !aHls) broken(); // hls.js reports its own errors
  });
  audio.addEventListener('ended', () => { if (at + 1 < Q.length) start(Q, at + 1); else { state = 'paused'; S.last = null; save(); paint(); } });
  let lastSave = 0;
  audio.addEventListener('timeupdate', () => {
    const d = audio.duration;
    progIn.style.width = Q[at] && !Q[at].live && d ? `${(audio.currentTime / d) * 100}%` : '0';
    if (S.last && !Q[at].live && Date.now() - lastSave > 5000) { lastSave = Date.now(); S.last.pos = Math.floor(audio.currentTime); save(); }
  });
  // Something else started to play: the Mushaf, an adhkar recording, the adhan on the website.
  window.addEventListener('noon-recitation', (ev) => {
    const from = ev.detail && ev.detail.from;
    if (from !== 'listen' && (state === 'playing' || state === 'loading')) pause();
    if (from !== 'listen-tv') stopTv(); // the TV gives way to any other sound
  });
  // News from the native player.
  let nativeUp = false;
  if (NP && NP.addListener) {
    try {
      NP.addListener('state', (d) => {
        if (!d) return;
        nativeUp = d.state !== 'idle';
        if (d.index >= 0 && d.index < Q.length && d.index !== at) { // moved on by itself or from the notification
          at = d.index;
          S.last = Object.assign({ pos: 0, title: Q[at].title, sub: Q[at].sub }, Q[at].last);
          save();
        }
        const it = Q[at];
        if (d.state === 'playing') state = 'playing';
        else if (d.state === 'loading') state = 'loading';
        else if (d.state === 'error') { failed(); return; }
        else if (d.state === 'ended') { state = 'paused'; S.last = null; save(); }
        // The player says «paused» for a moment before its first sound; that is still loading.
        else if (state !== 'off' && !(state === 'loading' && Date.now() - startedAt < 5000)) state = 'paused';
        progIn.style.width = it && !it.live && d.duration ? `${(d.position / d.duration) * 100}%` : '0';
        if (S.last && it && !it.live && Date.now() - lastSave > 5000) { lastSave = Date.now(); S.last.pos = Math.floor(d.position); save(); }
        paint();
      });
    } catch (_) {}
  }
  // On the website, the app's adhan pauses the radio and resumes it after; the native player
  // does this by itself through Android's audio focus.
  const Adhan = !NP && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Adhan;
  if (Adhan && Adhan.addListener) {
    try {
      Adhan.addListener('adhan', (d) => {
        if (d && d.playing) { stopTv(); if (state === 'playing' || state === 'loading') { paused4adhan = true; pause(); } }
        else if (paused4adhan) { paused4adhan = false; resume(); }
      });
    } catch (_) {}
  }

  function session(it) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: it.title, artist: it.sub, album: T('استماع') });
      navigator.mediaSession.setActionHandler('play', resume);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('stop', () => stop(true));
      navigator.mediaSession.setActionHandler('nexttrack', Q.length > 1 ? () => step(1) : null);
      navigator.mediaSession.setActionHandler('previoustrack', Q.length > 1 ? () => step(-1) : null);
    } catch (_) {}
  }

  // ---- sleep timer: off, 15, 30, 60 minutes; the sound fades out over a few seconds ----
  let sleepAt = 0, sleepTimer = 0, sleepTick = 0;
  function setSleep(min) {
    clearTimeout(sleepTimer); clearInterval(sleepTick);
    sleepAt = min ? Date.now() + min * 60000 : 0;
    bar.classList.toggle('has-sleep', !!min);
    const show = () => { sleepLbl.textContent = sleepAt ? I.num(Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000))) : ''; };
    show();
    if (NP) NP.sleep({ minutes: min || 0 }).catch(() => {});
    if (!min) return;
    sleepTick = setInterval(show, 20000);
    if (NP) { sleepTimer = setTimeout(() => setSleep(0), min * 60000 + 5000); return; } // the player fades and pauses itself
    sleepTimer = setTimeout(() => {
      clearInterval(sleepTick);
      let v = 1;
      const fade = setInterval(() => {
        v -= 0.1; audio.volume = Math.max(0, v);
        if (v <= 0) { clearInterval(fade); pause(); audio.volume = 1; setSleep(0); }
      }, 400);
    }, min * 60000);
  }
  function cycleSleep() {
    const steps = [0, 15, 30, 60];
    const cur = sleepAt ? steps.find((m) => m * 60000 >= sleepAt - Date.now() - 1000) || 60 : 0;
    const next = steps[(steps.indexOf(cur) + 1) % steps.length];
    setSleep(next);
    toast(next ? `${T('سيتوقف الاستماع بعد')} ${I.num(next)} ${T('دقيقة')}` : T('أُلغي مؤقت النوم'));
  }

  // ---- what Android Auto lists (PlayerService's media library): live stations, favourites, the rest ----
  async function sendCatalog() {
    if (!NP || !NP.catalog) return;
    try {
      const all = await radios();
      const it = (r) => ({ key: `r${r.id}`, title: r.name, sub: r.note || T('بث مباشر'), urls: r.urls, live: true });
      const folders = [
        { id: 'live', title: T('بث مباشر'), items: all.filter((r) => r.kind === 'live').map(it) },
        { id: 'fav', title: T('المفضلة'), items: all.filter((r) => S.fav.includes(r.id)).map(it) },
        { id: 'reciters', title: T('القرّاء'), items: all.filter((r) => r.kind === 'reciters').slice(0, 80).map(it) },
        { id: 'mixed', title: T('منوعة وأذكار'), items: all.filter((r) => r.kind === 'mixed' || r.kind === 'topics').map(it) }
      ].filter((f) => f.items.length);
      await NP.catalog({ data: JSON.stringify({ folders }) });
    } catch (_) { /* offline: next time */ }
  }
  if (NP) setTimeout(sendCatalog, 4000);

  // ---- queues ----
  function playRadio(list, i) {
    start(list.map((r) => ({ key: `r${r.id}`, title: r.name, sub: r.note || T('بث مباشر'), urls: r.urls, live: true, last: { kind: 'radio', id: r.id } })), i);
  }
  // ---- downloads, for listening without internet (app only; PlayerPlugin keeps the files) ----
  const DL_KEY = 'noon-sweep-downloads'; // what each downloaded file is, for the downloads list
  const fileId = (key) => String(key).replace(/[^A-Za-z0-9_-]/g, '_');
  const saved = new Map();   // file id -> local address
  const getting = new Map(); // file id -> percent, while downloading
  let dlMeta = load(DL_KEY, {});
  async function readDownloads() {
    if (!NP || !NP.downloads) return;
    try { const r = await NP.downloads(); saved.clear(); (r.items || []).forEach((x) => saved.set(x.id, x.path)); dlTotal = r.total || 0; } catch (_) {}
  }
  let dlTotal = 0;
  if (NP && NP.addListener) {
    try { NP.addListener('download', (d) => { getting.set(d.id, d.percent); paintDownloads(); }); } catch (_) {}
  }
  readDownloads();
  async function fetchFile(key, url, meta) {
    const id = fileId(key);
    if (saved.has(id) || getting.has(id)) return;
    getting.set(id, 0); paintDownloads();
    try {
      const r = await NP.download({ id, url });
      saved.set(id, r.path);
      dlMeta[id] = meta; store(DL_KEY, dlMeta);
    } catch (e) {
      if (e && e.code === 'NO_SPACE') toast(T('لا توجد مساحة كافية على الهاتف للتنزيل.'));
      else if (!(e && e.code === 'CANCELLED')) toast(T('تعذّر التنزيل. تأكد من الاتصال بالإنترنت.'));
    } finally { getting.delete(id); paintDownloads(); }
  }
  async function dropFile(id) {
    try { await NP.remove({ id }); } catch (_) {}
    saved.delete(id); delete dlMeta[id]; store(DL_KEY, dlMeta);
    paintDownloads();
  }
  // Each tile that is a file shows ✓ when kept, or how far its download is.
  function paintDownloads() {
    root.querySelectorAll('[data-file]').forEach((n) => {
      const id = n.dataset.file, pct = getting.get(id);
      n.classList.toggle('is-saved', saved.has(id));
      n.classList.toggle('is-getting', pct !== undefined);
      const badge = n.querySelector('.ls-dl');
      if (badge) badge.textContent = pct !== undefined ? (pct >= 0 ? `${I.pct(pct)}` : '…') : saved.has(id) ? '✓' : '';
    });
  }
  const sizeText = (b) => (b > 1e9 ? `${I.num((b / 1e9).toFixed(1))} ${T('جيجابايت')}` : `${I.num(Math.round(b / 1e6))} ${T('ميجابايت')}`);

  function playMoshaf(rec, m, n, pos) {
    const q = m.list.map((k) => {
      const key = `m${m.id}:${k}`, remote = `${m.server}${pad3(k)}.mp3`, local = saved.get(fileId(key));
      return { key, title: surahName(k - 1), sub: `${rec.name}${I.sep}${m.name}`,
        urls: local ? [local, remote] : [remote], last: { kind: 'surah', rec: rec.id, moshaf: m.id, n: k } };
    });
    start(q, Math.max(0, m.list.indexOf(n)), pos);
  }
  function playTafsir(list, i, pos) {
    start(list.map((x) => ({ key: `t${x.id}`, title: partName(x), sub: T('الخلاصة من تفسير الطبري'), urls: [x.url], last: { kind: 'tafsir', id: x.id } })), i, pos);
  }
  async function resumeLast() {
    const L = S.last;
    if (!L) return;
    try {
      if (L.kind === 'radio') { const list = await radios(); const i = list.findIndex((r) => r.id === L.id); if (i >= 0) playRadio(list, i); }
      if (L.kind === 'surah') {
        const rec = (await reciters()).find((r) => r.id === L.rec), m = rec && rec.moshaf.find((x) => x.id === L.moshaf);
        if (m) playMoshaf(rec, m, L.n, L.pos);
      }
      if (L.kind === 'tafsir') { const list = await tafsir(); const i = list.findIndex((x) => x.id === L.id); if (i >= 0) playTafsir(list, i, L.pos); }
    } catch (_) { toast(T('تعذّر التشغيل. الاستماع يحتاج اتصالاً بالإنترنت.')); }
  }

  // ================= the tab =================
  let screen = { name: 'home' }; // home | reciter
  let rendered = false;
  const TABS = [['radio', 'الإذاعات'], ['tv', 'البث المباشر'], ['recite', 'التلاوات'], ['tafsir', 'التفسير الصوتي'], ['fav', 'المفضلة']]
    .concat(NP && NP.downloads ? [['dl', 'التنزيلات']] : []);
  const CATS = [['all', 'الكل'], ['reciters', 'القرّاء'], ['mixed', 'منوعة وأذكار'], ['topics', 'تفسير ودروس'], ['trans', 'ترجمات المعاني']];

  function render() {
    rendered = true;
    stopTv();
    root.replaceChildren();
    if (screen.name === 'reciter') return renderReciter();
    const head = el('div', 'view-head');
    head.append(el('h2', '', T('استماع')), el('span', 'view-sub', T('إذاعات وتلاوات وتفسير صوتي')));
    root.append(head);
    if (S.last && state === 'off') {
      const c = button('ls-continue', '', resumeLast);
      const t = el('span', 'ls-txt');
      t.append(el('small', '', T('تابع الاستماع')), el('b', '', S.last.title || ''), el('small', '', S.last.sub || ''));
      c.append(icon('play'), t);
      root.append(c);
    }
    const tabs = el('div', 'ls-tabs');
    tabs.setAttribute('role', 'tablist');
    TABS.forEach(([k, label]) => {
      const b = button('chip', T(label), () => { S.tab = k; save(); render(); });
      b.setAttribute('aria-pressed', String(S.tab === k));
      tabs.append(b);
    });
    root.append(tabs);
    const body = el('div', 'ls-body');
    root.append(body, el('p', 'credit', T('الإذاعات والتلاوات والتفسير الصوتي من موقع mp3quran.net (موقع الإذاعات الإسلامية)، تُبث مباشرة من خوادمه.')));
    const views = { radio: renderRadios, tv: renderTv, recite: renderReciters, tafsir: renderTafsir, fav: renderFav, dl: renderDownloads };
    (views[S.tab] || renderRadios)(body);
    paint();
  }
  const go = (s) => { screen = s; render(); root.scrollIntoView({ block: 'start' }); };
  function loading(box, job) {
    box.replaceChildren(skeleton(T('جارٍ التحميل…'), 6));
    job().catch(() => {
      const again = button('btn btn-quiet', T('إعادة المحاولة'), () => loading(box, job));
      box.replaceChildren(el('p', 'hint', T('تعذّر تحميل القائمة. تأكد من الاتصال بالإنترنت.')), again);
    });
  }
  function search(ph) {
    const q = el('input', 'ls-search'); q.type = 'search'; q.placeholder = T(ph); q.setAttribute('aria-label', T(ph));
    return q;
  }
  function star(list, id, label) {
    const on = S[list].includes(id);
    const b = iconBtn('star', on ? 'إزالة من المفضلة' : 'إضافة للمفضلة', (ev) => {
      ev.stopPropagation();
      const k = S[list].indexOf(id);
      if (k >= 0) S[list].splice(k, 1); else S[list].push(id);
      if (list === 'fav' && label) { S.favName = S.favName || {}; if (k >= 0) delete S.favName[id]; else S.favName[id] = label; } // for the «favourite station» card
      save();
      if (list === 'fav') sendCatalog();
      const now = S[list].includes(id);
      b.classList.toggle('is-fav', now);
      b.setAttribute('aria-label', T(now ? 'إزالة من المفضلة' : 'إضافة للمفضلة'));
      b.setAttribute('aria-pressed', String(now));
    }, 'ls-star');
    b.classList.toggle('is-fav', on);
    b.setAttribute('aria-pressed', String(on));
    if (label) b.title = `${T('المفضلة')}: ${label}`;
    return b;
  }
  function row(key, title, sub, onPlay, extra) {
    const r = el('div', 'ls-row');
    const b = button('ls-pick', '', onPlay);
    b.dataset.play = key;
    const eqi = el('span', 'lp-eq'); eqi.append(el('i'), el('i'), el('i'));
    const txt = el('span', 'ls-txt');
    txt.append(el('b', '', title));
    if (sub) txt.append(el('small', '', sub));
    b.append(icon('play', 'ls-pi'), eqi, txt);
    r.append(b);
    if (extra) r.append(extra);
    return r;
  }

  // ---- radio ----
  function renderRadios(box) {
    loading(box, async () => {
      const all = await radios();
      box.replaceChildren();
      const live = all.filter((r) => r.kind === 'live');
      const stars = el('div', 'ls-stars');
      box.append(stars);
      live.slice(0, 2).forEach((r) => {
        const f = button('ls-live', '', () => playRadio(all, all.indexOf(r)));
        f.dataset.play = `r${r.id}`;
        f.append(icon('radio'), el('span', 'ls-live-t', r.name), el('span', 'ls-badge', T('بث مباشر')));
        stars.append(f);
      });
      // The other countries' Quran radios, folded, by name in the current language.
      if (live.length > 2) {
        const g = el('details', 'ls-group');
        g.append(el('summary', '', T('إذاعات القرآن الكريم من دول أخرى')));
        live.slice(2).sort((a, b) => a.name.localeCompare(b.name, I.lang))
          .forEach((r) => g.append(row(`r${r.id}`, r.name, T('بث مباشر'), () => playRadio(all, all.indexOf(r)))));
        box.append(g);
      }
      const q = search('ابحث عن قارئ أو إذاعة');
      const cats = el('div', 'ls-cats');
      const list = el('div', 'ls-list');
      CATS.forEach(([k, label]) => {
        const b = button('chip', T(label), () => { S.cat = k; save(); cats.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); draw(); });
        b.setAttribute('aria-pressed', String((S.cat || 'all') === k));
        cats.append(b);
      });
      const draw = () => {
        const words = norm(q.value);
        const shown = all.filter((r) => r.kind !== 'live' && (words || S.cat === 'all' || !S.cat || r.kind === S.cat) && (!words || norm(`${r.name} ${r.note}`).includes(words)));
        list.replaceChildren(...shown.map((r) => row(`r${r.id}`, r.name, r.note, () => playRadio(shown, shown.indexOf(r)), star('fav', r.id, r.name))));
        if (!shown.length) list.append(el('p', 'hint', T('لا توجد نتائج.')));
        paint();
      };
      q.addEventListener('input', draw);
      box.append(q, cats, list);
      if (NP) box.append(el('p', 'hint', T('في السيارة: الإذاعات تظهر في Android Auto. لأن التطبيق ليس من متجر Play، فعّل مرة واحدة: إعدادات Android Auto ← اضغط «الإصدار» عشر مرات ← من القائمة «إعدادات المطوّر» ← «مصادر غير معروفة».')));
      draw();
    });
  }

  // ---- live TV: the Quran channel (Makkah), the Sunnah channel (Madinah), and the other official Quran channels in live.json ----
  // First choice: the channel's official live broadcast on YouTube (up to 1080p), shown through
  // tv.html on the website, because YouTube's player asks for a real web address and the app's
  // pages come from https://localhost. Backup: the lower-quality HLS links, played by hls.js
  // (js/vendor, Apache-2.0) where the browser can't play HLS by itself.
  // `tvRun` counts the starts: every channel or source chosen, and every stop, takes the next number,
  // and whatever an earlier one was still waiting for (a list, a signed address) is dropped on return.
  let hls = null, tvVideo = null, tvFrame = null, tvFail = null, tvRun = 0, tvOn = false, ytWatch = 0;
  // tv.html says when YouTube's player is ready, each time its state changes, and when it can't play
  // (removed, ended, blocked on this network).
  window.addEventListener('message', (ev) => {
    if (!tvFrame || ev.source !== tvFrame.contentWindow || !ev.data) return;
    const d = ev.data;
    if (d.noonTv === 'ready') { tvState(''); ytQuiet(true); }
    else if (d.noonTv === 'state') ytQuiet(d.code !== 1 && d.code !== 2);
    else if (d.noonTv === 'playing') ytQuiet(false);
    else if (d.noonTv === 'error' && tvFail) tvFail();
  });
  // Once ready, YouTube may show an advertisement for up to a minute before the broadcast, so there
  // is no short limit here. Only a player that is neither playing nor paused by the viewer, and has
  // reported nothing at all for 90 s, gives way to the next source.
  function ytQuiet(watch) {
    clearTimeout(ytWatch);
    if (watch) ytWatch = setTimeout(() => { if (tvFrame && tvFail) tvFail(); }, 90000);
  }
  // Over the picture: loading, a slow connection, or what went wrong with a button to try again,
  // so the frame is never just black. `tvWait` gives a source that long to show something.
  let tvBox = null, tvSlow = 0, tvLimit = 0;
  function tvState(kind, text) {
    clearTimeout(tvSlow); clearTimeout(tvLimit);
    if (!tvBox) return;
    tvBox.hidden = !kind;
    tvBox.dataset.kind = kind;
    tvBox.classList.toggle('is-over', kind === 'loading' && !!(tvVideo && tvVideo.currentTime > 0)); // a pause in the middle keeps the last picture
    tvBox.firstChild.textContent = text || (kind === 'loading' ? T('جارٍ التحميل…') : '');
    tvBox.querySelectorAll('button').forEach((b) => { b.hidden = kind !== 'failed' || b.dataset.off === '1'; });
  }
  function tvWait(ms) {
    clearTimeout(tvSlow); clearTimeout(tvLimit);
    tvSlow = setTimeout(() => { if (tvBox && tvBox.dataset.kind === 'loading') tvBox.firstChild.textContent = T('الاتصال بطيء، ما زال البث يُحمَّل…'); }, 9000);
    tvLimit = setTimeout(() => { if (tvFail) tvFail(); }, ms);
  }
  const tvTrouble = () => T(navigator.onLine === false ? 'لا يوجد اتصال بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.' : 'تعذّر تشغيل البث الآن. قد يكون متوقفاً مؤقتاً أو الاتصال ضعيف؛ جرّب بعد قليل.');
  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/hls.light.min.js';
      s.onload = () => ok(window.Hls); s.onerror = no;
      document.head.append(s);
    });
  }
  // Takes the player apart: between two sources, and on every stop.
  function tvClear() {
    clearTimeout(tvSlow); clearTimeout(tvLimit); clearTimeout(ytWatch);
    if (hls) { hls.destroy(); hls = null; }
    if (tvVideo) { tvVideo.pause(); tvVideo.removeAttribute('src'); tvVideo.load(); tvVideo.style.objectFit = tvVideo.style.padding = ''; tvVideo = null; }
    if (tvFrame) { tvFrame.remove(); tvFrame = null; }
  }
  // The TV is switched off: another sound began, or the viewer left the tab. Nothing that was
  // still loading may start afterwards.
  function stopTv() {
    tvRun++; tvFail = null;
    tvClear();
    if (!tvOn) return;
    tvOn = false;
    root.querySelectorAll('.tv-chan').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    tvState('idle', T('اختر قناة لبدء المشاهدة'));
  }
  // A link counts when it answers with a playlist: true or false, or null when it said nothing in time.
  async function answers(url, ms) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), ms);
    try { const r = await fetch(url, { cache: 'no-store', signal: stop.signal }); return r.ok && (await r.text()).trimStart().startsWith('#EXTM3U'); }
    catch (_) { return stop.signal.aborted ? null : false; }
    finally { clearTimeout(timer); }
  }
  // Rejects with 'slow' when the list hasn't been read within `ms`, and with 'stale' when another start took over.
  async function attach(video, url, mine, ms) {
    const Hls = await loadHls().catch(() => null);
    if (mine !== tvRun) throw new Error('stale');
    if (hls) { hls.destroy(); hls = null; }
    if (Hls && Hls.isSupported()) {
      // Start with the lightest picture and never load more than the screen shows: Qatar TV sends
      // 20-second pieces (5 MB each at its middle quality), which a phone's connection took 40 s to begin.
      const h = new Hls({ maxBufferLength: 20, startLevel: 0, capLevelToPlayerSize: true });
      hls = h;
      await new Promise((ok, no) => {
        const timer = setTimeout(() => no(new Error('slow')), ms);
        h.on(Hls.Events.MANIFEST_PARSED, () => { clearTimeout(timer); ok(); });
        h.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) { clearTimeout(timer); no(new Error(d.details)); } });
        h.loadSource(url); h.attachMedia(video);
      });
      if (mine !== tvRun) throw new Error('stale');
      // After it starts: ride out short network and decoding hiccups.
      let retries = 0;
      h.on(Hls.Events.ERROR, (e, d) => {
        if (!d.fatal || hls !== h) return;
        if (++retries > 6) { if (tvFail) tvFail(); return; }
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); else setTimeout(() => { if (hls === h) h.startLoad(); }, 2000);
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = url; // Safari, iPhone
    else throw new Error('no HLS');
  }
  // A stream shown at a corrected shape fills the 16:9 frame (playHls). In full screen the picture
  // would fill the whole screen instead, whatever its shape, so the 16:9 area is kept there with
  // padding: black bars above and below, or at the sides.
  function tvFit() {
    const v = tvVideo;
    if (!v) return;
    let pad = '';
    if (v.style.objectFit === 'fill' && (document.fullscreenElement || document.webkitFullscreenElement) === v) {
      const w = window.innerWidth, h = window.innerHeight;
      pad = w * 9 > h * 16 ? `0 ${Math.round((w - h * 16 / 9) / 2)}px` : `${Math.round((h - w * 9 / 16) / 2)}px 0`;
    }
    v.style.padding = pad;
  }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((e) => document.addEventListener(e, tvFit));
  window.addEventListener('resize', tvFit);
  const tvStarted = () => window.dispatchEvent(new CustomEvent('noon-recitation', { detail: { from: 'listen-tv' } }));
  function playYoutube(ch, frame, video, note) {
    tvClear();
    video.hidden = true;
    const f = el('iframe', 'tv-yt');
    f.src = `${window.noonNative ? SITE : ''}tv.html?v=${encodeURIComponent(ch.youtube.video)}&hl=${I.lang}`;
    f.title = I.pick(ch);
    f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    tvFrame = f;
    frame.prepend(f);
    note.textContent = '';
    tvState('loading');
    tvWait(20000); // tv.html reports when the player is ready
    tvStarted();
  }
  // `mine` is this start's number (tvRun): after every wait, a start that is no longer the current
  // one leaves without touching the player, which by then belongs to another channel.
  async function playHls(ch, video, note, mine) {
    tvClear();
    video.hidden = false;
    tvVideo = video;
    note.textContent = '';
    // Each link has 8 s to answer and 10 s more to hand over its list; the whole list has 30 s, and
    // 10 s more for every further link, so a silent server can't use up the time of the others.
    const until = Date.now() + 20000 + 10000 * ch.urls.length;
    tvState('loading'); tvWait(until - Date.now() + 2000);
    tvStarted();
    const silent = new Set();
    // Twice over the links: a broadcaster's server sometimes refuses the first call and answers the
    // next. One that said nothing at all is not asked again.
    for (const url of ch.urls.concat(null, ch.urls)) {
      if (mine !== tvRun) return true; // another channel was chosen meanwhile
      if (until - Date.now() < 1000) break;
      if (!url) { await new Promise((r) => setTimeout(r, 1500)); continue; }
      if (silent.has(url)) continue;
      // An address Aloula has just signed is good for a few seconds only: it goes straight to the player.
      if (!ch.signed) {
        const a = await answers(url, Math.min(8000, until - Date.now()));
        if (mine !== tvRun) return true;
        if (a === null) silent.add(url);
        if (!a) continue;
      }
      try {
        await attach(video, url, mine, Math.max(1000, Math.min(10000, until - Date.now())));
        // A stream that states the wrong shape for its picture (live.json: aspect) fills the 16:9 frame instead.
        video.style.objectFit = ch.aspect && ch.aspect[url] === '16:9' ? 'fill' : '';
        tvFit();
        tvState('loading'); tvWait(45000); // the list came; the picture clears this (the 'playing' event)
        video.play().catch((e) => { if (mine === tvRun && e && e.name === 'NotAllowedError') { tvState(''); note.textContent = T('اضغط على زر التشغيل في الفيديو.'); } });
        return true;
      } catch (e) {
        if (mine !== tvRun) return true;
        if (hls) { hls.destroy(); hls = null; }
        video.removeAttribute('src'); video.load();
        if (e && e.message === 'slow') silent.add(url);
      }
    }
    return false;
  }
  // In the app: the broadcaster's own stream on Aloula (up to 1080p, no ads). Aloula's player service
  // signs the address for each viewer; it answers the app's native requests but not other websites.
  // The desktop app (desktop/, src/media.rs) asks Aloula the same way, so it plays the same stream.
  const NATIVE_HTTP = window.noonNative && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
  const DESK = window.__TAURI__ && window.__TAURI__.core;
  const HTTP = NATIVE_HTTP || DESK;
  async function aloulaUrl(id) {
    if (!NATIVE_HTTP) return DESK.invoke('aloula_live', { channel: id });
    const r = await NATIVE_HTTP.request({ url: `https://aloula.faulio.com/api/v1.1/channels/${id}/player/live`, method: 'GET', headers: { Accept: 'application/json' }, connectTimeout: 8000, readTimeout: 8000 });
    const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    const u = d && d.streams && d.streams.hls;
    if (r.status !== 200 || !/^https:\/\//.test(u || '')) throw new Error('no stream');
    return u;
  }
  function renderTv(box) {
    loading(box, async () => {
      const [cfg, fromApi] = await Promise.all([liveCfg(2500), within(api('live-tv', 'ar'), 2500, null)]);
      // Links mp3quran.net publishes are tried after ours, so their fixes count too.
      const chans = cfg.tv.map((c) => Object.assign({}, c, { urls: (c.urls || []).slice() }));
      ((fromApi && fromApi.livetv) || []).forEach((x) => {
        const c = chans.find((k) => k.id === (/سنة|sunnah/i.test(x.name) ? 'sunnah' : 'quran'));
        if (c && x.url && !c.urls.includes(x.url)) c.urls.push(x.url);
      });
      box.replaceChildren();
      const video = el('video', 'tv-video');
      video.controls = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'none';
      const frame = el('div', 'tv-frame');
      const state = el('div', 'tv-state'); state.setAttribute('role', 'status');
      const again = button('btn btn-primary', T('إعادة المحاولة'), () => playAt(0));
      const other = button('link-btn', T('جرّب مصدراً آخر'), () => playAt((pos + 1) % order.length));
      state.append(el('p'), again, other);
      frame.append(video, state);
      tvBox = state;
      tvState('idle', T('اختر قناة لبدء المشاهدة'));
      video.addEventListener('playing', () => { if (tvVideo === video) tvState(''); });
      video.addEventListener('waiting', () => { if (tvVideo === video && !video.paused) { tvState('loading'); tvWait(45000); } });
      video.addEventListener('error', () => { if (tvVideo === video && !hls && video.getAttribute('src') && tvFail) tvFail(); });
      const note = el('p', 'hint'); note.setAttribute('aria-live', 'polite');
      const chips = el('div', 'tv-chans');
      // The sources, best first: in the app the broadcaster's own stream; then YouTube (HD, with
      // YouTube's ads); then the lower-quality ad-free link. On the website the viewer may put the
      // ad-free link first, and the choice is kept. Each one that fails hands over to the next.
      let cur = null, order = [], pos = 0;
      const hasYt = (c) => !!(c.youtube && /^[\w-]{11}$/.test(c.youtube.video || ''));
      const sources = (c) => {
        const list = [];
        if (HTTP && c.aloula) list.push('official');
        if (hasYt(c)) list.push('yt');
        if (c.urls.length) list.push('hls');
        if (!HTTP && S.tvNoAds && list[0] === 'yt' && list.length > 1) list.reverse();
        return list;
      };
      const swap = button('link-btn tv-swap', '', () => {
        if (HTTP) { playAt((pos + 1) % order.length); return; }
        S.tvNoAds = order[pos] === 'yt'; save();
        order = sources(cur); playAt(0);
      });
      swap.hidden = true;
      // The broadcaster's own platform: full quality and no ads, in the browser (website only).
      const official = el('a', 'link-btn tv-swap');
      official.target = '_blank'; official.rel = 'noopener';
      official.textContent = T('شاهد بجودة عالية وبدون إعلانات على منصة «الأولى» الرسمية');
      official.hidden = true;
      const playAt = async (k) => {
        const mine = ++tvRun;
        tvOn = true;
        pos = k;
        const kind = order[k];
        tvFail = null;
        swap.hidden = order.length < 2;
        swap.textContent = HTTP ? T('الصورة لا تعمل؟ جرّب مصدراً آخر')
          : T(kind === 'yt' ? 'بدون إعلانات (جودة أقل)' : 'جودة عالية (يوتيوب، قد تظهر إعلانات)');
        const safeOfficial = /^https:\/\//.test(cur.official || '') ? cur.official : ''; // links only to https pages
        official.hidden = !!HTTP || !safeOfficial;
        if (safeOfficial) official.href = I.foreign ? safeOfficial.replace('/ar/', '/en/') : safeOfficial;
        other.dataset.off = order.length < 2 ? '1' : '';
        const next = () => {
          if (mine !== tvRun) return;
          if (k + 1 < order.length && navigator.onLine !== false) { playAt(k + 1); if (order[k] !== 'official') toast(T('البث عالي الجودة غير متاح الآن، فشُغّل الرابط البديل.')); return; }
          tvRun++; tvFail = null; tvClear(); video.hidden = false; note.textContent = '';
          tvState('failed', tvTrouble());
        };
        tvFail = next;
        if (kind === 'yt') { playYoutube(cur, frame, video, note); return; }
        let ch = cur;
        if (kind === 'official') {
          // Aloula has 10 s to sign the address; then the next source (`next`, through tvWait).
          tvClear(); tvState('loading'); tvWait(10000);
          try { ch = { urls: [await aloulaUrl(cur.aloula)], signed: true }; } catch (_) { next(); return; }
          if (mine !== tvRun) return;
        }
        if (!(await playHls(ch, video, note, mine)) && mine === tvRun) next();
      };
      chans.forEach((c) => {
        const b = button('tv-chan', '', () => {
          chips.querySelectorAll('.tv-chan').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          cur = c;
          order = sources(c);
          playAt(0);
        });
        b.setAttribute('aria-pressed', 'false');
        b.append(icon('play'), el('span', '', I.pick(c)), el('span', 'ls-badge', T('بث مباشر')));
        chips.append(b);
      });
      box.append(chips, frame, note, swap, official, el('p', 'hint', T(HTTP
        ? 'البث الرسمي لقناتي القرآن الكريم والسنة النبوية من منصة «الأولى» (هيئة الإذاعة والتلفزيون السعودية)، بجودة تصل إلى 1080p ودون إعلانات. للشاشة الكاملة استخدم زر التكبير في الفيديو.'
        : 'البث الرسمي لقناتي القرآن الكريم والسنة النبوية (هيئة الإذاعة والتلفزيون السعودية) بجودة تصل إلى 1080p. للشاشة الكاملة استخدم زر التكبير في الفيديو.')));
      loadHls().catch(() => {}); // ready for the HLS sources
    });
  }

  // ---- recitations: all the reciters, by riwayah ----
  function renderReciters(box) {
    loading(box, async () => {
      const [all, rw] = await Promise.all([reciters(), riwayat().catch(() => [])]);
      box.replaceChildren();
      const tools = el('div', 'ls-tools');
      const q = search('ابحث عن قارئ');
      const sel = el('select', 'ls-select'); sel.setAttribute('aria-label', T('الرواية'));
      sel.append(new Option(T('كل الروايات'), '0'));
      rw.forEach((r) => sel.append(new Option(clean(r.name), String(r.id))));
      sel.value = String(S.riwaya || 0);
      tools.append(q, sel);
      const list = el('div', 'ls-list');
      const count = el('p', 'hint');
      const draw = () => {
        const words = norm(q.value), rid = Number(sel.value);
        const shown = all.filter((r) => (!rid || r.moshaf.some((m) => m.riwaya === rid)) && (!words || norm(r.name).includes(words)));
        count.textContent = `${I.num(shown.length)} ${T('قارئاً')}`;
        list.replaceChildren(...shown.map((r) => {
          const sub = r.moshaf.length > 1 ? `${I.num(r.moshaf.length)} ${T('مصاحف')}` : r.moshaf[0].name;
          const x = row(`rec${r.id}`, r.name, sub, () => go({ name: 'reciter', id: r.id }), star('favRec', r.id, r.name));
          x.querySelector('.ls-pi').replaceWith(el('span', 'ls-letter', r.name.replace(/^(ال|al-?\s*)/i, '').charAt(0)));
          return x;
        }));
      };
      q.addEventListener('input', draw);
      sel.addEventListener('change', () => { S.riwaya = Number(sel.value); save(); draw(); });
      box.append(tools, count, list);
      draw();
    });
  }
  // The first recording shown: the chosen riwayah, the most surahs, then Hafs and plain murattal before the others.
  const score = (m) => (S.riwaya && m.riwaya === S.riwaya ? 1000 : 0) + m.list.length * 4 + (m.riwaya === 1 ? 2 : 0) + (/مرتل|murattal/i.test(m.name) ? 1 : 0);
  function renderReciter() {
    const head = el('div', 'view-head');
    const backBtn = button('btn btn-quiet', `${I.back} ${T('التلاوات')}`, () => go({ name: 'home' }));
    backBtn.dataset.back = '';
    head.append(backBtn);
    root.append(head);
    const box = el('div', 'ls-body');
    root.append(box);
    loading(box, async () => {
      const rec = (await reciters()).find((r) => r.id === screen.id);
      if (!rec) { go({ name: 'home' }); return; }
      box.replaceChildren();
      const h = el('div', 'ls-rec-head');
      h.append(el('h2', '', rec.name), star('favRec', rec.id, rec.name));
      box.append(h);
      let m = rec.moshaf.find((x) => x.id === screen.moshaf) || [...rec.moshaf].sort((x, y) => score(y) - score(x))[0];
      const pick = el('div', 'ls-cats');
      const grid = el('div', 'ls-surahs');
      const all = button('btn btn-primary', '', () => playMoshaf(rec, m, m.list[0]));
      // In the app: a mode where tapping a surah keeps it on the phone (or lets it go).
      let dlMode = false;
      const dlBar = el('div', 'ls-dlbar');
      const dlToggle = button('btn btn-quiet', '', () => { dlMode = !dlMode; drawM(); });
      const dlAll = button('btn btn-quiet', T('تنزيل الكل'), async () => {
        for (const k of m.list) { if (!dlMode) break; await fetchFile(`m${m.id}:${k}`, `${m.server}${pad3(k)}.mp3`, { title: surahName(k - 1), sub: `${rec.name}${I.sep}${m.name}`, rec: rec.id, moshaf: m.id, n: k }); }
      });
      const dlStop = button('link-btn', T('إيقاف التنزيل'), () => { NP.cancel(); });
      dlBar.append(dlToggle, dlAll, dlStop);
      const drawM = () => {
        pick.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.id) === m.id)));
        all.textContent = `${T('تشغيل الكل')} (${I.num(m.list.length)} ${T('سورة')})`;
        dlToggle.textContent = T(dlMode ? 'تم' : 'تنزيل للاستماع دون إنترنت');
        dlAll.hidden = dlStop.hidden = !dlMode;
        grid.classList.toggle('is-dl', dlMode);
        grid.replaceChildren(...m.list.map((k) => {
          const key = `m${m.id}:${k}`, id = fileId(key);
          const b = button('ls-surah', '', () => {
            if (!dlMode) { playMoshaf(rec, m, k); return; }
            if (saved.has(id)) dropFile(id);
            else fetchFile(key, `${m.server}${pad3(k)}.mp3`, { title: surahName(k - 1), sub: `${rec.name}${I.sep}${m.name}`, rec: rec.id, moshaf: m.id, n: k });
          });
          b.dataset.play = key;
          b.dataset.file = id;
          b.append(el('small', '', I.num(k)), el('b', '', surahName(k - 1)), el('span', 'ls-dl'));
          return b;
        }));
        paint();
        paintDownloads();
      };
      if (rec.moshaf.length > 1) {
        rec.moshaf.forEach((x) => {
          const c = button('chip', x.name, () => { m = x; screen.moshaf = x.id; drawM(); });
          c.dataset.id = String(x.id);
          pick.append(c);
        });
        box.append(pick);
      } else box.append(el('p', 'hint', m.name));
      box.append(all);
      if (NP && NP.download) box.append(dlBar);
      box.append(grid);
      drawM();
    });
  }

  // ---- downloads ----
  function renderDownloads(box) {
    loading(box, async () => {
      await readDownloads();
      box.replaceChildren();
      const ids = [...saved.keys()].filter((id) => dlMeta[id]).sort((a, b) => (dlMeta[a].sub + pad3(dlMeta[a].n)).localeCompare(dlMeta[b].sub + pad3(dlMeta[b].n)));
      if (!ids.length) { box.append(el('p', 'hint', T('لا توجد سور منزّلة بعد. افتح قارئاً من «التلاوات» واضغط «تنزيل للاستماع دون إنترنت».'))); return; }
      box.append(el('p', 'hint', `${I.num(ids.length)} ${T('سورة')}${I.sep}${sizeText(dlTotal)}`));
      const list = el('div', 'ls-list');
      const queue = ids.map((id) => ({ key: id, title: dlMeta[id].title, sub: dlMeta[id].sub, urls: [saved.get(id)],
        last: { kind: 'surah', rec: dlMeta[id].rec, moshaf: dlMeta[id].moshaf, n: dlMeta[id].n } }));
      ids.forEach((id, i) => {
        const del = button('ls-ib', '', () => { dropFile(id).then(() => render()); }, T('حذف'));
        del.textContent = '🗑';
        list.append(row(id, dlMeta[id].title, dlMeta[id].sub, () => start(queue, i), del));
      });
      box.append(list);
      paint();
    });
  }

  // ---- audio tafsir ----
  function renderTafsir(box) {
    loading(box, async () => {
      const all = await tafsir();
      box.replaceChildren(el('p', 'hint', T('الخلاصة من تفسير الطبري، مقسّمة على السور والآيات. يُشغَّل الجزء التالي تلقائياً.')));
      const q = search('ابحث عن سورة');
      const list = el('div', 'ls-tf');
      const draw = () => {
        const words = norm(q.value);
        list.replaceChildren();
        for (let s = 0; s < 114; s++) {
          if (words && !norm(`${surahName(s)} ${M.surahs[s][0]} ${(I.surah(s) || M.surahs[s][1])} ${s + 1}`).includes(words)) continue;
          const parts = all.filter((x) => x.s === s);
          if (!parts.length) continue;
          if (parts.length === 1) { list.append(row(`t${parts[0].id}`, `${I.num(s + 1)}. ${surahName(s)}`, '', () => playTafsir(all, all.indexOf(parts[0])))); continue; }
          const d = el('details', 'ls-group');
          const sm = el('summary', '', `${I.num(s + 1)}. ${surahName(s)}`);
          sm.append(el('small', '', `${I.sep}${I.num(parts.length)} ${T('أجزاء')}`));
          d.append(sm);
          parts.forEach((x) => d.append(row(`t${x.id}`, `${T('الآيات')} ${I.num(x.from)}–${I.num(x.to)}`, '', () => playTafsir(all, all.indexOf(x)))));
          list.append(d);
        }
        paint();
      };
      q.addEventListener('input', draw);
      box.append(q, list);
      draw();
    });
  }

  // ---- favourites ----
  function renderFav(box) {
    if (!S.fav.length && !S.favRec.length) {
      box.replaceChildren(el('p', 'hint', T('اضغط على النجمة بجانب أي إذاعة أو قارئ لتجده هنا.')));
      return;
    }
    loading(box, async () => {
      const [rs, recs] = await Promise.all([S.fav.length ? radios() : [], S.favRec.length ? reciters() : []]);
      box.replaceChildren();
      const fr = rs.filter((r) => S.fav.includes(r.id));
      if (fr.length) {
        box.append(el('h3', 'lib-h', T('الإذاعات')));
        const l = el('div', 'ls-list');
        fr.forEach((r, i) => l.append(row(`r${r.id}`, r.name, r.note, () => playRadio(fr, i), star('fav', r.id, r.name))));
        box.append(l);
      }
      const fc = recs.filter((r) => S.favRec.includes(r.id));
      if (fc.length) {
        box.append(el('h3', 'lib-h', T('القرّاء')));
        const l = el('div', 'ls-list');
        fc.forEach((r) => l.append(row(`rec${r.id}`, r.name, r.moshaf.map((m) => m.name).join(I.sep), () => go({ name: 'reciter', id: r.id }), star('favRec', r.id, r.name))));
        box.append(l);
      }
      paint();
    });
  }

  // The lists load the first time the tab opens.
  window.addEventListener('noon-view', (ev) => {
    if (ev.detail.view === 'listen') { if (!rendered) render(); } else stopTv();
  });
  if (window.noonUI.currentView && window.noonUI.currentView() === 'listen') render();
  // On a device where this tab was used (its saved lists are there), the stations are refreshed before
  // it is opened; the app does it in sendCatalog. Other devices don't contact mp3quran.net until then.
  if (!NP && window.caches) {
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => {
      caches.has('listen-v1').then((used) => used && radios()).catch(() => {});
    }), 4000);
  }

  // The first favourite station, for the «favourite station» card on the home screen.
  const favorite = () => (S.fav.length ? { id: S.fav[0], name: (S.favName || {})[S.fav[0]] || '' } : null);
  async function playFavorite() {
    const f = favorite();
    if (!f) return;
    try { const list = await radios(); const i = list.findIndex((r) => r.id === f.id); if (i >= 0) playRadio(list, i); } catch (_) { toast(T('تعذّر التشغيل. الاستماع يحتاج اتصالاً بالإنترنت.')); }
  }
  window.noonListen = { playRadio, stop: () => stop(true), state: () => state, open: () => window.noonUI.go('listen'), last: () => S.last, resume: resumeLast, favorite, playFavorite };
})();
