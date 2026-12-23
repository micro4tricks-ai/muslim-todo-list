"""Build books/curated.json: «المكتبة المختارة», the chosen library, laid over the books the app already has.

It adds no book and removes none. From Shamela's catalogue (database/master.db, read only) and the two lists of
what the app holds (tools/library_local.json: the website's books; books/shamela-titles.json: the shelves the
apps download) it writes:

  scholars : the scholars the library is built round, in the owner's order of priority (three ranks), each
             with his works by subject; the editions of one work are one entry, the best edition first
  six      : the six books, the Muwatta and the Musnad, each with its editions and its commentaries
  path     : «منهج طالب العلم», short texts first, by science and level (a proposal: docs/LIBRARY-REVIEW.md)
  subjects : the subjects, and which Shamela shelves each one holds
  outside  : the shelves that are not shari'ah sciences (they stay in «المكتبة الشاملة», out of the chosen one)

Best edition first, by rules anyone can check (no judgement of ours on a scholar or a book):
  1. the order Shamela itself gives the editions of a work, where it gives one (group_order);
  2. an edition already on the website (it was chosen for it);
  3. a whole book before an extract, a thesis part or an electronic-only text (book_type);
  4. page numbers that follow a printed edition (printed = 1), then one with a scan of the print;
  5. a choice written in tools/curated_overrides.json ("best": {work title: Shamela id}) beats all of the above.

Run:  python tools/build_curated.py         (SHAMELA = the folder of Shamela 4, default E:\\shamela4)
"""
import json
import os
import re
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHAMELA = os.environ.get('SHAMELA', r'E:\shamela4')

SUBJECTS = [  # key, Arabic, English, Shamela shelves
    ('aqeedah', 'العقيدة', 'Creed', [1, 2]),
    ('tafsir', 'التفسير وعلوم القرآن', 'Tafsir and Quran sciences', [3, 4, 5]),
    ('hadith', 'كتب الحديث', 'Hadith collections', [6]),
    ('shuruh', 'شروح الحديث', 'Hadith commentaries', [7]),
    ('mustalah', 'مصطلح الحديث والعلل والتخريج', 'Hadith sciences', [8, 9, 10]),
    ('fiqh', 'الفقه', 'Fiqh', [14, 15, 16, 17, 18, 19, 20, 21]),
    ('fatawa', 'الفتاوى', 'Fatwas', [22]),
    ('usul', 'أصول الفقه وقواعده', 'Principles of fiqh', [11, 12]),
    ('sira', 'السيرة والتاريخ والتراجم', 'Sira, history and biographies', [24, 25, 26]),
    ('raqaiq', 'الرقائق والآداب والأذكار', 'Character, manners and remembrance', [23]),
    ('lugha', 'اللغة العربية', 'Arabic language', [29, 30, 31]),
    ('jawami', 'الجوامع والفهارس', 'Collected works and indexes', [36, 37]),
]
OUTSIDE = [13, 27, 28, 32, 33, 34, 35, 38, 39, 40]  # logic, genealogy, travel, literature, prosody, poetry, rhetoric, medicine, general, other

# key, Arabic, English, Shamela author ids, rank
SCHOLARS = [
    ('ahmad', 'الإمام أحمد بن حنبل', 'Ahmad ibn Hanbal', [220], 1),
    ('ibn-taymiyyah', 'شيخ الإسلام ابن تيمية', 'Ibn Taymiyyah', [54], 1),
    ('an-nawawi', 'الإمام النووي', 'an-Nawawi', [44], 1),
    ('al-bukhari', 'الإمام البخاري', 'al-Bukhari', [215], 1),
    ('muslim', 'الإمام مسلم', 'Muslim', [242], 1),
    ('abu-dawud', 'أبو داود', 'Abu Dawud', [216], 1),
    ('at-tirmidhi', 'الترمذي', 'at-Tirmidhi', [217], 1),
    ('an-nasai', 'النسائي', "an-Nasa'i", [49], 1),
    ('ibn-majah', 'ابن ماجه', 'Ibn Majah', [218], 1),
    ('ibn-al-qayyim', 'ابن القيم', 'Ibn al-Qayyim', [14], 2),
    ('ibn-kathir', 'ابن كثير', 'Ibn Kathir', [3], 2),
    ('ibn-rajab', 'ابن رجب الحنبلي', 'Ibn Rajab', [184], 2),
    ('ibn-qudamah', 'ابن قدامة المقدسي', 'Ibn Qudamah', [474], 2),
    ('ibn-hajar', 'ابن حجر العسقلاني', 'Ibn Hajar al-Asqalani', [202], 2),
    ('adh-dhahabi', 'الذهبي', 'adh-Dhahabi', [362], 2),
    ('ibn-abd-al-wahhab', 'الشيخ محمد بن عبد الوهاب', 'Muhammad ibn Abd al-Wahhab', [152], 2),
    ('as-sadi', 'الشيخ عبد الرحمن السعدي', "as-Sa'di", [128], 3),
    ('al-albani', 'الشيخ الألباني', 'al-Albani', [414], 3),
    ('ibn-baz', 'الشيخ ابن باز', 'Ibn Baz', [67], 3),
    ('ibn-uthaymin', 'الشيخ ابن عثيمين', 'Ibn Uthaymin', [57], 3),
    ('al-fawzan', 'الشيخ صالح الفوزان', 'Salih al-Fawzan', [62], 3),
]

# The six books, the Muwatta and the Musnad: the hadith book of the app (js/library-meta.js), the whole
# editions and the commentaries, by Shamela id. An id the app does not hold is dropped (and reported).
SIX = [
    ('bukhari', 'صحيح البخاري', 'Sahih al-Bukhari', [1681, 1284, 1376, 735], [1673, 1224, 137, 5756, 21701, 21715, 21716, 10486]),
    ('muslim', 'صحيح مسلم', 'Sahih Muslim', [711, 1727], [1711, 122406, 132524]),
    ('abudawud', 'سنن أبي داود', 'Sunan Abi Dawud', [117359, 1726], [5760, 1442]),
    ('tirmidhi', 'جامع الترمذي', "Jami' at-Tirmidhi", [1363, 7895, 1435], [21662]),
    ('nasai', 'سنن النسائي', "Sunan an-Nasa'i", [1339, 829, 8361], [522, 360]),
    ('ibnmajah', 'سنن ابن ماجه', 'Sunan Ibn Majah', [98138, 1198, 1194], [791, 1158, 8544, 9810]),
    ('malik', 'موطأ مالك', 'Muwatta Malik', [1699], [1719, 236, 1722, 551, 5757]),
    ('ahmad', 'مسند أحمد', 'Musnad Ahmad', [25794, 98139], []),
]

# «منهج طالب العلم»: science, then levels, each a list of Shamela ids (the short text first).
PATH = [
    ('aqeedah', [
        ('الأول', [239, 11318, 30850]),            # ثلاثة الأصول والقواعد الأربع، كتاب التوحيد، كشف الشبهات
        ('الثاني', [18098, 30855]),                # الواسطية، لمعة الاعتقاد
        ('الثالث', [18381, 22666, 8352]),          # الحموية، التدمرية، شرح الطحاوية
    ]),
    ('hadith', [
        ('الأول', [12836]),                        # الأربعون النووية
        ('الثاني', [6075, 2348]),                  # عمدة الأحكام، رياض الصالحين
        ('الثالث', [17757]),                       # بلوغ المرام
    ]),
    ('mustalah', [
        ('الأول', [8567]),                         # البيقونية
        ('الثاني', [5940, 316]),                   # نخبة الفكر، نزهة النظر
        ('الثالث', [22870]),                       # مقدمة ابن الصلاح
    ]),
    ('tafsir', [
        ('الأول', [1969]),                         # التبيان في آداب حملة القرآن
        ('الثاني', [12081]),                       # مقدمة في أصول التفسير
    ]),
    ('fiqh', [
        ('الأول', [11315]),                        # عمدة الفقه
        ('الثاني', [11230, 11196]),                # زاد المستقنع، دليل الطالب
        ('الثالث', [1679]),                        # الروض المربع
    ]),
    ('usul', [
        ('الأول', [6297]),                         # الورقات
        ('الثالث', [12010]),                       # روضة الناظر
    ]),
    ('sira', [
        ('الأول', [31465]),                        # مختصر سيرة الرسول
        ('الثاني', [9241]),                        # الفصول في سيرة الرسول
    ]),
    ('lugha', [
        ('الأول', [11371]),                        # الآجرومية
        ('الثاني', [11376, 6970]),                 # قطر الندى وشرحه
        ('الثالث', [8522, 9904]),                  # ألفية ابن مالك وشرح ابن عقيل
    ]),
    ('raqaiq', [
        ('الأول', [12985]),                        # اقتضاء العلم العمل
        ('الثاني', [216, 98087]),                  # الوابل الصيب، مختصر منهاج القاصدين
        ('الثالث', [4268]),                        # جامع العلوم والحكم
    ]),
]

EDITION = re.compile(r'\s+-\s+(.+)$')
EDITION_BARE = re.compile(r'\s+((?:ت|ط|ن)\s+\S.*)$')
MARKS = re.compile('[\u064B-\u0652\u0670\u0640]')


def split_title(name):
    """«Title - ت Editor» -> (title, edition). The mark may come without the dash."""
    name = name.strip()
    m = EDITION.search(name)
    if m and re.match(r'(ت|ط|ن|تحقيق|طبعة|رواية|بأحكام|مع )', m.group(1)):
        return name[:m.start()].strip(), m.group(1).strip()
    m = EDITION_BARE.search(name)
    if m:
        return name[:m.start()].strip(), m.group(1).strip()
    return name, ''


def fold(s):
    s = MARKS.sub('', s)
    s = re.sub('[أإآٱ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    return re.sub(r'[^\w]+', ' ', s).strip()


def main():
    db = sqlite3.connect('file:' + os.path.join(SHAMELA, 'database', 'master.db').replace('\\', '/') + '?mode=ro&immutable=1', uri=True)
    titles = json.load(open(os.path.join(ROOT, 'books', 'shamela-titles.json'), encoding='utf-8'))
    local = json.load(open(os.path.join(ROOT, 'tools', 'library_local.json'), encoding='utf-8'))
    over_path = os.path.join(ROOT, 'tools', 'curated_overrides.json')
    over = json.load(open(over_path, encoding='utf-8')) if os.path.exists(over_path) else {}
    best = {fold(k): int(v) for k, v in over.get('best', {}).items()}
    shelf_of = {b[0]: int(k) for k, v in titles.items() for b in v}      # Shamela id -> the shelf (pack) that holds it
    slug_of = {b['id']: b['slug'] for b in local['books']}               # Shamela id -> the website's folder
    slug_of.update({b['id']: 'h:' + b['slug'] for b in local.get('hadith', []) if 'id' in b and 'slug' in b})
    have = set(shelf_of) | set(slug_of)
    subject_of = {c: k for k, _, _, cats in SUBJECTS for c in cats}
    rows = {r[0]: r for r in db.execute(
        'select b.book_id, b.book_name, b.book_category, b.book_type, b.printed, b.group_id, b.group_order, b.pdf_ondisk, b.main_author, a.author_name, a.death_number '
        'from book b join author a on a.author_id = b.main_author')}
    missing = []

    def entry(i):
        """One edition as the page needs it: [Shamela id, edition, shelf or 0, website folder or '']."""
        r = rows[i]
        return [i, split_title(r[1])[1], shelf_of.get(i, 0), slug_of.get(i, '')]

    def rank(i, title_key):
        r = rows[i]
        return (0 if best.get(title_key) == i else 1,
                r[6] if r[6] else 9999,                  # Shamela's own order
                0 if i in slug_of else 1,                # already on the website
                0 if r[3] == 1 else 1,                   # a whole book
                0 if r[4] == 1 else 1,                   # pages of a printed edition
                0 if r[7] else 1,                        # a scan of the print
                i)

    def works_of(ids):
        """The books among `ids` that the app holds, the editions of one work together, best first."""
        by = {}
        for i in ids:
            if i not in have or i not in rows:
                continue
            title = split_title(rows[i][1])[0]
            by.setdefault(fold(title), [title, []])[1].append(i)
        out = []
        for key, (title, eds) in by.items():
            eds.sort(key=lambda i: rank(i, key))
            r = rows[eds[0]]
            out.append({'t': split_title(r[1])[0], 's': subject_of.get(r[2], ''), 'e': [entry(i) for i in eds]})
        return out

    order = {k: n for n, (k, *_rest) in enumerate(SUBJECTS)}
    scholars = []
    for key, ar, en, ids, tier in SCHOLARS:
        own = [i for i, r in rows.items() if r[8] in ids]
        works = works_of(own)
        works.sort(key=lambda w: (order.get(w['s'], 99), fold(w['t'])))
        death = db.execute('select death_number from author where author_id = ?', (ids[0],)).fetchone()[0]
        scholars.append({'k': key, 'ar': ar, 'en': en, 'death': death if death < 9000 else 0, 'rank': tier,
                         'works': works, 'books': sum(len(w['e']) for w in works),
                         'later': len([i for i in own if i not in have])})

    def listed(ids, what):
        got = []
        for i in ids:
            if i in have and i in rows:
                got.append(i)
            else:
                missing.append(f'{what}: {i}')
        return got

    six = []
    for hid, ar, en, eds, shuruh in SIX:
        six.append({'k': hid, 'ar': ar, 'en': en,
                    'e': [entry(i) for i in listed(eds, ar)],
                    'c': [{'t': split_title(rows[i][1])[0], 'a': rows[i][9], 'd': rows[i][10], 'e': [entry(i)]} for i in listed(shuruh, ar)]})

    path = []
    for subj, levels in PATH:
        lv = []
        for name, ids in levels:
            books = [{'t': split_title(rows[i][1])[0], 'a': rows[i][9], 'd': rows[i][10], 'e': [entry(i)]} for i in listed(ids, 'path ' + subj)]
            if books:
                lv.append({'n': name, 'b': books})
        path.append({'s': subj, 'l': lv})

    doc = {'v': 1,
           'subjects': [{'k': k, 'ar': ar, 'en': en, 'shelves': cats} for k, ar, en, cats in SUBJECTS],
           'outside': OUTSIDE,
           'scholars': scholars, 'six': six, 'path': path}
    text = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(ROOT, 'books', 'curated.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text + '\n')
    print(f'books/curated.json: {len(text.encode("utf-8")) / 1024:.0f} KB')
    for s in scholars:
        web = sum(1 for w in s['works'] if any(e[3] for e in w['e']))
        print(f"  {s['en']:28} works {len(s['works']):3}  editions {s['books']:3}  on the website {web:2}  in Shamela but not in the app {s['later']}")
    if missing:
        print('not in the app, left out:', '; '.join(missing))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
