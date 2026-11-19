/** CoachPassport - one live passport per coach: last POH, MOH, Schedules A/B/C and Daily, open / fixed defects, location, visits and memos. */
import { Link, useParams } from "react-router-dom";
import WorkLog from "@/components/passport/WorkLog";
import { ArrowLeft, Printer, IdCard, MapPin } from "lucide-react";
import DhrLogo, { DHR_LOGO_SVG } from "@/components/DhrLogo";
import { fetchPassport, useLive } from "@/services/cwService";
import { DefectPill } from "@/components/shopmodules/DefectWorkOrders";
import { Card, btnGhost, fmtDate, fmtDateTime } from "@/components/shopmodules/ui";
import { escapeHtml, printHtml, printStamp } from "@/lib/printMemo";

const TONE = { ok: "border-emerald-200 bg-emerald-50 text-emerald-800", due_soon: "border-amber-200 bg-amber-50 text-amber-800", overdue: "border-orange-300 bg-orange-50 text-orange-800", barred: "border-rose-300 bg-rose-50 text-rose-800", no_record: "border-slate-200 bg-slate-50 text-slate-600" };
const LABEL = { ok: "Up to date", due_soon: "Due soon", overdue: "Overdue", barred: "Not to be used in service", no_record: "No record" };
const SERVICE = { FIT: ["FIT FOR SERVICE", "bg-emerald-600"], DUE_SOON: ["DUE SOON", "bg-amber-500"], ATTENTION: ["ATTENTION", "bg-orange-600"], NOT_FIT: ["NOT FIT FOR SERVICE", "bg-rose-600"], IN_WORKSHOP: ["IN WORKSHOP", "bg-blue-600"], STATIC: ["STATIC", "bg-slate-500"] };

function printPassport(p) {
  const rows = p.schedules.map((s) => `<tr><td>${escapeHtml(s.label)}</td><td>${s.last_on ? fmtDate(s.last_on) : "—"}</td><td>${s.due_on ? fmtDate(s.due_on) : "—"}</td><td>${LABEL[s.status]}</td></tr>`).join("");
  const defects = p.open_defects.map((d) => `<tr><td>${escapeHtml(d.section_title)}: ${escapeHtml(d.description)}</td><td>${escapeHtml(d.assigned_shop_name)}</td><td>${escapeHtml(d.status)}</td></tr>`).join("") || '<tr><td colspan="3">No open defects</td></tr>';
  printHtml(`<!doctype html><html><head><meta charset="utf-8"/><title>Coach ${escapeHtml(p.coach.coach_number)} passport</title><style>@page{size:A4;margin:14mm}body{font:10.5pt Arial;color:#111}.b{display:flex;gap:12px;align-items:center;border-bottom:2px solid #0F2747;padding-bottom:6px}.b svg{height:58px;width:auto;color:#0F2747}h1{margin:0;font-size:16pt;color:#0F2747}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border:1px solid #777;padding:3px 6px;font-size:9.5pt;text-align:left}th{background:#eef1f4}</style></head><body>
  <div class="b">${DHR_LOGO_SVG}<div><h1>Coach Passport — ${escapeHtml(p.coach.coach_number)}</h1><div>Darjeeling Himalayan Railway · ${escapeHtml(p.coach.coach_type)} · built ${p.coach.built_year} ${escapeHtml(p.coach.built_at || "")}</div></div></div>
  <p><b>Status:</b> ${SERVICE[p.service_status][0]} &nbsp; <b>Location:</b> ${escapeHtml(p.location.label)}</p>
  <table><tr><th>Examination</th><th>Last done</th><th>Next due</th><th>Status</th></tr>${rows}</table><table><tr><th>Open defect</th><th>Shop</th><th>Status</th></tr>${defects}</table><p style="font-size:8.5pt;color:#555">Printed ${printStamp(new Date())} from live data.</p></body></html>`);
}

export default function CoachPassport() {
  const { id } = useParams();
  const { data: p, error, loading } = useLive(() => fetchPassport(id), [id], 10000);
  if (loading) return <Card className="p-10 text-center text-sm text-[#66788a]">Loading passport…</Card>;
  if (error && !p) return <Card className="p-10 text-center text-sm text-rose-700">{error.message}</Card>;
  const [svcLabel, svcColor] = SERVICE[p.service_status];
  const byId = Object.fromEntries(p.schedules.map((s) => [s.id, s]));
  return (
    <section className="space-y-5" data-testid="coach-passport">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4"><Link to="/workshop/coaches" className="rounded-lg p-2 text-[#0F2747] hover:bg-white" aria-label="Back"><ArrowLeft className="h-4 w-4" /></Link><DhrLogo className="h-14 w-auto" />
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-[#66788a]"><IdCard className="mr-1 inline h-3 w-3" />Coach passport · live</p><h2 className="text-2xl font-bold text-[#0F2747]">Coach {p.coach.coach_number} <span className="text-base font-normal text-[#66788a]">{p.coach.coach_type}</span></h2>
            <p className="text-[12px] text-[#66788a]">Built {p.coach.built_year}{p.coach.built_at ? ` · ${p.coach.built_at}` : ""} · {p.coach.brake_type || "—"} / {p.coach.bearing_type || "—"} · {p.coach.is_heritage ? "Heritage" : "Non-heritage"}</p></div></div>
        <div className="flex items-center gap-2"><span className={`rounded-lg px-3 py-1.5 text-[12px] font-black text-white ${svcColor}`}>{svcLabel}</span><button className={btnGhost} onClick={() => printPassport(p)}><Printer className="h-3.5 w-3.5" /> Print</button></div>
      </div>
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 text-[13px]"><span><MapPin className="mr-1 inline h-3.5 w-3.5" /><b>{p.location.label}</b> · {p.location.note}</span>
        {p.active_visit && <span>Target <b>{fmtDate(p.active_visit.target_date)}</b> · {p.active_visit.working_days_used}/{p.active_visit.allowance_days} working days used</span>}<span className="text-[11px] text-[#66788a]">Updated {fmtDateTime(p.generated_at)}</span></Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {["POH", "MOH", "C", "B", "A", "daily"].map((k) => { const s = byId[k]; return (
          <Card key={k} className={`border p-4 ${TONE[s.status]}`}><p className="text-[11px] font-bold uppercase tracking-wider opacity-70">{k === "POH" ? "Last POH" : k === "MOH" ? "Last MOH" : s.short}</p>
            <p className="mt-1 text-xl font-black">{s.last_on ? fmtDate(s.last_on) : "No record"}</p>
            <p className="text-[12px]">{s.due_on ? `Next due ${fmtDate(s.due_on)} · ${s.days_left >= 0 ? `${s.days_left} day(s) left` : `overdue ${-s.days_left} day(s)`}` : "—"}</p><p className="mt-1 text-[11px] font-bold">{LABEL[s.status]}</p></Card>); })}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4"><h3 className="mb-2 text-sm font-bold text-[#0F2747]">Open defects ({p.open_defects.length})</h3>
          {p.open_defects.length === 0 ? <p className="text-[12px] text-emerald-700">No open defects.</p> : p.open_defects.map((d) => <div key={d.id} className="border-t border-[#f1f4f6] py-2 text-[12px]"><div className="flex items-center justify-between gap-2"><b>{d.section_title}</b><DefectPill status={d.status} /></div><p>{d.description}</p><p className="text-[11px] text-[#66788a]">{d.severity} · with {d.assigned_shop_name} · {d.memo_number}</p></div>)}
          {p.rectified_defects.length > 0 && <><h4 className="mb-1 mt-4 text-[12px] font-bold text-[#66788a]">Recently fixed</h4>{p.rectified_defects.map((d) => <div key={d.id} className="flex items-center justify-between gap-2 border-t border-[#f1f4f6] py-1.5 text-[12px]"><span className="truncate">{d.section_title}: {d.description}</span><span className="shrink-0 text-[11px] text-[#66788a]">{d.assigned_shop_name} · {fmtDate(d.rectified_at)} <DefectPill status="Rectified" /></span></div>)}</>}</Card>
        <Card className="p-4"><h3 className="mb-2 text-sm font-bold text-[#0F2747]">Examination history</h3>{p.examinations.slice(0, 12).map((e) => <div key={e.id} className="flex items-center justify-between border-t border-[#f1f4f6] py-1.5 text-[12px]"><span><b>{e.schedule === "daily" ? "Daily" : e.schedule}</b> · {fmtDate(e.examined_on)}</span><span className="text-[#66788a]">{e.examiner_name} · {e.fit ? "Fit" : `${e.defects_count} defect(s)`}</span></div>)}</Card>
        <Card className="p-4"><h3 className="mb-2 text-sm font-bold text-[#0F2747]">MOH / POH visits</h3>{p.visits.length === 0 ? <p className="text-[12px] text-[#66788a]">No workshop visits recorded.</p> : p.visits.map((v) => <div key={v.id} className="flex items-center justify-between border-t border-[#f1f4f6] py-1.5 text-[12px]"><span><b>{v.visit_no}</b> · arrived {fmtDate(v.arrival_date)}</span><span className="text-[#66788a]">{v.status === "COMPLETED" ? `Completed ${fmtDate(v.completed_on)}` : v.status.replaceAll("_", " ")}</span></div>)}</Card>
        <Card className="p-4"><h3 className="mb-2 text-sm font-bold text-[#0F2747]">Memos on this coach</h3>{p.memos.length === 0 ? <p className="text-[12px] text-[#66788a]">None.</p> : p.memos.slice(0, 12).map((m) => <div key={m.id} className="border-t border-[#f1f4f6] py-1.5 text-[12px]"><div className="flex justify-between gap-2"><span className="font-mono text-[11px]">{m.memo_number}</span><span className="font-bold">{m.status}</span></div><span className="text-[#66788a]">{m.sender_shop_name} → {m.receiver_shop_name}: {m.component_name}</span></div>)}</Card>
      </div>
      {/* Paint History Card (§3.13) */}
      <Card className="p-4" data-testid="paint-history-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-[#f1f4f6] pb-2">
          <h3 className="text-sm font-bold text-[#0F2747]">Paint History & Livery (Ch. 11)</h3>
          {p.paint_history?.next_a_due_window && (
            <span className="rounded bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-900 border border-purple-200">
              Next Procedure A Window: {p.paint_history.next_a_due_window.from} – {p.paint_history.next_a_due_window.to}
            </span>
          )}
        </div>
        {!p.paint_history?.jobs || p.paint_history.jobs.length === 0 ? (
          <p className="text-[12px] text-[#66788a]">No Paint Shop records logged for this coach.</p>
        ) : (
          <div className="divide-y divide-[#f1f4f6] text-[12px]">
            {p.paint_history.jobs.map((j) => (
              <div key={j.id} className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0F2747]">Procedure {j.procedure_type}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-700">{j.status}</span>
                    {j.water_tightness_test_result === "PASSED" && (
                      <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[10px] font-bold text-blue-800">Water Test Passed</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#66788a] mt-0.5">
                    Started: {fmtDate(j.started_at)} · Completed: {fmtDate(j.completed_at)}
                  </p>
                </div>
                <div className="text-right text-[11px]">
                  <p><b>Return Date Marking:</b> <span className="font-mono text-[#0F2747] font-bold">{j.return_date || j.return_date_marking || "—"}</span></p>
                  <p className="text-[#66788a]">Tare: {j.tare_weight_t || "7.5"} t · Drawing: {j.drawing_ref || "CSC-970"}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <WorkLog coachId={id} />
    </section>
  );
}
