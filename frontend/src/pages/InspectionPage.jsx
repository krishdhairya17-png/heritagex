import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { ALL_LOCOS, RECENT_INSPECTIONS } from "@/data/mockData";
import { ClipboardCheck, ChevronDown } from "lucide-react";

const resultColor = (r) => ({ PASS: "#28A745", OBSERVE: "#F4A100", FAIL: "#DC3545" }[r] || "#495057");

export default function InspectionPage() {
  const [selectedLoco, setSelectedLoco] = useState("");
  const [result, setResult] = useState("PASS");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
    setNotes("");
  }

  return (
    <div className="space-y-6" data-testid="inspection-page">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Log new inspection */}
        <Card className="xl:col-span-1" testId="new-inspection-card">
          <CardHeader title="Log Inspection" subtitle="Daily check" action={<ClipboardCheck className="w-4 h-4 text-[#495057]" />} />
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">
                  Locomotive
                </label>
                <div className="relative">
                  <select
                    value={selectedLoco}
                    onChange={(e) => setSelectedLoco(e.target.value)}
                    required
                    data-testid="loco-select"
                    className="w-full appearance-none border border-[#E9ECEF] rounded-lg px-3 py-2.5 text-sm text-[#0F2747] bg-[#F8F9FA] focus:outline-none focus:border-[#0F2747] transition-colors"
                  >
                    <option value="">Select locomotive…</option>
                    {ALL_LOCOS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.type} #{l.number} — {l.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#495057] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">
                  Result
                </label>
                <div className="flex gap-2">
                  {["PASS", "OBSERVE", "FAIL"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setResult(r)}
                      className="flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all"
                      style={{
                        borderColor: result === r ? resultColor(r) : "#E9ECEF",
                        backgroundColor: result === r ? resultColor(r) + "15" : "transparent",
                        color: result === r ? resultColor(r) : "#495057",
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  placeholder="Describe observations…"
                  data-testid="inspection-notes"
                  className="w-full border border-[#E9ECEF] rounded-lg px-3 py-2.5 text-sm text-[#0F2747] bg-[#F8F9FA] focus:outline-none focus:border-[#0F2747] resize-none transition-colors"
                />
              </div>

              <button
                type="submit"
                data-testid="submit-inspection"
                className="w-full py-2.5 rounded-lg bg-[#0F2747] text-white text-sm font-semibold hover:bg-[#0F2747]/90 transition-colors"
              >
                {submitted ? "✓ Saved" : "Submit Inspection"}
              </button>
            </form>
          </CardBody>
        </Card>

        {/* Recent inspections */}
        <Card className="xl:col-span-2" testId="recent-inspections-card">
          <CardHeader title="Recent Inspections" subtitle="All locomotives" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[#495057] bg-[#F8F9FA] border-b border-[#E9ECEF]">
                  <th className="text-left font-semibold py-3 px-6">Loco No.</th>
                  <th className="text-left font-semibold py-3 px-6">Inspector</th>
                  <th className="text-left font-semibold py-3 px-6">Type</th>
                  <th className="text-left font-semibold py-3 px-6">Date</th>
                  <th className="text-left font-semibold py-3 px-6">Result</th>
                </tr>
              </thead>
              <tbody>
                {RECENT_INSPECTIONS.map((r) => (
                  <tr key={r.locoNo + r.date + r.inspector} className="border-b border-[#E9ECEF] hover:bg-[#F8F9FA]/60 transition-colors">
                    <td className="py-3 px-6 font-semibold text-[#0F2747]">{r.locoNo}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.inspector}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.type}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.date}</td>
                    <td className="py-3 px-6">
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider"
                        style={{ backgroundColor: resultColor(r.result) + "15", color: resultColor(r.result) }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: resultColor(r.result) }} />
                        {r.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
