/**
 * Who may do what.
 *  - C&W/TDH running shed (SSE_CW_SHED): Daily examination and Schedules A, B, C only.
 *  - Carriage & Wagon Shop/TDH workshop (SSE_CW_WS): MOH and POH only.
 *  - IC/TDH (IC_TDH): the only role that may edit the working calendar / holidays.
 *  - PCO and RPF: sign the incoming / outgoing register of a MOH / POH visit.
 * Officials (ADMIN, DME, AME) can read everything but do not record examinations.
 */
const SCHEDULE_ROLES = {
  daily: ['SSE_CW_SHED'],
  A: ['SSE_CW_SHED'],
  B: ['SSE_CW_SHED'],
  C: ['SSE_CW_SHED'],
  MOH: ['SSE_CW_WS'],
  POH: ['SSE_CW_WS'],
};
const CALENDAR_PUBLISHERS = ['IC_TDH'];
const VISIT_CREATORS = ['SSE_CW_WS', 'IC_TDH', 'PCO', 'RPF'];
const SHOP_STAFF_ROLES = ['SSE', 'SSE_CW_SHED', 'SSE_CW_WS', 'SSE_PAINT', 'JE', 'TECHNICIAN'];

const canRecord = (role, schedule) => (SCHEDULE_ROLES[schedule] || []).includes(role);

module.exports = { SCHEDULE_ROLES, CALENDAR_PUBLISHERS, VISIT_CREATORS, SHOP_STAFF_ROLES, canRecord };
