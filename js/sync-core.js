// ---------- Sync: merge rules (pure functions, no page or network) ----------
// A synced document looks like:
//   { v: 1,
//     tasks:    [task, ...]           each task carries updatedAt (ms)
//     tombs:    { taskId: deletedAt } deletions, kept for 60 days
//     settings: { storageKey: { ts, value } } }
// Tasks merge one by one (newest edit wins, a deletion beats older edits).
// A setting that both sides changed since they last agreed is merged part by part (merge3): two notes written
// on two devices both stay. Without that last agreed copy, or where both changed the same part, the newer wins.
(function (root) {
  'use strict';
  const TOMB_MS = 60 * 864e5;

  // Stable JSON: object keys sorted, so equal documents compare equal.
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined)
        .map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    }
    return JSON.stringify(v);
  }
  // A task's content without its sync stamp.
  function taskKey(t) {
    const copy = Object.assign({}, t);
    delete copy.updatedAt;
    return stable(copy);
  }
  // Canonical form of a document, for "did anything change?" checks.
  function canon(doc) {
    const d = doc || {};
    const tasks = (d.tasks || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
    return stable({ v: 1, tasks, tombs: d.tombs || {}, settings: d.settings || {} });
  }

  // Stamp tasks edited since the last sync and record local deletions.
  // base: { taskId: taskKey } from the last successful sync.
  // opts.seeds: { taskId: taskKey } of the sample tasks a new device starts with. Untouched, they are not an
  //   edit: the account's own copy (changed, or deleted) wins over them.
  // opts.unreadable: this device could not read its saved tasks and started empty. Tasks missing here were
  //   not deleted by anyone, so no deletion is recorded and the account's copy comes back.
  function stampLocal(tasks, base, tombs, now, opts) {
    const seeds = (opts && opts.seeds) || {};
    const seen = new Set();
    for (const t of tasks) {
      seen.add(String(t.id));
      const key = taskKey(t);
      if (base[t.id] === key || (base[t.id] === undefined && !t.updatedAt && seeds[t.id] === key)) { if (!t.updatedAt) t.updatedAt = 0; }
      else t.updatedAt = now;
    }
    const outTombs = Object.assign({}, tombs);
    if (!(opts && opts.unreadable)) for (const id of Object.keys(base)) if (!seen.has(id)) outTombs[id] = Math.max(outTombs[id] || 0, now);
    return { tasks, tombs: outTombs };
  }

  // ---- one value, changed on two devices since they last agreed on `base` ----
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  // A list of things that each carry their own id (notes, habits, reminders, cards...).
  const isList = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number'))
    && new Set(v.map((x) => String(x.id))).size === v.length;
  const same = (a, b) => stable(a) === stable(b);
  function merge3(base, mine, theirs, mineNewer) {
    if (same(mine, theirs)) return mine;
    if (same(mine, base)) return theirs;
    if (same(theirs, base)) return mine;
    if (isObj(mine) && isObj(theirs)) {
      const b = isObj(base) ? base : {}, out = {};
      for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        const v = merge3(b[k], mine[k], theirs[k], mineNewer);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    const listish = (v) => isList(v) || (Array.isArray(v) && !v.length);
    if (listish(mine) && listish(theirs) && (isList(mine) || isList(theirs)) && (base === undefined || listish(base))) {
      const byId = (l) => new Map((l || []).map((x) => [String(x.id), x]));
      const B = byId(base), M = byId(mine), out = [], done = new Set();
      for (const t of theirs) {
        const id = String(t.id), m = M.get(id), b = B.get(id); done.add(id);
        if (m) out.push(merge3(b, m, t, mineNewer));
        else if (!(b && same(b, t))) out.push(t); // new there, or changed there after it was deleted here: kept
      }
      for (const m of mine) {
        const id = String(m.id), b = B.get(id);
        if (done.has(id)) continue;
        if (!(b && same(b, m))) out.push(m); // new here, or changed here after it was deleted there: kept
      }
      return out;
    }
    return mineNewer ? mine : theirs;
  }
  // The same for a setting as it is stored: a string, most often JSON. Returns the merged string, or null when
  // the two cannot be merged part by part (not JSON, or not both objects or lists).
  function mergeStored(base, mine, theirs, mineNewer) {
    let b, m, t;
    try { m = JSON.parse(mine); t = JSON.parse(theirs); b = base === undefined || base === null ? undefined : JSON.parse(base); } catch (_) { return null; }
    if (!((isObj(m) && isObj(t)) || (Array.isArray(m) && Array.isArray(t)))) return null;
    return JSON.stringify(merge3(b, m, t, mineNewer));
  }

  // bases: { storageKey: value } as both sides last agreed (kept by sync.js), or nothing.
  function merge(local, remote, now, bases) {
    const r = remote || {};
    const tombs = Object.assign({}, r.tombs || {});
    for (const [id, ts] of Object.entries(local.tombs || {})) tombs[id] = Math.max(ts, tombs[id] || 0);
    for (const id of Object.keys(tombs)) if (tombs[id] < now - TOMB_MS) delete tombs[id];

    const byId = new Map();
    for (const t of r.tasks || []) byId.set(String(t.id), t);
    for (const t of local.tasks || []) {
      const other = byId.get(String(t.id));
      if (!other || (t.updatedAt || 0) >= (other.updatedAt || 0)) byId.set(String(t.id), t);
    }
    const tasks = [...byId.values()].filter((t) => !(tombs[t.id] && tombs[t.id] >= (t.updatedAt || 0)));

    const settings = Object.assign({}, r.settings || {});
    for (const [k, s] of Object.entries(local.settings || {})) {
      const r = settings[k];
      if (!r) { settings[k] = s; continue; }
      if (r.value === s.value) continue;
      const mineNewer = s.ts > r.ts, base = bases && typeof bases[k] === 'string' ? bases[k] : null;
      let value;
      // A side that has not touched it since they agreed takes the other's, whatever the two clocks say.
      if (base !== null && base === s.value) value = r.value;
      else if (base !== null && base === r.value) value = s.value;
      else {
        // Both changed it: part by part where it can be, else the newer one whole.
        const joined = base !== null ? mergeStored(base, s.value, r.value, mineNewer) : null;
        value = joined === null ? (mineNewer ? s.value : r.value) : joined;
      }
      const top = Math.max(s.ts, r.ts);
      // A value the side with the newest stamp does not hold must look newer still, so every device takes it.
      settings[k] = { ts: value === (mineNewer ? s.value : r.value) ? top : top + 1, value };
    }
    return { v: 1, tasks, tombs, settings };
  }

  root.noonSyncCore = { stable, taskKey, canon, stampLocal, merge, merge3, mergeStored };
})(typeof window !== 'undefined' ? window : globalThis);
