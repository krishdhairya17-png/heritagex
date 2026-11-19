import { useMemo, useState } from "react";
import { Card, CardHeader } from "@/components/Card";
import { ALL_LOCOS } from "@/data/mockData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Search, Wrench } from "lucide-react";

const RECORDS = [
  { date: "2026-02-08", loco: "778", type: "Class-B Service", workshop: "Tindharia", hours: 6, cost: 42000, status: "Completed", parts: "Grease, oil, blower jets" },
  { date: "2026-02-06", loco: "782", type: "Firebox pressure test", workshop: "Tindharia", hours: 4, cost: 18000, status: "Completed", parts: "Refractory patch" },
  { date: "2026-02-05", loco: "787", type: "Cylinder gasket replacement", workshop: "Kurseong", hours: 8, cost: 65000, status: "Completed", parts: "Cyl. gasket, sealants" },
  { date: "2026-02-04", loco: "605", type: "Traction motor #2 inspection", workshop: "Kurseong", hours: 5, cost: 28000, status: "Completed", parts: "Brush set" },
  { date: "2026-02-02", loco: "797", type: "Boiler tube replacement", workshop: "Workshop", hours: 320, cost: 1250000, status: "In Progress", parts: "144 tubes, stays" },
  { date: "2026-01-30", loco: "791", type: "Bearing overhaul", workshop: "Workshop", hours: 96, cost: 320000, status: "Completed", parts: "White-metal recast" },
  { date: "2026-01-24", loco: "609", type: "Alternator diagnostic", workshop: "Workshop", hours: 18, cost: 145000, status: "Awaiting Parts", parts: "Alternator (indent raised)" },
  { date: "2026-01-18", loco: "805", type: "Valve gear alignment", workshop: "Kurseong", hours: 12, cost: 72000, status: "Completed", parts: "Shims, pins" },
  { date: "2026-01-14", loco: "804", type: "Brake block replacement", workshop: "Kurseong", hours: 3, cost: 15000, status: "Completed", parts: "Cast-iron blocks (8)" },
];

const statusColor = (s) => s === "Completed" ? "#28A745" : s === "In Progress" ? "#F4A100" : "#DC3545";

export default function MaintenanceHistory() {
  const [q, setQ] = useState("");
  const [locoId, setLocoId] = useState("All");
  const rows = useMemo(() => RECORDS.filter((r) => {
    if (locoId !== "All" && r.loco !== locoId) return false;
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return r.loco.includes(s) || r.type.toLowerCase().includes(s) || r.parts.toLowerCase().includes(s);
  }), [q, locoId]);

  return (
    <div className="space-y-6" data-testid="maintenance-history-page">
      <Card>
        <div className="px-6 py-4 border-b border-[#E9ECEF] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#495057] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input placeholder="Search maintenance record…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9 h-10 rounded-lg" data-testid="maintenance-search" />
          </div>
          <Select value={locoId} onValueChange={setLocoId}>
            <SelectTrigger className="w-48 h-10" data-testid="maintenance-loco-filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Locomotives</SelectItem>
              {ALL_LOCOS.map((l) => <SelectItem key={l.number} value={l.number}>#{l.number} — {l.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="text-xs text-[#495057] ml-auto">
            <span className="font-semibold text-[#0F2747]">{rows.length}</span> records · ₹{(rows.reduce((s, r) => s + r.cost, 0) / 100000).toFixed(1)}L spent
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#495057] bg-[#F8F9FA] border-b border-[#E9ECEF]">
                <th className="text-left font-semibold py-3 px-6">Date</th>
                <th className="text-left font-semibold py-3 px-6">Loco No.</th>
                <th className="text-left font-semibold py-3 px-6">Work Type</th>
                <th className="text-left font-semibold py-3 px-6">Workshop</th>
                <th className="text-left font-semibold py-3 px-6">Hours</th>
                <th className="text-left font-semibold py-3 px-6">Parts</th>
                <th className="text-right font-semibold py-3 px-6">Cost (₹)</th>
                <th className="text-left font-semibold py-3 px-6">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-[#E9ECEF] hover:bg-[#F8F9FA]/60">
                  <td className="py-3 px-6 text-[#495057] font-mono text-xs">{r.date}</td>
                  <td className="py-3 px-6 font-semibold text-[#0F2747]">#{r.loco}</td>
                  <td className="py-3 px-6 text-[#0F2747]">{r.type}</td>
                  <td className="py-3 px-6 text-[#495057]">{r.workshop}</td>
                  <td className="py-3 px-6 text-[#495057]">{r.hours}</td>
                  <td className="py-3 px-6 text-[#495057] max-w-xs truncate">{r.parts}</td>
                  <td className="py-3 px-6 text-right font-semibold text-[#0F2747]">{r.cost.toLocaleString("en-IN")}</td>
                  <td className="py-3 px-6">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: statusColor(r.status) }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor(r.status) }} />
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
