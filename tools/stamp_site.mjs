// Stamps the published copy of the site: each script and stylesheet is asked for with a fingerprint
// of its own contents (?v=1a2b3c4d5e) in place of the app's version, and sw.js gets the same list.
// A fingerprinted file never changes under its address, so the service worker can hand out its saved
// copy without asking the network, and a changed file is always fetched, with or without a release.
//
//   node tools/stamp_site.mjs _site
//
// Run by .github/workflows/pages.yml on the collected site, never on the repository itself: there the
// list in sw.js stays empty and every file is asked for from the network first.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const LINK = /(src|href)="((?:js|fonts|css)\/[^"?]+\.(?:js|css))\?v=[^"]*"/g;
const LAZY = { 'js/sync.js': 'js/vendor/supabase.js' }; // a script, and the file it fetches with its own ?v=
const byI18n = (dir) => [...readdirSync(path.join(dir, 'js/lang')).sort().map((l) => `js/lang/${l}`), 'js/adhkar-i18n.js'];
const short = (hash) => hash.digest('hex').slice(0, 10);

export function stampSite(dir) {
  const read = (f) => readFileSync(path.join(dir, f));
  const fingerprint = (f) => {
    const h = createHash('sha256').update(read(f));
    // js/i18n.js asks for the files of a language with its own ?v=, so its fingerprint covers those too.
    if (f === 'js/i18n.js') for (const l of byI18n(dir)) h.update(read(l));
    // js/sync.js asks for the sync library the same way, when someone signs in.
    if (f === 'js/sync.js') h.update(read(LAZY['js/sync.js']));
    return short(h);
  };
  const stamps = {};
  const html = read('index.html').toString('utf8').replace(LINK, (_, attr, f) => {
    stamps[f] = stamps[f] || fingerprint(f);
    return `${attr}="${f}?v=${stamps[f]}"`;
  });
  if (!stamps['js/i18n.js'] || Object.keys(stamps).length < 20) throw new Error('index.html: its scripts were not found');
  for (const l of byI18n(dir)) if (!stamps[l]) stamps[l] = stamps['js/i18n.js'];
  for (const [by, f] of Object.entries(LAZY)) if (stamps[by] && !stamps[f]) stamps[f] = stamps[by];
  const sw = read('sw.js').toString('utf8');
  // With each, the fingerprint of its contents alone, which sw.js checks before it keeps a file.
  const sums = Object.fromEntries(Object.entries(stamps).map(([f, v]) => [f, [v, short(createHash('sha256').update(read(f)))]]));
  const stamped = sw.replace('const STAMPS = {};', `const STAMPS = ${JSON.stringify(sums)};`)
    .replace("const BUILD = '';", `const BUILD = '-${short(createHash('sha256').update(html))}';`);
  if (!stamped.includes(stamps['js/i18n.js']) || stamped.includes("const BUILD = '';")) throw new Error('sw.js: STAMPS or BUILD was not found');
  writeFileSync(path.join(dir, 'index.html'), html);
  writeFileSync(path.join(dir, 'sw.js'), stamped);
  return stamps;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('usage: node tools/stamp_site.mjs <the collected site>');
  console.log(`Stamped ${Object.keys(stampSite(process.argv[2])).length} files in ${process.argv[2]}`);
}
