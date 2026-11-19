const db = require('../config/db');
const { SCHEDULES, ORDER } = require('../config/schedules');
const { ymd, addDays, diffDays, addMonths } = require('./helpers');

/**
 * Last completed examination per coach and schedule.
 * MOH / POH sheets recorded while a visit is still in the workshop do not count until that visit is completed.
 */
async function lastExaminations(coachIds = null) {
  let sql = `SELECT e.coach_id, e.schedule, MAX(e.examined_on) AS last_on
     FROM coach_examinations e
     WHERE (e.visit_id IS NULL OR e.schedule NOT IN ('MOH', 'POH')
            OR e.visit_id IN (SELECT id FROM workshop_visits WHERE status = 'COMPLETED'))`;
  const params = [];
  if (coachIds && coachIds.length) { sql += ` AND e.coach_id IN (${coachIds.map(() => '?').join(', ')})`; params.push(...coachIds); }
  sql += ' GROUP BY e.coach_id, e.schedule';
  const [rows] = await db.query(sql, params);
  const map = {};
  rows.forEach((r) => { (map[r.coach_id] ||= {})[r.schedule] = String(r.last_on).slice(0, 10); });
  return map;
}

/**
 * Status of one schedule against the manual's limits (Annexure 3 s3001):
 *  ok        - not yet due
 *  due_soon  - due within the next 3 days (daily/A) or 14 days (B, C, MOH, POH)
 *  overdue   - past the due date but within the permitted overrun
 *  barred    - overrun beyond the limit: the coach may not be used in service
 *  no_record - nothing recorded yet
 */
function scheduleStatus(id, lastOn, today = ymd(), extMonths = 0) {
  const def = SCHEDULES[id];
  if (!lastOn) return { id, ...pick(def), last_on: null, due_on: null, days_left: null, status: 'no_record' };
  const baseDue = addDays(lastOn, def.intervalDays);
  const dueOn = extMonths ? addMonths(baseDue, extMonths) : baseDue;
  const daysLeft = diffDays(dueOn, today); // positive = days remaining, negative = days overdue
  const overrun = -daysLeft;
  const soon = def.intervalDays <= 14 ? 3 : 14;
  let status = 'ok';
  if (overrun > def.overdueDays) status = 'barred';
  else if (overrun > 0) status = 'overdue';
  else if (daysLeft <= soon) status = 'due_soon';
  return { id, ...pick(def), last_on: lastOn, due_on: dueOn, base_due_on: baseDue, extension_months: extMonths, days_left: daysLeft, status };
}
const pick = (d) => ({ short: d.short, label: d.label, clause: d.clause, interval_days: d.intervalDays, overdue_limit_days: d.overdueDays });

/** extMap = { MOH: months, POH: months } of ADME-approved extensions in the current cycle. */
function allScheduleStatuses(lastMap = {}, today = ymd(), extMap = {}) {
  return ORDER.map((id) => scheduleStatus(id, lastMap[id] || null, today, extMap[id] || 0));
}

/**
 * Months of approved extension per coach and schedule (Annexure 2 s2001). An extension only counts for the
 * overhaul cycle it was granted in (cycle_last_on = the last MOH/POH date), so a new overhaul resets it.
 */
async function extensionMonths(coachIds, lastByCoach) {
  const map = {};
  if (!coachIds || !coachIds.length) return map;
  const [rows] = await db.query(`SELECT coach_id, schedule, months, cycle_last_on FROM coach_extensions WHERE coach_id IN (${coachIds.map(() => '?').join(', ')})`, coachIds);
  rows.forEach((r) => {
    const current = ((lastByCoach || {})[r.coach_id] || {})[r.schedule];
    if (current && String(r.cycle_last_on).slice(0, 10) === current) ((map[r.coach_id] ||= {})[r.schedule] = (map[r.coach_id]?.[r.schedule] || 0) + Number(r.months));
  });
  return map;
}

/** Overall service status shown on the passport. */
function serviceStatus(schedules, { inWorkshop = false, openDefects = 0, criticalOpen = 0 } = {}) {
  if (inWorkshop) return 'IN_WORKSHOP';
  if (schedules.some((s) => s.status === 'barred')) return 'NOT_FIT';
  if (criticalOpen > 0) return 'NOT_FIT';
  if (schedules.some((s) => s.status === 'overdue') || openDefects > 0) return 'ATTENTION';
  if (schedules.some((s) => s.status === 'due_soon' || s.status === 'no_record')) return 'DUE_SOON';
  return 'FIT';
}

module.exports = { extensionMonths, lastExaminations, scheduleStatus, allScheduleStatuses, serviceStatus };
