import { Card, CardHeader, CardBody } from "@/components/Card";
import { MAINTENANCE_CALENDAR, ALL_LOCOS } from "@/data/mockData";
import { Wrench, Calendar } from "lucide-react";
import HealthBadge from "@/components/HealthBadge";

const WORK_ORDERS = [
  { id: "WO-2026-041", loco: "797", task: "Boiler tube replacement", status: "In Progress", priority: "P1", assigned: "M. Gurung", due: "2026-02-18" },
  { id: "WO-2026-040", loco: "787", task: "Cylinder gasket swap", status: "Scheduled", priority: "P2", assigned: "R. Chettri", due: "2026-02-15" },
  { id: "WO-2026-039", loco: "791", task: "Bearing overhaul", status: "Scheduled", priority: "P2", assigned: "P. Lama", due: "2026-02-14" },
  { id: "WO-2026-038", loco: "605", task: "Traction motor inspection", status: "Scheduled", priority: "P3", assigned: "S. Tamang", due: "2026-02-12" },
  { id: "WO-2026-037", loco: "609", task: "Traction alternator replacement", status: "In Progress", priority: "P1", assigned: "A. Rai", due: "2026-02-20" },
];

const priorityColor = (p) => ({ P1: "#DC3545", P2: "#F4A100", P3: "#0F2747" }[p] || "#495057");
const statusColor = (s) => ({ "In Progress": "#28A745", Scheduled: "#0F2747", Done: "#495057" }[s] || "#495057");

export default function MaintenancePage() {
  return (
    <div className="space-y-6" data-testid="maintenance-page">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Open Work Orders", value: WORK_ORDERS.length, icon: Wrench, color: "#0F2747" },
          { label: "P1 Critical", value: WORK_ORDERS.filter(w => w.priority === "P1").length, icon: Wrench, color: "#DC3545" },
          { label: "Due This Week", value: 3, icon: Calendar, color: "#F4A100" },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-[#E9ECEF] p-5 shadow-[0_1px_2px_rgba(15,39,71,0.04)]">
            <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">{k.label}</div>
            <div className="text-3xl font-bold mt-2 tracking-tight" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Work Orders */}
      <Card testId="work-orders-card">
        <CardHeader title="Work Orders" subtitle="Active maintenance" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#495057] bg-[#F8F9FA] border-b border-[#E9ECEF]">
                <th className="text-left font-semibold py-3 px-6">WO ID</th>
                <th className="text-left font-semibold py-3 px-6">Loco</th>
                <th className="text-left font-semibold py-3 px-6">Task</th>
                <th className="text-left font-semibold py-3 px-6">Priority</th>
                <th className="text-left font-semibold py-3 px-6">Status</th>
                <th className="text-left font-semibold py-3 px-6">Assigned</th>
                <th className="text-left font-semibold py-3 px-6">Due</th>
              </tr>
            </thead>
            <tbody>
              {WORK_ORDERS.map((w) => (
                <tr key={w.id} className="border-b border-[#E9ECEF] hover:bg-[#F8F9FA]/60 transition-colors">
                  <td className="py-3 px-6 font-mono text-xs font-semibold text-[#0F2747]">{w.id}</td>
                  <td className="py-3 px-6 font-semibold text-[#0F2747]">#{w.loco}</td>
                  <td className="py-3 px-6 text-[#495057]">{w.task}</td>
                  <td className="py-3 px-6">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase" style={{ backgroundColor: priorityColor(w.priority) + "15", color: priorityColor(w.priority) }}>
                      {w.priority}
                    </span>
                  </td>
                  <td className="py-3 px-6">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: statusColor(w.status) }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor(w.status) }} />
                      {w.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-[#495057]">{w.assigned}</td>
                  <td className="py-3 px-6 text-[#495057]">{w.due}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Upcoming schedule */}
      <Card testId="maintenance-schedule-card">
        <CardHeader title="Upcoming Schedule" subtitle="Next 5 days" action={<Calendar className="w-4 h-4 text-[#495057]" />} />
        <div className="grid grid-cols-5 divide-x divide-[#E9ECEF]">
          {MAINTENANCE_CALENDAR.map((m) => {
            const d = new Date(m.date);
            return (
              <div key={m.date + m.loco} className="p-4">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">
                  {d.toLocaleDateString("en-IN", { weekday: "short" })}
                </div>
                <div className="text-2xl font-bold text-[#0F2747] leading-tight">{d.getDate()}</div>
                <div className="text-[10px] text-[#495057] uppercase">{d.toLocaleDateString("en-IN", { month: "short" })}</div>
                <div className="mt-3 text-xs font-semibold text-[#0F2747]">#{m.loco}</div>
                <div className="text-[11px] text-[#495057] mt-0.5 leading-tight">{m.task}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
