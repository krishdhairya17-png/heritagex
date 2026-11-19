import { useMemo, useState } from "react";
import { Search, Plus, TrainFront, X, ClipboardList } from "lucide-react";

const INITIAL_COACHES = [
  { id: "C-DEMO-001", number: "DHR-C-DEMO-01", type: "Passenger coach", shop: "Carriage & Wagon", location: "Tindharia — Bay 1", category: "POH", status: "Incoming inspection", arrival: "2026-10-10" },
  { id: "C-DEMO-002", number: "DHR-C-DEMO-02", type: "Passenger coach", shop: "Under-gear", location: "Under-gear shop", category: "MOH", status: "Work in progress", arrival: "2026-10-08" },
  { id: "C-DEMO-003", number: "DHR-C-DEMO-03", type: "Observation coach", shop: "Carriage & Wagon", location: "Tindharia — Bay 2", category: "POH", status: "Awaiting shop acceptance", arrival: "2026-10-07" },
  { id: "C-DEMO-004", number: "DHR-C-DEMO-04", type: "Passenger coach", shop: "PCO / Pre-Inspection", location: "Inspection line", category: "To be assessed", status: "Inspection assigned", arrival: "2026-10-12" },
  { id: "C-DEMO-005", number: "DHR-C-DEMO-05", type: "Passenger coach", shop: "Painting", location: "Painting shop", category: "MOH", status: "Work in progress", arrival: "2026-10-05" },
  { id: "C-DEMO-006", number: "DHR-C-DEMO-06", type: "Service coach", shop: "Carriage & Wagon", location: "Tindharia — Bay 3", category: "POH", status: "Final inspection pending", arrival: "2026-10-02" },
];

const statusTone = (status) => status.includes("pending") || status.includes("Awaiting") ? "bg-amber-50 text-amber-800" : status.includes("inspection") || status.includes("Inspection") ? "bg-blue-50 text-blue-800" : "bg-emerald-50 text-emerald-800";

export default function CoachDirectory() {
  const [coaches, setCoaches] = useState(INITIAL_COACHES);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ number: "", type: "Passenger coach", arrival: new Date().toISOString().slice(0, 10), condition: "", category: "To be assessed" });

  const rows = useMemo(() => coaches.filter((coach) => {
    const matchesFilter = filter === "All" || coach.status === filter;
    const text = `${coach.number} ${coach.type} ${coach.shop} ${coach.location}`.toLowerCase();
    return matchesFilter && text.includes(query.toLowerCase().trim());
  }), [coaches, filter, query]);

  function submitCoach(event) {
    event.preventDefault();
    const number = form.number.trim();
    if (!number || !form.condition.trim()) { setNotice("Enter a coach identifier and incoming condition."); return; }
    if (coaches.some((coach) => coach.number.toLowerCase() === number.toLowerCase())) { setNotice("That coach identifier already exists in this demonstration list."); return; }
    setCoaches((current) => [{ id: `C-DEMO-${Date.now()}`, number, type: form.type, shop: "PCO / Pre-Inspection", location: "Incoming line", category: form.category, status: "Incoming inspection", arrival: form.arrival, condition: form.condition.trim() }, ...current]);
    setNotice("Demo coach added in this browser session only; it is not saved to a central database.");
    setForm({ number: "", type: "Passenger coach", arrival: new Date().toISOString().slice(0, 10), condition: "", category: "To be assessed" });
    setShowForm(false);
  }

  return <div className="space-y-5" data-testid="coach-directory-page">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><div className="mb-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">Demonstration data</div><h2 className="text-2xl font-bold text-[#1F3A5F]">Coach Directory & Intake</h2><p className="mt-1 text-sm text-slate-500">Review incoming assets and preview the intake workflow. IDs below are illustrative placeholders.</p></div>
      <button onClick={() => { setShowForm((value) => !value); setNotice(""); }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172d49]"><Plus size={16} /> Register arrival</button>
    </div>

    {notice && <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">{notice}</div>}

    {showForm && <form onSubmit={submitCoach} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-[#1F3A5F]">Incoming coach registration</h3><button type="button" onClick={() => setShowForm(false)} aria-label="Close form" className="rounded p-1 text-slate-500 hover:bg-slate-100"><X size={18} /></button></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-slate-600">Coach identifier *<input required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="Enter exact identifier" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-[#1F3A5F]" /></label>
        <label className="text-xs font-semibold text-slate-600">Coach type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal"><option>Passenger coach</option><option>Observation coach</option><option>Service coach</option><option>Other / confirm</option></select></label>
        <label className="text-xs font-semibold text-slate-600">Arrival date *<input required type="date" value={form.arrival} onChange={(e) => setForm({ ...form, arrival: e.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-600">Maintenance category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal"><option>To be assessed</option><option>POH — pending authorisation</option><option>MOH — pending authorisation</option><option>Routine attention</option></select></label>
        <label className="text-xs font-semibold text-slate-600 sm:col-span-2 lg:col-span-4">Incoming condition / observations *<textarea required value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} rows={2} placeholder="Record observed condition; do not enter unverified safety conclusions." className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#1F3A5F]" /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">This form is a UI prototype; submission is not a formal railway record.</p><button type="submit" className="rounded-lg bg-[#1F3A5F] px-4 py-2 text-sm font-semibold text-white">Add demo record</button></div>
    </form>}

    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row">
      <div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search coach, shop, or location…" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[#1F3A5F]" /></div>
      <select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="All">All statuses</option>{[...new Set(coaches.map((coach) => coach.status))].map((status) => <option key={status}>{status}</option>)}</select>
      <div className="flex items-center text-xs text-slate-500"><strong className="mr-1 text-[#1F3A5F]">{rows.length}</strong> of {coaches.length} demo records</div>
    </div>

    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
        <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr>{["Coach identifier", "Type", "Responsible shop", "Physical location", "Category", "Arrival", "Workflow status"].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((coach) => <tr key={coach.id} className="border-t border-slate-100 hover:bg-slate-50/70"><td className="px-4 py-4 font-semibold text-[#1F3A5F]"><div className="flex items-center gap-2"><TrainFront size={16} className="text-[#B08D57]" />{coach.number}</div>{coach.condition && <div className="mt-1 max-w-44 truncate text-xs font-normal text-slate-500" title={coach.condition}>{coach.condition}</div>}</td><td className="px-4 py-4 text-slate-600">{coach.type}</td><td className="px-4 py-4 text-slate-600">{coach.shop}</td><td className="px-4 py-4 text-slate-600">{coach.location}</td><td className="px-4 py-4 text-slate-600">{coach.category}</td><td className="px-4 py-4 font-mono text-xs text-slate-500">{coach.arrival}</td><td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusTone(coach.status)}`}>{coach.status}</span></td></tr>)}</tbody>
      </table></div>
      {rows.length === 0 && <div className="p-12 text-center text-sm text-slate-500"><ClipboardList className="mx-auto mb-3 text-slate-300" size={28} />No coaches match these filters.</div>}
    </div>
    <p className="text-xs leading-relaxed text-slate-500">Do not treat these sample coach IDs, shops, categories, or statuses as official DHR records. Validate identifiers and maintenance category against authorised records before operational use.</p>
  </div>;
}
