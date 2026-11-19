/**
 * MachineShop — React component converted from HeritageX — Machine Shop · SSE HTML
 * Preserves all original functionality: memo inbox, daily progress, work distribution,
 * scrap tracking, and inventory management.
 */
import { useState, useMemo, useCallback } from "react";
import WorkingDaysBanner from "@/components/shopmodules/WorkingDaysBanner";
import { CheckCircle2, Clock, Loader2, Wrench, BarChart3, Trash2, Package, FileText } from "lucide-react";

// ─── Static Data ──────────────────────────────────────────────────────────────
const INITIAL_MEMOS = [
  { id: "MEMO-101", job: "Axle box bush", mat: "Phosphor bronze, 2 pcs", dwg: "DWG-A-101 · bore 62 mm", date: "2026-10-12", checks: [false, false, false], confirmed: false },
  { id: "MEMO-102", job: "Cylinder liner", mat: "Cast iron, 1 pc", dwg: "DWG-C-207 · bore 150 mm", date: "2026-10-12", checks: [false, false, false], confirmed: false },
  { id: "MEMO-103", job: "Valve spindle", mat: "Mild steel rod, 4 pcs", dwg: "DWG-V-033 · dia 28 mm", date: "2026-10-13", checks: [false, false, false], confirmed: false },
];
const CHECK_LABELS = ["Material received and matches the memo", "Drawing / dimensions checked", "Confirmation: memo accepted by SSE"];
const OPERATIONS = ["Boring", "Pie cut", "Other"];
const STATUSES = ["Not started", "In progress", "Completed"];
const MACHINES = [
  { n: "LC 207", s: "Working" }, { n: "LC 159", s: "Working" }, { n: "LC 28", s: "Working" },
  { n: "LC 2215", s: "Working" }, { n: "BVR 3", s: "Under maintenance" },
];
const TOOLS = [
  { n: "Boring bar set", q: 4, s: "Good" }, { n: "Cutting tool set", q: 12, s: "Needs regrind" },
  { n: "Vernier caliper", q: 3, s: "Good" }, { n: "Micrometer", q: 2, s: "Damaged" },
];
const CONSUMABLES = [
  { n: "Cutting oil", q: 20, u: "L", s: "Stock" }, { n: "Emery paper", q: 50, u: "sheets", s: "Imprest" },
  { n: "Special carbide insert", q: 6, u: "pcs", s: "Non-stock" }, { n: "Hacksaw blades", q: 30, u: "pcs", s: "Imprest" },
];
const OPERATORS = ["Operator A", "Operator B", "Operator C", "Operator D", "Operator E"];

const TABS = [
  { id: "inbox", label: "1 · Receive (Job memos)", icon: "✉" },
  { id: "dpr", label: "2 · Daily Progress", icon: "▤" },
  { id: "reg", label: "Work Distribution", icon: "☰" },
  { id: "scrap", label: "Scrap", icon: "♻" },
  { id: "inv", label: "Inventory", icon: "⚙" },
];

// ─── Reusable pill badge ──────────────────────────────────────────────────────
function Pill({ children, color = "green" }) {
  const colors = {
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center border rounded-full px-2.5 py-0.5 text-[11px] font-bold ${colors[color]}`}>
      {children}
    </span>
  );
}

// ─── Inbox Tab ────────────────────────────────────────────────────────────────
function InboxTab({ memos, onCheckChange, onConfirm }) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#14283d]">Receive: memo inbox</h2>
        <p className="text-sm text-[#66788a] mt-1">Check material, drawing / dimension and date, then confirm each memo</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {memos.map((memo, mi) => (
          <div key={memo.id} className="bg-white border border-[#dfe6ee] rounded-xl p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-[#203246] text-sm">{memo.job}</h3>
                <p className="text-[11px] text-[#66788a]">{memo.id}</p>
              </div>
              <Pill color={memo.confirmed ? "green" : "amber"}>{memo.confirmed ? "Confirmed" : "Awaiting"}</Pill>
            </div>
            <div className="text-[12px] text-[#66788a] space-y-0.5 mb-3">
              <p>Material: <span className="font-semibold text-[#203246]">{memo.mat}</span></p>
              <p>Drawing: <span className="font-semibold text-[#203246]">{memo.dwg}</span></p>
              <p>Date: <span className="font-semibold text-[#203246]">{memo.date}</span></p>
            </div>
            <div className="space-y-2">
              {CHECK_LABELS.map((label, ki) => (
                <label key={ki} className="flex items-center gap-2 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memo.checks[ki]}
                    disabled={memo.confirmed}
                    onChange={() => onCheckChange(mi, ki)}
                    className="w-4 h-4 accent-[#168c8c]"
                  />
                  <span className={memo.confirmed ? "text-[#66788a]" : "text-[#203246]"}>{label}</span>
                </label>
              ))}
            </div>
            <button
              disabled={memo.confirmed || memo.checks.some((c) => !c)}
              onClick={() => onConfirm(mi)}
              className="mt-3 w-full py-2 rounded-lg text-[12px] font-bold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-[#e7f3f3] border-[#d0e8e6] text-[#146e6c] hover:bg-[#d0eded]"
            >
              {memo.confirmed ? "✓ Sent to daily progress" : "Confirm and start job"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── DPR Tab ──────────────────────────────────────────────────────────────────
function DPRTab({ jobs, onJobChange, onSubmit, reportStatus }) {
  const workingMachines = MACHINES.filter((m) => m.s === "Working").map((m) => m.n);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#14283d]">Daily progress report</h2>
          <p className="text-[12px] text-[#66788a]">{new Date().toLocaleDateString()} · {jobs.length} job(s) from confirmed memos</p>
        </div>
        <Pill color="blue">● {reportStatus}</Pill>
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
              <tr>
                {["Memo", "Job", "Operation", "Machine", "Planned", "Done", "Scrap", "Status", "Remarks"].map((h) => (
                  <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-[#66788a]">No jobs yet. Confirm a memo in the inbox to start a job.</td></tr>
              )}
              {jobs.map((job, ji) => (
                <tr key={job.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                  <td className="px-3 py-2 font-mono text-[11px]">{job.id}</td>
                  <td className="px-3 py-2 font-semibold text-[#203246]">{job.job}</td>
                  <td className="px-3 py-2">
                    <select value={job.op} onChange={(e) => onJobChange(ji, "op", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">
                      {OPERATIONS.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select value={job.mc} onChange={(e) => onJobChange(ji, "mc", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">
                      {workingMachines.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.plan} onChange={(e) => onJobChange(ji, "plan", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.done} onChange={(e) => onJobChange(ji, "done", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.scrap} onChange={(e) => onJobChange(ji, "scrap", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2">
                    <select value={job.st} onChange={(e) => onJobChange(ji, "st", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2"><input type="text" value={job.rm} onChange={(e) => onJobChange(ji, "rm", e.target.value)} className="w-36 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" placeholder="Remarks" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={() => onSubmit("Draft saved")} className="px-4 py-2 rounded-lg border border-[#dfe6ee] bg-white text-[12px] font-bold text-[#334b60] hover:bg-[#f5f8fa]">Save as draft</button>
        <button onClick={() => onSubmit("Submitted")} className="px-4 py-2 rounded-lg bg-[#147f83] text-white text-[12px] font-bold hover:bg-[#106d70]">Submit daily progress report</button>
      </div>
      <p className="text-[11px] text-[#66788a]">Jobs appear here only after the memo is confirmed in the inbox. Scrap quantity needs a reason in remarks.</p>
    </div>
  );
}

// ─── Scrap Tab ────────────────────────────────────────────────────────────────
function ScrapTab({ jobs }) {
  const scrapped = jobs.filter((j) => Number(j.scrap) > 0);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Scrap</h2>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
            <tr>{["Memo", "Job", "Operation", "Scrap qty", "Reason"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {scrapped.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-[#66788a]">No scrap recorded today.</td></tr>}
            {scrapped.map((j) => (
              <tr key={j.id} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2 font-mono text-[11px]">{j.id}</td>
                <td className="px-3 py-2 font-semibold">{j.job}</td>
                <td className="px-3 py-2">{j.op}</td>
                <td className="px-3 py-2">{j.scrap}</td>
                <td className="px-3 py-2 text-[#66788a]">{j.rm || "Reason not entered"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Inventory Tab ────────────────────────────────────────────────────────────
function InventoryTab({ machines, tools, consumables, onMachineChange }) {
  const [tab, setTab] = useState("M");
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Inventory</h2>
      <div className="flex gap-2 flex-wrap">
        {[["M", "Machines"], ["T", "Tools"], ["C", "Consumables"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${tab === k ? "bg-[#e1f2ef] border-[#57afa4] text-[#126d66]" : "bg-white border-[#d1dce5] text-[#334b60] hover:bg-[#f5f8fa]"}`}>{l}</button>
        ))}
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
            <tr>
              {tab === "M" && ["Machine", "Status"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}
              {tab === "T" && ["Tool", "Quantity", "Condition"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}
              {tab === "C" && ["Consumable", "Qty", "Unit", "Type"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {tab === "M" && machines.map((m, i) => (
              <tr key={i} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2 font-semibold">{m.n}</td>
                <td className="px-3 py-2">
                  <select value={m.s} onChange={(e) => onMachineChange(i, e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">
                    {["Working", "Under maintenance", "Out of order"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {tab === "T" && tools.map((t, i) => (
              <tr key={i} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2 font-semibold">{t.n}</td>
                <td className="px-3 py-2">{t.q}</td>
                <td className="px-3 py-2"><Pill color={t.s === "Good" ? "green" : "amber"}>{t.s}</Pill></td>
              </tr>
            ))}
            {tab === "C" && consumables.map((c, i) => (
              <tr key={i} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2 font-semibold">{c.n}</td>
                <td className="px-3 py-2">{c.q}</td>
                <td className="px-3 py-2 text-[#66788a]">{c.u}</td>
                <td className="px-3 py-2">{c.s}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Work Distribution Tab ────────────────────────────────────────────────────
function WorkRegTab() {
  const [reg, setReg] = useState([
    { id: 1, date: "2023-09-01", wo: "30/802", ow: "", mc: "LC 207", op: "Operator A", work: "Through cock nut chaser", st: "2023-09-01", dn: "", rm: "", sg: "" },
    { id: 2, date: "2023-09-01", wo: "42/1909", ow: "", mc: "LC 159", op: "Operator B", work: "Check nut parting", st: "2023-09-01", dn: "", rm: "", sg: "" },
  ]);
  const [q, setQ] = useState("");
  const filtered = q ? reg.filter((r) => [r.wo, r.mc, r.op, r.work].join(" ").toLowerCase().includes(q.toLowerCase())) : reg;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Work distribution register</h2>
      <div className="bg-white border border-[#dfe6ee] rounded-xl p-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by WO, machine, operator or work…" className="border border-[#dfe6ee] rounded-lg px-3 py-2 text-[12px] w-72 outline-none focus:border-[#168c8c]" />
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
              <tr>{["Date", "WO", "Outstation W/O", "Machine", "Operator", "Work", "Started", "Completed", "Remarks", "SSE Sign-off"].map((h) => <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                  <td className="px-3 py-2 font-mono text-[11px]">{r.date}</td>
                  <td className="px-3 py-2">{r.wo}</td>
                  <td className="px-3 py-2 text-[#66788a]">{r.ow || "—"}</td>
                  <td className="px-3 py-2">{r.mc}</td>
                  <td className="px-3 py-2">{r.op}</td>
                  <td className="px-3 py-2 max-w-[160px] truncate">{r.work}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{r.st || "—"}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{r.dn || "—"}</td>
                  <td className="px-3 py-2">{r.rm || "—"}</td>
                  <td className="px-3 py-2">
                    {r.sg ? <Pill color="green">Signed {r.sg}</Pill> : (
                      <button onClick={() => setReg((p) => p.map((x) => x.id === r.id ? { ...x, sg: new Date().toLocaleDateString() + " · SSE" } : x))} className="px-3 py-1 rounded-lg border border-[#d1dce5] bg-white text-[11px] font-bold hover:bg-[#f5f8fa]">Sign</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function MachineShop({ initialTab = "inbox" }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [memos, setMemos] = useState(INITIAL_MEMOS);
  const [jobs, setJobs] = useState([]);
  const [reportStatus, setReportStatus] = useState("Draft");
  const [machines, setMachines] = useState(MACHINES);
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  function handleCheckChange(mi, ki) {
    setMemos((prev) => prev.map((m, i) => i !== mi ? m : { ...m, checks: m.checks.map((c, k) => k === ki ? !c : c) }));
  }

  function handleConfirm(mi) {
    const memo = memos[mi];
    const workingMachine = machines.find((m) => m.s === "Working");
    setMemos((prev) => prev.map((m, i) => i !== mi ? m : { ...m, confirmed: true }));
    setJobs((prev) => [...prev, { id: memo.id, job: memo.job, op: "Boring", mc: workingMachine?.n || "", plan: "1", done: "0", scrap: "0", st: "Not started", rm: "" }]);
    showToast(`${memo.id} confirmed. Job added to the daily progress report.`);
  }

  function handleJobChange(ji, field, value) {
    setJobs((prev) => prev.map((j, i) => i !== ji ? j : { ...j, [field]: value }));
  }

  function handleSubmit(status) {
    const scrapWithoutReason = jobs.find((j) => Number(j.scrap) > 0 && !j.rm.trim());
    if (scrapWithoutReason) { showToast(`Add a reason in remarks for scrap on ${scrapWithoutReason.job}.`); return; }
    setReportStatus(status);
    showToast(`Report ${status.toLowerCase()}.`);
  }

  const stats = [
    { label: "Memos received", value: memos.length, icon: "✉", desc: "In inbox" },
    { label: "Confirmed", value: memos.filter((m) => m.confirmed).length, icon: "✓", desc: "Ready to perform", bg: "bg-emerald-50" },
    { label: "Jobs in progress", value: jobs.filter((j) => j.st === "In progress").length, icon: "⚙", desc: "Today", bg: "bg-violet-50" },
    { label: "Scrap quantity", value: jobs.reduce((a, j) => a + (Number(j.scrap) || 0), 0), icon: "♻", desc: "All jobs today", bg: "bg-amber-50" },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-[#dfe6ee] rounded-xl p-4 flex justify-between items-start">
            <div>
              <p className="text-[12px] text-[#66788a]">{s.label}</p>
              <p className="text-3xl font-black tracking-tight text-[#203246] mt-1">{s.value}</p>
              <p className="text-[11px] text-[#66788a]">{s.desc}</p>
            </div>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg ${s.bg || "bg-[#e5f3f6]"}`}>{s.icon}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${activeTab === t.id ? "bg-[#e1f2ef] border-[#57afa4] text-[#126d66]" : "bg-white border-[#d1dce5] text-[#334b60] hover:bg-[#f5f8fa]"}`}>
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div>
        {activeTab === "inbox" && <InboxTab memos={memos} onCheckChange={handleCheckChange} onConfirm={handleConfirm} />}
        {activeTab === "dpr" && <><WorkingDaysBanner /><DPRTab jobs={jobs} onJobChange={handleJobChange} onSubmit={handleSubmit} reportStatus={reportStatus} /></>}
        {activeTab === "reg" && <WorkRegTab />}
        {activeTab === "scrap" && <ScrapTab jobs={jobs} />}
        {activeTab === "inv" && <InventoryTab machines={machines} tools={TOOLS} consumables={CONSUMABLES} onMachineChange={(i, v) => setMachines((p) => p.map((m, mi) => mi !== i ? m : { ...m, s: v }))} />}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed right-5 bottom-5 bg-[#173b4d] text-white px-4 py-3 rounded-xl shadow-xl text-[13px] z-50 max-w-xs animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}
    </div>
  );
}
