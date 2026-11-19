import { MAINTENANCE_CALENDAR } from "@/data/mockData";

export default function MaintenanceCalendar({ events = MAINTENANCE_CALENDAR, testId }) {
  return (
    <div className="grid grid-cols-5 divide-x divide-[#E9ECEF]" data-testid={testId}>
      {events.map((m) => {
        const d = new Date(m.date);
        return (
          <div key={m.date + m.loco} className="p-4">
            <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">
              {d.toLocaleDateString("en-IN", { weekday: "short" })}
            </div>
            <div className="text-2xl font-bold text-[#0F2747] leading-tight">{d.getDate()}</div>
            <div className="text-[10px] text-[#495057] uppercase">
              {d.toLocaleDateString("en-IN", { month: "short" })}
            </div>
            <div className="mt-3 text-xs font-semibold text-[#0F2747]">#{m.loco}</div>
            <div className="text-[11px] text-[#495057] mt-0.5 leading-tight">{m.task}</div>
          </div>
        );
      })}
      {events.length === 0 && (
        <div className="col-span-5 py-10 text-center text-sm text-[#495057]">No scheduled maintenance.</div>
      )}
    </div>
  );
}
