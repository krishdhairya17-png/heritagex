import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { useCalendars, workingDayStats } from "@/services/calendarService";
import { modulePath } from "@/lib/identity";

/** Working-day summary pulled from the published calendar — shown on every Daily Progress Report. */
export default function WorkingDaysBanner({ compact = false }) {
  const { calendars } = useCalendars();
  const now = new Date();
  const s = workingDayStats(now.getFullYear(), now.getMonth() + 1, calendars, now);
  const label = now.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const dayNo = s.todayIsWorking ? s.elapsed : null;
  return (
    <div className="rounded-xl border border-[#cfe3e1] bg-gradient-to-r from-[#f1f9f8] to-white p-4" data-testid="working-days-banner">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2747] text-white"><CalendarDays className="h-4 w-4" /></span>
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-[#66788a]">Working days · {label}</p>
            <p className="text-[15px] font-black text-[#203246]">{s.todayIsWorking ? <>Today is working day {dayNo} of {s.total}</> : <>Today is not a working day</>}</p></div></div>
        {!compact && [["In month", s.total], ["Completed", s.elapsed], ["Remaining", s.remaining], ["Holidays", s.holidays.length]].map(([l, v]) => (
          <div key={l}><p className="text-[11px] text-[#66788a]">{l}</p><p className="text-lg font-black text-[#203246]">{v}</p></div>))}
        <Link to={modulePath("calendar")} className="ml-auto text-[12px] font-bold text-[#147f83] hover:underline">{s.hasCalendar ? "View calendar →" : "No calendar published yet — Sundays treated as off →"}</Link>
      </div>
    </div>
  );
}
