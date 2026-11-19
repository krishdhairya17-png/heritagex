import { TrainFront } from "lucide-react";
import { Link } from "react-router-dom";

function statusClass(status) {
  return status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800";
}

export default function CoachesTable({ coaches, loading }) {
  if (loading) return <div className="rounded-xl border border-[#E9ECEF] bg-white p-10 text-center text-sm text-[#6C757D]">Loading coaches…</div>;
  if (!coaches.length) return <div className="rounded-xl border border-dashed border-[#DEE2E6] bg-white p-10 text-center text-sm text-[#6C757D]">No imported coaches match these filters.</div>;

  return <div className="overflow-hidden rounded-xl border border-[#E9ECEF] bg-white">
    <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm">
      <thead className="bg-[#F8F9FA] text-[10px] font-bold uppercase tracking-wider text-[#6C757D]"><tr>{["Coach", "Type", "Built", "Brake / bearing", "Seats", "Heritage", "Status"].map((header) => <th key={header} className="px-4 py-3">{header}</th>)}</tr></thead>
      <tbody>{coaches.map((coach) => <tr key={coach.id || coach.coach_no} className="border-t border-[#F1F3F5] hover:bg-[#F8F9FA]">
        <td className="px-4 py-3 font-semibold text-[#0F2747]"><div className="flex items-center gap-2"><TrainFront className="h-4 w-4 text-[#C89B3C]" />{coach.id ? <Link to={`/coach-passport/${coach.id}`} className="underline decoration-dotted">{coach.coach_no}</Link> : coach.coach_no}</div>{coach.sl_no && <div className="mt-0.5 pl-6 text-[10px] font-normal text-[#ADB5BD]">Record {coach.sl_no}</div>}</td>
        <td className="px-4 py-3 text-[#495057]">{coach.type || "—"}</td>
        <td className="px-4 py-3 text-[#495057]">{coach.built_year || "—"}{coach.built_at ? ` · ${coach.built_at}` : ""}</td>
        <td className="px-4 py-3 text-[#495057]">{coach.brake_type || "—"} / {coach.bearing_type || "—"}</td>
        <td className="px-4 py-3 text-[#495057]">{coach.seating_capacity ?? "—"}</td>
        <td className="px-4 py-3">{coach.is_heritage ? <span className="rounded-full bg-[#FFF3CD] px-2 py-1 text-[11px] font-bold text-[#856404]">Heritage</span> : <span className="text-xs text-[#ADB5BD]">—</span>}</td>
        <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass(coach.status)}`}>{coach.status || "ACTIVE"}</span></td>
      </tr>)}</tbody>
    </table></div>
  </div>;
}
