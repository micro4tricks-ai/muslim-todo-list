// The app is called «مِحراب» / Mihrab. Its old name must not come back in anything a person reads.
//   node --test tools/test_brand.mjs
// What keeps the old name on purpose: the desktop app's productName (the Windows installer names its
// folder and its uninstall entry after it, so a new one would install a second copy beside the first),
// its download files, and the lines that say what the app was called before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OLD = /مهام المسلم|Muslim Activity|Muslim To-?Do List\b/;
const ALLOWED = [
  [/^desktop\/src-tauri\/tauri\.conf\.json$/, /"productName"/],
  [/^install\.html$/, /from the Start menu/], // the Start menu shows the productName
  [/^(README\.md|privacy\.html)$/, /formerly|سابقاً|كان اسمه/i],
  [/^supabase\/schema\.sql$/, /^-- /]
];

test('the old name is gone from what people read', () => {
  const files = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((f) => /\.(html|js|json|webmanifest|xml|java|rs|toml|md|txt|svg|yml|ps1|bat|sql)$/.test(f) && !/^docs\/(superpowers|perf)\/|package-lock|^tools\//.test(f));
  assert.ok(files.length > 100);
  const found = [];
  for (const f of files) {
    readFileSync(path.join(root, f), 'utf8').split(/\r?\n/).forEach((l, i) => {
      if (OLD.test(l) && !ALLOWED.some(([file, line]) => file.test(f) && line.test(l))) found.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(found, []);
});

test('what keeps the app the same app has not changed', () => {
  const tauri = JSON.parse(readFileSync(path.join(root, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
  const cap = JSON.parse(readFileSync(path.join(root, 'app/capacitor.config.json'), 'utf8'));
  assert.equal(tauri.productName, 'Muslim Activity');
  assert.equal(tauri.identifier, 'io.github.micro4tricks.muslimtodo');
  assert.equal(cap.appId, 'io.github.micro4tricks.muslimtodo');
});

test('the page title has a translation in every language', () => {
  const title = readFileSync(path.join(root, 'index.html'), 'utf8').match(/<title>(.+?)<\/title>/)[1];
  for (const l of ['en', 'es', 'id', 'tr', 'ur']) assert.ok(readFileSync(path.join(root, `js/lang/${l}.js`), 'utf8').includes(`'${title}':`), l);
});
