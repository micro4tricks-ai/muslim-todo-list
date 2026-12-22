// Checks every outside service the site and the app read from, and prints one line per source.
// Exits with 1 when something people use is down, so the daily workflow turns red and GitHub
// sends an email. Usage: node tools/check_sources.mjs [--json out.json]
//
// A live source counts only when it delivers: a TV link must hand over a whole piece of video of
// the right kind, from a list that moves on; a radio must send real audio within seconds. An
// answer of "200 OK" alone proves nothing (a server can say it and send nothing).
// OK = works. WARN = works with a defect, or could not be judged from this server; the run stays
// green. DOWN = people can't use it; the run turns red. The groups run side by side, so the whole
// check takes about a minute; the lines are printed in a fixed order at the end.
// Needs Node 20.3 or later and nothing else (no ffmpeg: the picture's shape is read from the stream itself).
import { readFileSync, writeFileSync } from 'node:fs';

const live = JSON.parse(readFileSync(new URL('../live.json', import.meta.url), 'utf8'));
const listenJs = readFileSync(new URL('../js/listen.js', import.meta.url), 'utf8');
const UA = { 'User-Agent': 'Mozilla/5.0 (muslim-todo-list source check)' };
const SITE = 'https://micro4tricks-ai.github.io/mihrab/';
// As the website asks: hls.js reads the streams from this origin, so they must allow it.
const H = { ...UA, Origin: new URL(SITE).origin };
const T0 = Date.now();
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const host = (u) => { try { return new URL(u).host; } catch (_) { return String(u); } };

async function get(url, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), opts.timeout || 20000);
  try {
    const r = await fetch(url, { headers: { ...(opts.origin ? H : UA), ...(opts.range ? { Range: 'bytes=0-4095' } : {}) }, signal: ctl.signal, redirect: 'follow' });
    // Files: only their answer counts, so the rest is dropped. (Live streams are read with take().)
    const body = opts.text ? await r.text() : opts.json ? await r.json() : (r.body && await r.body.cancel().catch(() => {}), null);
    return { ok: r.ok, status: r.status, body, url: r.url, acao: r.headers.get('access-control-allow-origin') };
  } catch (e) {
    return { ok: false, status: e.name === 'AbortError' ? 'timeout' : 'network' };
  } finally { clearTimeout(t); }
}
// Reads what a link really sends: up to `max` bytes, for `ms` after the first byte, which itself
// may take `wait`. `ended` says the server finished the file (a whole piece, not a cut one).
async function take(url, { ms = 5000, max = 3e6, wait = 12000 } = {}) {
  const ctl = new AbortController();
  const t0 = Date.now();
  let timer = setTimeout(() => ctl.abort(), wait);
  const out = { ok: false, status: 'network', buf: Buffer.alloc(0), n: 0, first: null, ended: false, acao: null, type: '', url };
  try {
    const r = await fetch(url, { headers: H, signal: ctl.signal, redirect: 'follow' });
    Object.assign(out, { ok: r.ok, status: r.status, acao: r.headers.get('access-control-allow-origin'), type: r.headers.get('content-type') || '', url: r.url });
    if (!r.ok || !r.body) return out;
    const parts = [];
    const rd = r.body.getReader();
    let tFirst = 0;
    while (out.n < max) {
      const left = out.first === null ? wait - (Date.now() - t0) : ms - (Date.now() - tFirst);
      if (left <= 0) break;
      let late;
      const x = await Promise.race([rd.read(), new Promise((ok) => { late = setTimeout(ok, left, { done: true, late: true }); })]);
      clearTimeout(late);
      if (x.done) { out.ended = !x.late; break; }
      if (out.first === null) { out.first = Date.now() - t0; tFirst = Date.now(); clearTimeout(timer); timer = setTimeout(() => ctl.abort(), ms + 2000); }
      parts.push(x.value); out.n += x.value.length;
    }
    out.buf = Buffer.concat(parts);
    return out;
  } catch (e) {
    out.ok = false; out.status = ctl.signal.aborted ? 'timeout' : 'network';
    return out;
  } finally { clearTimeout(timer); ctl.abort(); }
}

// ---- what the bytes are ----
const MP3_RATES = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
const MP3_HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
// Length of the audio frame that starts at `i`, or 0 when there is none: ADTS AAC (given as a
// negative number) or MPEG layer III.
function frameAt(b, i) {
  if (i + 7 > b.length || b[i] !== 0xff) return 0;
  if ((b[i + 1] & 0xf6) === 0xf0) {
    const len = ((b[i + 3] & 0x03) << 11) | (b[i + 4] << 3) | (b[i + 5] >> 5);
    return len > 7 ? -len : 0;
  }
  if ((b[i + 1] & 0xe0) !== 0xe0) return 0;
  const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, br = b[i + 2] >> 4, hz = (b[i + 2] >> 2) & 3, pad = (b[i + 2] >> 1) & 1;
  if (ver === 1 || layer !== 1 || br === 0 || br === 15 || hz === 3) return 0;
  const kbps = MP3_RATES[ver === 3 ? 1 : 2][br];
  return Math.floor((ver === 3 ? 144000 : 72000) * kbps / MP3_HZ[ver][hz]) + pad;
}
// A stream may begin in the middle of a frame: three frames in a row, somewhere in the first bytes.
function audioKind(b) {
  let from = 0;
  if (b.length > 10 && b.subarray(0, 3).toString('latin1') === 'ID3') from = 10 + ((b[6] & 0x7f) << 21 | (b[7] & 0x7f) << 14 | (b[8] & 0x7f) << 7 | (b[9] & 0x7f));
  for (let i = from; i < Math.min(b.length - 8, from + 16000); i++) {
    let at = i, kind = '';
    for (let k = 0; k < 3; k++) {
      const len = frameAt(b, at);
      const now = len < 0 ? 'aac' : 'mp3';
      if (!len || (kind && kind !== now)) { kind = ''; break; }
      kind = now; at += Math.abs(len);
    }
    if (kind) return kind;
  }
  return '';
}
const boxKind = (b) => (b.length > 12 && /^(ftyp|styp|moof|sidx|emsg|prft)$/.test(b.subarray(4, 8).toString('latin1')) ? 'mp4' : '');
const isTs = (b) => b.length > 376 && b[0] === 0x47 && b[188] === 0x47 && b[376] === 0x47;

// An MPEG-TS piece: which tracks it names, how many bytes each really carries, and (H.264) the
// picture's size and shape as the stream states them.
const TS_VIDEO = { 0x1b: 'h264', 0x24: 'hevc', 0x02: 'mpeg2' };
const TS_AUDIO = { 0x0f: 'aac', 0x11: 'aac', 0x03: 'mp3', 0x04: 'mp3', 0x81: 'ac3', 0x87: 'eac3' };
function tsInfo(buf) {
  let pmt = -1, videoLen = 0;
  const types = new Map(), bytes = new Map(), video = [];
  try {
    for (let o = 0; o + 188 <= buf.length; o += 188) {
      if (buf[o] !== 0x47) continue;
      const start = buf[o + 1] & 0x40, pid = ((buf[o + 1] & 0x1f) << 8) | buf[o + 2], afc = (buf[o + 3] >> 4) & 3;
      let p = o + 4;
      if (afc & 2) p += 1 + buf[o + 4];
      if (!(afc & 1) || p >= o + 188) continue;
      if (pid === 0 && start) {
        p += 1 + buf[p];
        const end = Math.min(o + 188, p + 3 + (((buf[p + 1] & 0x0f) << 8) | buf[p + 2]) - 4);
        for (let q = p + 8; q + 4 <= end; q += 4) if (buf.readUInt16BE(q)) pmt = ((buf[q + 2] & 0x1f) << 8) | buf[q + 3];
      } else if (pid === pmt && start && !types.size) {
        p += 1 + buf[p];
        const end = Math.min(o + 188, p + 3 + (((buf[p + 1] & 0x0f) << 8) | buf[p + 2]) - 4);
        for (let q = p + 12 + (((buf[p + 10] & 0x0f) << 8) | buf[p + 11]); q + 5 <= end;) {
          types.set(((buf[q + 1] & 0x1f) << 8) | buf[q + 2], buf[q]);
          q += 5 + (((buf[q + 3] & 0x0f) << 8) | buf[q + 4]);
        }
      } else if (types.has(pid)) {
        bytes.set(pid, (bytes.get(pid) || 0) + o + 188 - p);
        if (TS_VIDEO[types.get(pid)] && videoLen < 400000) { video.push(buf.subarray(p, o + 188)); videoLen += o + 188 - p; }
      }
    }
  } catch (_) { /* a cut packet: what was read so far stands */ }
  const of = (table) => [...types].filter(([, t]) => table[t]).map(([pid, t]) => ({ codec: table[t], bytes: bytes.get(pid) || 0 }));
  const v = of(TS_VIDEO), a = of(TS_AUDIO);
  return { video: v, audio: a, picture: v.some((x) => x.codec === 'h264') ? h264Shape(Buffer.concat(video)) : null };
}
// Width, height and the stated pixel shape, from the H.264 sequence parameter set.
const SAR = [null, [1, 1], [12, 11], [10, 11], [16, 11], [40, 33], [24, 11], [20, 11], [32, 11], [80, 33], [18, 11], [15, 11], [64, 33], [160, 99], [4, 3], [3, 2], [2, 1]];
function h264Shape(es) {
  try {
    let at = -1;
    for (let i = 0; i + 4 < es.length; i++) if (es[i] === 0 && es[i + 1] === 0 && es[i + 2] === 1 && (es[i + 3] & 0x9f) === 7) { at = i + 4; break; }
    if (at < 0) return null;
    const raw = [];
    for (let i = at, zeros = 0; i < Math.min(es.length, at + 256); i++) { // without the 00 00 03 guards
      if (zeros >= 2 && es[i] === 3) { zeros = 0; continue; }
      if (zeros >= 2 && es[i] === 1) break;
      zeros = es[i] === 0 ? zeros + 1 : 0;
      raw.push(es[i]);
    }
    let bit = 0;
    const u = (n) => { let v = 0; for (let k = 0; k < n; k++, bit++) v = v * 2 + ((raw[bit >> 3] >> (7 - (bit & 7))) & 1); return v; };
    const ue = () => { let z = 0; while (u(1) === 0) { if (++z > 32) throw new Error('bad'); } return 2 ** z - 1 + (z ? u(z) : 0); };
    const se = () => { const k = ue(); return k & 1 ? (k + 1) / 2 : -k / 2; };
    const profile = u(8); u(16); ue();
    let chroma = 1;
    if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135].includes(profile)) {
      chroma = ue();
      if (chroma === 3) u(1);
      ue(); ue(); u(1);
      if (u(1)) for (let i = 0; i < (chroma !== 3 ? 8 : 12); i++) if (u(1)) { let last = 8, next = 8; for (let j = 0; j < (i < 6 ? 16 : 64); j++) { if (next) next = (last + se() + 256) % 256; last = next || last; } }
    }
    ue();
    const poc = ue();
    if (poc === 0) ue(); else if (poc === 1) { u(1); se(); se(); for (let n = ue(); n > 0; n--) se(); }
    ue(); u(1);
    const wMb = ue() + 1, hMap = ue() + 1, frames = u(1);
    if (!frames) u(1);
    u(1);
    let l = 0, r = 0, t = 0, b = 0;
    if (u(1)) { l = ue(); r = ue(); t = ue(); b = ue(); }
    const cx = chroma === 0 || chroma === 3 ? 1 : 2, cy = (chroma === 1 ? 2 : 1) * (2 - frames);
    const w = wMb * 16 - cx * (l + r), h = (2 - frames) * hMap * 16 - cy * (t + b);
    let sar = [1, 1];
    if (u(1) && u(1)) { const idc = u(8); sar = idc === 255 ? [u(16), u(16)] : SAR[idc] || [1, 1]; }
    if (!(w > 0 && h > 0 && sar[0] > 0 && sar[1] > 0)) return null;
    return { w, h, sar, shape: (w * sar[0]) / (h * sar[1]) };
  } catch (_) { return null; }
}

// ---- an HLS link, as far as a viewer's player goes ----
// The list answers and lets the website read it; every quality it names answers (a dead one is a
// warning: the player starts on a living one); the newest piece of the lightest quality arrives
// whole and is what it should be (a picture for TV, sound for radio); and the list moves on.
async function hlsDeep(url, { tv = false, hint = '' } = {}) {
  const m = await get(url, { text: true, origin: true, timeout: 12000 });
  const text = String(m.body || '');
  if (!m.ok || !text.trimStart().startsWith('#EXTM3U')) return { ok: false, note: `no playlist (${m.status})` };
  const cors = (r) => r.acao === '*' || r.acao === H.Origin;
  const notes = [], warns = [];
  let fail = '';
  if (!cors(m)) { if (tv) fail = 'the list does not let the website read it (CORS)'; else { warns.push('cors'); notes.push('no CORS: on the website only the browser\'s own player can play it'); } }
  let media = m.url, p1 = text;
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const vars = [];
  lines.forEach((l, i) => {
    if (!l.startsWith('#EXT-X-STREAM-INF')) return;
    const uri = lines.slice(i + 1).find((x) => x && !x.startsWith('#'));
    if (uri) vars.push({ url: new URL(uri, m.url).href, bw: Number((/[:,]BANDWIDTH=(\d+)/.exec(l) || [])[1]) || 0, res: (/RESOLUTION=(\d+x\d+)/.exec(l) || [])[1] || '' });
  });
  if (vars.length) {
    await Promise.all(vars.map(async (v) => {
      const r = await get(v.url, { text: true, origin: true, timeout: 12000 });
      v.text = r.ok && String(r.body).trimStart().startsWith('#EXTM3U') ? String(r.body) : '';
      v.at = r.url || v.url;
    }));
    const alive = vars.filter((v) => v.text).sort((a, b) => a.bw - b.bw);
    const dead = vars.filter((v) => !v.text);
    notes.push(`${vars.length} ${vars.length === 1 ? "quality" : "qualities"}${dead.length ? `, ${dead.length} dead (${dead.map((v) => v.res || `${Math.round(v.bw / 1000)}k`).join(', ')})` : ''}`);
    if (!alive.length) return { ok: false, note: `${notes.join('; ')}: none answers` };
    if (dead.length) warns.push('dead qualities');
    media = alive[0].at; p1 = alive[0].text;
  }
  const t1 = Date.now();
  const pieces = (t) => t.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const seq = (t) => Number((/#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(t) || [])[1]) || 0;
  const segs = pieces(p1);
  if (!segs.length) return { ok: false, note: `${notes.join('; ')}; the list is empty` };
  if (/#EXT-X-ENDLIST/.test(p1)) fail = fail || 'the list is closed (not a live broadcast)';
  const target = Number((/#EXT-X-TARGETDURATION:(\d+)/.exec(p1) || [])[1]) || 6;
  // Does the list move on? Asked again every 2 s, for up to two and a half pieces (50 s at most).
  const moving = (async () => {
    const limit = Math.min(50000, target * 2500 + 4000);
    while (Date.now() - t1 < limit) {
      await sleep(2000);
      const r = await get(media, { text: true, origin: true, timeout: 10000 });
      if (r.ok && (seq(String(r.body)) > seq(p1) || pieces(String(r.body)).at(-1) !== segs.at(-1))) return true;
    }
    return false;
  })();
  const s = await take(new URL(segs.at(-1), media).href, { ms: 40000, max: 30e6, wait: 15000 });
  const locked = /#EXT-X-KEY:METHOD=(?!NONE)/.test(p1);
  let kind = '';
  if (!s.ok || !s.n) fail = fail || `the newest piece does not arrive (${s.status})`;
  else if (!s.ended) fail = fail || `the newest piece stopped after ${s.n} B`;
  else if (locked) kind = 'encrypted';
  else if (isTs(s.buf)) {
    const ts = tsInfo(s.buf);
    const v = ts.video.find((x) => x.bytes > 2000), a = ts.audio.find((x) => x.bytes > 500);
    kind = `TS ${[v && v.codec, a && a.codec].filter(Boolean).join('+') || 'with no track'}`;
    if (tv && !v) fail = fail || 'the piece carries no picture';
    if (!tv && !a) fail = fail || 'the piece carries no sound';
    if (!tv && ts.video.length && !v) notes.push('names a picture track that is empty');
    if (tv && ts.picture) {
      const p = ts.picture, wide = Math.abs(p.shape - 16 / 9) < 0.03;
      kind += ` ${p.w}x${p.h}${p.sar[0] !== p.sar[1] ? ` pixels ${p.sar[0]}:${p.sar[1]}` : ''}`;
      if (!wide && hint !== '16:9') { warns.push('shape'); notes.push(`states a ${p.shape.toFixed(2)}:1 picture, not 16:9 (if it looks squeezed, name this link under "aspect" in live.json)`); }
      if (!wide && hint === '16:9') notes.push(`states ${p.shape.toFixed(2)}:1, shown as 16:9 (live.json: aspect)`);
      if (wide && hint) { warns.push('shape'); notes.push('live.json has an "aspect" for this link, but the stream now states 16:9 itself: remove it'); }
    }
  } else if (boxKind(s.buf)) kind = 'MP4';
  else if (audioKind(s.buf)) { kind = audioKind(s.buf).toUpperCase(); if (tv) fail = fail || 'the piece is sound only'; }
  else fail = fail || `the newest piece is not video or audio (${s.type || 'no type'})`;
  if (s.ok && s.n && !cors(s) && tv) fail = fail || 'the pieces do not let the website read them (CORS)';
  if (s.n) notes.push(`piece ${Math.round(s.n / 1024)} KB ${kind}`.trim());
  if (!fail && !(await moving)) fail = `the list did not move on in ${Math.round((Date.now() - t1) / 1000)} s (frozen)`;
  return { ok: !fail, warn: warns.length > 0, note: `${fail ? `${fail}; ` : ''}${notes.join('; ')}` };
}
// A plain audio stream: real audio must come, at least 12 KB in the 5 s after its first byte.
async function audioDeep(url) {
  const a = await take(url, { ms: 5000, max: 1e6, wait: 12000 });
  if (!a.ok) return { ok: false, note: `no answer (${a.status})` };
  if (a.first === null) return { ok: false, note: 'answers but sends nothing in 12 s' };
  const kind = audioKind(a.buf);
  const slow = a.first > 5000;
  return { ok: !!kind && a.n >= 12000, warn: slow, note: `${Math.round(a.n / 1024)} KB in 5 s, ${kind ? kind.toUpperCase() : `not audio (${a.type || 'no type'})`}, first byte after ${(a.first / 1000).toFixed(1)} s${slow ? ' (slow to start)' : ''}${a.url.startsWith('http:') ? ', redirects to http' : ''}` };
}
// A station of mp3quran.net: 16 KB of MP3 within 12 s (they send faster than they play).
async function stationPlays(url) {
  const a = await take(url, { ms: 4000, max: 16384, wait: 12000 });
  return a.ok && a.n >= 8192 && !!audioKind(a.buf);
}
const audio = async (url) => (await get(url, { range: true })).ok; // a file: its answer is enough

// ---- rows ----
// name, what it feeds in the app, the app's fallback, the result; minor ones never fail the run.
const row = (name, feeds, fallback, r, minor = false) => ({ name, feeds, fallback, ok: !!r.ok, warn: !!r.ok && !!r.warn, minor, note: r.note || '' });
async function check(name, feeds, fallback, run, minor = false) {
  let r;
  try { r = await run(); } catch (e) { r = { ok: false, note: String(e.message || e) }; }
  return row(name, feeds, fallback, r, minor);
}
// Several links of one channel or station: one row each. While another link still plays, a dead
// one is a warning (people are served, but the backup is gone); when none plays, they are all down.
async function links(label, urls, test, feeds, fallback, minor = false) {
  const res = await Promise.all(urls.map((u) => test(u).catch((e) => ({ ok: false, note: String(e.message || e) }))));
  const any = res.some((r) => r.ok);
  return res.map((r, i) => row(`${label} [${urls.length > 1 ? `link ${i + 1}, ` : ''}${host(urls[i])}]`, feeds, fallback,
    r.ok || !any ? r : { ok: true, warn: true, note: `THIS LINK IS DOWN (another link of it plays): ${r.note}` }, minor));
}

// ---- the website's own files ----
async function secSite() {
  return Promise.all([
    check('Website: tv.html (the YouTube player page)', 'Listen › Live TV, in the site and both apps', 'the HLS links', async () => {
      const r = await get(`${SITE}tv.html`, { text: true });
      return { ok: r.ok && /noonTv/.test(String(r.body)), note: r.ok ? 'served' : `answer ${r.status}` };
    }),
    check('Website: live.json', 'Listen › Live TV and Radio', 'the copy kept on the device, then the list built into the app', async () => {
      const r = await get(`${SITE}live.json`, { text: true });
      let d = null;
      try { d = JSON.parse(r.body); } catch (_) {}
      if (!r.ok || !d || !Array.isArray(d.tv)) return { ok: false, note: `answer ${r.status}, ${d ? 'no tv list' : 'not JSON'}` };
      const same = JSON.stringify(d) === JSON.stringify(live);
      return { ok: true, warn: !same, note: same ? `served, ${d.tv.length} channels` : `served, ${d.tv.length} channels, but it differs from this copy (not published yet?)` };
    }),
    // The list built into the app must hold nothing that expires: a YouTube id there goes stale unseen.
    check('Built-in list (js/listen.js)', 'Listen › Live TV when live.json can\'t be read', 'none', async () => {
      const block = (/const BUILT_IN = \{[\s\S]*?\r?\n {2}\};/.exec(listenJs) || [''])[0];
      const yt = /youtube\s*:/.test(block);
      return { ok: !!block, warn: yt, note: !block ? 'BUILT_IN not found in js/listen.js' : yt ? 'holds a YouTube id, which goes stale: remove it' : 'no YouTube ids (HLS links only)' };
    }, true)
  ]);
}

// ---- live TV (live.json) ----
async function secYoutube() {
  return Promise.all(live.tv.filter((c) => c.youtube).map((ch) => check(`TV (YouTube, HD): ${ch.en}`, 'Listen › Live TV', 'the HLS links below (lower quality)', async () => {
    const id = ch.youtube.video;
    // oEmbed answers from any server: 200 = the video exists and may be embedded.
    const o = await get(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
    if (!o.ok) return { ok: false, note: `${id}: oEmbed ${o.status} (removed or not embeddable)` };
    // Whether it is live shows on the watch page, which YouTube hides from some servers behind a bot check.
    const html = String((await get(`https://www.youtube.com/watch?v=${id}`, { text: true })).body || '');
    const status = (html.match(/"playabilityStatus":\{"status":"(\w+)"/) || [])[1] || '';
    if (status !== 'OK') return { ok: true, warn: true, note: `${id}: exists; whether it is live can't be read from this server (${status || 'no player data'})` };
    const now = /"isLiveNow":true/.test(html), embed = /"playableInEmbed":true/.test(html);
    return { ok: now && embed, note: `${id}: ${now ? 'live now' : 'NOT live now'}, ${embed ? 'plays inside other pages' : 'does NOT play inside other pages'}` };
  })));
}
async function secTv() {
  const per = await Promise.all(live.tv.map((ch) => links(`TV (HLS): ${ch.en}`, ch.urls || [],
    (u) => hlsDeep(u, { tv: true, hint: (ch.aspect || {})[u] || '' }), 'Listen › Live TV', 'the next link in live.json, then mp3quran.net')));
  return per.flat();
}
// The first source in both apps. It is asked as the apps ask it; it may refuse this server for
// where it is (the runner is not in Saudi Arabia), so nothing here turns the run red.
async function secAloula() {
  return Promise.all(live.tv.filter((c) => c.aloula).map((ch) => check(`TV (Aloula, the apps' first source): ${ch.en}`, 'Listen › Live TV in the Android and desktop apps', 'YouTube, then the HLS links', async () => {
    const r = await get(`https://aloula.faulio.com/api/v1.1/channels/${ch.aloula}/player/live`, { json: true, timeout: 12000 });
    const u = r.body && r.body.streams && r.body.streams.hls;
    if (!r.ok || !/^https:\/\//.test(u || '')) return { ok: false, note: `no signed address (answer ${r.status}); it may refuse this server's country` };
    return hlsDeep(u, { tv: true });
  }, true)));
}
// Links mp3quran.net publishes are tried after ours (js/listen.js).
async function secMqTv() {
  const r = await get('https://www.mp3quran.net/api/v3/live-tv?language=ar', { json: true });
  const ours = new Set(live.tv.flatMap((c) => c.urls || []));
  const extra = ((r.body && r.body.livetv) || []).filter((x) => /^https:\/\//.test(x.url || '') && !ours.has(x.url));
  return Promise.all(extra.map((x) => check(`TV (mp3quran.net's own link): ${host(x.url)}${new URL(x.url).pathname}`, 'Listen › Live TV, after our links', 'none', () => hlsDeep(x.url, { tv: true }), true)));
}
async function secRadios() {
  const per = await Promise.all((live.radios || []).map((r) => links(`Radio: ${r.en}`, r.urls,
    (u) => (/\.m3u8(\?|$)/i.test(u) ? hlsDeep(u) : audioDeep(u)), 'Listen › Radio', 'the next link in live.json')));
  return per.flat();
}

// ---- mp3quran.net ----
const MQ = 'https://www.mp3quran.net/api/v3/';
async function secMq() {
  const rows = [];
  let radios = [];
  rows.push(await check('mp3quran.net API: stations', 'Listen › Radio', 'the last list kept on the device', async () => {
    const r = await get(`${MQ}radios?language=ar`, { json: true });
    radios = (r.body && r.body.radios) || [];
    return { ok: radios.length > 100, note: `${radios.length} stations` };
  }));
  if (radios.length) {
    rows.push(await check('mp3quran.net: station streams', 'Listen › Radio', 'qurango.net first, backup.qurango.net second', async () => {
      // Each station on both servers, in the order the app tries them (js/listen.js: hosts).
      const jobs = radios.flatMap((x) => [...new Set([x.url.replace('//backup.qurango.net/', '//qurango.net/'), x.url])].map((u, k) => ({ x, u, k })));
      let i = 0;
      const work = async () => { while (i < jobs.length) { const j = jobs[i++]; j.ok = await stationPlays(j.u); } };
      await Promise.all(Array.from({ length: 32 }, work));
      const first = jobs.filter((j) => j.k === 0), second = jobs.filter((j) => j.k === 1);
      const down = radios.filter((x) => !jobs.some((j) => j.x === x && j.ok)).map((x) => x.url.split('/').pop());
      const share = (list) => `${list.filter((j) => j.ok).length}/${list.length}`;
      const weak = first.filter((j) => !j.ok).length > first.length * 0.1;
      return { ok: down.length < radios.length * 0.1, warn: weak || down.length > 0,
        note: `${radios.length - down.length}/${radios.length} play; first link ${share(first)}${second.length ? `, backup link ${share(second)}` : ''}${weak ? ' (the first server is failing: listeners wait for the backup)' : ''}${down.length ? `; down on both: ${down.slice(0, 12).join(', ')}` : ''}` };
    }));
  }
  let reciters = [];
  rows.push(await check('mp3quran.net API: reciters', 'Listen › Recitations', 'the last list kept on the device', async () => {
    const r = await get(`${MQ}reciters?language=ar`, { json: true });
    reciters = (r.body && r.body.reciters) || [];
    return { ok: reciters.length > 100, note: `${reciters.length} reciters` };
  }));
  if (reciters.length) {
    rows.push(await check('mp3quran.net: recitation files', 'Listen › Recitations', 'none (the surah reports it can’t play)', async () => {
      const sample = reciters.filter((_, k) => k % 20 === 0).map((r) => r.moshaf[0]).filter(Boolean);
      const first = (m) => String(String(m.surah_list).split(',')[0]).padStart(3, '0');
      const res = await Promise.all(sample.map((m) => audio(`${m.server}${first(m)}.mp3`)));
      const bad = sample.filter((_, k) => !res[k]).map((m) => m.server);
      const good = sample.length - bad.length;
      return { ok: good >= sample.length * 0.8, warn: bad.length > 0, note: `${good}/${sample.length} sampled reciters play${bad.length ? `; not playing: ${bad.join(' ')}` : ''}` };
    }));
  }
  rows.push(await check('mp3quran.net: audio tafsir', 'Listen › Audio tafsir', 'the last list kept on the device', async () => {
    const r = await get(`${MQ}tafsir?tafsir=1&language=ar`, { json: true });
    const soar = (r.body && r.body.tafasir && r.body.tafasir.soar) || [];
    return { ok: soar.length > 100 && await audio(soar[0].url), note: `${soar.length} parts` };
  }));
  return rows;
}

// ---- the Mushaf, the library, adhkar, sounds, tools ----
async function secRest() {
  return Promise.all([
    check('Recitation audio (cdn.islamic.network)', 'Mushaf › play', 'none', async () => ({ ok: await audio('https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3') })),
    check('Teaching recitation (everyayah.com)', 'Mushaf › learning mode', 'none', async () => ({ ok: await audio('https://everyayah.com/data/Husary_Muallim_128kbps/001001.mp3') })),
    check('Tafsir (api.alquran.cloud)', 'Mushaf › tafsir, translations', 'kept on the device once read', async () => ({ ok: (await get('https://api.alquran.cloud/v1/surah/1/ar.muyassar')).ok })),
    check('Tafsir (spa5k/tafsir_api on jsDelivr)', 'Mushaf › tafsir', 'kept on the device once read', async () => ({ ok: (await get('https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-tafsir-ibn-kathir/1.json')).ok })),
    check('Word by word (api.quran.com)', 'Mushaf › word by word', 'none', async () => ({ ok: (await get('https://api.quran.com/api/v4/verses/by_key/1:1?words=true&word_fields=text_uthmani&language=en')).ok })),
    check('Word audio (audio.qurancdn.com)', 'Mushaf › word by word', 'none', async () => ({ ok: await audio('https://audio.qurancdn.com/wbw/001_001_001.mp3') })),
    check('Hadith books (fawazahmed0/hadith-api)', 'Library', 'kept on the device once read', async () => ({ ok: (await get('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/sections/1.min.json')).ok })),
    check('Hadith books (AhmedBaset/hadith-json on GitHub)', 'Library › other books', 'kept on the device once read', async () => ({ ok: (await get('https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/other_books/shamail_muhammadiyah.json')).ok })),
    check('Adhkar audio (hisnmuslim.com)', 'Adhkar › listen', 'none', async () => ({ ok: await audio('https://www.hisnmuslim.com/audio/ar/75.mp3') })),
    check('Focus sounds (moodist on jsDelivr)', 'Sound library (fallback copy)', 'the copy on this site comes first', async () => ({ ok: await audio('https://cdn.jsdelivr.net/gh/remvze/moodist@285ecdbfc67fb082833eee8cef9cd34bbdb1d755/public/sounds/rain/light-rain.mp3') })),
    check('Mosques near me (Overpass)', 'Tools › mosques', 'three servers, then a Google Maps link', async () => {
      // The same request the app sends (js/tools.js), to all the servers at once.
      const q = '[out:json][timeout:25];node["amenity"="place_of_worship"](21.42,39.82,21.43,39.83);out 3;';
      const ask = async (u) => {
        const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(45000) });
        if (!r.ok) throw new Error(r.status);
        await r.json();
        return new URL(u).host;
      };
      try {
        const first = await Promise.any(['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
          'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'].map(ask));
        return { ok: true, note: `first answer from ${first}` };
      } catch (_) { return { ok: false, note: 'no server answers' }; }
    }, true),
    check('Clock correction (time.akamai.com / Cloudflare / timeapi.io)', 'Clock accuracy', 'the website’s own clock, then the device clock', async () => {
      // The sources js/clock.js asks, in its order; each must give a time within a minute of this machine's.
      const near = (ms) => Number.isFinite(ms) && Math.abs(ms - Date.now()) < 60000;
      const [a, b, c] = await Promise.all([get('https://time.akamai.com/?ms', { text: true }), get('https://www.cloudflare.com/cdn-cgi/trace', { text: true }),
        get('https://timeapi.io/api/time/current/zone?timeZone=UTC', { text: true })]);
      const ok = [
        a.ok && near(Number(String(a.body).trim()) * 1000),
        b.ok && near(Number((/(?:^|\n)ts=([\d.]+)/.exec(String(b.body)) || [])[1]) * 1000),
        c.ok && (() => { try { return near(Date.parse(JSON.parse(c.body).dateTime.replace(/Z?$/, 'Z'))); } catch (_) { return false; } })(),
      ];
      return { ok: ok.some(Boolean), note: `akamai ${ok[0] ? 'up' : 'down'}, cloudflare ${ok[1] ? 'up' : 'down'}, timeapi.io ${ok[2] ? 'up' : 'down'}` };
    }, true)
  ]);
}

const results = (await Promise.all([secSite(), secYoutube(), secTv(), secAloula(), secMqTv(), secRadios(), secMq(), secRest()]
  .map((p) => p.catch((e) => [row('A group of checks stopped', 'this check itself', 'none', { ok: false, note: String(e.message || e) })])))).flat();
const mark = (r) => (!r.ok ? (r.minor ? 'WARN' : 'DOWN') : r.warn ? 'WARN' : 'OK  ');
for (const r of results) console.log(`${mark(r)} ${r.name}${r.note ? ` — ${r.note}` : ''}`);

const jsonAt = process.argv.indexOf('--json');
if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify({ checked: new Date().toISOString(), results }, null, 2));
const down = results.filter((r) => !r.ok && !r.minor);
const warned = results.filter((r) => (r.ok && r.warn) || (!r.ok && r.minor));
console.log(`\n${results.length - down.length - warned.length}/${results.length} sources up, ${warned.length} with a warning, ${down.length} down (${Math.round((Date.now() - T0) / 1000)} s)`);
// A table for the workflow's summary page.
if (process.env.GITHUB_STEP_SUMMARY) {
  const icon = { 'OK  ': '✅', WARN: '⚠️', DOWN: '❌' };
  const rows = results.map((r) => `| ${icon[mark(r)]} | ${r.name} | ${r.feeds} | ${r.fallback} | ${r.note.replace(/\|/g, '/')} |`);
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, ['| | Source | Used by | Fallback | Note |', '|---|---|---|---|---|', ...rows].join('\n') + '\n', { flag: 'a' });
}
process.exit(down.length ? 1 : 0);
