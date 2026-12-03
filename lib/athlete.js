/*
 * What the athlete's recent effort and pain flags mean for the next session. Pure functions
 * (Node and browser). Dates are ISO strings (YYYY-MM-DD).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AmrapAthlete = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY_MS = 86400000;
  const parseISO = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  };
  const isISO = (s) => !Number.isNaN(parseISO(s));
  const addDays = (s, n) => new Date(parseISO(s) + n * DAY_MS).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / DAY_MS); // b minus a

  /** Effort log entries: { date, rpe (1-10), soreness (0-3) }. Only days before `date` count. */
  function readiness(log, date) {
    const recent = (Array.isArray(log) ? log : [])
      .filter((e) => e && isISO(e.date) && daysBetween(e.date, date) >= 1 && daysBetween(e.date, date) <= 10)
      .filter((e) => Number.isFinite(Number(e.rpe)) || Number.isFinite(Number(e.soreness)))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const out = { vol: 1, light: false, suggestUp: false, notes: [] };
    const last = recent[0];
    if (last) {
      const r = Number(last.rpe), s = Number(last.soreness);
      if (r >= 9 || s >= 3) {
        out.vol = 0.7; out.light = true;
        out.notes.push('Your last session felt very hard or left you sore, so today is trimmed by about 30% with no jumping.');
      } else if (r >= 8 || s >= 2) {
        out.vol = 0.85;
        out.notes.push('Your last session felt hard, so today is trimmed by about 15%.');
      }
    }
    const rated = recent.filter((e) => Number.isFinite(Number(e.rpe))).slice(0, 3);
    if (!out.light && out.vol === 1 && rated.length === 3 && recent.slice(0, 3).every((e) => !(Number(e.soreness) >= 2))) {
      const avg = rated.reduce((a, e) => a + Number(e.rpe), 0) / 3;
      if (avg <= 5.5) {
        out.suggestUp = true;
        out.notes.push('Your last three sessions felt easy. If your runs are going well, consider moving up a phase in config.json.');
      }
    }
    return out;
  }

  /** Active pain flags: strings or { area, until }. */
  function activeFlags(flags, date) {
    const out = [];
    (Array.isArray(flags) ? flags : []).forEach((f) => {
      const area = typeof f === 'string' ? f : f && f.area;
      const until = typeof f === 'object' && f ? f.until : null;
      if (area && (!until || !isISO(until) || until >= date) && out.indexOf(area) < 0) out.push(area);
    });
    return out;
  }

  /** Generator modifiers for a given readiness result. */
  function modifiers(ready) {
    return { intensity: ready.light ? 'light' : 'full', vol: ready.vol, noImpact: ready.light, allowPower: !ready.light };
  }

  return { readiness, activeFlags, modifiers, addDays, daysBetween, isISO };
});
