import { getProfile } from "@/lib/rbac";

export const AUTH_KEY = "heritagex-auth-role";
export const ADMIN_SHOP_SLUG = "administration";

export const currentRole = () => window.sessionStorage.getItem(AUTH_KEY) || "MASTER";
export const isOfficial = (role = currentRole()) => getProfile(role).scope === "all";
/** The shop a signed-in person acts as. Officials (Master, DME, AME) act as Workshop Administration. */
export const actingShopSlug = (role = currentRole()) => getProfile(role).homeShopSlug || ADMIN_SHOP_SLUG;
/** Only the In-Charge TDH (IC/TDH) may edit the working calendar and holidays. */
export const canUploadCalendar = (role = currentRole()) => role === "IC_TDH";
export const USER_KEY = "heritagex-user";
export const currentUser = () => { try { return JSON.parse(window.sessionStorage.getItem(USER_KEY) || "null"); } catch { return null; } };
export const initialsOf = (name = "") => name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
export const shopPath = (slug, module = "") => `/workshop/shops/${slug}${module ? `/${module}` : ""}`;
/** Where to open a module for the current person (shop users stay inside their shop). */
export function modulePath(module, role = currentRole()) {
  const slug = getProfile(role).homeShopSlug;
  if (slug) return shopPath(slug, module);
  return `/workshop/${module === "coordination" ? "messages" : module}`;
}
