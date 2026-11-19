import { Navigate, useLocation } from "react-router-dom";
import CoordinationView from "@/components/shopmodules/CoordinationView";
import MemosModule from "@/components/shopmodules/MemosModule";
import CalendarModule from "@/components/shopmodules/CalendarModule";
import { getProfile } from "@/lib/rbac";
import { ADMIN_SHOP_SLUG, currentRole, shopPath } from "@/lib/identity";

/** /messages, /memos, /calendar — shop staff are sent to their own shop's page; officials act as Workshop Administration. */
export default function GlobalModulePage({ module }) {
  const location = useLocation();
  const home = getProfile(currentRole()).homeShopSlug;
  if (home) return <Navigate to={`${shopPath(home, module)}${location.search}`} replace />;
  if (module === "coordination") return <CoordinationView shopSlug={ADMIN_SHOP_SLUG} heading="Coordination" />;
  if (module === "memos") return <MemosModule shopSlug={ADMIN_SHOP_SLUG} />;
  return <CalendarModule shopSlug={ADMIN_SHOP_SLUG} />;
}
