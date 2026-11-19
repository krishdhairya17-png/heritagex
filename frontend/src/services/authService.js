import { apiRequest, setApiToken } from "@/services/apiClient";
import { USER_ROLES } from "@/lib/rbac";

// A user created by the IC/TDH carries their shop in `shop_slug`; that decides the workspace they land in.
function roleForShop(slug) {
  if (!slug) return null;
  return Object.keys(USER_ROLES).find((k) => k.startsWith("SSE_") && USER_ROLES[k].homeShopSlug === slug) || null;
}

function sectionToRole(section = "", backendRole = "", shopSlug = "") {
  const normalized = section.toLowerCase();
  const normalizedBackendRole = backendRole.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (normalizedBackendRole === "ADMIN") return "MASTER";
  if (USER_ROLES[normalizedBackendRole] && normalizedBackendRole !== "SSE") return normalizedBackendRole;
  if (["PCO", "RPF"].includes(normalizedBackendRole)) return normalizedBackendRole;
  if (normalizedBackendRole === "SSE_CW_WS") return "SSE_CARRIAGE";
  const byShop = roleForShop(shopSlug);
  if (byShop) return byShop;

  // The seeded API users have a generic SSE role; use their section to choose
  // the matching client workspace.
  if (normalized.includes("carriage")) return "SSE_CARRIAGE";
  if (normalized.includes("carpenter")) return "SSE_CARPENTER";
  if (normalized.includes("weld") || normalized.includes("boiler")) return "SSE_WELDING";
  if (normalized.includes("machine") || normalized.includes("mechanical")) return "SSE_MACHINE";
  if (normalized.includes("electric")) return "SSE_ELECTRICAL";
  if (normalized.includes("wheel")) return "SSE_WHEEL_SHOP";

  // Do not grant administrator access for an unrecognised backend role.
  return "SSE";
}

export async function loginWithBackend(identifier, password) {
  const payload = await apiRequest("/auth/login", { method: "POST", body: { identifier, password }, token: null });
  setApiToken(payload.token);
  return {
    role: sectionToRole(payload.user?.section, payload.user?.role, payload.user?.shop_slug),
    user: payload.user,
  };
}
