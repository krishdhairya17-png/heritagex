import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, MessageSquare } from "lucide-react";
import CarriageShop from "@/components/shops/CarriageShop";
import MachineShop from "@/components/shops/MachineShop";
import CarpenterShop from "@/components/shops/CarpenterShop";
import WeldingShop from "@/components/shops/WeldingShop";
import PaintShop from "@/components/shops/PaintShop";
import CoachesModule from "@/components/shopmodules/CoachesModule";
import MaterialsModule from "@/components/shopmodules/MaterialsModule";
import InspectionModule from "@/components/shopmodules/InspectionModule";
import CoordinationView from "@/components/shopmodules/CoordinationView";
import MemosModule from "@/components/shopmodules/MemosModule";
import CalendarModule from "@/components/shopmodules/CalendarModule";
import DprModule from "@/components/shopmodules/DprModule";
import Annexure3Module from "@/components/shopmodules/Annexure3Module";
import DailyWorkModule from "@/components/shopmodules/DailyWorkModule";
import { LOCAL_SHOPS } from "@/services/shopService";
import { getProfile } from "@/lib/rbac";
import { SHOP_MODULES } from "@/lib/shopModules";
import { actingShopSlug, currentRole, isOfficial, modulePath } from "@/lib/identity";

// IC/TDH (Workshop Administration) works from the administration shop, where the calendar lives.
const WORKSPACES = { "carriage-wagon": CarriageShop, "machine-shop": MachineShop, carpenter: CarpenterShop, welding: WeldingShop, "paint-shop": PaintShop, painting: PaintShop };
const DPR_TAB = { "machine-shop": "dpr", welding: "dpr", carpenter: "daily", "paint-shop": "dwr", painting: "dwr" };

export default function ShopDetail() {
  const { shopId, module = "" } = useParams();
  const shop = LOCAL_SHOPS.find((item) => item.slug === shopId);
  const role = currentRole();
  const profile = getProfile(role);
  if (!shop || !SHOP_MODULES.some((m) => m.id === module)) return <Navigate to="/workshop/shops" replace />;
  const permitted = role === "MASTER" || profile.scope === "all" || profile.homeShopSlug === shopId || profile.shops.includes(shop.name);
  if (!permitted) return <Navigate to={profile.homeShopSlug ? `/workshop/shops/${profile.homeShopSlug}` : "/workshop"} replace />;

  // Memos and conversations are sent *as* the signed-in person's own shop (officials act as Workshop Administration).
  const actor = isOfficial(role) ? actingShopSlug(role) : shopId;
  const Workspace = WORKSPACES[shopId];
  const current = SHOP_MODULES.find((m) => m.id === module);
  let content;
  switch (module) {
    case "coaches": content = <CoachesModule shopSlug={shopId} />; break;
    case "materials": content = <MaterialsModule shopSlug={shopId} />; break;
    case "inspection": content = <InspectionModule shopSlug={shopId} />; break;
    case "coordination": content = <CoordinationView shopSlug={actor} />; break;
    case "memos": content = <MemosModule shopSlug={actor} />; break;
    case "calendar": content = <CalendarModule shopSlug={shopId} />; break;
    case "forms": content = <Annexure3Module />; break;
    case "dwr": content = <DailyWorkModule shopSlug={shopId} />; break;
    case "dpr": content = Workspace && DPR_TAB[shopId] ? <Workspace initialTab={DPR_TAB[shopId]} /> : <DprModule shopSlug={shopId} />; break;
    default: content = Workspace ? <Workspace /> : (
      <div className="rounded-xl border border-dashed border-[#DEE2E6] bg-white p-10 text-center text-sm text-[#6C757D]">
        This shop's detailed workflow is still being prepared. Use the sidebar for its coaches, materials, inspection checklist, coordination, memos, calendar and daily progress report.
      </div>);
  }
  const fullWidthModule = ["coordination", "memos", "calendar", "forms"].includes(module);
  return (
    <section className="space-y-6" data-testid="shop-detail-page">
      <div className="flex flex-col gap-3 border-b border-[#E9ECEF] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {role === "MASTER" || profile.scope === "all" ? <Link to="/workshop/shops" aria-label="Back to shops" className="mt-1 rounded-lg p-2 text-[#0F2747] hover:bg-white"><ArrowLeft className="h-4 w-4" /></Link> : null}
          <div><div className="text-2xl">{shop.logo_emoji}</div><h2 className="mt-1 text-2xl font-bold text-[#0F2747]">{shop.name}{module && <span className="font-normal text-[#6C757D]"> · {current.label}</span>}</h2>{!module && <p className="mt-1 text-sm text-[#6C757D]">{shop.description}</p>}</div>
        </div>
        {isOfficial(role) && <Link to={`${modulePath("coordination")}?shop=${shop.slug}`} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#0F2747] px-4 py-2 text-sm font-bold text-[#0F2747] hover:bg-white"><MessageSquare className="h-4 w-4" /> Message this shop</Link>}
      </div>
      {fullWidthModule ? <div className="-mt-2">{content}</div> : content}
    </section>
  );
}
