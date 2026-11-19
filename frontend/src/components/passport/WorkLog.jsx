/** Coach Passport: the MOH / POH work log. Built from the shops' Daily Work Reports - nothing is typed here. */
import { useEffect, useState } from "react";
import { apiRequest } from "@/services/apiClient";
import { Card, fmtDate } from "@/components/shopmodules/ui";

const TYPE_STYLE = { POH: "bg-indigo-100 text-indigo-800", MOH: "bg-teal-100 text-teal-800" };

export default function WorkLog({ coachId }) {
  const [data, setData] = useState(null); const [error, setError] = useState("");
  useEffect(() => { apiRequest(`/work-log/${coachId}`).then(setData).catch((e) => setError(e.message)); }, [coachId]);
  if (error) return <Card className="p-4 text-[13px] text-rose-700">{error}</Card>;
  if (!data) return null;
  const visits = data.visits.filter((v) => v.shops.length > 0);
  return (
    <Card className="space-y-4 p-4" data-testid="work-log">
      <h3 className="text-sm font-bold text-[#0F2747]">MOH / POH work log</h3>
      {visits.length === 0 && <p className="text-[12px] text-[#66788a]">No shop has recorded work on this coach yet. Entries appear here automatically when a shop SSE records a Daily Work Report.</p>}
      {visits.map((v) => (
        <div key={v.visit_id} className="space-y-3">
          <p className="text-[13px] font-bold text-[#203246]"><span className={`mr-2 rounded px-2 py-0.5 text-[11px] ${TYPE_STYLE[v.visit_type]}`}>{v.visit_type}</span>{v.visit_no} · arrived {fmtDate(v.arrival_date)} · {v.status.replaceAll("_", " ").toLowerCase()}</p>
          {v.shops.map((s) => (
            <details key={s.shop_slug} className="rounded-lg border border-[#e7edf3]" open>
              <summary className="cursor-pointer px-3 py-2 text-[13px] font-semibold text-[#0F2747]">{s.shop_name} <span className="font-normal text-[#66788a]">· {s.hours} h in total</span></summary>
              <div className="overflow-x-auto px-3 pb-3">
                {s.days.map((d) => (
                  <div key={d.date} className="mt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#66788a]">{fmtDate(d.date)} · SSE {d.sse}{d.submitted ? "" : " · not yet submitted"}</p>
                    <table className="mt-1 w-full text-[12px]"><tbody>
                      {d.entries.map((e, i) => (
                        <tr key={i} className={`border-t border-[#f1f4f6] ${e.withdrawn ? "text-[#9aa7b4] line-through" : ""}`}>
                          <td className="py-1.5 pr-3">{e.work}{e.manual_ref && <span className="ml-1 text-[10px] text-[#8795a5]">({e.manual_ref})</span>}</td>
                          <td className="whitespace-nowrap py-1.5 pr-3 font-mono">{e.tech_code}</td><td className="whitespace-nowrap py-1.5 pr-3">{e.tech_name}</td>
                          <td className="whitespace-nowrap py-1.5 pr-3">{e.hours} h</td><td className="py-1.5">{e.withdrawn ? "withdrawn" : e.status}{e.hold_reason ? ` — ${e.hold_reason}` : ""}</td>
                        </tr>))}
                    </tbody></table>
                  </div>))}
              </div>
            </details>))}
        </div>))}
    </Card>
  );
}
