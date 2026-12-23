// Copies the website files from the repository root into app/www for the Android build.
import { cpSync, rmSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const app = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const root = path.dirname(app);
const www = path.join(app, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const item of ['index.html', 'install.html', 'manifest.webmanifest', 'icons', 'fonts', 'css', 'js', 'en', 'quran', 'mushafs']) {
  // mushafs/ = the translated Mushafs' list and covers only; their pages are hosted apart (js/flipbook.js).
  if (item === 'mushafs' && !existsSync(path.join(root, item))) continue;
  cpSync(path.join(root, item), path.join(www, item), { recursive: true });
}
// The focus sounds (about 50 MB) stay out of the app: js/sounds.js fetches each from the website
// the first time and keeps it on the phone. The adhan recordings go to res/raw below.
// The adhan recordings are also notification sounds, which Android reads from res/raw.
const raw = path.join(app, 'android', 'app', 'src', 'main', 'res', 'raw');
mkdirSync(raw, { recursive: true });
for (const f of readdirSync(path.join(root, 'sounds', 'adhan')).filter((f) => /\.(mp3|wav)$/.test(f))) {
  cpSync(path.join(root, 'sounds', 'adhan', f), path.join(raw, f));
}
// The website allows no inline script; the app must, for the bridge Capacitor writes into the page.
import { readFileSync, writeFileSync } from 'node:fs';
const page = path.join(www, 'index.html');
const html = readFileSync(page, 'utf8');
const withBridge = html.replace("script-src 'self';", "script-src 'self' 'unsafe-inline';");
if (withBridge === html) throw new Error('index.html: the content security policy was not found');
writeFileSync(page, withBridge);
console.log('Copied the site into', www, 'and the adhan sounds into', raw);
