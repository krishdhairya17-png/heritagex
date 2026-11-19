import { AI_ALERTS } from "@/data/mockData";

const severityColor = (s) =>
  ({ critical: "#DC3545", warning: "#F4A100", info: "#0F2747" }[s] || "#495057");

export default function AlertsList({ alerts = AI_ALERTS, testId }) {
  return (
    <div className="divide-y divide-[#E9ECEF]" data-testid={testId}>
      {alerts.map((a, i) => (
        <div key={i} className="px-6 py-4 flex items-start gap-3 hover:bg-[#F8F9FA]/60 transition-colors">
          <div
            className="w-1 self-stretch rounded-full flex-shrink-0"
            style={{ backgroundColor: severityColor(a.severity) }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-semibold text-[#0F2747] bg-[#F8F9FA] border border-[#E9ECEF] rounded px-1.5 py-0.5">
                #{a.loco}
              </span>
              <span className="text-[10px] uppercase font-semibold tracking-wider" style={{ color: severityColor(a.severity) }}>
                {a.severity}
              </span>
              <span className="text-[10px] text-[#495057] ml-auto">{a.time}</span>
            </div>
            <div className="text-sm font-semibold text-[#0F2747] mt-1">{a.title}</div>
            <div className="text-xs text-[#495057] mt-0.5 leading-relaxed">{a.detail}</div>
          </div>
        </div>
      ))}
      {alerts.length === 0 && (
        <div className="px-6 py-10 text-center text-sm text-[#495057]">No alerts.</div>
      )}
    </div>
  );
}
