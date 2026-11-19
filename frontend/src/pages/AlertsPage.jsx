import { Card, CardHeader } from "@/components/Card";
import AlertsList from "@/components/AlertsList";
import { AI_ALERTS } from "@/data/mockData";
import { AlertTriangle } from "lucide-react";

export default function AlertsPage() {
  const critical = AI_ALERTS.filter((a) => a.severity === "critical");
  const warning = AI_ALERTS.filter((a) => a.severity === "warning");
  const info = AI_ALERTS.filter((a) => a.severity === "info");

  return (
    <div className="space-y-6" data-testid="alerts-page">
      {/* Summary chips */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#DC3545]/10 text-[#DC3545] text-sm font-semibold">
          <AlertTriangle className="w-4 h-4" />
          {critical.length} Critical
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4A100]/10 text-[#F4A100] text-sm font-semibold">
          <AlertTriangle className="w-4 h-4" />
          {warning.length} Warning
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#0F2747]/10 text-[#0F2747] text-sm font-semibold">
          <AlertTriangle className="w-4 h-4" />
          {info.length} Info
        </div>
      </div>

      <Card testId="all-alerts-card">
        <CardHeader title="All AI Alerts" subtitle="Predictive engine · Real-time" />
        <AlertsList alerts={AI_ALERTS} testId="alerts-list" />
      </Card>
    </div>
  );
}
