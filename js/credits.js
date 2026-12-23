// ---------- Sources and licences: the list behind Settings › About › «المصادر والتراخيص» ----------
// Loaded by js/settings.js the first time that page opens. Each row: n = name, c = the credit line,
// work = a recording's own title and author, note = a notice kept word for word, lic = [licence name, where its text is], links = [label, address].
// A row without `lic` is a source whose terms we could not find: it is named and linked, nothing more.
// The same list in prose: README.md («Sources and credits»); the adhans one by one: sounds/adhan/CREDITS.md.
(() => {
  'use strict';
  const T = window.noonI18n.t;
  const CC_BY3 = ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'];
  const CC_BYSA4 = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'];
  const CC0 = ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'];
  const OFL = ['SIL OFL 1.1', 'https://openfontlicense.org/open-font-license-official-text/'];
  const MIT = ['MIT', 'https://opensource.org/license/mit'];
  const APACHE = ['Apache-2.0', 'https://www.apache.org/licenses/LICENSE-2.0'];
  const DUAL = ['MIT / Apache-2.0', 'https://www.apache.org/licenses/LICENSE-2.0'];
  const CHANGED = T('قُصّت أطرافه الصامتة ووُحِّد مستواه وأُعيد ترميزه.');
  const SAME = T('والنسخة المعدّلة بالرخصة نفسها.');
  const commons = (file) => ['commons.wikimedia.org', `https://commons.wikimedia.org/wiki/File:${file}`];
  const font = (n, c, repo) => ({ n, c, ltr: true, lic: OFL, links: repo ? [['github.com', `https://github.com/${repo}`]] : [] });

  window.noonCredits = {
    intro: T('هذا التطبيق مجاني، ويعتمد على مصادر وأعمال مفتوحة نذكرها هنا شكراً لأصحابها ووفاءً بتراخيصها.'),
    groups: [
      { name: T('القرآن والتفسير'), rows: [
        { n: 'Tanzil', c: T('نص المصحف من مشروع تنزيل، برخصة المشاع الإبداعي (نسب المصنَّف 3.0)، دون أي تعديل.'),
          note: 'Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project. License: Creative Commons Attribution 3.0.',
          lic: ['CC BY 3.0', 'https://tanzil.net/docs/text_license'], links: [['tanzil.net', 'https://tanzil.net'], ['tanzil.net/updates', 'https://tanzil.net/updates/']] },
        { n: T('ترجمات المعاني'), c: T('ترجمات المعاني من مشروع تنزيل، لكل ترجمة حقوق مترجمها: صحيح إنترناشيونال، جالندهري، وزارة الشؤون الدينية الإندونيسية، حميد الله، ديانت، بسميه، محيي الدين خان، كورتيس، أبو رضا، كولييف، ما جيان، محمد صادق.'),
          lic: [T('للاستخدام غير التجاري'), 'https://tanzil.net/trans/'], links: [['tanzil.net/trans', 'https://tanzil.net/trans/']] },
        { n: T('الترجمات المسموعة'), c: T('الترجمات المسموعة بأصوات قرّائها (إبراهيم وُوك، شمشاد علي خان، يوسف لوكلير، إلمير كولييف وغيرهم)، عبر شبكة Islamic Network.'),
          links: [['alquran.cloud', 'https://alquran.cloud/terms-and-conditions']] },
        { n: T('التلاوات'), c: T('التلاوات آيةً آية من شبكة Islamic Network (alquran.cloud) وموقع EveryAyah، لكل تلاوة حقوق قارئها.'),
          links: [['alquran.cloud', 'https://alquran.cloud/credits'], ['everyayah.com', 'https://everyayah.com']] },
        { n: T('المصحف المعلّم'), c: T('المصحف المعلّم للحصري من موقع EveryAyah.'), links: [['everyayah.com', 'https://everyayah.com']] },
        { n: 'Quran.com · Quran Foundation', c: T('معاني الكلمات ونطقها من Quran.com (مؤسسة Quran Foundation).'),
          links: [['quran.com', 'https://quran.com'], ['quran.foundation', 'https://api-docs.quran.foundation/legal/developer-terms']] },
        { n: 'alquran.cloud', c: T('التفسير الميسّر (مجمع الملك فهد لطباعة المصحف الشريف)، وتفسيرا القرطبي والجلالين، عبر alquran.cloud.'),
          links: [['alquran.cloud', 'https://alquran.cloud/credits']] },
        { n: 'spa5k/tafsir_api', c: T('تفاسير السعدي وابن كثير والطبري والبغوي والوسيط والمختصر وترجماتها من مشروع tafsir_api المفتوح (المأخوذ من Quran.com وQUL).'),
          links: [['github.com', 'https://github.com/spa5k/tafsir_api']] },
        { n: T('ألوان التجويد'), c: T('ألوان التجويد من نسخة التجويد في alquran.cloud.'), links: [['alquran.cloud', 'https://alquran.cloud']] },
        { n: T('مجمع الملك فهد لطباعة المصحف الشريف'), c: T('صور المصاحف وترجمات المعاني من إصدارات مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة.'),
          links: [['qurancomplex.gov.sa', 'https://qurancomplex.gov.sa']] }
      ] },
      { name: T('الحديث والكتب'), rows: [
        { n: 'fawazahmed0/hadith-api', c: T('نصوص الحديث وأحكامه من مشروع hadith-api المفتوح.'),
          lic: ['Unlicense', 'https://unlicense.org'], links: [['github.com', 'https://github.com/fawazahmed0/hadith-api']] },
        { n: 'AhmedBaset/hadith-json', c: T('كتب الأربعينات ورياض الصالحين وغيرها من مشروع hadith-json (عن موقع sunnah.com).'),
          links: [['github.com', 'https://github.com/AhmedBaset/hadith-json']] },
        { n: 'sunnah.com', c: T('الترجمة الإنجليزية للأحاديث كما في موقع sunnah.com، وحقوقها لمترجميها.'), links: [['sunnah.com', 'https://sunnah.com']] },
        { n: T('حصن المسلم'), c: T('الأذكار من كتاب «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني، عن موقع hisnmuslim.com، مع تسجيلاته الصوتية.'),
          links: [['hisnmuslim.com', 'https://www.hisnmuslim.com']] },
        { n: 'HadeethEnc', c: T('ترجمات أحاديث الأذكار إلى الأردية والإندونيسية والتركية والإسبانية من موسوعة الأحاديث النبوية المترجمة (HadeethEnc).'),
          links: [['hadeethenc.com', 'https://hadeethenc.com']] },
        { n: T('المكتبة الشاملة'), c: T('نصوص الكتب من المكتبة الشاملة: كتب المتقدّمين، وكتب علماء معاصرين منهم السعدي والألباني وابن باز وابن عثيمين والفوزان. بنص المؤلف وحده دون حواشي المحققين ومقدماتهم، ولكل طبعة اسمها تحت عنوان الكتاب.'),
          links: [['shamela.ws', 'https://shamela.ws']] },
        { n: 'AlAdhan', c: T('الأسماء الحسنى ومعانيها الإنجليزية من AlAdhan.'), links: [['aladhan.com', 'https://aladhan.com']] }
      ] },
      { name: T('الصوت والبث'), rows: [
        { n: 'MP3Quran.net', c: T('الإذاعات والتلاوات والتفسير الصوتي وأسماء السور باللغات من موقع MP3Quran.net (موقع الإذاعات الإسلامية).'),
          links: [['mp3quran.net', 'https://www.mp3quran.net']] },
        { n: T('إذاعات القرآن الكريم الوطنية'), c: T('إذاعات القرآن الكريم الوطنية تُبث من خوادم أصحابها: القاهرة، أبوظبي، الشارقة، قطر، البحرين، عُمان، الأردن، لبنان، ليبيا (المنير)، تونس (الزيتونة)، الجزائر، تركيا (ديانت)، باكستان (صوت القرآن).') },
        { n: T('هيئة الإذاعة والتلفزيون السعودية'), c: T('قناتا القرآن الكريم والسنة النبوية من هيئة الإذاعة والتلفزيون السعودية، عبر منصة «الأولى» وقناتيهما الرسميتين على يوتيوب.'),
          links: [['aloula.sba.sa', 'https://aloula.sba.sa']] },
        { n: T('قنوات مرئية أخرى'), c: T('قناة القرآن الكريم من تلفزيون قطر، والبث المرئي لإذاعتي القرآن الكريم السعودية والشارقة.') },
        { n: T('أذان من المسجد النبوي'), work: '“Call to prayer from the Prophet’s Mosque” — ejaz215 (Freesound)', c: CHANGED,
          lic: CC_BY3, links: [commons('33937_ejaz215_call-to-prayer-from-the-prophet-s-mo.ogg')] },
        { n: T('أذان الفجر من مسجد مالمو'), work: '“Eid al-Fitr Fajr azan at Malmö Mosque” — Islamic Center Malmö', c: CHANGED,
          lic: CC_BY3, links: [commons('Eid_al-Fitr_Fajr_azan_at_Malm%C3%B6_Mosque_-_19_August_2012.webm')] },
        { n: T('أذان بصوت عاقب عزيز'), work: '“The Adhan – Muslim Call to Prayer – Aaqib Azeez” — Atcovi', c: `${CHANGED} ${SAME}`,
          lic: CC_BYSA4, links: [commons('The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3')] },
        { n: T('أذان من مسجد في قازاخستان'), work: '“Adhan in Shalqar mosque” — Esetok', c: `${CHANGED} ${SAME}`,
          lic: CC_BYSA4, links: [commons('Adhan_in_Shalqar_mosque.webm')] },
        { n: T('تسجيلات أذان في الملك العام'), c: T('وتسجيلات أخرى في الملك العام (CC0) من Wikimedia Commons وFreesound وأرشيف الإنترنت.'),
          lic: CC0, links: [['CREDITS.md', 'https://github.com/micro4tricks-ai/mihrab/blob/main/sounds/adhan/CREDITS.md']] },
        { n: T('موسوعة الأذان'), c: T('أذانات كبار القرّاء المصريين من مجموعة «موسوعة الأذان» على أرشيف الإنترنت.'),
          links: [['archive.org', 'https://archive.org/details/90---azan---90---azan--many----sound----mp3---alazan']] },
        { n: 'Moodist', c: T('أصوات التركيز من مشروع Moodist المفتوح المصدر، برخصة CC0 ورخصة محتوى Pixabay.'),
          lic: ['CC0 · Pixabay Content License', 'https://pixabay.com/service/license-summary/'], links: [['github.com', 'https://github.com/remvze/moodist']] },
        { n: 'Kenney · RPG Audio', c: T('صوت تقليب الصفحات من حزمة RPG Audio لـ Kenney (CC0).'), lic: CC0, links: [['kenney.nl', 'https://kenney.nl/assets/rpg-audio']] }
      ] },
      { name: T('الخطوط'), note: T('كل الخطوط من Google Fonts، برخصة SIL للخطوط المفتوحة 1.1.'), rows: [
        font('IBM Plex Sans Arabic', 'Copyright 2019 IBM Corp.'),
        font('Amiri · Amiri Quran', 'Copyright 2010-2022 The Amiri Project Authors', 'aliftype/amiri'),
        font('Cairo', 'Copyright 2009 The Cairo Project Authors', 'Gue3bara/Cairo'),
        font('Tajawal', '(c) 2017 by Boutros International'),
        font('Almarai', 'Copyright (c) 2019 by Almarai'),
        font('Noto Kufi Arabic', 'Copyright 2019-2022 Google LLC'),
        font('Noto Naskh Arabic', 'Copyright 2022 The Noto Project Authors', 'notofonts/arabic'),
        font('Readex Pro', 'Copyright 2019 The Readex Pro Project Authors', 'ThomasJockin/readexpro'),
        font('El Messiri', 'Copyright 2015 The El Messiri Project Authors', 'Gue3bara/El-Messiri'),
        font('Inter', 'Copyright 2016 The Inter Project Authors', 'rsms/inter'),
        font('Roboto', 'Copyright 2011 The Roboto Project Authors', 'googlefonts/roboto-classic'),
        font('Nunito', 'Copyright 2014 The Nunito Project Authors', 'googlefonts/nunito'),
        font('Lato', 'Copyright (c) 2010-2011 by tyPoland Lukasz Dziedzic with Reserved Font Name "Lato"'),
        font('Poppins', 'Copyright 2020 The Poppins Project Authors', 'itfoundry/Poppins')
      ] },
      { name: T('المكتبات البرمجية'), rows: [
        { n: 'hls.js', c: T('تشغيل البث المباشر.'), lic: APACHE, links: [['github.com', 'https://github.com/video-dev/hls.js']] },
        { n: 'Supabase JS', c: T('المزامنة بين الأجهزة.'), lic: MIT, links: [['github.com', 'https://github.com/supabase/supabase-js']] },
        { n: 'StPageFlip', c: T('تقليب صفحات المصاحف المصوّرة.'), lic: MIT, links: [['github.com', 'https://github.com/Nodlik/StPageFlip']] },
        { n: 'Capacitor', c: T('تطبيق أندرويد.'), lic: MIT, links: [['capacitorjs.com', 'https://capacitorjs.com']] },
        { n: 'AndroidX · Media3', c: T('تطبيق أندرويد ومشغّل الصوت فيه.'), lic: APACHE, links: [['developer.android.com', 'https://developer.android.com/jetpack/androidx']] },
        { n: 'Tauri', c: T('تطبيق الكمبيوتر.'), lic: DUAL, links: [['tauri.app', 'https://tauri.app']] },
        { n: 'reqwest · zip · serde_json · sha2 · webview2-com · windows', c: T('مكتبات Rust في تطبيق الكمبيوتر.'), lic: DUAL, links: [['crates.io', 'https://crates.io']] },
        { n: 'uBlock Origin Lite', c: T('في نسخة ويندوز فقط؛ يُوزَّع دون تعديل، وكوده المصدري على GitHub.'),
          lic: ['GPL-3.0', 'https://www.gnu.org/licenses/gpl-3.0.html'], links: [['github.com', 'https://github.com/uBlockOrigin/uBOL-home']] }
      ] },
      { name: T('البيانات والخرائط'), rows: [
        { n: 'OpenStreetMap', c: T('بيانات المساجد © مساهمو OpenStreetMap، برخصة قاعدة البيانات المفتوحة (ODbL).'),
          lic: ['ODbL 1.0', 'https://opendatacommons.org/licenses/odbl/1-0/'], links: [['openstreetmap.org/copyright', 'https://www.openstreetmap.org/copyright']] },
        { n: 'WMM-2025', c: T('الميل المغناطيسي للبوصلة من النموذج المغناطيسي العالمي WMM-2025 (NOAA وهيئة المسح الجيولوجي البريطانية).'),
          lic: [T('ملك عام')], links: [['ncei.noaa.gov', 'https://www.ncei.noaa.gov/products/world-magnetic-model']] },
        { n: 'PrayTimes.org', c: T('حساب المواقيت على خوارزمية PrayTimes.org.'), links: [['praytimes.org', 'https://praytimes.org']] }
      ] }
    ]
  };
})();
