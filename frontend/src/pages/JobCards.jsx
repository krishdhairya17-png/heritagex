import { useMemo, useState } from "react";
import { Search, Wrench, CircleDot, PauseCircle, CheckCircle2, AlertTriangle } from "lucide-react";

const INITIAL_JOBS = [
  { id: "JC-DEMO-001", coach: "DHR-C-DEMO-01", shop: "Carriage & Wagon", task: "Incoming condition assessment", assignee: "SSE — to be assigned", priority: "High", status: "Assigned", due: "2026-10-13", blocked: false },
  { id: "JC-DEMO-002", coach: "DHR-C-DEMO-02", shop: "Under-gear", task: "Inspect underframe and bogie assemblies", assignee: "JE — demo user", priority: "High", status: "In Progress", due: "2026-10-14", blocked: false },
  { id: "JC-DEMO-003", coach: "DHR-C-DEMO-03", shop: "Machine Shop", task: "Component inspection after receipt", assignee: "Pending acceptance", priority: "Normal", status: "Awaiting Shop Acceptance", due: "2026-10-15", blocked: false },
  { id: "JC-DEMO-004", coach: "DHR-C-DEMO-05", shop: "Painting", task: "Surface preparation and coating scope", assignee: "SSE — demo user", priority: "Normal", status: "In Progress", due: "2026-10-16", blocked: false },
  { id: "JC-DEMO-005", coach: "DHR-C-DEMO-06", shop: "Carriage & Wagon", task: "Compile work completion records", assignee: "SSE — demo user", priority: "High", status: "Inspection Pending", due: "2026-10-12", blocked: false },
  { id: "JC-DEMO-006", coach: "DHR-C-DEMO-02", shop: "Stores", task: "Confirm availability of requested material", assignee: "Stores — demo user", priority: "High", status: "Awaiting Material", due: "2026-10-12", blocked: true },
];

const statuses = ["All", "Assigned", "Awaiting Shop Acceptance", "In Progress", "Awaiting Material", "Inspection Pending", "Work Completed"];
const nextStatus = { "Assigned": "In Progress", "Awaiting Shop Acceptance": "Assigned", "In Progress": "Work Completed", "Awaiting Material": "In Progress", "Work Completed": "Inspection Pending", "Inspection Pending": "Inspection Pending" };
const tone = (status) => status.includes("Material") ? "bg-red-50 text-red-700" : status.includes("Pending") || status.includes("Acceptance") ? "bg-amber-50 text-amber-800" : status === "Work Completed" ? "bg-emerald-50 text-emerald-800" : "bg-blue-50 text-blue-800";

export default function JobCards() {
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const rows = useMemo(() => jobs.filter((job) => (filter === "All" || job.status === filter) && `${job.id} ${job.coach} ${job.shop} ${job.task}`.toLowerCase().includes(query.toLowerCase().trim())), [jobs, filter, query]);

  function advance(job) {
    const status = nextStatus[job.status];
    if (!status || status === job.status) { setNotice("This sample job requires an inspection/authorised workflow step; it cannot be advanced here."); return; }
    if (job.blocked) { setNotice("This sample job is blocked. Resolve and record the material dependency before resuming."); return; }
    setJobs((current) => current.map((item) => item.id === job.id ? { ...item, status } : item));
    setNotice(`${job.id} updated in this browser session only. No central record or approval was created.`);
  }

  return <div className="space-y-5" data-testid="job-cards-page">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">Demonstration data</div><h2 className="text-2xl font-bold text-[#1F3A5F]">Job Cards & Work Queue</h2><p className="mt-1 text-sm text-slate-500">Track sample shop assignments, dependencies, due dates, and inspection hand-offs.</p></div><div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600"><strong className="text-[#1F3A5F]">{jobs.filter((j) => j.blocked).length}</strong> blocked demo jobs</div></div>
    {notice && <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">{notice}</div>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[{label:"Assigned / awaiting acceptance",count:jobs.filter((j)=>["Assigned","Awaiting Shop Acceptance"].includes(j.status)).length,icon:CircleDot},{label:"Work in progress",count:jobs.filter((j)=>j.status==="In Progress").length,icon:Wrench},{label:"Inspection pending",count:jobs.filter((j)=>j.status==="Inspection Pending").length,icon:CheckCircle2}].map((item)=>{const Icon=item.icon;return <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between text-xs font-semibold text-slate-500">{item.label}<Icon size={17} className="text-[#B08D57]"/></div><div className="mt-2 text-2xl font-bold text-[#1F3A5F]">{item.count}</div></div>;})}
    </div>
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row"><div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search job card, coach, shop, task…" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[#1F3A5F]"/></div><select value={filter} onChange={(e)=>setFilter(e.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">{statuses.map((status)=><option key={status}>{status}</option>)}</select><div className="flex items-center text-xs text-slate-500"><strong className="mr-1 text-[#1F3A5F]">{rows.length}</strong> results</div></div>
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr>{["Job card","Coach","Shop","Work description","Assigned to","Priority","Due date","Status","Demo action"].map((h)=><th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead><tbody>{rows.map((job)=><tr key={job.id} className="border-t border-slate-100 hover:bg-slate-50/70"><td className="px-4 py-4 font-mono text-xs font-bold text-[#1F3A5F]">{job.id}</td><td className="px-4 py-4 font-medium text-slate-700">{job.coach}</td><td className="px-4 py-4 text-slate-600">{job.shop}</td><td className="max-w-xs px-4 py-4 text-slate-700">{job.task}{job.blocked&&<div className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-700"><AlertTriangle size={12}/> Material dependency</div>}</td><td className="px-4 py-4 text-slate-500">{job.assignee}</td><td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${job.priority==="High"?"bg-red-50 text-red-700":"bg-slate-100 text-slate-600"}`}>{job.priority}</span></td><td className="px-4 py-4 font-mono text-xs text-slate-500">{job.due}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone(job.status)}`}>{job.status}</span></td><td className="px-4 py-4"><button onClick={()=>advance(job)} disabled={job.blocked||!nextStatus[job.status]||nextStatus[job.status]===job.status} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#1F3A5F] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">{job.blocked?<PauseCircle size={13}/>:<Wrench size={13}/>} Update</button></td></tr>)}</tbody></table></div>{rows.length===0&&<div className="p-12 text-center text-sm text-slate-500">No job cards match these filters.</div>}</div>
    <p className="text-xs leading-relaxed text-slate-500">Status updates are local demonstration interactions. In production, state transitions must be validated by the API, assigned-shop permissions, dependency rules, and the approved inspection/approval workflow.</p>
  </div>;
}
