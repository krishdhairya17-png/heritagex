/**
 * WeldingShop — React component converted from "wsprototype.html"
 * Preserves all 5 sub-pages: memo inbox, DPR, work distribution, scrap, inventory
 * (mirrors MachineShop pattern with welding-specific data)
 */
import { useState, useCallback } from "react";
import WorkingDaysBanner from "@/components/shopmodules/WorkingDaysBanner";

const TABS = [
  { id: "inbox", label: "1 · Receive (Job memos)", icon: "✉" },
  { id: "dpr", label: "2 · Daily Progress", icon: "▤" },
  { id: "reg", label: "Work Distribution", icon: "☰" },
  { id: "scrap", label: "Scrap", icon: "♻" },
  { id: "inv", label: "Inventory", icon: "⚙" },
];

const INITIAL_MEMOS = [
  { id: "WLD-MEMO-201", job: "Boiler shell patch weld", mat: "MS plate 10mm, 0.5 sqm", dwg: "DWG-BW-201 · thickness 10mm", date: "2026-10-12", checks: [false, false, false], confirmed: false },
  { id: "WLD-MEMO-202", job: "Firebox stay welding", mat: "Crown stays, 6 pcs", dwg: "DWG-FX-089", date: "2026-10-12", checks: [false, false, false], confirmed: false },
  { id: "WLD-MEMO-203", job: "Smoke-box door hinge", mat: "Wrought iron bar, 2 pcs", dwg: "DWG-SB-045", date: "2026-10-13", checks: [false, false, false], confirmed: false },
];
const CHECK_LABELS = ["Material received and matches welding memo", "Drawing / joint spec checked", "Memo accepted by Welding SSE"];

const PROCESSES = ["SMAW / Arc", "Oxy-acetylene", "Grinding", "Brazing", "Other"];
const STATUSES = ["Not started", "In progress", "Completed"];
const MACHINES_INV = [
  { n: "Arc welder A", s: "Working" }, { n: "Arc welder B", s: "Working" },
  { n: "Gas cutting set", s: "Working" }, { n: "Angle grinder", s: "Working" },
  { n: "Bench grinder", s: "Under maintenance" },
];
const TOOLS_INV = [
  { n: "Welding rod (AWS E6013)", q: 200, u: "pcs", s: "Good" },
  { n: "Welding rod (AWS E7018)", q: 80, u: "pcs", s: "Good" },
  { n: "Chipping hammer", q: 4, s: "Good" },
  { n: "Wire brush", q: 6, s: "Worn" },
];
const CONSUMABLES_INV = [
  { n: "Oxygen cylinders", q: 3, u: "cylinders", s: "Stock" },
  { n: "Acetylene cylinders", q: 2, u: "cylinders", s: "Stock" },
  { n: "Grinding disc 125mm", q: 20, u: "pcs", s: "Imprest" },
  { n: "Welding flux", q: 5, u: "kg", s: "Non-stock" },
];
const OPERATORS = ["Welder A", "Welder B", "Welder C", "Cutter D"];

function Pill({ children, color = "green" }) {
  const c = { green: "bg-emerald-50 text-emerald-700 border-emerald-200", amber: "bg-amber-50 text-amber-700 border-amber-200", blue: "bg-blue-50 text-blue-700 border-blue-200", slate: "bg-slate-100 text-slate-600 border-slate-200" };
  return <span className={`inline-flex items-center border rounded-full px-2.5 py-0.5 text-[11px] font-bold ${c[color]}`}>{children}</span>;
}

function InboxTab({ memos, onCheckChange, onConfirm }) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#14283d]">Receive: welding memo inbox</h2>
        <p className="text-sm text-[#66788a] mt-1">Check material against memo and joint drawing, then confirm each job.</p>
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
                  <input type="checkbox" checked={memo.checks[ki]} disabled={memo.confirmed} onChange={() => onCheckChange(mi, ki)} className="w-4 h-4 accent-[#168c8c]" />
                  <span className={memo.confirmed ? "text-[#66788a]" : "text-[#203246]"}>{label}</span>
                </label>
              ))}
            </div>
            <button disabled={memo.confirmed || memo.checks.some((c) => !c)} onClick={() => onConfirm(mi)}
              className="mt-3 w-full py-2 rounded-lg text-[12px] font-bold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-[#e7f3f3] border-[#d0e8e6] text-[#146e6c] hover:bg-[#d0eded]">
              {memo.confirmed ? "✓ Job added to DPR" : "Confirm and start job"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function DPRTab({ jobs, onJobChange, onSubmit, reportStatus }) {
  const workingMachines = MACHINES_INV.filter((m) => m.s === "Working").map((m) => m.n);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#14283d]">Welding daily progress report</h2>
          <p className="text-[12px] text-[#66788a]">{new Date().toLocaleDateString()} · {jobs.length} job(s)</p>
        </div>
        <Pill color="blue">● {reportStatus}</Pill>
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
              <tr>{["Memo", "Job", "Process", "Equipment", "Planned", "Done", "Scrap/NG", "Status", "Remarks"].map((h) => <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {jobs.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-[#66788a]">Confirm a memo to start a welding job.</td></tr>}
              {jobs.map((job, ji) => (
                <tr key={job.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                  <td className="px-3 py-2 font-mono text-[11px]">{job.id}</td>
                  <td className="px-3 py-2 font-semibold text-[#203246]">{job.job}</td>
                  <td className="px-3 py-2"><select value={job.op} onChange={(e) => onJobChange(ji, "op", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">{PROCESSES.map((p) => <option key={p}>{p}</option>)}</select></td>
                  <td className="px-3 py-2"><select value={job.mc} onChange={(e) => onJobChange(ji, "mc", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">{workingMachines.map((m) => <option key={m}>{m}</option>)}</select></td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.plan} onChange={(e) => onJobChange(ji, "plan", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.done} onChange={(e) => onJobChange(ji, "done", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" value={job.scrap} onChange={(e) => onJobChange(ji, "scrap", e.target.value)} className="w-16 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" /></td>
                  <td className="px-3 py-2"><select value={job.st} onChange={(e) => onJobChange(ji, "st", e.target.value)} className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]">{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                  <td className="px-3 py-2"><input type="text" value={job.rm} onChange={(e) => onJobChange(ji, "rm", e.target.value)} className="w-36 border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px]" placeholder="Remarks" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={() => onSubmit("Draft saved")} className="px-4 py-2 rounded-lg border border-[#dfe6ee] bg-white text-[12px] font-bold">Save draft</button>
        <button onClick={() => onSubmit("Submitted")} className="px-4 py-2 rounded-lg bg-[#147f83] text-white text-[12px] font-bold">Submit DPR</button>
      </div>
    </div>
  );
}

function ScrapTab({ jobs }) {
  const scrapped = jobs.filter((j) => Number(j.scrap) > 0);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Scrap / Non-conforming welds</h2>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
            <tr>{["Memo", "Job", "Process", "Non-conforming qty", "Reason"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}</tr>
          </thead>
          <tbody>
            {scrapped.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-[#66788a]">No scrap / NC welds recorded today.</td></tr>}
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

function InventoryTab({ machines, onMachineChange }) {
  const [tab, setTab] = useState("M");
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Welding shop inventory</h2>
      <div className="flex gap-2">
        {[["M", "Equipment"], ["T", "Consumables / Rods"], ["C", "Gases & Discs"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${tab === k ? "bg-[#e1f2ef] border-[#57afa4] text-[#126d66]" : "bg-white border-[#d1dce5] text-[#334b60] hover:bg-[#f5f8fa]"}`}>{l}</button>
        ))}
      </div>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <table className="w-full text-[12px]">
          <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
            <tr>
              {tab === "M" && ["Equipment", "Status"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}
              {tab === "T" && ["Item", "Qty", "Unit", "Condition"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}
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
            {tab === "T" && TOOLS_INV.map((t, i) => (
              <tr key={i} className="border-t border-[#f5f8fa]">
                <td className="px-3 py-2 font-semibold">{t.n}</td>
                <td className="px-3 py-2">{t.q}</td>
                <td className="px-3 py-2 text-[#66788a]">{t.u || "pcs"}</td>
                <td className="px-3 py-2"><Pill color={t.s === "Good" ? "green" : "amber"}>{t.s}</Pill></td>
              </tr>
            ))}
            {tab === "C" && CONSUMABLES_INV.map((c, i) => (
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

function WorkRegTab() {
  const [reg] = useState([
    { id: 1, date: "2023-09-01", wo: "WLD/2026/001", mc: "Arc welder A", op: "Welder A", work: "Boiler shell patch — SMAW", st: "2023-09-01", dn: "", rm: "", sg: "" },
    { id: 2, date: "2023-09-01", wo: "WLD/2026/002", mc: "Gas cutting set", op: "Cutter D", work: "Smoke-box door hinge trim", st: "2023-09-01", dn: "2023-09-01", rm: "Inspected OK", sg: "SSE · 01 Sep" },
  ]);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#14283d]">Welding work distribution register</h2>
      <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
              <tr>{["Date", "WO", "Equipment", "Operator", "Work", "Started", "Completed", "Remarks", "SSE Sign-off"].map((h) => <th key={h} className="px-3 py-3 text-left whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody>
              {reg.map((r) => (
                <tr key={r.id} className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
                  <td className="px-3 py-2 font-mono text-[11px]">{r.date}</td>
                  <td className="px-3 py-2">{r.wo}</td>
                  <td className="px-3 py-2">{r.mc}</td>
                  <td className="px-3 py-2">{r.op}</td>
                  <td className="px-3 py-2 max-w-[160px] truncate">{r.work}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{r.st || "—"}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">{r.dn || "—"}</td>
                  <td className="px-3 py-2">{r.rm || "—"}</td>
                  <td className="px-3 py-2">{r.sg ? <Pill color="green">Signed</Pill> : <span className="text-[#66788a]">Pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function WeldingShop({ initialTab = "inbox" }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [memos, setMemos] = useState(INITIAL_MEMOS);
  const [jobs, setJobs] = useState([]);
  const [reportStatus, setReportStatus] = useState("Draft");
  const [machines, setMachines] = useState(MACHINES_INV);
  const [toast, setToast] = useState("");

  const showToast = useCallback((m) => { setToast(m); setTimeout(() => setToast(""), 3000); }, []);

  function handleCheckChange(mi, ki) {
    setMemos((prev) => prev.map((m, i) => i !== mi ? m : { ...m, checks: m.checks.map((c, k) => k === ki ? !c : c) }));
  }

  function handleConfirm(mi) {
    const memo = memos[mi];
    const wm = machines.find((m) => m.s === "Working");
    setMemos((prev) => prev.map((m, i) => i !== mi ? m : { ...m, confirmed: true }));
    setJobs((prev) => [...prev, { id: memo.id, job: memo.job, op: "SMAW / Arc", mc: wm?.n || "", plan: "1", done: "0", scrap: "0", st: "Not started", rm: "" }]);
    showToast(`${memo.id} confirmed. Job added to DPR.`);
  }

  function handleJobChange(ji, field, value) {
    setJobs((prev) => prev.map((j, i) => i !== ji ? j : { ...j, [field]: value }));
  }

  const stats = [
    { l: "Memos received", v: memos.length, icon: "✉" },
    { l: "Confirmed", v: memos.filter((m) => m.confirmed).length, icon: "✓" },
    { l: "Jobs in progress", v: jobs.filter((j) => j.st === "In progress").length, icon: "⚡" },
    { l: "NC welds today", v: jobs.reduce((a, j) => a + (Number(j.scrap) || 0), 0), icon: "♻" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.l} className="bg-white border border-[#dfe6ee] rounded-xl p-4 flex justify-between items-start">
            <div>
              <p className="text-[12px] text-[#66788a]">{s.l}</p>
              <p className="text-3xl font-black tracking-tight text-[#203246] mt-1">{s.v}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#e5f3f6] flex items-center justify-center text-lg">{s.icon}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${activeTab === t.id ? "bg-[#e1f2ef] border-[#57afa4] text-[#126d66]" : "bg-white border-[#d1dce5] text-[#334b60] hover:bg-[#f5f8fa]"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      {activeTab === "inbox" && <InboxTab memos={memos} onCheckChange={handleCheckChange} onConfirm={handleConfirm} />}
      {activeTab === "dpr" && <><WorkingDaysBanner /><DPRTab jobs={jobs} onJobChange={handleJobChange} onSubmit={(s) => { setReportStatus(s); showToast(`Report ${s.toLowerCase()}.`); }} reportStatus={reportStatus} /></>}
      {activeTab === "reg" && <WorkRegTab />}
      {activeTab === "scrap" && <ScrapTab jobs={jobs} />}
      {activeTab === "inv" && <InventoryTab machines={machines} onMachineChange={(i, v) => setMachines((p) => p.map((m, mi) => mi !== i ? m : { ...m, s: v }))} />}
      {toast && <div className="fixed right-5 bottom-5 bg-[#173b4d] text-white px-4 py-3 rounded-xl shadow-xl text-[13px] z-50 max-w-xs">{toast}</div>}
    </div>
  );
}
