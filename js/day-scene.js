// ---------- The view from the mihrab: the picture at the head of «يومي» (js/day.js) ----------
// A pointed arch opens on a town at this hour: the sky takes the colours of the time between the
// prayers, the sun stands where it is between sunrise and sunset, and at night the moon shows its
// real phase. Drawn here as one SVG from a few shapes, with no pictures to load; it is drawn again
// only when the hour has moved it. Pure functions: a snapshot of the times in, text out.
(function (root) {
  'use strict';
  const W = 390, H = 452;
  // The arch: the app's own niche, wide enough to stand in.
  const ARCH = 'M22 470V214C22 128 108 74 195 22C282 74 368 128 368 214V470Z';
  // For each part of the day: the sky from its top to the horizon, the town's three depths, its lit windows.
  const SKIES = {
    night: { sky: ['#0A1230', '#16245A', '#34407F'], far: '#2A3568', mid: '#18224C', near: '#0B1230', lamp: 1, stars: 1 },
    fajr: { sky: ['#1A2A63', '#6C5C9C', '#E99C86', '#FBD9A9'], far: '#8A6E9B', mid: '#4B4477', near: '#1F2450', lamp: 1, stars: 0.5 },
    morning: { sky: ['#2A7C99', '#6FB6C0', '#F6E2B4'], far: '#9FC3B6', mid: '#4E8C86', near: '#1E5A55', lamp: 0, stars: 0 },
    noon: { sky: ['#1F6E9C', '#5AA9C4', '#D5E9DC'], far: '#93BDBB', mid: '#478A8C', near: '#1B5A5B', lamp: 0, stars: 0 },
    asr: { sky: ['#2F6F8F', '#C79A6B', '#F7CE86'], far: '#C99C74', mid: '#8A6252', near: '#43403F', lamp: 0, stars: 0 },
    dusk: { sky: ['#262558', '#A14A74', '#EE7C4D', '#FCC873'], far: '#A5546A', mid: '#5E3259', near: '#231C3F', lamp: 1, stars: 0.35 }
  };
  function part(s) {
    const t = s.today, h = s.nowH;
    if (h < t.fajr - 0.3 || h >= t.isha) return 'night';
    if (h < t.sunrise) return 'fajr';
    if (h < t.dhuhr - 1.2) return 'morning';
    if (h < t.asr) return 'noon';
    return h < t.maghrib - 0.15 ? 'asr' : 'dusk';
  }
  // Where the sun or the moon stands on its way over the town: it rises on the right (east) and sets on the left.
  function place(s) {
    const t = s.today, h = s.nowH, day = h >= t.sunrise && h < t.maghrib;
    const from = day ? t.sunrise : t.maghrib, to = day ? t.maghrib : t.sunrise + 24, at = day || h >= t.maghrib ? h : h + 24;
    const p = Math.min(1, Math.max(0, (at - from) / (to - from)));
    return { day, p, x: 195 + 167 * Math.cos(Math.PI * p), y: 330 - Math.sin(Math.PI * p) * 268 }; // close to the arch, clear of the words
  }
  // The lit part of the moon: frac 0 new, 0.5 full.
  function moon(x, y, r, frac) {
    const wax = frac <= 0.5, k = Math.cos(2 * Math.PI * frac), rx = Math.abs(k) * r; // the edge of the light is half an ellipse
    const out = wax ? 1 : 0, inner = (k > 0) === wax ? 0 : 1;
    return `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#dsGlow)" opacity=".5"/><circle cx="${x}" cy="${y}" r="${r}" fill="#F8EFD6" opacity=".13"/>`
      + `<path d="M${x} ${y - r}A${r} ${r} 0 0 ${out} ${x} ${y + r}A${rx.toFixed(1)} ${r} 0 0 ${inner} ${x} ${y - r}Z" fill="#FAF1D8"/>`;
  }
  // The town, far to near. A minaret: shaft, balcony, lantern and cone; a dome: drum and a pointed shell.
  const minaret = (x, b, h, w) => `M${x - w} ${b}V${b - h * 0.62}H${x - w * 1.6}V${b - h * 0.66}H${x - w * 0.72}V${b - h * 0.84}H${x - w * 1.1}V${b - h * 0.87}L${x} ${b - h}L${x + w * 1.1} ${b - h * 0.87}V${b - h * 0.84}H${x + w * 0.72}V${b - h * 0.66}H${x + w * 1.6}V${b - h * 0.62}H${x + w}V${b}Z`;
  const dome = (x, b, r) => `M${x - r} ${b}C${x - r * 1.16} ${b - r * 0.72} ${x - r * 0.5} ${b - r * 1.06} ${x} ${b - r * 1.42}C${x + r * 0.5} ${b - r * 1.06} ${x + r * 1.16} ${b - r * 0.72} ${x + r} ${b}Z`;
  const tip = (x, y, s) => `M${x - 0.9} ${y}V${y - 9 * s}H${x + 0.9}V${y}Z`;
  const FAR = `M0 372C40 352 76 360 112 350S190 330 236 346S330 338 390 352V470H0Z${dome(86, 356, 17)}${minaret(120, 358, 66, 3)}${dome(300, 350, 20)}${minaret(268, 352, 74, 3.2)}${minaret(333, 354, 58, 2.8)}`;
  const MID = `M0 470V398H34V388H70V400H96V384H128V396H262V386H292V400H322V390H352V402H390V470Z${dome(195, 388, 46)}${tip(195, 324, 1.6)}M146 388H244V404H146Z${dome(140, 398, 17)}${dome(250, 398, 17)}${minaret(112, 400, 150, 5.4)}${minaret(278, 400, 150, 5.4)}`;
  const NEAR = `M0 470V428H24V418H58V430H82V422H118V434H150V426H176V436H214V426H248V434H276V420H300V426H340V418H366V428H390V470Z${dome(41, 420, 14)}${dome(320, 428, 15)}`;
  const LAMPS = [[52, 396], [84, 408], [108, 392], [112, 318], [278, 318], [276, 396], [306, 408], [338, 398], [172, 396], [195, 396], [218, 396], [34, 436], [64, 440], [100, 432], [134, 442], [228, 436], [262, 442], [290, 432], [348, 436]];
  const STARS = [[70, 150, 1.2], [96, 108, 0.9], [128, 92, 1.3], [160, 62, 1], [196, 88, 0.8], [226, 64, 1.2], [252, 100, 0.9], [286, 112, 1.3], [312, 148, 1], [334, 190, 1.2], [52, 196, 1], [48, 252, 0.9], [342, 246, 0.9], [78, 224, 0.8], [306, 214, 0.8], [148, 122, 0.8], [238, 130, 0.7], [60, 300, 0.8], [330, 296, 1]];
  // The wall round the arch: an eight-pointed star and cross, cut lightly into it.
  const star = (x, y, r) => { let d = ''; for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, q = k % 2 ? r * 0.765 : r; d += `${k ? 'L' : 'M'}${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; } return `${d}Z`; };
  const LATTICE = (() => { let d = ''; for (let i = -1; i < 9; i++) for (let j = -1; j < 6; j++) { const x = i * 52 + 13, y = j * 52 + 10; d += star(x, y, 22) + `M${x + 22} ${y}H${x + 30}M${x} ${y + 22}V${y + 30}`; } return d; })();

  // The Mushaf as the face: a page of the colour of old paper, framed, with a medallion behind the surah's name.
  function leaf(sample) {
    return `<rect width="${W}" height="${H + 20}" fill="#FBF1D6"/><path d="M52 470V224C52 148 124 102 195 58C266 102 338 148 338 224V470" fill="none" stroke="#B98932" stroke-width="1.6"/><path d="M58 470V226C58 153 128 108 195 66C262 108 332 153 332 226V470" fill="none" stroke="#B98932" stroke-opacity=".5" stroke-width=".8"/>`
      + `<g fill="none" stroke="#B98932" stroke-opacity=".3"><path d="${star(195, 250, 118)}" stroke-width="1.5"/><path d="${star(195, 250, 100)}"/><circle cx="195" cy="250" r="72" stroke-width="1.5"/><path d="${star(195, 250, 68)}"/></g>`
      + `<path d="M0 470V420C60 396 120 396 195 420C270 396 330 396 390 420V470Z" fill="#14594B"/><path d="M0 414C60 390 120 390 195 414C270 390 330 390 390 414" fill="none" stroke="#C9963B" stroke-width="2"/>`
      + (sample ? [170, 206, 242, 278, 314].map((y, k) => `<rect x="${95 + (k % 2) * 12}" y="${y}" width="${200 - (k % 2) * 24}" height="13" rx="6.5" fill="#5B431A" opacity=".75"/>`).join('') : '');
  }
  const dial = () => `<circle cx="195" cy="222" r="104" fill="#14594B" stroke="url(#dsGold)" stroke-width="13"/>${Array.from({ length: 12 }, (_, k) => `<path d="M195 136V150" stroke="#F6DC9B" stroke-width="5" transform="rotate(${k * 30} 195 222)"/>`).join('')}<path d="M195 222L160 178M195 222L246 176" stroke="#F6DC9B" stroke-width="8" stroke-linecap="round"/>`;

  function draw(s, o) {
    const key = part(s), k = SKIES[key], at = place(s), what = (o && o.hero) || 'prayer', sample = o && o.sample;
    const id = (o && o.id) || 'ds';
    const stops = k.sky.map((c, i) => `<stop offset="${Math.round((i / (k.sky.length - 1)) * 100)}%" stop-color="${c}"/>`).join('');
    const body = at.day
      ? `<circle cx="${at.x.toFixed(1)}" cy="${at.y.toFixed(1)}" r="92" fill="url(#dsGlow)"/><circle cx="${at.x.toFixed(1)}" cy="${at.y.toFixed(1)}" r="17" fill="#FFF3CF"/>`
      : moon(+at.x.toFixed(1), +at.y.toFixed(1), 15, s.moon ? s.moon.frac : 0.12);
    const page = what === 'quran', inside = page ? leaf(sample) : `<rect width="${W}" height="${H + 20}" fill="url(#dsSky)"/>`
      + (k.stars ? `<g fill="#FFF6DC" opacity="${k.stars}">${STARS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` : '')
      + (what === 'clock' ? '' : body)
      + `<path d="${FAR}" fill="${k.far}"/><path d="${MID}" fill="${k.mid}"/><path d="${NEAR}" fill="${k.near}"/>`
      + (k.lamp ? `<g fill="#FFD27A">${LAMPS.map(([x, y]) => `<path d="M${x - 1.7} ${y + 5}V${y}a1.7 1.9 0 0 1 3.4 0V${y + 5}Z"/>`).join('')}</g>` : '')
      + (sample && what === 'clock' ? dial() : sample ? '<rect x="135" y="150" width="120" height="13" rx="6.5" fill="#FFF9E9" opacity=".9"/><rect x="95" y="178" width="200" height="36" rx="18" fill="#FFF9E9"/>' : '');
    const out = `<svg class="ds" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>`
      + `<linearGradient id="dsSky" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`
      + `<radialGradient id="dsGlow"><stop offset="0" stop-color="#FFE9B0" stop-opacity=".85"/><stop offset=".35" stop-color="#FFD98C" stop-opacity=".32"/><stop offset="1" stop-color="#FFD98C" stop-opacity="0"/></radialGradient>`
      + `<linearGradient id="dsGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6DC9B"/><stop offset=".45" stop-color="#C9963B"/><stop offset=".7" stop-color="#F2D08A"/><stop offset="1" stop-color="#A97722"/></linearGradient>`
      + `<linearGradient id="dsWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F4A3E"/><stop offset="1" stop-color="#0B352D"/></linearGradient>`
      + `<clipPath id="dsArch"><path d="${ARCH}"/></clipPath></defs>`
      + (o && o.bare ? '' : `<rect width="${W}" height="${H + 20}" fill="url(#dsWall)"/><path d="${LATTICE}" fill="none" stroke="#E7C479" stroke-opacity=".2" stroke-width="1"/>`)
      + `<g clip-path="url(#dsArch)">${inside}`
      + `</g><path d="${ARCH}" fill="none" stroke="#072720" stroke-opacity=".55" stroke-width="11"/><path d="${ARCH}" fill="none" stroke="url(#dsGold)" stroke-width="3.2"/>`
      + `<path d="M33 470V217C33 137 113 85 195 35C277 85 357 137 357 217V470" fill="none" stroke="#F6DC9B" stroke-opacity=".38" stroke-width="1"/></svg>`;
    return id === 'ds' ? out : out.replace(/(id="|url\(#)ds/g, `$1${id}`);
  }
  // The colour the page's head ends with, for what meets it.
  const ground = (s) => SKIES[part(s)].near;

  // A small niche with the sky of one time of the day.
  let seq = 0;
  function niche(sky) {
    const k = SKIES[sky], id = `dn${++seq}`;
    return `<svg viewBox="0 0 56 70" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${k.sky.map((c, i) => `<stop offset="${(i / (k.sky.length - 1)) * 100}%" stop-color="${c}"/>`).join('')}</linearGradient></defs>`
      + `<path class="dn-in" d="M4 68V32C4 19 16 11 28 3C40 11 52 19 52 32V68Z" fill="url(#${id})"/><path d="M4 68V60C10 57 13 59 17 58V52H19V58C20 55 24 51 28 49C32 51 36 55 37 58V52H39V58C43 59 46 57 52 60V68Z" fill="${k.near}"/>`
      + '<path class="dn-line" d="M4 68V32C4 19 16 11 28 3C40 11 52 19 52 32V68Z"/></svg>';
  }
  // Tonight's moon alone, for the calendar.
  const moonOnly = (frac) => `<svg viewBox="0 0 92 92" aria-hidden="true"><defs><radialGradient id="cmGlow"><stop offset="0" stop-color="#FFE9B0" stop-opacity=".7"/><stop offset="1" stop-color="#FFD98C" stop-opacity="0"/></radialGradient></defs>${moon(46, 46, 24, frac).replace('url(#dsGlow)', 'url(#cmGlow)').replace(/r="62[\d.]*"/, 'r="45"')}</svg>`;

  root.noonDayScene = { draw, part, place, ground, SKIES, star, niche, moon: moonOnly };
})(typeof window !== 'undefined' ? window : globalThis);
