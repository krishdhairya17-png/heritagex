/** Defect work orders sent to a shop from inspection checklists. The shop receives, starts and completes them; completion is reflected on the coach passport, inspection sheet and every shop list. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCheck, Wrench, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { fetchDefects, memoAction, useLive } from "@/services/cwService";
import { currentRole } from "@/lib/identity";
import { Card, btnGhost, btnPrimary, fmtDateTime, inputCls } from "./ui";

export const DEFECT_TONE = { "Memo sent": "bg-amber-50 text-amber-700 border-amber-200", Received: "bg-blue-50 text-blue-700 border-blue-200", "In progress": "bg-violet-50 text-violet-700 border-violet-200", Rectified: "bg-emerald-50 text-emerald-700 border-emerald-200", Open: "bg-rose-50 text-rose-700 border-rose-200" };
export const DefectPill = ({ status }) => <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${DEFECT_TONE[status] || DEFECT_TONE.Open}`}>{status === "Rectified" ? "Fixed" : status}</span>;
const SEV = { Critical: "text-red-700", Major: "text-amber-700", Minor: "text-slate-600" };

export default function DefectWorkOrders({ shopSlug, raisedBy, coachId, canAct = true, status = "open" }) {
  const { data, error, loading, reload } = useLive(() => fetchDefects({ shop: shopSlug, raised_by_shop: raisedBy, coach_id: coachId, status }), [shopSlug, raisedBy, coachId, status]);
  const [remark, setRemark] = useState({});
  const role = currentRole();
  const run = async (d, action, msg) => { try { await memoAction(d.memo_id, action, action === "complete" ? { remarks: remark[d.id] || "" } : {}); toast.success(msg); reload(); } catch (e) { toast.error(e.message); } };
  if (loading) return <Card className="p-6 text-center text-sm text-[#66788a]">Loading work orders…</Card>;
  if (error) return <Card className="p-6 text-center text-sm text-rose-700">Could not reach the server: {error.message}</Card>;
  if (!data?.length) return <Card className="p-8 text-center text-sm text-[#66788a]">No {status === "open" ? "pending " : ""}defect work orders.</Card>;
  return (
    <div className="space-y-3" data-testid="defect-work-orders">
      {data.map((d) => (
        <Card key={d.id} className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-mono text-[11px] text-[#66788a]">{d.memo_number} · from {d.raised_shop_slug === "cw-tdh-shed" ? "C&W/TDH running shed" : d.raised_shop_slug === "carriage-wagon" ? "C&W Shop/TDH" : d.raised_shop_slug}</p>
              <h4 className="font-bold text-[#0F2747]">Coach <Link className="underline" to={`/coach-passport/${d.coach_id}`}>{d.coach_number}</Link> · {d.section_title}</h4></div>
            <div className="flex items-center gap-2"><span className={`text-[11px] font-bold ${SEV[d.severity]}`}>{d.severity}</span><DefectPill status={d.status} /></div>
          </div>
          <p className="mt-2 text-[13px] text-[#334b60]"><b>Item:</b> {d.item_text}</p>
          <p className="text-[13px] text-[#334b60]"><b>Defect:</b> {d.description}</p>
          <p className="mt-1 text-[11px] text-[#66788a]">Raised by {d.raised_by_name} · {fmtDateTime(d.created_at)}{d.rectified_at && <> · fixed by {d.rectified_by} {fmtDateTime(d.rectified_at)}{d.rectification_remarks ? ` — ${d.rectification_remarks}` : ""}</>}</p>
          {canAct && d.status !== "Rectified" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {d.status === "Memo sent" && <button className={btnGhost} onClick={() => run(d, "receive", "Receipt confirmed")}><CheckCheck className="h-3.5 w-3.5" /> Confirm receipt</button>}
              {d.status !== "Memo sent" && <>
                <input className={`${inputCls} min-w-[200px] flex-1 text-[12px]`} placeholder="Work done (remark)" value={remark[d.id] || ""} onChange={(e) => setRemark({ ...remark, [d.id]: e.target.value })} />
                <button className={btnPrimary} onClick={() => run(d, "complete", "Marked fixed — updated on the coach everywhere")}><BadgeCheck className="h-3.5 w-3.5" /> Work completed</button></>}
              {d.status === "Received" && <span className="text-[11px] text-[#66788a]"><Wrench className="mr-1 inline h-3 w-3" />You can complete it directly once the work is done.</span>}
            </div>)}
        </Card>))}
    </div>
  );
}
