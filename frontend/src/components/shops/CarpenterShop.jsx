/**
 * CarpenterShop — React component converted from "dasboard (1).html"
 * Sub-pages: inspection, work orders, daily report, verification
 */
import { useState, useCallback } from "react";
import WorkingDaysBanner from "@/components/shopmodules/WorkingDaysBanner";

const TABS = [
  { id: "inspection", label: "Inspection", icon: "🔍" },
  { id: "workorders", label: "Work Orders", icon: "📋" },
  { id: "daily", label: "Daily Report", icon: "📄" },
  { id: "verify", label: "Verification", icon: "✅" },
];

// ─── Static data ──────────────────────────────────────────────────────────────
const COACH_TYPES = ["Passenger coach", "Observation coach", "Service coach", "First class"];
const WORKMANSHIP_OPTS = ["Good", "Satisfactory", "Needs attention", "Rejected"];
const DEFECTS = ["Cracks in wood panels", "Loose seat frames", "Damaged floor boards", "Broken window frames", "Delaminated veneer", "Missing coach number boards", "Damaged roof boards"];

const INITIAL_WOs = [
  { id: "CWO-2026-001", coach: "DHR 14", item: "Seat frame replacement", assignee: "Craftsman A", priority: "High", status: "In progress", progress: 60, due: "2026-10-18" },
  { id: "CWO-2026-002", coach: "DHR 18", item: "Floor board renewal", assignee: "Craftsman B", priority: "Normal", status: "Assigned", progress: 10, due: "2026-10-22" },
  { id: "CWO-2026-003", coach: "DHR 21", item: "Window frame fitting", assignee: "Craftsman A", priority: "High", status: "Completed", progress: 100, due: "2026-10-15" },
];

const STATUS_COLOR = {
  "In progress": "bg-blue-50 text-blue-700 border-blue-200",
  "Assigned": "bg-amber-50 text-amber-700 border-amber-200",
  "Completed": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Waiting for material": "bg-rose-50 text-rose-700 border-rose-200",
};
const PRIORITY_COLOR = {
  "High": "bg-rose-50 text-rose-700",
  "Normal": "bg-slate-50 text-slate-600",
  "Critical": "bg-purple-50 text-purple-700",
};

function Pill({ children, color = "bg-slate-50 text-slate-600", border = false }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${border ? "border-current/20" : "border-transparent"} ${color}`}>{children}</span>;
}

// ─── Inspection Tab ───────────────────────────────────────────────────────────
function InspectionTab({ toast }) {
  const [coachId, setCoachId] = useState("");
  const [coachType, setCoachType] = useState(COACH_TYPES[0]);
  const [defectChecks, setDefectChecks] = useState(DEFECTS.map(() => false));
  const [workmanship, setWorkmanship] = useState(WORKMANSHIP_OPTS[0]);
  const [remarks, setRemarks] = useState("");
  const [inspector, setInspector] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!coachId.trim() || !inspector.trim()) { toast("Enter coach ID and inspector name."); return; }
    toast(`Inspection report saved for ${coachId}. ${defectChecks.filter(Boolean).length} defect(s) recorded.`);
    setCoachId(""); setRemarks(""); setInspector("");
    setDefectChecks(DEFECTS.map(() => false));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="text-[12px] font-semibold text-[#334b60]">Coach ID / Number *
          <input required value={coachId} onChange={(e) => setCoachId(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm font-normal outline-none focus:border-[#168c8c]" placeholder="e.g. DHR-14" />
        </label>
        <label className="text-[12px] font-semibold text-[#334b60]">Coach type
          <select value={coachType} onChange={(e) => setCoachType(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm bg-white">
            {COACH_TYPES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-[#334b60]">Inspector name *
          <input required value={inspector} onChange={(e) => setInspector(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm font-normal outline-none focus:border-[#168c8c]" placeholder="Inspector name" />
        </label>
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl p-4">
        <h3 className="font-semibold text-[#203246] text-[13px] mb-3">Defect checklist</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DEFECTS.map((d, i) => (
            <label key={i} className="flex items-center gap-2 text-[12px] cursor-pointer">
              <input type="checkbox" checked={defectChecks[i]} onChange={() => setDefectChecks((p) => p.map((c, k) => k === i ? !c : c))} className="w-4 h-4 accent-[#e05c32]" />
              <span className={defectChecks[i] ? "text-rose-700 font-semibold" : "text-[#334b60]"}>{d}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="text-[12px] font-semibold text-[#334b60]">Overall workmanship assessment
          <select value={workmanship} onChange={(e) => setWorkmanship(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm bg-white">
            {WORKMANSHIP_OPTS.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-[#334b60]">Remarks
          <input value={remarks} onChange={(e) => setRemarks(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm font-normal outline-none focus:border-[#168c8c]" placeholder="Additional remarks" />
        </label>
      </div>
      <div className="flex gap-3">
        <button type="button" onClick={() => toast("Draft saved")} className="px-4 py-2 rounded-lg border border-[#dfe6ee] bg-white text-[12px] font-bold">Save draft</button>
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#147f83] text-white text-[12px] font-bold">Submit inspection report</button>
      </div>
    </form>
  );
}

// ─── Work Orders Tab ──────────────────────────────────────────────────────────
function WorkOrdersTab({ workOrders, toast }) {
  const [q, setQ] = useState("");
  const filtered = q ? workOrders.filter((w) => [w.id, w.coach, w.item, w.assignee].join(" ").toLowerCase().includes(q.toLowerCase())) : workOrders;
  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search work orders…" className="border border-[#dfe6ee] rounded-lg px-3 py-2 text-[12px] w-64 outline-none focus:border-[#168c8c]" />
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
            <tr>{["WO#", "Coach", "Work item", "Assigned to", "Priority", "Due", "Progress", "Status"].map((h) => <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>)}</tr>
          </thead>
          <tbody>
            {filtered.map((wo) => (
              <tr key={wo.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                <td className="px-3 py-3 font-mono text-[11px] text-[#66788a]">{wo.id}</td>
                <td className="px-3 py-3 font-semibold text-[#203246]">{wo.coach}</td>
                <td className="px-3 py-3">{wo.item}</td>
                <td className="px-3 py-3 text-[#66788a]">{wo.assignee}</td>
                <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${PRIORITY_COLOR[wo.priority]}`}>{wo.priority}</span></td>
                <td className="px-3 py-3 font-mono text-[11px]">{wo.due}</td>
                <td className="px-3 py-3 w-28">
                  <div className="h-1.5 bg-[#e8f0f5] rounded-full"><div className="h-full bg-[#168c8c] rounded-full" style={{ width: `${wo.progress}%` }} /></div>
                  <span className="text-[10px] text-[#66788a]">{wo.progress}%</span>
                </td>
                <td className="px-3 py-3"><span className={`inline-flex border rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_COLOR[wo.status] || "bg-slate-50 text-slate-600 border-slate-200"}`}>{wo.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Daily Report Tab ─────────────────────────────────────────────────────────
function DailyReportTab({ toast }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [records, setRecords] = useState([
    { coach: "DHR 14", item: "Seat frame", craftsman: "Craftsman A", hrs: "6", progress: "60", notes: "" },
  ]);

  function addRow() { setRecords((p) => [...p, { coach: "", item: "", craftsman: "", hrs: "", progress: "0", notes: "" }]); }
  function updateRow(i, f, v) { setRecords((p) => p.map((r, ri) => ri !== i ? r : { ...r, [f]: v })); }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <label className="text-[12px] font-semibold text-[#334b60]">Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="ml-2 border border-[#dfe6ee] rounded-lg px-3 py-1.5 text-[12px]" />
        </label>
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
              <tr>{["Coach", "Work item", "Craftsman", "Hours", "Progress %", "Notes"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}</tr>
            </thead>
            <tbody>
              {records.map((r, i) => (
                <tr key={i} className="border-t border-[#f5f8fa]">
                  {["coach", "item", "craftsman", "hrs", "progress"].map((f) => (
                    <td key={f} className="px-3 py-2">
                      <input value={r[f]} onChange={(e) => updateRow(i, f, e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px] w-24 outline-none focus:border-[#168c8c]" />
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <input value={r.notes} onChange={(e) => updateRow(i, "notes", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px] w-40 outline-none focus:border-[#168c8c]" placeholder="Notes" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-3 py-3 border-t border-[#f5f8fa] flex gap-3">
          <button onClick={addRow} className="px-3 py-1.5 rounded-lg border border-[#dfe6ee] bg-white text-[12px] font-bold">+ Add row</button>
          <button onClick={() => toast("Daily report submitted for " + date)} className="px-3 py-1.5 rounded-lg bg-[#147f83] text-white text-[12px] font-bold">Submit report</button>
        </div>
      </div>
    </div>
  );
}

// ─── Verification Tab ─────────────────────────────────────────────────────────
const VERIFY_CHECKS = [
  "All work order items completed as specified",
  "Wood surfaces sanded, primed and sealed",
  "Seat frames secure and aligned",
  "Floor boards flush with no gaps",
  "Window frames fitted and operate freely",
  "Coach number boards legible and correctly positioned",
  "Internal finishes match DHR livery standards",
  "No bare wood exposed to weather",
];

function VerificationTab({ toast }) {
  const [checks, setChecks] = useState(VERIFY_CHECKS.map(() => false));
  const [certifier, setCertifier] = useState("");

  function handleVerify() {
    if (!certifier.trim()) { toast("Enter certifier name."); return; }
    if (checks.some((c) => !c)) { toast("All verification checks must be completed."); return; }
    toast(`Verification certified by ${certifier}. Ready for fitness clearance.`);
  }

  return (
    <div className="space-y-5 max-w-xl">
      <div className="bg-white border border-[#dfe6ee] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-[#203246] text-[13px]">Carpenter shop verification checklist</h3>
        {VERIFY_CHECKS.map((c, i) => (
          <label key={i} className="flex items-center gap-2 text-[12px] cursor-pointer">
            <input type="checkbox" checked={checks[i]} onChange={() => setChecks((p) => p.map((x, k) => k === i ? !x : x))} className="w-4 h-4 accent-[#168c8c]" />
            <span className={checks[i] ? "line-through text-[#66788a]" : "text-[#203246]"}>{c}</span>
          </label>
        ))}
      </div>
      <label className="block text-[12px] font-semibold text-[#334b60]">Certifier name *
        <input value={certifier} onChange={(e) => setCertifier(e.target.value)} className="mt-1.5 h-9 w-full border border-[#dfe6ee] rounded-lg px-3 text-sm font-normal outline-none focus:border-[#168c8c]" placeholder="Name and designation" />
      </label>
      <div className="flex gap-3">
        <button onClick={handleVerify} className="px-4 py-2 rounded-lg bg-[#147f83] text-white text-[12px] font-bold">Certify and pass</button>
        <button onClick={() => toast("Returned to shop for rework")} className="px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[12px] font-bold">Return for rework</button>
      </div>
      <p className="text-[11px] text-[#66788a]">{checks.filter(Boolean).length}/{VERIFY_CHECKS.length} checks completed</p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function CarpenterShop({ initialTab = "inspection" }) {
  const [tab, setTab] = useState(initialTab);
  const [workOrders] = useState(INITIAL_WOs);
  const [toast, setToast] = useState("");

  const showToast = useCallback((m) => { setToast(m); setTimeout(() => setToast(""), 3000); }, []);

  const stats = [
    { l: "Open work orders", v: workOrders.filter((w) => w.status !== "Completed").length },
    { l: "Coaches in shop", v: [...new Set(workOrders.map((w) => w.coach))].length },
    { l: "Completed today", v: workOrders.filter((w) => w.status === "Completed").length },
    { l: "Avg. progress", v: Math.round(workOrders.reduce((a, w) => a + w.progress, 0) / workOrders.length) + "%" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.l} className="bg-white border border-[#dfe6ee] rounded-xl p-4">
            <p className="text-[12px] text-[#66788a]">{s.l}</p>
            <p className="text-3xl font-black tracking-tight text-[#203246] mt-1">{s.v}</p>
          </div>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${tab === t.id ? "bg-[#e1f2ef] border-[#57afa4] text-[#126d66]" : "bg-white border-[#d1dce5] text-[#334b60] hover:bg-[#f5f8fa]"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      {tab === "inspection" && <InspectionTab toast={showToast} />}
      {tab === "workorders" && <WorkOrdersTab workOrders={workOrders} toast={showToast} />}
      {tab === "daily" && <><WorkingDaysBanner /><DailyReportTab toast={showToast} /></>}
      {tab === "verify" && <VerificationTab toast={showToast} />}
      {toast && <div className="fixed right-5 bottom-5 bg-[#173b4d] text-white px-4 py-3 rounded-xl shadow-xl text-[13px] z-50 max-w-xs">{toast}</div>}
    </div>
  );
}
