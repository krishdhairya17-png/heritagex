import { Card, CardHeader, CardBody } from "@/components/Card";
import { LIVE_PARAMS } from "@/data/mockData";

const metricUnit = (metric) => {
  if (metric.toLowerCase().includes("temp")) {
    return "degC";
  }
  if (metric.toLowerCase().includes("speed")) {
    return "km/h";
  }
  if (metric.toLowerCase().includes("rate")) {
    return "kg/km";
  }
  if (metric.toLowerCase().includes("level") || metric.toLowerCase().includes("regulator")) {
    return "%";
  }
  return "psi";
};

export default function LiveMonitoring() {
  return (
    <div className="space-y-6" data-testid="live-monitoring-page">
      <Card>
        <CardHeader title="Live Monitoring" subtitle="Tindharia Workshop Node 01" />
        <CardBody>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
            {Object.entries(LIVE_PARAMS).map(([metric, value]) => (
              <div key={metric} className="p-4 rounded-lg border border-[#E9ECEF] bg-[#F8F9FA]">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-[#495057]">{metric.replace(/([A-Z])/g, " $1").trim()}</div>
                <div className="mt-2 text-2xl font-bold text-[#0F2747] leading-none">{value}</div>
                <div className="mt-1 text-xs text-[#495057]">{metricUnit(metric)}</div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
