import { useEffect, useMemo, useState } from "react";
import { Search, Store } from "lucide-react";
import ShopCard from "@/components/shops/ShopCard";
import { fetchShops, INTERACTIVE_SHOPS, searchShops } from "@/services/shopService";

export default function ShopsPage() {
  const [shops, setShops] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchShops().then(setShops).finally(() => setLoading(false));
  }, []);

  const visibleShops = useMemo(() => searchShops(shops, query), [shops, query]);

  return (
    <section className="space-y-6" data-testid="shops-page">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#E9ECEF] bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#495057]"><Store className="h-3.5 w-3.5" /> Workshop network</div>
          <h2 className="text-2xl font-bold text-[#0F2747]">Shops</h2>
          <p className="mt-1 text-sm text-[#6C757D]">Find a workshop, open an available workspace, or start a conversation.</p>
        </div>
        <label className="relative block w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#ADB5BD]" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shops…" className="h-10 w-full rounded-lg border border-[#E9ECEF] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0F2747]" />
        </label>
      </div>
      {loading ? <div className="rounded-xl border border-[#E9ECEF] bg-white p-10 text-center text-sm text-[#6C757D]">Loading shops…</div> : (
        <>
          <p className="text-xs text-[#6C757D]">{visibleShops.length} shop{visibleShops.length === 1 ? "" : "s"} found · four workspaces are currently interactive.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleShops.map((shop) => <ShopCard key={shop.id || shop.slug} shop={shop} interactive={INTERACTIVE_SHOPS.includes(shop.slug)} />)}
          </div>
          {!visibleShops.length && <div className="rounded-xl border border-dashed border-[#DEE2E6] bg-white p-10 text-center text-sm text-[#6C757D]">No shops match that search.</div>}
        </>
      )}
    </section>
  );
}
