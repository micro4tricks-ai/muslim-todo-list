// «المكتبة المختارة» (books/curated.json, tools/build_curated.py) points only at books the app holds, and the
// search folds letters the same way in the library and in the reader.
//   node tools/test_library.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (f) => readFileSync(path.join(root, f), 'utf8');
const cur = JSON.parse(read('books/curated.json'));
const titles = JSON.parse(read('books/shamela-titles.json'));
const box = { window: {} }; vm.runInNewContext(read('js/library-books.js'), box);
const web = new Set(box.window.NOON_BOOKS.books.map((b) => b.slug));
const shelfOf = new Map(Object.entries(titles).flatMap(([c, list]) => list.map((b) => [b[0], Number(c)])));
const editions = [...cur.scholars.flatMap((s) => s.works), ...cur.six.flatMap((x) => [{ e: x.e }, ...x.c]), ...cur.path.flatMap((p) => p.l.flatMap((l) => l.b))].flatMap((w) => w.e);

test('every edition named is a book the app holds: on the website, or in a shelf of the Shamela library', () => {
  assert.ok(editions.length > 500);
  for (const [id, , shelf, slug] of editions) {
    assert.ok(shelf || slug, `Shamela ${id} is in no shelf and not on the website`);
    if (shelf) assert.equal(shelfOf.get(id), shelf, `Shamela ${id} is not in shelf ${shelf}`);
    if (slug && !slug.startsWith('h:')) assert.ok(web.has(slug) && existsSync(path.join(root, 'books', slug, 'index.json.gz')), `books/${slug} is missing`);
  }
});

test('the scholars come in the owner\'s order, and a work lists an edition on the website first', () => {
  assert.deepEqual(cur.scholars.slice(0, 3).map((s) => s.k), ['ahmad', 'ibn-taymiyyah', 'an-nawawi']);
  const ranks = cur.scholars.map((s) => s.rank);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  for (const s of cur.scholars) for (const w of s.works) {
    const at = w.e.findIndex((e) => e[3]);
    // Shamela's own order of editions (البداية والنهاية، أسد الغابة) may put another one first; nothing else may.
    if (at > 0) assert.ok(/البداية والنهاية|أسد الغابة/.test(w.t), `${s.k}: «${w.t}» has an edition on the website that is not first`);
  }
});

test('the six books name the hadith books of the library, and the path is in the app whole', () => {
  const lib = { window: {} }; vm.runInNewContext(read('js/library-meta.js'), lib);
  const ids = new Set(lib.window.NOON_LIBRARY.books.map((b) => b.id));
  for (const x of cur.six) assert.ok(ids.has(x.k), `no hadith book «${x.k}»`);
  for (const p of cur.path) { assert.ok(cur.subjects.some((s) => s.k === p.s)); for (const l of p.l) assert.ok(l.b.length > 0); }
  // on the website alone (no shelves to download) a student still finds a text for every science
  for (const p of cur.path) assert.ok(p.l.some((l) => l.b.some((w) => w.e.some((e) => e[3]))), `${p.s}: no book of the path is on the website`);
});

test('the library and the reader fold a word the same way, past marks and the seats of the hamza', () => {
  const lib = read('js/library.js'), rd = read('js/book-reader.js');
  const marks = /const MARKS = (\/.+\/g);/.exec(lib)[1], line = /const norm = \(s\) => (.+);/.exec(lib)[1];
  const norm = vm.runInNewContext(`(() => { const MARKS = ${marks}; return (s) => ${line}; })()`);
  assert.equal(norm('مَسْئُول'), norm('مسؤول'));
  assert.equal(norm('الْإِيمَانُ'), norm('الايمان'));
  assert.equal(norm('رؤية'), norm('رؤيه'));
  assert.equal(norm('هُدًى'), norm('هدي'));
  assert.notEqual(norm('سأل'), norm('سئل'));
  assert.ok(rd.includes("ch === 'ؤ' || ch === 'ئ') ch = 'ء'"), 'js/book-reader.js folds ؤ and ئ differently from js/library.js');
});

test('a question is searched by the words of its subject, not by its frame', () => {
  const w = { window: {} }; vm.runInNewContext(read('js/library-curated.js'), w);
  const lib = read('js/library.js');
  const norm = vm.runInNewContext(`(() => { const MARKS = ${/const MARKS = (\/.+\/g);/.exec(lib)[1]}; return (s) => ${/const norm = \(s\) => (.+);/.exec(lib)[1]}; })()`);
  const words = (q) => [...w.window.noonCurated._words(q, norm)];
  assert.deepEqual(words('ما حكم زكاة الذهب الملبوس؟'), ['زكاه', 'ذهب', 'ملبوس']);
  assert.deepEqual(words('هل يجوز المسح على الجوربين'), ['مسح', 'جوربين']);
  assert.deepEqual(words('وبالصلاة'), ['بالصلاه'], 'only «ال» with what is joined before it, and a leading و or ف, are taken off');
  assert.deepEqual(words('ما هو'), [], 'nothing but the frame of a question: no search');
  assert.ok(words('كلمة '.repeat(3) + 'واحد اثنان ثلاثة اربعة خمسة ستة سبعة ثمانية تسعة').length <= 8);
});

test('the fatwa screen sends the question nowhere and keeps it nowhere', () => {
  const src = read('js/library-curated.js');
  const part = src.slice(src.indexOf("if (screen.name === 'fatawa')"), src.indexOf("if (screen.name === 'path')")) + src.slice(src.indexOf('async function runFatwa'));
  assert.ok(!/localStorage|sessionStorage|\bstore\(|fetch\(|XMLHttpRequest|sendBeacon/.test(part), 'the fatwa search stores or sends something');
  assert.ok(!/href = [^;]*\b(text|q\.value)\b/.test(src), 'a link carries the question');
  for (const [, url] of src.matchAll(/\['[^']+', '(https:[^']+)'\]/g)) assert.ok(!url.includes('?'), `${url}: a site is opened as it is, with nothing passed to it`);
});
