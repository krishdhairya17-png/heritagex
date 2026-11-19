import { createContext, useContext, useMemo, useState } from "react";

export const SESSION_KEY = "heritagex-session";
export const AUDIT_KEY = "heritagex-demo-audit-log";

const roleDefinitions = {
  SYSTEM_ADMINISTRATOR: {
    label: "HeritageX System Administrator",
    designation: "Platform Administrator",
    department: "Information Systems",
    unit: "DHR Headquarters",
    home: "/users",
    permissions: ["*"],
  },
  DIRECTOR: {
    label: "DHR Director / Senior Officer",
    designation: "Authorized Senior Railway Officer",
    department: "Operations",
    unit: "DHR Headquarters",
    home: "/dashboard",
    permissions: ["dashboard.view", "fleet.view", "inspection.view", "inspection.approve", "maintenance.view", "maintenance.approve", "reports.view", "reports.generate", "reports.export", "analytics.view", "audit.view", "live.view", "passport.view"],
  },
  ENGINEERING_OFFICER: {
    label: "DME / Engineering Officer",
    designation: "Divisional Maintenance Engineer",
    department: "Mechanical Engineering",
    unit: "Tindharia Workshop",
    home: "/maintenance",
    permissions: ["dashboard.view", "fleet.view", "inspection.view", "inspection.schedule", "maintenance.view", "maintenance.create", "maintenance.assign", "maintenance.update", "maintenance.complete", "maintenance.approve", "reports.view", "reports.generate", "live.view", "passport.view", "analytics.view"],
  },
  INSPECTOR: {
    label: "Loco Inspector / Technician",
    designation: "Authorized Loco Inspector",
    department: "Locomotive Maintenance",
    unit: "Tindharia Workshop",
    home: "/inspection",
    permissions: ["dashboard.view", "fleet.view.assigned", "inspection.view.assigned", "inspection.create", "inspection.edit_draft", "inspection.submit", "maintenance.view.assigned", "live.view.assigned"],
  },
  CREW: {
    label: "Loco Pilot / Operating Crew",
    designation: "Authorized Loco Pilot",
    department: "Operations",
    unit: "Darjeeling Shed",
    home: "/live",
    permissions: ["dashboard.view", "fleet.view.assigned", "live.view.assigned", "crew.report", "reports.view.assigned"],
  },
  RECORDS_OFFICER: {
    label: "Heritage & Records Officer",
    designation: "Heritage Records Officer",
    department: "Heritage & Archives",
    unit: "DHR Headquarters",
    home: "/passport",
    permissions: ["dashboard.view", "fleet.view", "passport.view", "passport.edit", "reports.view", "reports.generate"],
  },
  AUDITOR: {
    label: "Authorized Auditor / Reviewer",
    designation: "Compliance Auditor",
    department: "Audit & Compliance",
    unit: "DHR Headquarters",
    home: "/audit",
    permissions: ["dashboard.view", "fleet.view", "inspection.view", "maintenance.view", "reports.view", "reports.generate", "reports.export", "analytics.view", "audit.view"],
  },
};

export const DEMO_ACCOUNTS = [
  { id: "ADMIN-001", username: "admin", password: "demo2026", role: "SYSTEM_ADMINISTRATOR", name: "Ananya Sen" },
  { id: "DHR-OFFICER-001", username: "director", password: "demo2026", role: "DIRECTOR", name: "Rishabh chaudhary" },
  { id: "ENG-001", username: "engineer", password: "demo2026", role: "ENGINEERING_OFFICER", name: "R. Chettri" },
  { id: "INSPECTOR-001", username: "inspector", password: "demo2026", role: "INSPECTOR", name: "M. Gurung", assignedAssets: ["steam-797", "diesel-609"] },
  { id: "CREW-001", username: "crew", password: "demo2026", role: "CREW", name: "P. Tamang", assignedAssets: ["steam-788"] },
  { id: "RECORDS-001", username: "records", password: "demo2026", role: "RECORDS_OFFICER", name: "N. Mukherjee" },
  { id: "AUDITOR-001", username: "auditor", password: "demo2026", role: "AUDITOR", name: "S. Banerjee" },
];

function hydrate(account) {
  if (!account || !roleDefinitions[account.role]) return null;
  const role = roleDefinitions[account.role];
  return { ...account, ...role, lastLogin: new Date().toISOString(), status: "Active" };
}

export function getSession() {
  try {
    return hydrate(JSON.parse(window.sessionStorage.getItem(SESSION_KEY)));
  } catch {
    return null;
  }
}

export function appendAuditEvent(event) {
  const current = JSON.parse(window.localStorage.getItem(AUDIT_KEY) || "[]");
  const next = [{ id: crypto.randomUUID(), at: new Date().toISOString(), result: "Success", ...event }, ...current].slice(0, 100);
  window.localStorage.setItem(AUDIT_KEY, JSON.stringify(next));
}

export function getAuditEvents() {
  try { return JSON.parse(window.localStorage.getItem(AUDIT_KEY) || "[]"); } catch { return []; }
}

export function hasPermission(user, permission) {
  if (!user) return false;
  return user.permissions.includes("*") || user.permissions.includes(permission) || user.permissions.some((item) => permission.startsWith(`${item}.`) || item.startsWith(`${permission}.`));
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getSession);
  const value = useMemo(() => ({
    user,
    signIn(account) {
      const session = hydrate(account);
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(account));
      appendAuditEvent({ userId: account.id, name: account.name, role: session.label, action: "Interactive sign-in", record: "Session", scope: session.unit });
      setUser(session);
      return session;
    },
    signOut() {
      if (user) appendAuditEvent({ userId: user.id, name: user.name, role: user.label, action: "Signed out", record: "Session", scope: user.unit });
      window.sessionStorage.removeItem(SESSION_KEY);
      setUser(null);
    },
    can(permission) { return hasPermission(user, permission); },
  }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export const ROLE_OPTIONS = Object.entries(roleDefinitions).map(([value, role]) => ({ value, label: role.label }));
