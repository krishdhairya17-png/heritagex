import { FileCheck2, ShieldCheck } from "lucide-react";
import { getAuditEvents } from "@/lib/rbac";

export default function AuditTrail() {
  const events = getAuditEvents();
  return <div className="space-y-6" data-testid="audit-trail">
    <div className="rounded-xl border border-[#C89B3C]/30 bg-[#C89B3C]/10 p-4 flex gap-3">
      <ShieldCheck className="h-5 w-5 text-[#0F2747] shrink-0" />
      <div><h2 className="font-bold text-[#0F2747]">Immutable audit view</h2><p className="text-sm text-[#495057]">Demonstration events are append-only in this browser. Production audit records must be written and protected by the server.</p></div>
    </div>
    <div className="rounded-xl border border-[#E9ECEF] bg-white overflow-hidden">
      <div className="px-6 py-4 border-b border-[#E9ECEF]"><h2 className="font-bold text-[#0F2747]">Security & activity events</h2></div>
      {events.length ? <div className="divide-y divide-[#E9ECEF]">{events.map((event) => <div key={event.id} className="px-6 py-4 flex gap-3"><FileCheck2 className="h-4 w-4 mt-0.5 text-[#28A745]" /><div className="min-w-0"><p className="text-sm font-semibold text-[#0F2747]">{event.action} <span className="font-normal text-[#495057]">· {event.record}</span></p><p className="mt-1 text-xs text-[#495057]">{event.name} ({event.userId}) · {event.role} · {event.scope} · {new Date(event.at).toLocaleString("en-IN")}</p></div></div>)}</div> : <p className="px-6 py-10 text-center text-sm text-[#495057]">No demonstration events have been recorded yet.</p>}
    </div>
  </div>;
}
