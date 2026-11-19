/** Strong-password rules for My Account. The frontend shows the same list live (src/lib/passwordPolicy.js). */
const COMMON = new Set(['password', 'password1', 'password123', 'passw0rd', 'admin123', 'welcome1', 'welcome123', 'letmein', 'qwerty', 'qwerty123', 'qwertyuiop', 'abc12345', 'iloveyou', 'monkey', 'dragon', 'football', 'baseball', 'master', 'sunshine', 'princess', 'login', 'admin', 'administrator', 'railway', 'railways', 'indianrailway', 'darjeeling', 'himalayan', 'heritage', 'heritagex', 'tindharia', 'workshop', 'carriage', 'wagon', 'india123', 'india@123', 'test1234', '12345678', '123456789', '1234567890', '111111', '000000', 'changeme', 'default']);

const RULES = [
  { id: 'length', label: 'At least 12 characters', test: (p) => p.length >= 12 },
  { id: 'upper', label: 'An upper-case letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'A lower-case letter', test: (p) => /[a-z]/.test(p) },
  { id: 'digit', label: 'A digit', test: (p) => /[0-9]/.test(p) },
  { id: 'symbol', label: 'A symbol (for example ! @ # $ %)', test: (p) => /[^A-Za-z0-9]/.test(p) },
  { id: 'repeat', label: 'No character repeated 3 or more times in a row', test: (p) => !/(.)\1\1/.test(p) },
  { id: 'sequence', label: 'No simple sequence such as abcd or 1234', test: (p) => !hasSequence(p) },
  { id: 'common', label: 'Not a common password', test: (p) => !COMMON.has(p.toLowerCase().replace(/[^a-z0-9@]/g, '')) && !COMMON.has(p.toLowerCase()) },
];

function hasSequence(p) {
  const s = p.toLowerCase();
  for (let i = 0; i + 3 < s.length; i += 1) {
    const [a, b, c, d] = [s.charCodeAt(i), s.charCodeAt(i + 1), s.charCodeAt(i + 2), s.charCodeAt(i + 3)];
    if ((b - a === 1 && c - b === 1 && d - c === 1) || (a - b === 1 && b - c === 1 && c - d === 1)) return true;
  }
  return false;
}

/** Returns the ids of every rule the password breaks (empty array = acceptable). `personal` = { name, employee_id, email, phone }. */
function failedRules(password, personal = {}) {
  const p = String(password || '');
  const failed = RULES.filter((r) => !r.test(p)).map((r) => r.id);
  const lower = p.toLowerCase();
  const bits = [personal.employee_id, String(personal.email || '').split('@')[0], personal.phone, ...String(personal.name || '').split(/\s+/)]
    .map((x) => String(x || '').toLowerCase()).filter((x) => x.length >= 4);
  if (bits.some((b) => lower.includes(b))) failed.push('personal');
  return failed;
}
const MESSAGES = Object.fromEntries([...RULES.map((r) => [r.id, r.label]), ['personal', 'Must not contain your name, employee ID, e-mail or phone']]);
module.exports = { RULES, failedRules, MESSAGES };
