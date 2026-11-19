/**
 * MaterialsModule — materials requested / allocated for the coaches in this shop.
 */
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStored, newId } from "@/lib/localDb";
import { materialKey, materialSeed } from "@/data/shopSeeds";
import { useShopCoaches } from "@/services/shopCoaches";
import { LOCAL_SHOPS } from "@/services/shopService";
import { notifyShops } from "@/services/notificationService";
import { apiRequest } from "@/services/apiClient";
import { hasBackendSession, useLive } from "@/services/cwService";
import { Card, ModuleHeader, btnPrimary, btnGhost, fmtDate, inputCls } from "./ui";

const STATUSES = ["Requested", "Awaiting stores", "Allocated", "Issued", "Consumed"];
const TONE = { Requested: "bg-amber-50 text-amber-700 border-amber-200", "Awaiting stores": "bg-rose-50 text-rose-700 border-rose-200", Allocated: "bg-blue-50 text-blue-700 border-blue-200", Issued: "bg-emerald-50 text-emerald-700 border-emerald-200", Consumed: "bg-slate-100 text-slate-600 border-slate-200" };

export default function MaterialsModule({ shopSlug }) {
  // Signed in to the backend: materials live in the shop_materials table. Otherwise the old local store is used.
  const backend = hasBackendSession();
  const [localItems, setLocalItems] = useStored(materialKey(shopSlug), materialSeed(shopSlug));
  const live = useLive(() => (backend ? apiRequest(`/materials?shop=${encodeURIComponent(shopSlug)}`) : Promise.resolve([])), [shopSlug, backend]);
  const items = backend ? (live.data || []) : localItems;
  const setItems = setLocalItems;
  const [coaches] = useShopCoaches(shopSlug);
  const [filter, setFilter] = useState("All");
  const [form, setForm] = useState({ item: "", qty: 1, unit: "pcs", coach: "", status: "Requested" });
  const shop = LOCAL_SHOPS.find((s) => s.slug === shopSlug);
  const stores = LOCAL_SHOPS.find((s) => s.slug === "admin-stores");
  const visible = items.filter((m) => filter === "All" || m.status === filter);

  async function add(e) {
    e.preventDefault();
    if (!form.item.trim()) return;
    if (backend) {
      try { await apiRequest("/materials", { method: "POST", body: { shop: shopSlug, ...form, item: form.item.trim(), qty: Number(form.qty) || 1 } }); setForm({ ...form, item: "", qty: 1 }); live.reload(); toast.success("Material request saved and Stores notified"); } catch (err) { toast.error(err.message); }
      return;
    }
    const entry = { id: newId("M"), ...form, item: form.item.trim(), qty: Number(form.qty) || 1, requestedAt: new Date().toISOString() };
    setItems((p) => [entry, ...p]); setForm({ ...form, item: "", qty: 1 });
    if (stores && shop && stores.id !== shop.id) await notifyShops([stores.id], { type: "material", title: `${shop.name} requested material`, body: `${entry.qty} ${entry.unit} ${entry.item}${entry.coach ? ` for ${entry.coach}` : ""}`, metadata: { fromShopId: shop.id } }, shop.id);
    toast.success("Material request recorded and Stores notified");
  }
  return (
    <section className="space-y-5" data-testid="materials-module">
      <ModuleHeader title="Materials" subtitle="Material estimated, requested from Stores and allocated against each coach (workflow step 3 — estimation of materials)." />
      <Card className="p-4">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2"><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Material</label><input value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} required placeholder="e.g. Brake block (set of 4)" className={inputCls} /></div>
          <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Qty</label><input type="number" min="1" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className={inputCls} /></div>
          <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Unit</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputCls} /></div>
          <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Coach</label><select value={form.coach} onChange={(e) => setForm({ ...form, coach: e.target.value })} className={inputCls}><option value="">— general —</option>{coaches.map((c) => <option key={c.id}>{c.coach}</option>)}</select></div>
          <div className="flex items-end"><button className={`${btnPrimary} w-full`}><Plus className="h-3.5 w-3.5" /> Request</button></div>
        </form>
      </Card>
      <div className="flex flex-wrap gap-2">{["All", ...STATUSES].map((s) => <button key={s} onClick={() => setFilter(s)} aria-pressed={filter === s} className={`rounded-full border px-3 py-1 text-[11px] font-bold ${filter === s ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{s}{s !== "All" && ` (${items.filter((m) => m.status === s).length})`}</button>)}</div>
      <Card className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Material", "Qty", "Unit", "Coach", "Requested", "Status", ""].map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-[#66788a]">No materials here.</td></tr>}
            {visible.map((m) => (
              <tr key={m.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                <td className="px-3 py-3 font-semibold text-[#203246]">{m.item}</td><td className="px-3 py-3">{m.qty}</td><td className="px-3 py-3 text-[#66788a]">{m.unit}</td><td className="px-3 py-3">{m.coach || "—"}</td><td className="px-3 py-3 text-[#66788a]">{fmtDate(m.requestedAt)}</td>
                <td className="px-3 py-3"><select value={m.status} onChange={(e) => (backend ? apiRequest(`/materials/${m.id}`, { method: "PATCH", body: { status: e.target.value } }).then(live.reload).catch((err) => toast.error(err.message)) : setItems((p) => p.map((x) => (x.id === m.id ? { ...x, status: e.target.value } : x))))} className={`rounded-full border px-2 py-1 text-[11px] font-bold ${TONE[m.status]}`} aria-label={`Status of ${m.item}`}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="px-3 py-3"><button onClick={() => (backend ? apiRequest(`/materials/${m.id}`, { method: "DELETE" }).then(live.reload).catch((err) => toast.error(err.message)) : setItems((p) => p.filter((x) => x.id !== m.id)))} className="rounded p-1.5 text-[#adb5bd] hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${m.item}`}><Trash2 className="h-4 w-4" /></button></td>
              </tr>))}
          </tbody>
        </table>
      </Card>
    </section>
  );
}
export { btnGhost };
