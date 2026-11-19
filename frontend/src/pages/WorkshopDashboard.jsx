import { Activity, AlertTriangle, ArrowDownRight, ArrowRightLeft, ClipboardCheck, Clock3, Package, ShieldCheck, TrainFront, Wrench } from "lucide-react";
import { Link } from "react-router-dom";

const metrics = [
  { label: "Coaches in workshop", value: "08", detail: "Demonstration records", icon: TrainFront, tone: "navy", to: "/coaches" },
  { label: "Active POH / MOH cases", value: "04", detail: "2 awaiting shop acceptance", icon: Wrench, tone: "gold", to: "/job-cards" },
  { label: "Jobs blocked", value: "02", detail: "Material / dependency hold", icon: Package, tone: "red", to: "/job-cards" },
  { label: "Transfers awaiting receipt", value: "03", detail: "Acknowledgement required", icon: ArrowRightLeft, tone: "amber", to: "/transfers" },
];

const stages = [
  { name: "Incoming inspection", count: 2, color: "bg-[#B08D57]" },
  { name: "Shop work in progress", count: 5, color: "bg-[#1F3A5F]" },
  { name: "Testing / QA", count: 2, color: "bg-[#64748B]" },
  { name: "Final inspection", count: 1, color: "bg-[#B45309]" },
];

const activity = [
  { time: "10:42", title: "Transfer TR-DEMO-003 dispatched", detail: "Under-gear → Machine Shop", icon: ArrowRightLeft },
  { time: "10:15", title: "Job JC-DEMO-008 put on hold", detail: "Awaiting material confirmation", icon: Package },
  { time: "09:50", title: "Incoming inspection assigned", detail: "Coach DHR-C-DEMO-04", icon: ClipboardCheck },
];

export default function WorkshopDashboard() {
  return (
    <div className="space-y-6" data-testid="workshop-dashboard">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600" /> Demonstration data
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1F3A5F]">Workshop Command Centre</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">A workshop workflow preview for Tindharia. Figures below are illustrative and are not live railway records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/workshop/coaches" className="inline-flex items-center gap-2 rounded-lg bg-[#1F3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172d49]"><TrainFront size={16} /> Register coach</Link>
          <Link to="/job-cards" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#1F3A5F] hover:bg-slate-50"><Wrench size={16} /> Work queue</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const tone = metric.tone === "red" ? "text-red-700 bg-red-50" : metric.tone === "amber" ? "text-amber-700 bg-amber-50" : metric.tone === "gold" ? "text-[#8A6B34] bg-[#F7F0E3]" : "text-[#1F3A5F] bg-blue-50";
          return <Link to={metric.to} key={metric.label} className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-3"><div className={`rounded-lg p-2.5 ${tone}`}><Icon size={19} /></div><ArrowDownRight size={17} className="text-slate-300 transition group-hover:text-[#B08D57]" /></div>
            <div className="mt-5 text-3xl font-bold tabular-nums text-[#1F3A5F]">{metric.value}</div>
            <div className="mt-1 text-sm font-semibold text-slate-700">{metric.label}</div>
            <div className="mt-1 text-xs text-slate-500">{metric.detail}</div>
          </Link>;
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-3">
          <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold text-[#1F3A5F]">Work by stage</h3><p className="mt-1 text-xs text-slate-500">Illustrative workflow distribution</p></div><Activity size={19} className="text-[#B08D57]" /></div>
          <div className="mt-6 space-y-5">
            {stages.map((stage) => <div key={stage.name}>
              <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium text-slate-700">{stage.name}</span><span className="font-bold tabular-nums text-[#1F3A5F]">{stage.count}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${stage.color}`} style={{ width: `${stage.count / 5 * 100}%` }} /></div>
            </div>)}
          </div>
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><AlertTriangle size={15} className="mr-2 inline" />Stage totals are sample values and are not calculated from a connected database.</div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2">
          <div className="flex items-center justify-between"><div><h3 className="font-bold text-[#1F3A5F]">Recent workshop activity</h3><p className="mt-1 text-xs text-slate-500">Sample events for layout preview</p></div><Clock3 size={19} className="text-[#B08D57]" /></div>
          <div className="mt-5 space-y-5">
            {activity.map((event) => { const Icon = event.icon; return <div className="flex gap-3" key={event.title}><div className="mt-0.5 rounded-lg bg-slate-100 p-2 text-[#1F3A5F]"><Icon size={16} /></div><div className="min-w-0 flex-1"><div className="text-sm font-semibold text-slate-800">{event.title}</div><div className="mt-1 text-xs text-slate-500">{event.detail}</div></div><time className="shrink-0 text-[11px] font-medium text-slate-400">{event.time}</time></div>; })}
          </div>
          <Link to="/transfers" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#1F3A5F] hover:text-[#B08D57]">Open transfer register <ArrowRightLeft size={15} /></Link>
        </section>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3"><div className="rounded-lg bg-slate-100 p-2 text-[#1F3A5F]"><ShieldCheck size={19} /></div><div><h3 className="font-bold text-[#1F3A5F]">Operational integrity notice</h3><p className="mt-1 text-sm text-slate-600">This branch is a frontend demonstration. No coach, job, transfer, approval, stock, or serviceability status is saved to a central database.</p></div></div>
      </div>
    </div>
  );
}
