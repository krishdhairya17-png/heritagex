const db = require('../config/db');
const { ymd, parseYmd, monthKey, parseJson } = require('./helpers');

const DEFAULT_WEEKLY_OFF = [0]; // Sunday

/** Published calendars keyed by month_key. */
async function loadCalendars() {
  const [rows] = await db.query('SELECT * FROM work_calendars');
  return Object.fromEntries(rows.map((r) => [r.month_key, {
    monthKey: r.month_key, year: r.year, month: r.month,
    weeklyOff: parseJson(r.weekly_off, DEFAULT_WEEKLY_OFF),
    holidays: parseJson(r.holidays, []),
  }]));
}

function isWorkingDay(date, calendars) {
  const entry = calendars[monthKey(date.getFullYear(), date.getMonth() + 1)];
  const weeklyOff = entry ? entry.weeklyOff : DEFAULT_WEEKLY_OFF;
  if (weeklyOff.includes(date.getDay())) return false;
  return !(entry && entry.holidays.some((h) => h.date === ymd(date)));
}

/** Date on which `n` working days (counting the start date as day 1) have been completed. */
function addWorkingDays(startYmd, n, calendars) {
  const d = parseYmd(startYmd);
  let counted = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (isWorkingDay(d, calendars)) { counted++; if (counted >= n) return ymd(d); }
    d.setDate(d.getDate() + 1);
  }
  return ymd(d);
}

function workingDaysBetween(fromYmd, toYmd, calendars) {
  let count = 0;
  const d = parseYmd(fromYmd);
  const end = parseYmd(toYmd);
  while (d <= end) { if (isWorkingDay(d, calendars)) count++; d.setDate(d.getDate() + 1); }
  return count;
}

module.exports = { loadCalendars, isWorkingDay, addWorkingDays, workingDaysBetween, DEFAULT_WEEKLY_OFF };
