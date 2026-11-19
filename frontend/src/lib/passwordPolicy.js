/** Same rules as backend/lib/passwordPolicy.js - the server is the judge, this only shows progress while typing. */
const hasSequence = (p) => {
  const s = p.toLowerCase();
  for (let i = 0; i + 3 < s.length; i += 1) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => s.charCodeAt(i + k));
    if ((b - a === 1 && c - b === 1 && d - c === 1) || (a - b === 1 && b - c === 1 && c - d === 1)) return true;
  }
  return false;
};
const COMMON = ["password", "password1", "password123", "passw0rd", "admin123", "welcome1", "welcome123", "letmein", "qwerty", "qwerty123", "heritagex", "darjeeling", "tindharia", "railway", "workshop", "12345678", "changeme"];

export function passwordChecks(password, personal = {}) {
  const p = password || "";
  const lower = p.toLowerCase();
  const bits = [personal.employee_id, String(personal.email || "").split("@")[0], personal.phone, ...String(personal.name || "").split(/\s+/)]
    .map((x) => String(x || "").toLowerCase()).filter((x) => x.length >= 4);
  return [
    { id: "length", label: "At least 12 characters", ok: p.length >= 12 },
    { id: "upper", label: "An upper-case letter", ok: /[A-Z]/.test(p) },
    { id: "lower", label: "A lower-case letter", ok: /[a-z]/.test(p) },
    { id: "digit", label: "A digit", ok: /[0-9]/.test(p) },
    { id: "symbol", label: "A symbol (for example ! @ # $ %)", ok: /[^A-Za-z0-9]/.test(p) },
    { id: "repeat", label: "No character repeated 3 or more times in a row", ok: !/(.)\1\1/.test(p) },
    { id: "sequence", label: "No simple sequence such as abcd or 1234", ok: !hasSequence(p) },
    { id: "common", label: "Not a common password", ok: !COMMON.includes(lower) },
    { id: "personal", label: "Does not contain your name, ID, e-mail or phone", ok: !bits.some((b) => lower.includes(b)) },
  ];
}
