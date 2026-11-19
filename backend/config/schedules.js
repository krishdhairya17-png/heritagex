/**
 * Maintenance schedules from the DHR C&W Operating & Maintenance Manual
 * (Chapter 2 s205, Annexure 2 s2001-2010, Annexure 3 s3001 overdue limits).
 */
const SCHEDULES = {
  daily: { id: 'daily', short: 'Daily',        label: 'Daily Examination',            clause: '2005', intervalDays: 1,   overdueDays: 1,  location: 'shed' },
  A:     { id: 'A',     short: 'Schedule A',   label: "Schedule 'A' Examination",     clause: '2006', intervalDays: 14,  overdueDays: 1,  location: 'shed' },
  B:     { id: 'B',     short: 'Schedule B',   label: "Schedule 'B' Examination",     clause: '2007', intervalDays: 91,  overdueDays: 7,  location: 'shed' },
  C:     { id: 'C',     short: 'Schedule C',   label: "Schedule 'C' Examination",     clause: '2008', intervalDays: 182, overdueDays: 7,  location: 'shed' },
  MOH:   { id: 'MOH',   short: 'MOH',          label: 'MOH / Special Overhaul',       clause: '2009', intervalDays: 365, overdueDays: 14, location: 'workshop', workingDays: 12 },
  POH:   { id: 'POH',   short: 'POH',          label: 'POH - Periodic Overhaul',      clause: '2010', intervalDays: 640, overdueDays: 28, location: 'workshop', workingDays: 18 },
};
const ORDER = ['daily', 'A', 'B', 'C', 'MOH', 'POH'];

module.exports = { SCHEDULES, ORDER, isSchedule: (id) => Object.prototype.hasOwnProperty.call(SCHEDULES, id) };
