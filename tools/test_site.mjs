// The page's script list, the offline copy's file list (sw.js) and the published stamps agree.
//   node tools/test_site.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { stampSite } from './stamp_site.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"?]+)\?v=([^"]+)"( defer)?><\/script>/g)].map((m) => ({ file: m[1], v: m[2], defer: !!m[3] }));
const files = (sw) => [...sw.matchAll(/'([^'\n]+\.(?:js|css|woff2|html|png|webmanifest)|\.\/|en\/)'/g)].map((m) => m[1]);

function site() {
  const dir = mkdtempSync(path.join(tmpdir(), 'mtl-site-'));
  for (const f of ['index.html', 'sw.js', 'js', 'fonts', 'css']) cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  return dir;
}
// Runs sw.js with just enough of a service worker around it to call isStamped().
function worker(code) {
  const ctx = vm.createContext({ self: { addEventListener() {} }, location: new URL('https://x.test/app/sw.js'), URL, Request, caches: {}, setTimeout });
  vm.runInContext(`${code}\nthis.isStamped = isStamped;`, ctx);
  return (u) => ctx.isStamped(new URL(u, 'https://x.test/app/'));
}

test('every script but js/i18n.js is deferred, and i18n.js comes first', () => {
  // The page's content security policy (a <meta>) stops the browser looking ahead for scripts, so
  // scripts that block the page download one at a time. js/i18n.js writes into the page, so it must block.
  assert.ok(scripts.length > 50);
  assert.equal(scripts.length, [...html.matchAll(/<script\b/g)].length, 'a script tag is written in another form');
  assert.equal(scripts[0].file, 'js/i18n.js');
  assert.deepEqual(scripts.filter((s) => !s.defer).map((s) => s.file), ['js/i18n.js']);
});

test('the scripts carry one version', () => {
  assert.equal(new Set(scripts.map((s) => s.v)).size, 1);
});

test('every script of the page is in the offline copy, and every file there exists', () => {
  const list = files(readFileSync(path.join(root, 'sw.js'), 'utf8'));
  for (const s of scripts) assert.ok(list.includes(s.file), `${s.file} is missing from FILES in sw.js`);
  for (const f of list) assert.ok(existsSync(path.join(root, f)), `${f} in sw.js does not exist`);
});

test('in the repository nothing is served from the saved copy first', () => {
  const isStamped = worker(readFileSync(path.join(root, 'sw.js'), 'utf8'));
  assert.equal(isStamped(`js/nav.js?v=${scripts[0].v}`), false);
});

test('the published copy: each file by its own contents, and sw.js knows the same stamps', () => {
  const a = site(), b = site();
  try {
    appendFileSync(path.join(b, 'js/nav.js'), '\n// changed');
    appendFileSync(path.join(b, 'js/lang/en.js'), '\n// changed');
    const x = stampSite(a), y = stampSite(b);
    const changed = Object.keys(x).filter((f) => x[f] !== y[f] && !f.startsWith('js/lang/') && f !== 'js/adhkar-i18n.js');
    assert.deepEqual(changed.sort(), ['js/i18n.js', 'js/nav.js'], 'only the changed files get a new stamp (i18n.js for the language files it asks for)');
    const page = readFileSync(path.join(a, 'index.html'), 'utf8');
    assert.ok(!page.includes(`?v=${scripts[0].v}"`), 'a file kept the app version');
    const isStamped = worker(readFileSync(path.join(a, 'sw.js'), 'utf8'));
    for (const s of scripts) assert.ok(page.includes(`"${s.file}?v=${x[s.file]}"`) && isStamped(`${s.file}?v=${x[s.file]}`), s.file);
    for (const f of ['js/lang/en.js', 'js/adhkar-i18n.js']) assert.equal(isStamped(`${f}?v=${x['js/i18n.js']}`), true, f);
    assert.equal(isStamped('js/nav.js?v=0000000000'), false);
    assert.equal(isStamped('js/nav.js'), false);
  } finally { rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true }); }
});

test('the page has no style block of its own: its styles are the files of css/, all in the offline copy and all stamped', () => {
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)\?v=([^"]+)">/g)].map((m) => ({ file: m[1], v: m[2] }));
  assert.equal([...html.matchAll(/<style\b/g)].length, 0, 'a <style> block is back in index.html: put the rules in css/');
  const css = sheets.filter((s) => s.file.startsWith('css/')).map((s) => s.file);
  assert.deepEqual(css, ['tokens', 'base', 'home', 'sections', 'readers', 'listen', 'settings'].map((n) => `css/${n}.css`), 'the order of the files is the order of the cascade');
  assert.equal(new Set(sheets.map((s) => s.v)).size, 1);
  assert.equal(sheets[0].v, scripts[0].v, 'styles and scripts carry one version');
  const list = files(readFileSync(path.join(root, 'sw.js'), 'utf8'));
  for (const s of sheets) assert.ok(list.includes(s.file) && existsSync(path.join(root, s.file)), `${s.file} is missing from FILES in sw.js or from the repository`);
  const dir = site();
  try { const x = stampSite(dir); for (const s of sheets) assert.match(x[s.file] || '', /^[0-9a-f]{10}$/, `${s.file} got no stamp`); } finally { rmSync(dir, { recursive: true, force: true }); }
});
