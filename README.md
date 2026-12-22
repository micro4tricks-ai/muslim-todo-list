<div align="center">

<img src="docs/logo.svg" width="96" height="96" alt="Mihrab logo">

# Mihrab · مِحراب

**Plan your day around the prayers: the Quran, hadith, Quran radio and live TV from Makkah and Madinah, adhkar, tasks and focus. In six languages, on phones, Windows, Mac and Linux.**

**نظّم يومك حول الصلاة: المصحف، والحديث، وإذاعات القرآن، والبث المباشر من الحرمين، والأذكار، والمهام والتركيز. بست لغات، على الهاتف وويندوز والماك ولينكس.**

[![Open the app](https://img.shields.io/badge/Open%20the%20app-→-14594B?style=for-the-badge)](https://micro4tricks-ai.github.io/mihrab/)
&nbsp;
[![Android APK](https://img.shields.io/github/v/release/micro4tricks-ai/mihrab?style=for-the-badge&logo=android&logoColor=white&label=Android%20APK&color=3DDC84)](https://micro4tricks-ai.github.io/mihrab/Mihrab-Android.apk)
&nbsp;
[![Windows, Mac, Linux](https://img.shields.io/badge/Windows%20·%20Mac%20·%20Linux-download-A8772A?style=for-the-badge)](https://micro4tricks-ai.github.io/mihrab/install.html)
&nbsp;
![Free, no ads](https://img.shields.io/badge/Free-no%20ads-2E8B6E?style=for-the-badge)

![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
[![Android build](https://img.shields.io/github/actions/workflow/status/micro4tricks-ai/mihrab/android.yml?style=flat-square&label=Android%20build%20%2B%20emulator%20test)](https://github.com/micro4tricks-ai/mihrab/actions/workflows/android.yml)
[![Sources check](https://img.shields.io/github/actions/workflow/status/micro4tricks-ai/mihrab/sources.yml?style=flat-square&label=daily%20sources%20check)](https://github.com/micro4tricks-ai/mihrab/actions/workflows/sources.yml)
![Last commit](https://img.shields.io/github/last-commit/micro4tricks-ai/mihrab?style=flat-square)
[![Downloads](https://img.shields.io/github/downloads/micro4tricks-ai/mihrab/total?style=flat-square&label=downloads)](https://github.com/micro4tricks-ai/mihrab/releases)

<a href="https://micro4tricks-ai.github.io/mihrab/"><img src="docs/screenshot.png" alt="Mihrab on a computer: three arches with the clock, the next prayer and the Mushaf, then the five prayers, the tasks, today's reading and the focus timer" width="860"></a>

[**Open the app**](https://micro4tricks-ai.github.io/mihrab/) · [English version](https://micro4tricks-ai.github.io/mihrab/en/) · [**Download for Android**](https://micro4tricks-ai.github.io/mihrab/Mihrab-Android.apk) · [Windows, Mac, Linux](https://micro4tricks-ai.github.io/mihrab/install.html) · [Report a problem](https://github.com/micro4tricks-ai/mihrab/issues/new/choose) · [**بالعربي**](#بالعربي)

<br>

<table>
  <tr>
    <td align="center"><img src="docs/screens/home.png" width="190" alt="Home on a phone: the next prayer in the arch, the five prayers and today's reading"><br><sub>My day · يومي</sub></td>
    <td align="center"><img src="docs/screens/quran.png" width="190" alt="The Mushaf filling the screen"><br><sub>The Mushaf · المصحف</sub></td>
    <td align="center"><img src="docs/screens/listen.png" width="190" alt="Quran radio from Saudi Arabia and Cairo, and more stations"><br><sub>Listen · استماع</sub></td>
    <td align="center"><img src="docs/screens/library.png" width="190" alt="The library: eleven shelves"><br><sub>Library · المكتبة</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screens/adhkar.png" width="190" alt="Adhkar and duas"><br><sub>Adhkar · الأذكار</sub></td>
    <td align="center"><img src="docs/screens/calendar.png" width="190" alt="The Hijri calendar under tonight's moon"><br><sub>Calendar · التقويم</sub></td>
    <td align="center"><img src="docs/screens/qibla.png" width="190" alt="The qibla compass in its arch"><br><sub>Qibla · القبلة</sub></td>
    <td align="center"><img src="docs/screens/settings.png" width="190" alt="The Settings screen"><br><sub>Settings · الإعدادات</sub></td>
  </tr>
</table>

<img src="docs/screenshot-en.png" alt="The English interface on a computer" width="860">

<sub>The English interface · الواجهة الإنجليزية</sub>

</div>

---

## Contents

- [About](#about)
- [What's new](#whats-new)
- [Features](#features)
- [Install](#install)
- [Tech stack](#tech-stack)
- [Run locally](#run-locally)
- [Sync between devices (Supabase)](#sync-between-devices-supabase)
- [Releases and quality checks](#releases-and-quality-checks)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Privacy](#privacy)
- [Sources and credits](#sources-and-credits)
- [License](#license)
- [بالعربي](#بالعربي)

## About

A calm daily companion built around the five prayers, made as an ongoing charity (*sadaqa jariya*): **free, with no ads and no tracking**. Its home is a view from a mihrab, with the sky of the hour; you choose what stands in front: the next prayer, the clock or the Mushaf. Around it: the full Mushaf with nine tafsirs, a library of 171 books (the six hadith books among them), Quran radio and live TV from the Two Holy Mosques, adhkar, a Hijri calendar with Sunnah fasting reminders, and a day of tasks, habits and focus sessions.

It runs in any browser, installs as an app on phones, tablets and computers, works offline after the first visit, and can sync between your devices. It opens in your device's language: Arabic, English, Spanish, Indonesian, Turkish or Urdu.

## What's new

| | |
|---|---|
| 🐧 **Linux (December 2026)** | The computer program now comes for Linux too, beside Windows and macOS. |
| 🕌 **A new look (2.23 and 2.24)** | Drawn around the mihrab, on phones and on computers: arches, the sky of the hour with its sun and moon, books with covers, a calendar under tonight's moon. You choose what comes first on the home and the order of the rest. |
| ⚡ **Faster** | The site's first opening went from 16.9 to 4.9 seconds in our tests, and the Quran section from 2.6 to 0.7. |
| 🎯 **Focus sessions (2.22)** | Start on a task with one press; on Android the running session shows in the notifications and its sounds go on with the screen off. |
| 💻 **A computer program** | In the tray beside the clock: the adhan and reminders come with its window closed, and thousands of books of al-Maktaba al-Shamela download to read offline. On Windows it can block ads while you watch. |
| 📖 **48 Mushafs that turn like paper (2.11 to 2.20)** | Scanned and translated Mushafs in many languages as flip-books, with bookmarks and notes that sync. |
| 🎓 **The teaching Mushaf (2.18)** | On a wide screen the tafsir stands beside each page, and the verse being recited is lit. |
| 🔎 **Search (2.15, 2.16)** | The whole Quran, in any word order and form; the library by title or author. |
| 📺 **Android TV (2.19)** | On the TV's home screen, driven by the remote. |
| 🌍 **Six languages (2.9)** | Arabic, English, Spanish, Indonesian, Turkish and Urdu. |

<details>
<summary><b>Earlier: 2.0 to 2.8</b></summary>

| | |
|---|---|
| ⏰ **Reminders on anything** | "Remind me" on any task, review card or stray thought, or a reminder of its own: in half an hour, tonight, tomorrow morning, after the next prayer or any time, once, daily or weekly. In the Android app it rings with the app closed, with "Done" and "In 10 minutes" buttons; on the website, while the site is open. (2.2) |
| 🏠 **My day and a bottom bar** | On phones the app opens on "My day": the next prayer, today's wird, the morning or evening adhkar and the memorisation review, each one tap away. A bottom bar (Home, Mushaf, Listen, Adhkar, More) replaces the long scroll. New users get a few welcome steps: language, place, adhan, font. |
| 🧠 **Memorisation reviews** | Add the surahs and passages you know by heart; each comes back for review on a growing schedule (1, 2, 4, 7, 15, 30, 60 days) — "well", "shaky" or "forgot" decides the next one. |
| 👥 **Group khatma** | Start a khatma, share its link, and family or friends each take a juz' until the 30 are done. Behind row-level security: only members see it. |
| ⏰ **The adhan on time on every phone** | A reliability card checks battery saving, notifications, exact alarms and the auto-start screens of Xiaomi, Oppo, Vivo, Huawei and others, and opens the right page for each. Shift any prayer by a few minutes to match your mosque. |
| ⬇️ **Listen offline** | Download surahs from any reciter and play them without the internet, with lock-screen controls. |
| 📲 **Widgets, shortcuts, Android Auto** | Home-screen widgets for the verse of the day and the tasbih (beside the prayer one), long-press shortcuts, and the radios and your downloads in the car through Android Auto. |
| 🔄 **Updates inside the app** | The app checks for a new version, downloads it and hands it to Android to install — only if it is signed with the same key. |
| 🪶 **A much smaller app** | 67 MB → 15 MB: the focus sounds now come from the site on first use and are kept on the phone. |
| 🛠️ **2.8: Tools, radios, adhans** | A Tools tab (zakat, date converter and the rest) apart from the Library; Holy Quran radios from 12 more countries; six more adhan voices; the adhan stops only when you act (flip, volume, power, a double tap in the app), never on a screen timeout; Fajr and Isha in the far north; a second full review. |
| 🔒 **Security** | A full review of the app and the site; a sign-in link sent by someone else no longer syncs your data to their account (2.1.1). Dependabot alerts and security updates are on. |

</details>

<details>
<summary><b>Earlier: 1.7</b></summary>

| | |
|---|---|
| 📻 **Quran radio that keeps playing** | In the Android app the Listen tab plays through a native player (Media3 / ExoPlayer): it carries on with the screen off, shows the media notification and lock-screen controls, pauses for calls and the adhan and comes back after. Quran Radio from **Cairo** and from **Saudi Arabia** now play in the app. |
| 📺 **Live TV without ads** | The Quran channel from al-Masjid al-Haram and the Sunnah channel from the Prophet's Mosque. In the app it starts with the broadcaster's own stream (up to 1080p, no ads), then YouTube, then a lighter link — each one handing over to the next if it fails. |
| ⚙️ **A real Settings screen** | One screen, laid out like Android's: language, location and prayer times, adhan and alerts, colours, fonts, account, about. The phone's back key steps back through it. |
| 🔤 **Fonts** | 9 Arabic fonts (IBM Plex, Cairo, Tajawal, Almarai, Noto Kufi, Noto Naskh, Readex, El Messiri, Amiri) and 5 English ones, each with a live sample — kept with the app, so they work offline. |
| 📚 **More books** | Sunan ad-Darimi, Musnad Ahmad (the Rightly Guided Caliphs' part) and Shah Waliullah's Forty — 17 books in the library. |
| ↩️ **Back key** | Steps back (a book, a reciter, focus mode, Settings, the Mushaf) instead of closing the app; at the start it sends the app to the background, so the radio and the adhan carry on. |

</details>

## Features

| | Feature | Details |
|:-:|---|---|
| 🕰️ | **Prayer clock** | Watch-face clock with the next prayer and a countdown, sunrise/sunset, moon phase, Hijri + Gregorian date. 32 countries and 12 calculation methods (Egyptian Survey, Umm al-Qura, Dubai…). Custom dial, frame and background. |
| 📖 | **The Holy Quran** | The full Mushaf in the Uthmani script (Hafs, Tanzil text) with the Sahih International translation; verse-by-verse recitation from 9 reciters (including al-Husary's teaching recitation); a colour-coded tajweed Mushaf; a teaching mode (repeat each verse, pause to repeat after the reciter, slower speed) and a memorisation test; **9 tafsirs** (al-Muyassar, as-Sa‘di, Ibn Kathir, at-Tabari, al-Qurtubi, al-Baghawi, al-Wasit, al-Jalalayn, Ibn Kathir in English), shown under each verse if you like; word-by-word meanings with pronunciation; a completion plan; a daily wird; Juz ‘Amma for children; bookmarks, search, "continue reading", and light / sepia / night pages. Works offline once opened. |
| 📻 | **Listen** | Downloads to listen offline. **177 Quran radio stations** (reciters, mixed and adhkar, tafsir and lessons, translations of the meanings) plus Quran Radio from Cairo; **241 reciters** in every riwayah (Hafs, Warsh, Qalun, ad-Duri…), whole surahs one after another; **audio tafsir** (at-Tabari's summary, by surah and verses); favourites, "continue listening" from the same minute, and a sleep timer. |
| 📺 | **Live TV** | Live from al-Masjid al-Haram and the Prophet's Mosque — the official broadcast of the Quran and Sunnah channels, in the app without ads. |
| 📅 | **Hijri calendar and Sunnah reminders** | Umm al-Qura month view with a day shift for local moon sighting; reminders for Monday and Thursday fasts, the White Days, Arafah, Ashura, six of Shawwal, Ramadan and its last ten nights, and the ten days of Dhul-Hijjah, each with its hadith, reference and grading; no-fasting days marked; Friday and adhkar reminders. |
| 📚 | **Library** | **171 full books** on eleven shelves: creed, tafsir, hadith and its commentaries, fiqh, seerah, Arabic and more. The six hadith books and al-Muwatta (Arabic with English and the gradings of al-Albani, Shu‘ayb al-Arna’ut, Ahmad Shakir and others; a "sahih and hasan only" filter), plus Sunan ad-Darimi, Musnad Ahmad (the Caliphs' part), an-Nawawi's Forty, the Forty Qudsi, Shah Waliullah's Forty, Riyad as-Salihin, Bulugh al-Maram, al-Adab al-Mufrad, ash-Shama’il and Mishkat al-Masabih. Search, hadith numbers, saved hadiths; chapters stay offline once read. |
| 🕌 | **The Prophet's prayer ﷺ** | The prayer from the takbir to the taslim in the order of al-Albani's *Sifat Salat an-Nabi*, each step with its authentic hadith (the book itself is linked on al-Maktaba al-Shamela, not copied). |
| 🕋 | **My prayers** | Log each prayer (in congregation, on time, late, missed), the sunnah rak‘ahs, witr, duha and qiyam; a week at a glance and a count of prayers to make up. |
| 🌙 | **Ramadan** | Imsak and iftar countdowns, the iftar and Laylat al-Qadr supplications, a fasting tracker, a shareable imsakiya and a suhoor reminder. |
| 🧰 | **Tools** | A section of its own (under More on phones): zakat calculator, Umrah and Hajj guides with their hadiths, the 99 Names, istikhara, nearby mosques (OpenStreetMap), Hijri ⇄ Gregorian converter, and a backup file. |
| 🧭 | **Qibla** | Direction and distance to the Kaaba, with a live compass on phones. |
| 📿 | **Adhkar and duas** | Morning and evening, after prayer, for students, ease, worry, ruqyah, sleep and istighfar — with a counter, audio and a tasbih. |
| 🔔 | **Adhan and alerts** | Twenty adhan recordings and a separate choice for Fajr, played by the phone's alarm clock even when the app is closed (and, if you wish, on silent mode); an iqamah reminder; reminders as designed cards you can share. |
| 📲 | **Widgets and shortcuts** | The next prayer with a live countdown, the verse of the day, a tasbih; long-press shortcuts; Android Auto. |
| 🧠 | **Memorisation** | What you know by heart, with spaced reviews on "My day". |
| 👥 | **Group khatma** | Share a khatma and split the 30 juz' between family and friends. |
| ⏰ | **Reminders** | "Remind me" on tasks, review cards and stray thoughts, or on their own; once, daily or weekly; "My reminders" lists what is coming. |
| ✅ | **Tasks and focus** | Tasks with subtasks and time tracking, the day split by prayer; a Pomodoro timer, full-screen focus mode, useful breaks, sticky notes, review cards with spaced repetition, habits with streaks, and a report with charts. |
| 🎧 | **Focus sounds** | 32 recordings (rain, nature, places, noise…) to mix, plus your own audio folder; fetched once and kept on the phone. |
| ⚙️ | **Settings, fonts, dark mode** | One Settings screen; 9 Arabic and 5 English interface fonts; light, dark or following the device; four text sizes. |
| 🌐 | **Six languages** | Arabic, English, Spanish, Indonesian, Turkish and Urdu, right to left and left to right. Direct English link: `/en/` or `?lang=en`. |
| 🔄 | **Sync** | Email and password sign-in; tasks and settings sync across devices through Supabase. |

## Install

Step-by-step page for every device: **[install.html](https://micro4tricks-ai.github.io/mihrab/install.html)**

| Device | How |
|---|---|
| **Android** | Download the [APK from the site](https://micro4tricks-ai.github.io/mihrab/Mihrab-Android.apk) (also on the [releases page](https://github.com/micro4tricks-ai/mihrab/releases/latest)). Updates arrive inside the app (Settings → About). |
| **iPhone / iPad** | In Safari: Share → "Add to Home Screen". |
| **Windows** | [Setup file](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Windows-setup.exe) (or the [.msi](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Windows.msi)). If Windows warns, choose "More info", then "Run anyway". |
| **Mac** | [.dmg](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-macOS.dmg), for Apple and Intel chips. The first time, right-click the app and choose "Open". |
| **Linux** | [.deb](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Linux.deb) for Ubuntu, Mint and Debian; [AppImage](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Linux.AppImage) for other systems (allow it to run as a program, then open it). |
| **Any browser** | The "Install the app" button in the top bar, or the install icon in the address bar. |

The computer programs are not signed with a paid certificate, which is why Windows and macOS warn; new versions are offered from the icon beside the clock.

After the first visit the app works offline (`sw.js`); the radio, live TV and recitations need the internet.

## Tech stack

| Layer | Used |
|---|---|
| App | HTML5, CSS3 and vanilla JavaScript — no framework, no build step |
| Clock | Canvas 2D, with a lighter path on touch devices |
| Prayer times | Own implementation of the [PrayTimes.org](http://praytimes.org) algorithm |
| Offline / install | Service worker (`sw.js`) + Web App Manifest |
| Sync | [Supabase](https://supabase.com) (Postgres with row-level security) |
| Android | [Capacitor](https://capacitorjs.com) 8; native Java for the adhan (alarm clock + foreground service), the widget, the back key and the Listen player ([Media3 ExoPlayer](https://developer.android.com/media/media3) with a media session) |
| Computer program | [Tauri](https://tauri.app) 2 (Rust) around the same website, for Windows, macOS and Linux |
| Live TV | [hls.js](https://github.com/video-dev/hls.js) (local copy) and the YouTube IFrame API |
| CI/CD | GitHub Actions: signed APK on every `v*` tag, a full test on an Android emulator before the release is published, GitHub Pages deploy, and a daily check of every outside source |
| Data tools | Python and Node scripts that build the adhkar, Mushaf, hadith and font data from their sources, so no religious text is typed by hand |

## Run locally

```bash
git clone https://github.com/micro4tricks-ai/mihrab.git
cd mihrab
python -m http.server 8765      # then open http://localhost:8765
```

On Windows you can also double-click `تشغيل.bat`.

## Sync between devices (Supabase)

The account (Settings → Account & sync) signs in with an email and password and syncs tasks and settings. To set it up on your own Supabase project:

1. Create a free project on [supabase.com](https://supabase.com).
2. **SQL Editor:** run `supabase/schema.sql`, then `supabase/khatma.sql` for the group khatma.
3. **Authentication → URL Configuration:** set the *Site URL* and add the site and `http://localhost:8765/` to *Redirect URLs*.
4. **Project Settings → API:** copy the *Project URL* and the *anon public key* into `js/config.js`.

## Releases and quality checks

1. Push a version tag: `git tag v2.1.2 && git push origin v2.1.2`.
2. GitHub Actions builds a signed APK, installs the debug build on an **Android emulator** and goes through the app like a person would: every tab, the Mushaf, the library, both Quran radios on the native player, live TV, every Settings page, a font change, the back key, the adhan, the widget, and a renderer crash it must recover from. It measures memory and freezes, and **the release is published only if nothing is wrong**.
3. The site is redeployed with the new APK next to it and `version.json`, which the app reads to offer the update.
4. A `desktop-v*` tag builds the computer program for the three systems ([`desktop.yml`](.github/workflows/desktop.yml)); on Windows and Linux it is opened and checked before the release.
5. Optionally, [`devices.yml`](.github/workflows/devices.yml) runs the release on real Samsung and Xiaomi phones in Firebase Test Lab.

Every day, [`sources.yml`](.github/workflows/sources.yml) checks every outside service the app reads from (radio, TV, recitations, tafsir, hadith, adhkar audio) and turns red when one is down. Live links live in [`live.json`](live.json) on the site, so a dead link is fixed there **without an app update**.

The signing key lives in the repository secrets, and its original copy is kept outside the repository: every update must be signed with the same key.

## Project structure

| Path | Description |
|---|---|
| `index.html`, `en/`, `install.html` | The page and its styles, the English link, install steps |
| `js/i18n.js` | Translation and the Arabic ⇄ English switch |
| `js/clock.js`, `js/astro.js` | The clock; location, prayer times, moon and dates |
| `js/look.js`, `fonts/` | Colours, backgrounds, text size and the interface fonts (`fonts/extra.css` from `tools/build_fonts.py`) |
| `js/settings.js`, `js/device.js` | The Settings screen; the adhan reliability card |
| `js/day.js`, `js/day-scene.js`, `js/nav.js`, `js/today.js` | The home: the arches and their sky, the bottom bar, the day's cards |
| `js/reminders.js`, `js/reminders-core.js` | Your own reminders; when each rings (tested by `tools/test_reminders.mjs`) |
| `js/hifz.js`, `js/khatma.js`, `supabase/khatma.sql` | Memorisation reviews; the group khatma and its row-level security |
| `js/views.js` | Tabs, shared helpers and the back-key handler |
| `js/quran.js`, `js/quran-meta.js`, `quran/` | The Mushaf reader and its texts |
| `js/listen.js`, `live.json`, `tv.html`, `js/vendor/hls.light.min.js` | Radio, recitations, audio tafsir and live TV |
| `js/library.js`, `js/library-meta.js`, `js/salah-data.js` | The hadith library and the Prophet's prayer |
| `js/sunnah.js`, `js/sunnah-data.js` | Hijri calendar and Sunnah reminders |
| `js/adhkar.js`, `js/adhkar-data.js` | Adhkar and duas |
| `js/prayers.js`, `js/prayer-alerts.js`, `js/native.js` | My prayers, prayer alerts, and the Android notifications and adhan |
| `js/tasks.js`, `js/notes.js`, `js/cards.js`, `js/habits.js`, `js/focus-*.js`, `js/report.js`, `js/sounds.js` | Tasks, notes, review cards, habits, focus, report, sounds |
| `js/tools.js`, `js/qibla.js`, `js/remind-card.js` | Tools, Qibla, reminder cards |
| `js/sync*.js`, `js/config.js`, `supabase/schema.sql` | Sync |
| `app/` | The Android app (Capacitor); Java in `app/android/app/src/main/java/…/muslimtodo/` (`PlayerService`, `PlayerPlugin`, `DevicePlugin`, `Adhan*`, `*Widget`, `MainActivity`) |
| `desktop/` | The computer program (Tauri); `appimage-clean.sh` prepares the Linux AppImage |
| `app/scripts/smoke.mjs` | The emulator test |
| `tools/build_*.py` | Build the Quran, adhkar, hadith, salah, extras and font data from their sources |
| `tools/check_sources.mjs`, `tools/refresh_live.mjs` | The daily sources check and the live-video refresher |
| `tools/supabase_migrate.py`, `tools/test_khatma.py` | Apply the SQL and test the khatma rules (in a transaction that is rolled back) |
| `.github/workflows/` | `android.yml` (build, test, release), `pages.yml` (site), `desktop.yml` (Windows, macOS, Linux), `sources.yml` (daily check), `devices.yml` (real phones, see [docs/DEVICE_TESTING.md](docs/DEVICE_TESTING.md)) |
| `fastlane/metadata/android/`, `docs/PUBLISHING.md` | Store texts and how to list the app in other stores |

## Contributing

Bug reports and ideas are welcome: [open an issue](https://github.com/micro4tricks-ai/mihrab/issues/new/choose) with the device and what happened. For code: fork, branch, run `node --check` on the scripts you changed, test in the browser, open a pull request. New interface text needs an English entry in `js/i18n.js`. **Never type Quran, hadith or adhkar text by hand** — regenerate it with the scripts in `tools/`.

## Privacy

Without sync, everything stays on your device. With sync, tasks and settings are stored in the project's Supabase database behind row-level security, so each account reads only its own data. **No ads, no analytics, no tracking.** Your audio folder is played from your device and never uploaded.

## Sources and credits

The app shows the same list, with each licence and link, in **Settings › About › Sources and licences** (`js/credits.js`). A source without a licence below states none that we could find; it is credited by name.

- **Quran text:** [Tanzil](https://tanzil.net) (Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, [CC BY 3.0](https://tanzil.net/docs/text_license), unchanged), fetched through [alquran.cloud](https://alquran.cloud). **Translations of the meanings:** the [Tanzil translations](https://tanzil.net/trans/) (non-commercial use; each belongs to its translator, named in the app).
- **Recitations:** [Islamic Network](https://alquran.cloud/credits) and [EveryAyah](https://everyayah.com), including al-Husary's teaching Mushaf; each belongs to its reciter. **Word by word:** [Quran.com](https://quran.com) ([Quran Foundation](https://api-docs.quran.foundation/legal/developer-terms)).
- **Tafsirs:** al-Muyassar (King Fahd Complex), al-Qurtubi and al-Jalalayn through alquran.cloud; as-Sa'di, Ibn Kathir, at-Tabari, al-Baghawi, al-Wasit and al-Mukhtasar from [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api). **Scanned Mushafs and translations:** the publications of the [King Fahd Complex for the Printing of the Holy Quran](https://qurancomplex.gov.sa).
- **Hadith:** [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) (Unlicense) and [AhmedBaset/hadith-json](https://github.com/AhmedBaset/hadith-json); English translations as on [sunnah.com](https://sunnah.com). **Books:** [al-Maktaba al-Shamela](https://shamela.ws) (authors who died before 1350 AH, the author's text only).
- **Adhkar:** [Hisn al-Muslim](https://www.hisnmuslim.com) by Sa'id ibn Ali ibn Wahf al-Qahtani, with its audio; translations of the adhkar hadiths from [HadeethEnc](https://hadeethenc.com). **Names of Allah:** [AlAdhan](https://aladhan.com).
- **Radio, recitations and audio tafsir:** [MP3Quran.net](https://www.mp3quran.net); the national Quran radio stations from their own servers. **Live TV:** the Quran and Sunnah channels of the Saudi Broadcasting Authority ([Aloula](https://aloula.sba.sa) and their official YouTube channels), Qatar TV's Holy Quran channel.
- **Adhan recordings:** Wikimedia Commons, Freesound and the Internet Archive, one by one in [`sounds/adhan/CREDITS.md`](sounds/adhan/CREDITS.md). Four need a credit: "Call to prayer from the Prophet's Mosque" by ejaz215 and "Eid al-Fitr Fajr azan at Malmö Mosque" by Islamic Center Malmö ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)); "The Adhan – Muslim Call to Prayer – Aaqib Azeez" by Atcovi and "Adhan in Shalqar mosque" by Esetok ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), the adapted copies under the same licence). All were trimmed, levelled and re-encoded.
- **Sounds:** [Moodist](https://github.com/remvze/moodist) (CC0 and the [Pixabay Content License](https://pixabay.com/service/license-summary/)); the page-turn sound from Kenney's [RPG Audio](https://kenney.nl/assets/rpg-audio) (CC0, `sounds/page-turn/CREDITS.md`).
- **Fonts:** IBM Plex Sans Arabic, Amiri, Amiri Quran, Cairo, Tajawal, Almarai, Noto Kufi/Naskh Arabic, Readex Pro, El Messiri, Inter, Roboto, Nunito, Lato and Poppins, from Google Fonts under the [SIL Open Font License 1.1](https://openfontlicense.org).
- **Libraries:** [hls.js](https://github.com/video-dev/hls.js) (Apache-2.0), [Supabase JS](https://github.com/supabase/supabase-js) (MIT), [StPageFlip](https://github.com/Nodlik/StPageFlip) (MIT), Capacitor (MIT), AndroidX and Media3 (Apache-2.0), Tauri and the Rust crates (MIT / Apache-2.0). The Windows build ships [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) unchanged (GPL-3.0).
- **Data:** nearby mosques © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL); the compass declination from the [World Magnetic Model WMM-2025](https://www.ncei.noaa.gov/products/world-magnetic-model) (NOAA and BGS, public domain); prayer times follow the [PrayTimes.org](https://praytimes.org) algorithm.

## License

The code is released under the [MIT License](LICENSE). Texts, recordings, broadcasts and fonts keep their own sources and licences listed above.

---

## بالعربي

<div dir="rtl">

**محراب** رفيق يومي هادئ مبني حول الصلوات الخمس، أُعدّ **صدقة جارية: مجاني بالكامل، بلا إعلانات وبلا تتبّع**. صفحته الرئيسية مشهد من داخل المحراب بسماء الساعة التي أنت فيها، وتختار ما يكون في المقدمة: الصلاة القادمة، أو الساعة، أو المصحف. وحولها ما يحتاجه المسلم في يومه، بالعربية والإنجليزية والإسبانية والإندونيسية والتركية والأردية.

### الجديد

- **برنامج لينكس (ديسمبر ٢٠٢٦):** صار برنامج الكمبيوتر متاحاً للينكس مع ويندوز والماك.
- **شكل جديد (٢٫٢٣ و٢٫٢٤):** مرسوم حول المحراب، على الهاتف والكمبيوتر: أقواس، وسماء الساعة بشمسها وقمرها، وكتب لها أغلفة، وتقويم تحت قمر الليلة. وتختار ما يظهر أولاً وترتيب ما بعده.
- **أسرع:** أول فتح للموقع نزل من ١٦٫٩ إلى ٤٫٩ ثانية في قياسنا، وقسم المصحف من ٢٫٦ إلى ٠٫٧.
- **جلسات التركيز (٢٫٢٢):** تبدأ على المهمة بضغطة واحدة، وعلى أندرويد تظهر الجلسة في الإشعارات وتستمر أصواتها والشاشة مقفولة.
- **برنامج الكمبيوتر:** بجانب الساعة، فيصلك الأذان والتذكيرات والنافذة مغلقة، ويحمّل آلاف الكتب من المكتبة الشاملة للقراءة دون إنترنت، ويمنع الإعلانات أثناء المشاهدة على ويندوز.
- **٤٨ مصحفاً تتقلّب صفحاته كالورق (٢٫١١ إلى ٢٫٢٠):** مصاحف مصوّرة ومترجمة بلغات كثيرة، بعلامات وملاحظات تتزامن.
- **المصحف المعلّم (٢٫١٨):** على الشاشة العريضة يظهر التفسير بجانب كل صفحة، وتُضاء الآية المتلوّة.
- **البحث (٢٫١٥ و٢٫١٦):** في القرآن كله بأي ترتيب للكلمات، وفي المكتبة بالعنوان أو المؤلف.
- **أندرويد TV (٢٫١٩)، وست لغات (٢٫٩).**

<details>
<summary><b>ما قبله: من ٢٫٠ إلى ٢٫٨</b></summary>

- **«ذكّرني» على أي شيء (٢٫٢):** على أي مهمة أو كارت مراجعة أو فكرة مشتتة، أو تذكير مستقل: بعد نصف ساعة، الليلة، غداً صباحاً، بعد دخول وقت الصلاة القادمة، أو أي وقت، مرة أو كل يوم أو كل أسبوع. في تطبيق أندرويد يصل إشعاراً والتطبيق مغلق، بزرّي «تم» و«بعد ١٠ دقائق»، وعلى الموقع ما دام مفتوحاً.
- **«يومي» وشريط سفلي:** على الهاتف يفتح التطبيق على الصلاة القادمة، وورد اليوم، والأذكار، ومراجعة الحفظ؛ وشريط سفلي للتنقل (الرئيسية، المصحف، استماع، الأذكار، المزيد)، وخطوات ترحيب للمستخدم الجديد.
- **متابعة الحفظ:** أضف ما تحفظه، ويرجع لك للمراجعة على فترات تزداد كلما أتقنت (يوم، يومان، ٤، ٧، ١٥، ٣٠، ٦٠ يوماً).
- **ختمة جماعية:** ابدأ ختمة وشارك رابطها، وكل واحد من الأهل والأصحاب يأخذ جزءاً حتى تكتمل الثلاثون.
- **الأذان في وقته على كل الهواتف:** بطاقة تفحص توفير البطارية والإشعارات والمنبّهات الدقيقة والتشغيل التلقائي في شاومي وأوبو وفيفو وهواوي وغيرها، وتعديل كل صلاة بدقائق لتوافق مسجدك.
- **الاستماع دون إنترنت:** نزّل السور من أي قارئ واسمعها بلا إنترنت.
- **ويدجت وأيقونات مختصرة وAndroid Auto:** آية اليوم، والمسبحة، والإذاعات والتنزيلات في السيارة.
- **التحديث من داخل التطبيق،** وحجم أصغر بكثير (من ٦٧ إلى ١٥ ميجا).
- **الإصدار ٢٫٨:** تبويب «الأدوات» مستقل عن المكتبة، وإذاعات القرآن الكريم من ١٢ دولة أخرى، وستة أصوات أذان جديدة، وإيقاف الأذان بفعلك فقط (قلب الهاتف، زر الصوت، زر التشغيل، الضغط مرتين) لا بانطفاء الشاشة، ومواقيت الفجر والعشاء في البلاد الشمالية، ومراجعة ثانية شاملة.
- **الأمان:** فحص كامل للتطبيق والموقع، وإغلاق ثغرة رابط الدخول المرسَل من شخص آخر (٢٫١٫١).

</details>

<details>
<summary><b>ما قبله: الإصدار ١٫٧</b></summary>

- **إذاعات القرآن تعمل والشاشة مقفولة:** في تطبيق أندرويد صار الاستماع بمشغّل أندرويد أصلي، مع التحكم من الإشعارات وشاشة القفل، ويقف وقت المكالمات والأذان ويرجع بعدها. وإذاعة القرآن الكريم من **القاهرة** ومن **السعودية** تعملان الآن.
- **البث المباشر بلا إعلانات:** قناة القرآن الكريم من المسجد الحرام وقناة السنة النبوية من المسجد النبوي، من البث الرسمي للهيئة بجودة حتى 1080p، ولو تعطّل يتحوّل وحده لمصدر آخر.
- **صفحة إعدادات مثل تطبيقات أندرويد:** اللغة، والموقع والمواقيت، والأذان والتنبيهات، والألوان، والخطوط، والحساب، وحول التطبيق.
- **الخطوط:** ٩ خطوط عربية (بلكس، القاهرة، تجوال، المراعي، نوتو كوفي، نوتو نسخ، ريدكس، المسيري، أميري) و٥ إنجليزية، مع معاينة حيّة، وتعمل دون إنترنت.
- **كتب جديدة:** سنن الدارمي، ومسند الإمام أحمد (مسانيد الخلفاء الراشدين)، والأربعون لولي الله الدهلوي — ١٧ كتاباً في المكتبة.
- **زر الرجوع:** يرجع خطوة بدل إغلاق التطبيق.

</details>

### الأقسام

- **المصحف الشريف:** الرسم العثماني، و٩ تفاسير معتمدة تظهر تحت كل آية إن شئت، والتلاوة آية بآية لـ٩ قرّاء، ومصحف التجويد الملوّن، والمصحف المعلّم، واختبار الحفظ، ومعاني الكلمات، وخطة الختمة والورد اليومي.
- **استماع:** ١٧٧ إذاعة، و٢٤١ قارئاً بكل الروايات، والتفسير الصوتي، والبث المباشر من الحرمين، والمفضلة، ومؤقت النوم.
- **المكتبة:** ١٧١ كتاباً كاملاً في أحد عشر قسماً، منها الكتب الستة والموطأ بأحكام الألباني والأرناؤوط وغيرهما، ورياض الصالحين، وبلوغ المرام، والأدب المفرد، والشمائل، والمشكاة، والأربعينات، والدارمي، ومسند أحمد؛ وصفة صلاة النبي ﷺ على ترتيب كتاب الألباني بأدلتها.
- **التقويم الهجري وتنبيهات السنن:** صيام الاثنين والخميس والأيام البيض وعرفة وعاشوراء والست من شوال، ورمضان والعشر، بالدليل والتخريج.
- **صلواتي ورمضان والأدوات:** سجل الصلوات والسنن والقضاء، والإمساكية، وقسم «الأدوات» (في «المزيد» على الهاتف): حاسبة الزكاة، ودليل الحج والعمرة، والأسماء الحسنى، والاستخارة، والمساجد القريبة، ومحوّل التاريخ؛ والقبلة.
- **الأذكار والأدعية:** الصباح والمساء وبعد الصلاة وغيرها، مع العدّاد والتلاوة الصوتية والمسبحة.
- **الأذان والتنبيهات:** عشرون تسجيلاً للأذان واختيار مستقل للفجر، يعمل والتطبيق مغلق، وتذكير الإقامة، وكروت تذكير تُشارَك صوراً، وويدجت للصلاة وآية اليوم والمسبحة.
- **المهام والتركيز:** مهام فرعية وتتبع الوقت وتقسيم اليوم حسب الصلاة، ومؤقت تركيز، وملاحظات، وكروت مراجعة، وعادات، وتقرير، ومكتبة أصوات للتركيز.

### التثبيت (مجاناً)

- **أندرويد:** [حمّل التطبيق من الموقع مباشرة](https://micro4tricks-ai.github.io/mihrab/Mihrab-Android.apk). والتحديثات تصلك من داخل التطبيق (الإعدادات ← حول التطبيق).
- **آيفون وآيباد:** من Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية».
- **ويندوز:** [ملف التثبيت](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Windows-setup.exe). إذا ظهر تحذير فاختر «More info» ثم «Run anyway».
- **الماك:** [ملف ‎.dmg](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-macOS.dmg). في المرة الأولى انقر التطبيق بالزر الأيمن واختر «فتح».
- **لينكس:** [ملف ‎.deb](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Linux.deb) لأوبنتو ومنت وديبيان، و[AppImage](https://github.com/micro4tricks-ai/mihrab/releases/download/desktop-updates/Mihrab-Linux.AppImage) لغيرها (اسمح بتشغيله كبرنامج ثم افتحه).
- **من أي متصفح:** زر «ثبّت التطبيق» في الشريط الأعلى.

### الجودة والأمان

كل إصدار يُجرَّب آلياً على محاكي أندرويد قبل نشره (كل الأقسام، والإذاعات، والبث، والإعدادات، وزر الرجوع، والأذان، والويدجت)، ولا يُنشر إلا إذا لم تظهر أي مشكلة. وكل يوم يُفحص كل مصدر خارجي يعتمد عليه التطبيق، وروابط البث في ملف `live.json` على الموقع تُصلَح دون تحديث التطبيق. لا تُكتب نصوص القرآن والحديث والأذكار يدوياً أبداً، بل تُولَّد آلياً من مصادرها.


### المصادر والتراخيص

القائمة كاملة داخل التطبيق: **الإعدادات ← حول التطبيق ← المصادر والتراخيص**، وبالإنجليزية في [Sources and credits](#sources-and-credits) أعلاه.

- **القرآن والتفسير:** نص المصحف من [مشروع تنزيل](https://tanzil.net) (CC BY 3.0، دون تعديل) و[ترجمات المعاني](https://tanzil.net/trans/) منه، والتلاوات من Islamic Network و[EveryAyah](https://everyayah.com)، ومعاني الكلمات من [Quran.com](https://quran.com)، والتفاسير عبر alquran.cloud ومشروع tafsir_api، وصور المصاحف من إصدارات [مجمع الملك فهد لطباعة المصحف الشريف](https://qurancomplex.gov.sa).
- **الحديث والكتب:** مشروعا hadith-api وhadith-json، و«حصن المسلم» عن [hisnmuslim.com](https://www.hisnmuslim.com)، وموسوعة HadeethEnc، و[المكتبة الشاملة](https://shamela.ws)، وAlAdhan.
- **الصوت والبث:** [MP3Quran.net](https://www.mp3quran.net)، وإذاعات القرآن الكريم الوطنية، وقناتا القرآن الكريم والسنة النبوية من هيئة الإذاعة والتلفزيون السعودية، وتسجيلات الأذان (تفصيلها في [`sounds/adhan/CREDITS.md`](sounds/adhan/CREDITS.md)، ومنها أربعة برخصتي CC BY 3.0 وCC BY-SA 4.0)، وأصوات التركيز من Moodist، وصوت تقليب الصفحات من Kenney.
- **الخطوط:** من Google Fonts برخصة SIL للخطوط المفتوحة 1.1.
- **المكتبات البرمجية:** hls.js وAndroidX وMedia3 (Apache-2.0)، وSupabase JS وStPageFlip وCapacitor (MIT)، وTauri (MIT / Apache-2.0)، وuBlock Origin Lite في نسخة ويندوز (GPL-3.0).
- **البيانات والخرائط:** المساجد القريبة © مساهمو [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL)، والنموذج المغناطيسي العالمي WMM-2025، وخوارزمية PrayTimes.org.

</div>

---

<div align="center">

Designed and built by **Mahmoud Habashi · محمود حبشي** — [micro4tricks@gmail.com](mailto:micro4tricks@gmail.com)

If this helps you, ⭐ star the repo so more people can find it — وإن نفعك فادعُ لنا.

</div>
