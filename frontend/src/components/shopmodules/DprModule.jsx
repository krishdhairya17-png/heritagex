/**
 * DprModule — Daily Progress Report for shops that do not have a bespoke report.
 * Shows the working days from the published calendar and how many reports have been filed.
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useStored, newId, load } from "@/lib/localDb";
import { useShopCoaches } from "@/services/shopCoaches";
import { fetchMemos } from "@/services/memoService";
import { LOCAL_SHOPS } from "@/services/shopService";
import { useCalendars, workingDayStats, isWorkingDay, ymd } from "@/services/calendarService";
import { getProfile } from "@/lib/rbac";
import { currentRole } from "@/lib/identity";
import WorkingDaysBanner from "./WorkingDaysBanner";
import { Card, ModuleHeader, StatusPill, btnGhost, btnPrimary, fmtDate, inputCls } from "./ui";

const STATUSES = ["Not started", "In progress", "Completed", "Blocked"];
const blank = (date) => ({ date, status: "Draft", manpower: "", rows: [], notes: "" });

export default function DprModule({ shopSlug }) {
  const profile = getProfile(currentRole());
  const shop = LOCAL_SHOPS.find((s) => s.slug === shopSlug);
  const [date, setDate] = useState(ymd(new Date()));
  const [report, setReport] = useStored(`dpr:${shopSlug}:${date}`, blank(date));
  const [coaches] = useShopCoaches(shopSlug);
  const { calendars } = useCalendars();
  const [memos, setMemos] = useState([]);
  const [, force] = useState(0);
  useEffect(() => { if (shop) fetchMemos(shop.id).then(setMemos).catch(() => {}); }, [shop?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = new Date(`${date}T00:00:00`);
  const working = isWorkingDay(d, calendars);
  const stats = workingDayStats(d.getFullYear(), d.getMonth() + 1, calendars, new Date());
  const submitted = report.status === "Submitted";

  // How many working days this month already have a submitted report.
  const filed = useMemo(() => {
    let n = 0; const last = d.getFullYear() === new Date().getFullYear() && d.getMonth() === new Date().getMonth() ? new Date().getDate() : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= last; day++) { const key = ymd(new Date(d.getFullYear(), d.getMonth(), day)); if (load(`dpr:${shopSlug}:${key}`, null)?.status === "Submitted") n++; }
    return n;
  }, [shopSlug, date, report.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (change) => setReport((r) => ({ ...r, ...change }));
  const patchRow = (id, change) => patch({ rows: report.rows.map((r) => (r.id === id ? { ...r, ...change } : r)) });
  const addRow = (row = {}) => patch({ rows: [...report.rows, { id: newId("r"), ref: "", job: "", planned: "", done: "", status: "In progress", remarks: "", ...row }] });

  function autofill() {
    const have = new Set(report.rows.map((r) => r.ref));
    const fresh = [
      ...coaches.filter((c) => (c.steps ? c.steps.some((s) => s.status === "In progress") : c.jobStatus === "In progress")).map((c) => ({ ref: c.coach, job: c.job || `${c.category} work — ${c.steps?.find((s) => s.status === "In progress")?.label || "in shop"}` })),
      ...memos.filter((m) => m.from_shop_id !== shop?.id && m.recipients.some((r) => r.shop_id === shop?.id && (r.status === "Received" || r.status === "In progress"))).map((m) => ({ ref: m.ref_no, job: m.subject })),
    ].filter((r) => !have.has(r.ref));
    if (!fresh.length) return toast.info("Nothing new to add — all active coaches and confirmed memos are already listed.");
    patch({ rows: [...report.rows, ...fresh.map((r) => ({ id: newId("r"), planned: "", done: "", status: "In progress", remarks: "", ...r }))] });
    toast.success(`${fresh.length} row(s) added from active coaches and confirmed memos`);
  }
  function submit() {
    if (!report.rows.length) return toast.error("Add at least one job before submitting.");
    patch({ status: "Submitted", submitted_at: new Date().toISOString(), submitted_by: profile.name });
    toast.success(`Daily progress report for ${fmtDate(date)} submitted`); force((x) => x + 1);
  }
  const num = (v) => (v === "" ? "" : Math.max(0, Number(v)));

  return (
    <section className="space-y-5" data-testid="dpr-module">
      <ModuleHeader title="Daily progress report" subtitle={`${shop?.name || "Shop"} — work done each working day. Jobs can be pulled in from active coaches and memos you have confirmed.`}
        actions={<input type="date" value={date} max={ymd(new Date())} onChange={(e) => e.target.value && setDate(e.target.value)} className={`${inputCls} !w-auto`} aria-label="Report date" />} />
      <WorkingDaysBanner />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Reports filed", `${filed}`, "this month"], ["Working days so far", stats.elapsed, "per calendar"], ["Missed", Math.max(0, stats.elapsed - filed), "working days without a report"], ["This report", submitted ? "Submitted" : "Draft", fmtDate(date)]].map(([l, v, s]) => <Card key={l} className="p-4"><p className="text-[12px] text-[#66788a]">{l}</p><p className="mt-1 text-xl font-black text-[#203246]">{v}</p><p className="text-[11px] text-[#66788a]">{s}</p></Card>)}
      </div>
      {!working && <p className="rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-[13px] text-slate-700">{fmtDate(date)} is not a working day in the published calendar. You can still record work if the shop was open.</p>}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={submitted ? "Completed" : "Pending"} /><span className="text-[12px] text-[#66788a]">{submitted ? `Submitted by ${report.submitted_by}` : "Draft — not yet submitted"}</span>
          <label className="ml-auto flex items-center gap-2 text-[12px] font-semibold text-[#334b60]">Manpower present <input type="number" min="0" disabled={submitted} value={report.manpower} onChange={(e) => patch({ manpower: num(e.target.value) })} className={`${inputCls} !w-20`} /></label>
        </div>
        <div className="overflow-x-auto rounded-lg border border-[#dfe6ee]">
          <table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Coach / memo", "Job", "Planned", "Done", "Status", "Remarks", ""].map((h) => <th key={h} className="px-3 py-2.5 whitespace-nowrap">{h}</th>)}</tr></thead>
            <tbody>{report.rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-[#66788a]">No jobs recorded for this day.</td></tr>}
              {report.rows.map((r) => <tr key={r.id} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2"><input disabled={submitted} value={r.ref} onChange={(e) => patchRow(r.id, { ref: e.target.value })} className={`${inputCls} !w-36 text-[12px]`} /></td>
                <td className="px-3 py-2"><input disabled={submitted} value={r.job} onChange={(e) => patchRow(r.id, { job: e.target.value })} className={`${inputCls} !w-52 text-[12px]`} /></td>
                <td className="px-3 py-2"><input type="number" min="0" disabled={submitted} value={r.planned} onChange={(e) => patchRow(r.id, { planned: num(e.target.value) })} className={`${inputCls} !w-16 text-[12px]`} /></td>
                <td className="px-3 py-2"><input type="number" min="0" disabled={submitted} value={r.done} onChange={(e) => patchRow(r.id, { done: num(e.target.value) })} className={`${inputCls} !w-16 text-[12px]`} /></td>
                <td className="px-3 py-2"><select disabled={submitted} value={r.status} onChange={(e) => patchRow(r.id, { status: e.target.value })} className={`${inputCls} !w-auto text-[12px]`}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="px-3 py-2"><input disabled={submitted} value={r.remarks} onChange={(e) => patchRow(r.id, { remarks: e.target.value })} className={`${inputCls} !w-44 text-[12px]`} /></td>
                <td className="px-3 py-2">{!submitted && <button onClick={() => patch({ rows: report.rows.filter((x) => x.id !== r.id) })} className="rounded p-1.5 text-[#adb5bd] hover:bg-rose-50 hover:text-rose-600" aria-label="Remove row"><Trash2 className="h-4 w-4" /></button>}</td></tr>)}</tbody></table>
        </div>
        <textarea disabled={submitted} value={report.notes} onChange={(e) => patch({ notes: e.target.value })} rows={2} placeholder="Notes for the day (shortages, breakdowns, safety)…" className={`${inputCls} resize-none`} />
        <div className="flex flex-wrap gap-2">
          {!submitted ? <>
            <button className={btnGhost} onClick={() => addRow()}><Plus className="h-3.5 w-3.5" /> Add job</button>
            <button className={btnGhost} onClick={autofill}><Wand2 className="h-3.5 w-3.5" /> Add from active coaches & memos</button>
            <button className={btnPrimary} onClick={submit}>Submit daily progress report</button>
          </> : <button className={btnGhost} onClick={() => patch({ status: "Draft" })}>Re-open for correction</button>}
        </div>
      </Card>
    </section>
  );
}
