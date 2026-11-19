/**
 * HeritageX Phase Flag
 *
 * PHASE1_COACH_ONLY = true  →  Only coach/C&W workflow is active.
 *   • All locomotive / operations pages are hidden from every sidebar.
 *   • Their frontend routes redirect to the user's coach home.
 *   • Operations-only backend endpoints return 404.
 *   • No role (including MASTER/DME/AME) can reach them.
 *
 * Flip to false for Phase 2 to re-enable the locomotive pages.
 * Must match backend env var PHASE1_COACH_ONLY (true/false string).
 */
export const PHASE1_COACH_ONLY = true;

/** Routes that are locomotive/operations-only and must be blocked in Phase 1 */
export const LOCO_ONLY_ROUTES = [
  "/dashboard",
  "/fleet",
  "/fleet/steam",
  "/fleet/diesel",
  "/fleet/register",
  "/inspection",
  "/ai-diagnosis",
  "/live",
  "/passport",
  "/maintenance",
  "/reports",
  "/analytics",
  "/settings",
];

/** Returns true if a given pathname is a loco-only route */
export function isLocoOnlyRoute(pathname) {
  if (!PHASE1_COACH_ONLY) return false;
  return LOCO_ONLY_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/") || pathname.startsWith("/locomotive")
  );
}
