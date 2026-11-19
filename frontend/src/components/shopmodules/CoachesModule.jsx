/** CoachesModule - the coaches this shop holds, read from the backend, with defect work orders and MOH/POH working-day targets. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, ClipboardCheck, CalendarClock, IdCard } from "lucide-react";
import { toast } from "sonner";
import { fetchPassportOverview, receiveCoachInShop, releaseHolding, useLive } from "@/services/cwService";
import { useShopCoaches } from "@/services/shopCoaches";
import { SCHEDULE_BY_ID } from "@/data/maintenanceSchedules";
import { addWorkingDays, useCalendars, workingDaysBetween } from "@/services/calendarService";
import DefectWorkOrders, { DefectPill } from "./DefectWorkOrders";
import { Card, ModuleHeader, StatusPill, btnGhost, btnPrimary, fmtDate, inputCls } from "./ui";

const JOB_STATUS = ["Pending", "In progress", "Blocked", "Completed"];
const CATEGORIES = ["Repair", "MOH", "POH"];
const STATUS_TONE = { FIT: "bg-emerald-50 text-emerald-700", DUE_SOON: "bg-amber-50 text-amber-700", ATTENTION: "bg-orange-50 text-orange-700", NOT_FIT: "bg-rose-50 text-rose-700" };

export default function CoachesModule({ shopSlug }) {
  const [coaches, setCoaches, { loading, error, reload }] = useShopCoaches(shopSlug);
  const { calendars } = useCalendars();
  const { data: fleet } = useLive(fetchPassportOverview, []);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ coach_id: "", category: "Repair", arrival_date: new Date().toISOString().slice(0, 10), job: "" });
  const direct = !["cw-tdh-shed", "carriage-wagon"].includes(shopSlug); // those two are fed by examinations / the MOH-POH register
  const status = useMemo(() => Object.fromEntries((fleet || []).map((f) => [f.coach_id, f])), [fleet]);

  async function add(e) {
    e.preventDefault();
    try { await receiveCoachInShop({ shop_slug: shopSlug, ...form }); toast.success("Coach received into the shop"); setAdding(false); reload(); } catch (err) { toast.error(err.message); }
  }
  const rows = coaches.map((c) => {
    const sched = SCHEDULE_BY_ID[c.category];
    const arrival = c.arrival ? new Date(`${c.arrival}T00:00:00`) : null;
    return { ...c, target: sched?.workingDays && arrival ? addWorkingDays(arrival, sched.workingDays, calendars) : null, used: arrival ? workingDaysBetween(arrival, new Date(), calendars) : 0, allowance: sched?.workingDays };
  });

  return (
    <section className="space-y-5" data-testid="coaches-module">
      <ModuleHeader title="Coaches" subtitle={shopSlug === "cw-tdh-shed" ? "All in-service coaches kept at the running shed for Daily, A, B and C examinations. Live from the server." : "Coaches held by this shop and defect work orders sent to it, read live from the server."}
        actions={direct && <button className={btnPrimary} onClick={() => setAdding((v) => !v)}><Plus className="h-3.5 w-3.5" /> Receive coach</button>} />
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] text-rose-800">Cannot reach the HeritageX server ({error.message}). Start the backend and sign in again.</p>}
      {adding && (
        <Card className="p-4"><form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2"><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Coach (from fleet register)</label>
            <select required value={form.coach_id} onChange={(e) => setForm({ ...form, coach_id: e.target.value })} className={inputCls}><option value="">Select coach…</option>{(fleet || []).filter((f) => f.service_status !== "STATIC").map((f) => <option key={f.coach_id} value={f.coach_id}>{f.coach_number} — {f.coach_type}</option>)}</select></div>
          <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Arrival date</label><input type="date" value={form.arrival_date} onChange={(e) => setForm({ ...form, arrival_date: e.target.value })} className={inputCls} /></div>
          <div className="sm:col-span-2 lg:col-span-4"><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Job for this shop</label><input value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })} className={inputCls} /></div>
          <div className="flex items-end gap-2"><button className={btnPrimary}>Add coach</button><button type="button" className={btnGhost} onClick={() => setAdding(false)}>Cancel</button></div>
        </form></Card>)}
      {loading ? <Card className="p-10 text-center text-sm text-[#66788a]">Loading coaches from the server…</Card> : rows.length === 0 ? <Card className="p-10 text-center text-sm text-[#66788a]">No coaches in this shop right now.</Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((c) => (
            <Card key={c.id} className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="font-bold text-[#203246]">Coach {c.coach}</h3><p className="text-[11px] text-[#66788a]">{c.type} · {c.category}{c.arrival ? ` · Arrived ${fmtDate(c.arrival)}` : ""}</p></div>
                <div className="flex flex-col items-end gap-1">{status[c.coach_id] && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[status[c.coach_id].service_status] || "bg-slate-100 text-slate-600"}`}>{status[c.coach_id].service_status.replace("_", " ")}</span>}
                  {c.assignmentId && <StatusPill status={c.jobStatus} />}</div>
              </div>
              {c.job && <p className="text-[12px] text-[#334b60]"><b>Job:</b> {c.job}</p>}
              {c.target && <p className="flex items-center gap-1.5 rounded-lg bg-[#f1f9f8] px-3 py-2 text-[12px] text-[#146e6c]"><CalendarClock className="h-3.5 w-3.5" /> {c.category} allows {c.allowance} working days · target <b>{fmtDate(c.target.toISOString())}</b> · {Math.min(c.used, c.allowance)} used{c.used > c.allowance ? <b className="text-red-600"> · overrun by {c.used - c.allowance}</b> : ""}</p>}
              {c.workOrders.length > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px]"><p className="mb-1 font-bold text-amber-900">{c.workOrders.length} defect work order(s) for this shop</p>{c.workOrders.map((w) => <div key={w.id} className="flex items-center justify-between gap-2 py-0.5"><span className="truncate">{w.item_text}</span><DefectPill status={w.status} /></div>)}</div>}
              <div className="flex flex-wrap items-center gap-2">
                {c.assignmentId && <select value={c.jobStatus} onChange={(e) => setCoaches((p) => p.map((x) => (x.id === c.id ? { ...x, jobStatus: e.target.value } : x)))} className={`${inputCls} !w-auto text-[12px] font-semibold`} aria-label="Job status">{JOB_STATUS.map((s) => <option key={s}>{s}</option>)}</select>}
                <Link to={`/coach-passport/${c.coach_id}`} className={btnGhost}><IdCard className="h-3.5 w-3.5" /> Passport</Link>
                <Link to={`/shops/${shopSlug}/inspection?coach=${c.coach_id}`} className={btnGhost}><ClipboardCheck className="h-3.5 w-3.5" /> Inspect</Link>
                {c.assignmentId && !c.visitId && direct && <button onClick={async () => { if (window.confirm(`Release coach ${c.coach} from this shop?`)) { try { await releaseHolding(c.assignmentId); reload(); } catch (e) { toast.error(e.message); } } }} className="rounded-lg p-2 text-[#adb5bd] hover:bg-rose-50 hover:text-rose-600" aria-label="Release coach"><Trash2 className="h-4 w-4" /></button>}
              </div>
            </Card>))}
        </div>)}
      <div><h3 className="mb-2 text-sm font-bold text-[#0F2747]">Defect work orders for this shop</h3><DefectWorkOrders shopSlug={shopSlug} canAct={direct || true} /></div>
    </section>
  );
}
