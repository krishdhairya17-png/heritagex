/**
 * CarriageShop — React component converted from
 * "Carriage Shop · Maintenance Workflow.html"
 * Preserves all 10 workflow steps.
 */
import { useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { useStored } from "@/lib/localDb";
import { WORKFLOW_STEPS, materialSeed, materialKey } from "@/data/shopSeeds";
import { useShopCoaches } from "@/services/shopCoaches";
import WorkingDaysBanner from "@/components/shopmodules/WorkingDaysBanner";

const STATUS_OPTIONS = ["Pending", "In progress", "Blocked", "Completed"];
const STATUS_COLOR = {
  "Pending": "bg-slate-100 text-slate-600 border-slate-200",
  "In progress": "bg-blue-50 text-blue-700 border-blue-200",
  "Blocked": "bg-rose-50 text-rose-700 border-rose-200",
  "Completed": "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function StatusPill({ status }) {
  return <span className={`inline-flex items-center border rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_COLOR[status] || "bg-slate-50 text-slate-600 border-slate-200"}`}>{status}</span>;
}

function StepRow({ step, onStatusChange, onRemarksChange }) {
  return (
    <tr className="border-t border-[#f5f8fa] hover:bg-[#f8fafb]">
      <td className="px-3 py-3 w-8">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm ${step.status === "Completed" ? "bg-emerald-100 text-emerald-700" : step.status === "In progress" ? "bg-blue-100 text-blue-700" : step.status === "Blocked" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-500"}`}>
          {step.id}
        </div>
      </td>
      <td className="px-3 py-3">
        <div className="text-[12px] font-semibold text-[#203246]">{step.icon} {step.label}</div>
        <div className="text-[11px] text-[#66788a] mt-0.5">{step.description}</div>
      </td>
      <td className="px-3 py-3">
        <select value={step.status} onChange={(e) => onStatusChange(e.target.value)}
          className="border border-[#dfe6ee] rounded-lg px-2 py-1.5 bg-white text-[11px] font-semibold">
          {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </td>
      <td className="px-3 py-3">
        <StatusPill status={step.status} />
      </td>
      <td className="px-3 py-3">
        <input type="text" value={step.remarks} onChange={(e) => onRemarksChange(e.target.value)}
          placeholder="Remarks…" className="border border-[#dfe6ee] rounded px-2 py-1 bg-white text-[11px] w-48 outline-none focus:border-[#168c8c]" />
      </td>
    </tr>
  );
}

export default function CarriageShop() {
  // Coaches and materials are shared with the Coaches / Materials sidebar modules.
  const [allCoaches, setCoaches] = useShopCoaches("carriage-wagon");
  const [materials] = useStored(materialKey("carriage-wagon"), materialSeed("carriage-wagon"));
  const coaches = useMemo(() => allCoaches.filter((c) => c.steps?.length), [allCoaches]);
  const [selectedCoachIdx, setSelectedCoachIdx] = useState(0);
  const [toast, setToast] = useState("");

  const showToast = useCallback((m) => { setToast(m); setTimeout(() => setToast(""), 3000); }, []);

  const coach = coaches[Math.min(selectedCoachIdx, coaches.length - 1)];

  function updateStep(coachIdx, stepIdx, field, val) {
    const id = coaches[coachIdx]?.id;
    setCoaches((prev) => prev.map((c) => c.id !== id ? c : {
      ...c,
      steps: c.steps.map((s, si) => si !== stepIdx ? s : { ...s, [field]: val }),
    }));
  }

  if (!coach) {
    return (
      <div className="space-y-4">
        <WorkingDaysBanner />
        <div className="rounded-xl border border-dashed border-[#dfe6ee] bg-white p-10 text-center text-sm text-[#66788a]">No coaches in the shop yet. <Link to="/workshop/shops/carriage-wagon/coaches" className="font-bold text-[#147f83] hover:underline">Receive a coach</Link> to start its 10-step workflow.</div>
      </div>
    );
  }
  const completed = coach.steps.filter((s) => s.status === "Completed").length;
  const pct = Math.round((completed / coach.steps.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Coaches in shop", value: coaches.length, icon: "🚃" },
          { label: "Steps completed", value: `${completed}/${coach.steps.length}`, icon: "✅" },
          { label: "Materials allocated", value: materials.filter((m) => m.status === "Allocated").length, icon: "📦" },
          { label: "Progress", value: `${pct}%`, icon: "📊" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-[#dfe6ee] rounded-xl p-4 flex justify-between items-start">
            <div>
              <p className="text-[12px] text-[#66788a]">{s.label}</p>
              <p className="text-2xl font-black tracking-tight text-[#203246] mt-1">{s.value}</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#e5f3f6] flex items-center justify-center text-lg">{s.icon}</div>
          </div>
        ))}
      </div>

      <WorkingDaysBanner />

      {/* Workflow tab */}
      {(
        <div className="space-y-4">
          {/* Coach selector */}
          <div className="flex gap-2 flex-wrap">
            {coaches.map((c, i) => (
              <button key={c.id} onClick={() => setSelectedCoachIdx(i)}
                className={`px-4 py-2 rounded-lg border text-[12px] font-bold transition-colors ${selectedCoachIdx === i ? "bg-[#0F2747] text-white border-transparent" : "bg-white border-[#dfe6ee] text-[#203246] hover:bg-[#f5f8fa]"}`}>
                {c.coach} <span className="opacity-60 ml-1">({c.category})</span>
              </button>
            ))}
          </div>
          {/* Progress bar */}
          <div className="bg-white border border-[#dfe6ee] rounded-xl p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[12px] font-semibold text-[#203246]">Overall progress: {coach.coach}</span>
              <span className="text-[12px] font-bold text-[#168c8c]">{pct}%</span>
            </div>
            <div className="h-2 bg-[#e8f0f5] rounded-full overflow-hidden">
              <div className="h-full bg-[#168c8c] rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {/* Steps table */}
          <div className="bg-white border border-[#dfe6ee] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-[#f8fafb] text-[#66788a] font-semibold">
                  <tr>{["Step", "Description", "Update status", "Current status", "Remarks"].map((h) => <th key={h} className="px-3 py-3 text-left">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {coach.steps.map((step, si) => (
                    <StepRow key={step.id} step={step}
                      onStatusChange={(v) => { updateStep(selectedCoachIdx, si, "status", v); showToast(`Step ${step.id} → ${v}`); }}
                      onRemarksChange={(v) => updateStep(selectedCoachIdx, si, "remarks", v)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="fixed right-5 bottom-5 bg-[#173b4d] text-white px-4 py-3 rounded-xl shadow-xl text-[13px] z-50 max-w-xs">{toast}</div>}
    </div>
  );
}
