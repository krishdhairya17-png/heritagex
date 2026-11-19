const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (dates are stored as plain strings to avoid timezone shifts). */
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseYmd(a) - parseYmd(b)) / 86400000); // a - b
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const parseJson = (value, fallback) => {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};
const monthKey = (y, m) => `${y}-${pad(m)}`;

module.exports = { ymd, parseYmd, addDays, diffDays, isYmd, parseJson, monthKey };

/** Adds whole calendar months to a YYYY-MM-DD string (clamps to month end, e.g. 31 Aug + 6 months -> 28/29 Feb). */
const addMonths = (s, n) => {
  const d = parseYmd(s); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return ymd(d);
};
module.exports.addMonths = addMonths;
