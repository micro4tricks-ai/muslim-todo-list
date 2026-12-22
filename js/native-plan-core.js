// ---------- The coming days of prayer times, as instants (pure functions, no page) ----------
// The phone books the adhan and fills the home-screen widget from this list (js/native.js).
// It walks calendar dates in the place's time zone, never steps of 24 hours: on the night of a
// clock change a day is 23 or 25 hours long, and a 24-hour step skips a date or lands an hour off.
// Tested by tools/test_native_plan.mjs.
(function (root) {
  'use strict';

  // Noon on the clock of the place, on that date, as an instant. `month0` counts from 0 and `day`
  // may run past the month's end (Date.UTC carries it over). Asked twice, so the offset is the one
  // in force at that noon and not the one of the first guess.
  function localNoon(A, year, month0, day) {
    const wall = Date.UTC(year, month0, day, 12);
    const guess = wall - A.tzOffset(wall);
    return wall - A.tzOffset(guess);
  }

  // The `count` calendar dates from today (the date at the place when `now` is read), each with
  // the day's times from js/astro.js and `at(hours)`: the instant of that local hour, to the minute.
  // `A` is window.noonAstro (tzOffset and snapshot).
  function days(A, now, count) {
    const here = new Date(now + A.tzOffset(now));
    const y = here.getUTCFullYear(), m0 = here.getUTCMonth(), d = here.getUTCDate();
    const list = [];
    for (let dd = 0; dd < count; dd++) {
      const noon = localNoon(A, y, m0, d + dd);
      const snap = A.snapshot(noon);
      // astro.js gives each date's times on the offset of that date's own noon: counting from
      // that noon (snap.nowH is 12 there) keeps them right on both sides of a clock change.
      const nowH = snap.nowH;
      list.push({
        noon, snap, today: snap.today,
        at: (h) => (Number.isFinite(h) ? Math.round((noon + (h - nowH) * 3600e3) / 60000) * 60000 : NaN)
      });
    }
    return list;
  }

  root.noonNativePlanCore = { localNoon, days };
})(typeof window !== 'undefined' ? window : globalThis);
