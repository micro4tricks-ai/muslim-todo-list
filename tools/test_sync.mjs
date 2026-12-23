// The merge rules of sync (js/sync-core.js): what happens to tasks and settings changed on two devices.
//   node tools/test_sync.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ctx = vm.createContext({});
vm.runInContext(readFileSync(path.join(root, 'js/sync-core.js'), 'utf8'), ctx);
const core = ctx.noonSyncCore;
const J = JSON.stringify, P = JSON.parse;
const plain = (v) => P(J(v)); // objects made inside the vm compare by value

const task = (id, title, updatedAt) => ({ id, title, done: false, ...(updatedAt === undefined ? {} : { updatedAt }) });

test('a list changed on two devices keeps what each added, and drops what one deleted', () => {
  const base = [{ id: 'a', t: 'one' }, { id: 'b', t: 'two' }];
  const mine = [{ id: 'a', t: 'one' }, { id: 'b', t: 'two' }, { id: 'c', t: 'mine' }];
  const theirs = [{ id: 'a', t: 'one' }, { id: 'd', t: 'theirs' }]; // deleted b, added d
  assert.deepEqual(plain(core.merge3(base, mine, theirs, true)).map((x) => x.id), ['a', 'd', 'c']);
  assert.deepEqual(plain(core.merge3(base, theirs, mine, false)).map((x) => x.id).sort(), ['a', 'c', 'd']);
});

test('a change beats a deletion of the same thing; the same thing changed twice goes to the newer side', () => {
  const base = [{ id: 'a', t: 'one' }];
  assert.deepEqual(plain(core.merge3(base, [], [{ id: 'a', t: 'edited' }], true)), [{ id: 'a', t: 'edited' }]);
  assert.deepEqual(plain(core.merge3(base, [{ id: 'a', t: 'edited' }], [], false)), [{ id: 'a', t: 'edited' }]);
  assert.deepEqual(plain(core.merge3(base, [{ id: 'a', t: 'mine' }], [{ id: 'a', t: 'theirs' }], true)), [{ id: 'a', t: 'mine' }]);
  assert.deepEqual(plain(core.merge3(base, [{ id: 'a', t: 'mine' }], [{ id: 'a', t: 'theirs' }], false)), [{ id: 'a', t: 'theirs' }]);
  // two fields of one thing, one changed on each device: both changes stay
  assert.deepEqual(plain(core.merge3([{ id: 'a', t: 'x', c: 1 }], [{ id: 'a', t: 'y', c: 1 }], [{ id: 'a', t: 'x', c: 2 }], true)), [{ id: 'a', t: 'y', c: 2 }]);
});

test('a record by day (the prayer log) keeps both days, and a key deleted on one side goes', () => {
  const base = { log: { '2026-12-20': { fajr: 1 } }, keep: 1, gone: 1 };
  const mine = { log: { '2026-12-20': { fajr: 1 }, '2026-12-21': { fajr: 2 } }, keep: 1 };
  const theirs = { log: { '2026-12-20': { fajr: 1, asr: 1 } }, keep: 1, gone: 1 };
  assert.deepEqual(plain(core.merge3(base, mine, theirs, true)), { log: { '2026-12-20': { fajr: 1, asr: 1 }, '2026-12-21': { fajr: 2 } }, keep: 1 });
});

test('settings: notes written on two devices since they last agreed both stay, and both devices take the result', () => {
  const base = J({ notes: [{ id: 1, text: 'old' }] });
  const mine = J({ notes: [{ id: 1, text: 'old' }, { id: 2, text: 'phone' }] });
  const theirs = J({ notes: [{ id: 1, text: 'old' }, { id: 3, text: 'computer' }] });
  const local = { tasks: [], tombs: {}, settings: { k: { ts: 50, value: mine } } };
  const remote = { tasks: [], tombs: {}, settings: { k: { ts: 90, value: theirs } } };
  const m = core.merge(local, remote, 100, { k: base });
  assert.deepEqual(P(m.settings.k.value).notes.map((n) => n.text), ['old', 'computer', 'phone']);
  assert.equal(m.settings.k.ts, 91, 'newer than both, so each side takes it');
  // once agreed, the same merge changes nothing more
  const again = core.merge({ tasks: [], tombs: {}, settings: { k: m.settings.k } }, plain(m), 200, { k: m.settings.k.value });
  assert.equal(core.canon(again), core.canon(m));
});

test('settings: without an agreed copy, or for a value that is not a list or record, the newer wins whole', () => {
  const a = J({ notes: [{ id: 2 }] }), b = J({ notes: [{ id: 3 }] });
  const m = core.merge({ tasks: [], tombs: {}, settings: { k: { ts: 50, value: a }, lang: { ts: 70, value: 'en' } } }, { settings: { k: { ts: 90, value: b }, lang: { ts: 60, value: 'tr' } } }, 100);
  assert.equal(m.settings.k.value, b);
  assert.equal(m.settings.lang.value, 'en');
  const m2 = core.merge({ tasks: [], tombs: {}, settings: { lang: { ts: 70, value: 'en' } } }, { settings: { lang: { ts: 60, value: 'tr' } } }, 100, { lang: 'ar' });
  assert.equal(m2.settings.lang.value, 'en');
});

test('settings: a side that did not change since the agreed copy simply takes the other', () => {
  const base = J({ n: [{ id: 1 }] }), theirs = J({ n: [{ id: 1 }, { id: 2 }] });
  // this device's clock runs fast: its untouched copy carries the larger stamp, and still does not win
  const m = core.merge({ tasks: [], tombs: {}, settings: { k: { ts: 500, value: base } } }, { settings: { k: { ts: 90, value: theirs } } }, 600, { k: base });
  assert.equal(m.settings.k.value, theirs);
  assert.equal(m.settings.k.ts, 501, 'newer than the fast clock, so that device takes it too');
});

test('keys that would reshape an object never come through a merge', () => {
  const evil = P('{"__proto__":{"x":1},"constructor":{"y":1},"ok":2}');
  const out = core.merge3({ a: 1 }, { a: 2 }, evil, true);
  assert.deepEqual(Object.keys(out).sort(), ['a', 'ok']);
  assert.equal(({}).x, undefined);
});

test('tasks: an edit is stamped, a deletion is recorded, and the rest is left alone', () => {
  const t1 = task(1, 'one', 5), t2 = task(2, 'two (edited)', 5);
  const base = { 1: core.taskKey(task(1, 'one')), 2: core.taskKey(task(2, 'two')), 3: core.taskKey(task(3, 'three')) };
  const s = core.stampLocal([t1, t2], base, {}, 1000);
  assert.equal(t1.updatedAt, 5); assert.equal(t2.updatedAt, 1000);
  assert.deepEqual(plain(s.tombs), { 3: 1000 });
});

test('tasks: the sample tasks of a new device do not beat the account (edited there, or deleted there)', () => {
  const sample1 = task(1, 'Example: plan the week'), sample2 = task(2, 'Example: read 20 pages');
  const seeds = { 1: core.taskKey(sample1), 2: core.taskKey(sample2) };
  // the account: sample 1 became a real task long ago, sample 2 was deleted
  const remote = { tasks: [task(1, 'Call the bank', 500)], tombs: { 2: 600 }, settings: {} };
  const s = core.stampLocal([sample1, sample2], {}, {}, 9000, { seeds });
  const m = core.merge({ tasks: s.tasks, tombs: s.tombs, settings: {} }, remote, 9000);
  assert.deepEqual(plain(m.tasks).map((t) => t.title), ['Call the bank']);
  // without the seeds (a device that was set up before this version) the samples are edits, as before
  const old = core.stampLocal([task(1, 'Example: plan the week'), task(2, 'Example: read 20 pages')], {}, {}, 9000);
  assert.equal(old.tasks[0].updatedAt, 9000);
  // a sample the user changed is an edit like any other
  const touched = core.stampLocal([task(1, 'My own title'), sample2], {}, {}, 9000, { seeds });
  assert.equal(touched.tasks[0].updatedAt, 9000);
});

test('tasks: a device that could not read its saved tasks deletes nothing, and gets them back', () => {
  const base = { a: core.taskKey(task('a', 'one')), b: core.taskKey(task('b', 'two')) };
  const remote = { tasks: [task('a', 'one', 10), task('b', 'two', 20)], tombs: {}, settings: {} };
  const s = core.stampLocal([], base, {}, 5000, { unreadable: true });
  assert.deepEqual(plain(s.tombs), {});
  assert.equal(core.merge({ tasks: s.tasks, tombs: s.tombs, settings: {} }, remote, 5000).tasks.length, 2);
  // the same empty list on a device that read its tasks well means the user deleted them
  const del = core.stampLocal([], base, {}, 5000);
  assert.equal(core.merge({ tasks: del.tasks, tombs: del.tombs, settings: {} }, remote, 5000).tasks.length, 0);
});
