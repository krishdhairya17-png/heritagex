/**
 * Daily Work Report: technician register, attendance, daily work recorded by SELECTING coach + manual work item + technician,
 * technician loans between shops (dropbox), work list settings and statistics. The shop's SSE writes; the parent shop, PCO and
 * IC/TDH view. Every saved line also appears in the coach passport's MOH / POH work log.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Send, UserPlus, X } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { LOCAL_SHOPS } from "@/services/shopService";
import { currentRole } from "@/lib/identity";
import { Card, ModuleHeader, btnGhost, btnPrimary, fmtDate, inputCls } from "./ui";

const TABS = [["day", "Daily work"], ["techs", "Technicians"], ["loans", "Loans (dropbox)"], ["catalog", "Work list"], ["stats", "Statistics"]];
const today = () => new Date().toISOString().slice(0, 10);
const L = ({ t, children }) => <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">{t}</label>{children}</div>;
const base = (slug) => `/shop-ops/${slug}`;
const shopName = (slug) => LOCAL_SHOPS.find((s) => s.slug === slug)?.name || slug;

function useApi(path, deps) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const load = useCallback(() => { setState((s) => ({ ...s, loading: true })); return apiRequest(path).then((data) => setState({ data, error: "", loading: false })).catch((e) => setState({ data: null, error: e.message, loading: false })); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, ...(deps || [])]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: load };
}
const Err = ({ msg }) => (msg ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{msg}</p> : null);

/* ---------------- Daily work ---------------- */
function DayTab({ slug, canWrite }) {
  const [date, setDate] = useState(today());
  const day = useApi(`${base(slug)}/dpr?date=${date}`);
  const [visitId, setVisitId] = useState("");
  const visit = day.data?.coaches.find((c) => String(c.id) === String(visitId));
  const catalog = useApi(visit ? `${base(slug)}/catalog?type=${visit.visit_type}` : `${base(slug)}/catalog`, [visit?.visit_type]);
  const [picked, setPicked] = useState([]); const [techs, setTechs] = useState([]);
  const [f, setF] = useState({ hours: 4, status: "In progress", hold_reason: "", remark: "" });
  const [pw, setPw] = useState("");
  const locked = day.data?.status === "Submitted";
  const editable = canWrite && !locked;
  const [q, setQ] = useState("");
  const items = (catalog.data || []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  async function setAtt(tech_id, status) {
    try { await apiRequest(`${base(slug)}/dpr/attendance`, { method: "PUT", body: { date, entries: [{ tech_id, status }] } }); day.reload(); } catch (e) { toast.error(e.message); }
  }
  async function save() {
    try { const r = await apiRequest(`${base(slug)}/dpr/lines`, { method: "POST", body: { date, visit_id: Number(visitId), catalog_ids: picked, tech_ids: techs, ...f } }); toast.success(`${r.created} line(s) recorded`); setPicked([]); setTechs([]); day.reload(); } catch (e) { toast.error(e.message); }
  }
  async function submit() {
    try { const r = await apiRequest(`${base(slug)}/dpr/submit`, { method: "POST", body: { date, password: pw } }); toast.success(`Submitted: ${r.workforce_present} present, ${r.lines} line(s)`); setPw(""); day.reload(); } catch (e) { toast.error(e.message); }
  }
  async function reopen() {
    const reason = window.prompt("Reason for reopening this day?"); if (!reason) return;
    try { await apiRequest(`${base(slug)}/dpr/reopen`, { method: "POST", body: { date, reason } }); day.reload(); } catch (e) { toast.error(e.message); }
  }
  async function withdraw(id) { try { await apiRequest(`${base(slug)}/dpr/lines/${id}`, { method: "DELETE" }); day.reload(); } catch (e) { toast.error(e.message); } }

  const d = day.data;
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <L t="Date"><input type="date" className={inputCls} max={today()} min={undefined} value={date} onChange={(e) => setDate(e.target.value)} /></L>
        {d && <p className="text-[13px] text-[#334b60]"><b>{d.workforce_present}</b> present · status <b className={locked ? "text-emerald-700" : "text-amber-700"}>{d.status}</b>{d.submitted_by ? ` by ${d.submitted_by}` : ""}</p>}
        {locked && canWrite && <button className={btnGhost} onClick={reopen}>Reopen day</button>}
      </Card>
      <Err msg={day.error} />
      {d && (
        <>
          <Card className="p-4">
            <h3 className="mb-2 text-sm font-bold text-[#0F2747]">Workforce present</h3>
            {d.technicians.length === 0 ? <p className="text-[12px] text-[#66788a]">No technicians yet. Add them on the Technicians tab.</p> : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {d.technicians.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#e7edf3] px-3 py-2 text-[12px]">
                    <span><b className="font-mono">{t.tech_code}</b> {t.name}<br /><span className="text-[#66788a]">{t.trade}{t.on_loan_from ? ` · on loan from ${shopName(t.on_loan_from)}` : ""}</span></span>
                    <select disabled={!editable} className="rounded border border-[#dfe6ee] px-1.5 py-1 text-[12px]" value={d.attendance[t.id] || ""} onChange={(e) => setAtt(t.id, e.target.value)} aria-label={`Attendance of ${t.name}`}>
                      <option value="">—</option><option>Present</option><option>Absent</option><option>Leave</option></select>
                  </div>))}
              </div>)}
          </Card>

          {editable && (
            <Card className="space-y-3 p-4">
              <h3 className="text-sm font-bold text-[#0F2747]">Record work — select, don't type</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <L t="Coach under POH / MOH"><select className={inputCls} value={visitId} onChange={(e) => { setVisitId(e.target.value); setPicked([]); }}><option value="">— select coach —</option>{d.coaches.map((c) => <option key={c.id} value={c.id}>Coach {c.coach_number} · {c.visit_type} · {c.visit_no}</option>)}</select></L>
                <L t="Hours each"><input type="number" min="0.5" max="12" step="0.5" className={inputCls} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></L>
              </div>
              {visit && <p className={`rounded px-2 py-1 text-[12px] font-semibold ${visit.visit_type === "POH" ? "bg-indigo-50 text-indigo-800" : "bg-teal-50 text-teal-800"}`}>This coach is a {visit.visit_type}: only {visit.visit_type} and common work items are listed.</p>}
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#66788a]">Work done (select one or more)</label>
                <input className={`${inputCls} mb-2`} placeholder="Search the work list…" value={q} onChange={(e) => setQ(e.target.value)} />
                <div className="max-h-56 overflow-y-auto rounded-lg border border-[#e7edf3]">
                  {items.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-start gap-2 border-b border-[#f4f7f9] px-3 py-2 text-[12px] hover:bg-[#f8fafb]">
                      <input type="checkbox" checked={picked.includes(c.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))} className="mt-0.5" />
                      <span className="flex-1">{c.name} <span className="text-[10px] text-[#8795a5]">({c.manual_ref}{c.inferred ? " · to be confirmed" : ""})</span></span>
                      <span className={`rounded px-1.5 text-[10px] font-bold ${c.applies_to === "POH" ? "bg-indigo-100 text-indigo-800" : c.applies_to === "MOH" ? "bg-teal-100 text-teal-800" : "bg-slate-100 text-slate-600"}`}>{c.applies_to === "BOTH" ? "MOH+POH" : c.applies_to}</span>
                    </label>))}
                  {items.length === 0 && <p className="p-3 text-[12px] text-[#66788a]">No work items. The SSE can add them on the Work list tab.</p>}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#66788a]">Technicians (present today)</label>
                <div className="flex flex-wrap gap-2">
                  {d.technicians.filter((t) => d.attendance[t.id] === "Present").map((t) => (
                    <button type="button" key={t.id} aria-pressed={techs.includes(t.id)} onClick={() => setTechs(techs.includes(t.id) ? techs.filter((x) => x !== t.id) : [...techs, t.id])}
                      className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${techs.includes(t.id) ? "border-[#147f83] bg-[#147f83] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{t.tech_code} · {t.name}</button>))}
                  {d.technicians.every((t) => d.attendance[t.id] !== "Present") && <span className="text-[12px] text-[#66788a]">Mark technicians Present above first.</span>}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <L t="Status"><select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{d.line_statuses.map((s) => <option key={s}>{s}</option>)}</select></L>
                {f.status === "Held up" && <L t="Held up because"><select className={inputCls} value={f.hold_reason} onChange={(e) => setF({ ...f, hold_reason: e.target.value })}><option value="">— select —</option>{d.hold_reasons.map((h) => <option key={h}>{h}</option>)}</select></L>}
                <L t="Remark (optional)"><input className={inputCls} value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></L>
              </div>
              <button className={btnPrimary} disabled={!visitId || !picked.length || !techs.length} onClick={save}>Record {picked.length * techs.length || ""} line(s)</button>
            </Card>)}

          <Card className="overflow-x-auto">
            <table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Coach", "Work", "Technician", "Hours", "Status", ""].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr></thead>
              <tbody>
                {d.lines.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-[#66788a]">No work recorded for {fmtDate(date)}.</td></tr>}
                {d.lines.map((l) => (
                  <tr key={l.id} className={`border-t border-[#f5f8fa] ${l.withdrawn ? "text-[#9aa7b4] line-through" : ""}`}>
                    <td className="px-3 py-2">{l.coach_number} <span className="text-[10px]">{l.visit_type}</span></td><td className="px-3 py-2">{l.work_name}</td>
                    <td className="px-3 py-2"><span className="font-mono">{l.tech_code}</span> {l.tech_name}</td><td className="px-3 py-2">{l.hours}</td>
                    <td className="px-3 py-2">{l.withdrawn ? "withdrawn" : l.status}{l.hold_reason ? ` — ${l.hold_reason}` : ""}</td>
                    <td className="px-3 py-2">{editable && !l.withdrawn && <button className="text-rose-600" aria-label="Withdraw line" onClick={() => withdraw(l.id)}><X className="h-3.5 w-3.5" /></button>}</td>
                  </tr>))}
              </tbody></table>
          </Card>

          {editable && (
            <Card className="flex flex-wrap items-end gap-3 p-4">
              <L t="Your password (signature)"><input type="password" autoComplete="current-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /></L>
              <button className={btnPrimary} disabled={!pw} onClick={submit}><Check className="h-3.5 w-3.5" /> Submit day</button>
              <p className="text-[11px] text-[#66788a]">Submitting locks the day and informs the C&W Shop and PCO. Back-dating is allowed for {d.backdate_days} days.</p>
            </Card>)}
        </>)}
    </div>
  );
}

/* ---------------- Technicians ---------------- */
function TechTab({ slug, canWrite }) {
  const list = useApi(`${base(slug)}/technicians?all=1`);
  const [f, setF] = useState({ name: "", relation_name: "", dob: "", joined_on: "", trade: "", skill_level: "", phone: "", address: "", id_proof: "" });
  const [hist, setHist] = useState(null);
  async function add(e) {
    e.preventDefault();
    try { const t = await apiRequest(`${base(slug)}/technicians`, { method: "POST", body: f }); toast.success(`Registered ${t.name} as ${t.tech_code}`); setF({ ...f, name: "", relation_name: "", dob: "", joined_on: "", phone: "", address: "", id_proof: "" }); list.reload(); } catch (err) { toast.error(err.message); }
  }
  async function toggle(t) { try { await apiRequest(`${base(slug)}/technicians/${t.id}`, { method: "PATCH", body: { status: t.status === "Active" ? "Inactive" : "Active" } }); list.reload(); } catch (e) { toast.error(e.message); } }
  async function showHistory(t) { try { setHist(await apiRequest(`/technicians/${t.id}/history`)); } catch (e) { toast.error(e.message); } }
  return (
    <div className="space-y-4">
      <Err msg={list.error} />
      {canWrite && (
        <Card className="p-4"><form onSubmit={add} className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F2747]"><UserPlus className="h-4 w-4" /> Register a technician</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <L t="Full name *"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></L>
            <L t="Father's / spouse's name"><input className={inputCls} value={f.relation_name} onChange={(e) => setF({ ...f, relation_name: e.target.value })} /></L>
            <L t="Trade *"><select required className={inputCls} value={f.trade} onChange={(e) => setF({ ...f, trade: e.target.value })}><option value="">— select —</option>{(list.data?.trades || []).map((t) => <option key={t}>{t}</option>)}</select></L>
            <L t="Skill level"><input className={inputCls} value={f.skill_level} onChange={(e) => setF({ ...f, skill_level: e.target.value })} placeholder="e.g. Skilled / Highly skilled" /></L>
            <L t="Date of birth"><input type="date" className={inputCls} value={f.dob} onChange={(e) => setF({ ...f, dob: e.target.value })} /></L>
            <L t="Date of joining"><input type="date" className={inputCls} value={f.joined_on} onChange={(e) => setF({ ...f, joined_on: e.target.value })} /></L>
            <L t="Phone"><input className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></L>
            <L t="ID proof no."><input className={inputCls} value={f.id_proof} onChange={(e) => setF({ ...f, id_proof: e.target.value })} /></L>
          </div>
          <L t="Address"><input className={inputCls} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></L>
          <button className={btnPrimary} disabled={!f.name.trim() || !f.trade}>Register (ID is generated)</button>
        </form></Card>)}
      <Card className="overflow-x-auto">
        <table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["ID", "Name", "Trade", "Phone", "Status", ""].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr></thead>
          <tbody>{(list.data?.technicians || []).map((t) => (
            <tr key={t.id} className={`border-t border-[#f5f8fa] ${t.status === "Inactive" ? "text-[#9aa7b4]" : ""}`}>
              <td className="px-3 py-2 font-mono font-semibold">{t.tech_code}</td><td className="px-3 py-2">{t.name}</td><td className="px-3 py-2">{t.trade}</td><td className="px-3 py-2">{t.phone}</td><td className="px-3 py-2">{t.status}</td>
              <td className="flex gap-1.5 px-3 py-2"><button className={btnGhost} onClick={() => showHistory(t)}>History</button>{canWrite && <button className={btnGhost} onClick={() => toggle(t)}>{t.status === "Active" ? "Deactivate" : "Activate"}</button>}</td>
            </tr>))}
            {list.data && list.data.technicians.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-[#66788a]">No technicians registered.</td></tr>}</tbody></table>
      </Card>
      {hist && (
        <Card className="space-y-2 p-4">
          <div className="flex items-start justify-between"><div><h3 className="text-sm font-bold text-[#0F2747]">{hist.technician.name} · <span className="font-mono">{hist.technician.tech_code}</span></h3>
            <p className="text-[12px] text-[#66788a]">{hist.technician.trade} · home shop {shopName(hist.technician.home_shop_slug)} · {hist.days_present} day(s) present · {hist.total_hours} h of work</p></div>
            <button aria-label="Close history" onClick={() => setHist(null)}><X className="h-4 w-4" /></button></div>
          <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead className="text-left text-[#66788a]"><tr>{["Date", "Shop", "Coach", "Work", "Hours", "Status"].map((h) => <th key={h} className="py-1.5 pr-3">{h}</th>)}</tr></thead>
            <tbody>{hist.timeline.map((e, i) => <tr key={i} className={`border-t border-[#f1f4f6] ${e.withdrawn ? "text-[#9aa7b4] line-through" : ""}`}><td className="py-1.5 pr-3">{fmtDate(e.date)}</td><td className="pr-3">{e.shop}</td><td className="pr-3">{e.coach} <span className="text-[10px]">{e.visit_type}</span></td><td className="pr-3">{e.work}</td><td className="pr-3">{e.hours}</td><td>{e.withdrawn ? "withdrawn" : e.status}</td></tr>)}
              {hist.timeline.length === 0 && <tr><td colSpan={6} className="py-3 text-[#66788a]">No work recorded yet.</td></tr>}</tbody></table></div>
          {hist.loans.length > 0 && <p className="text-[12px] text-[#66788a]">Loans: {hist.loans.map((l) => `${shopName(l.from_shop)} → ${shopName(l.to_shop)} (${fmtDate(l.from_date)}${l.to_date ? `–${fmtDate(l.to_date)}` : "–"}, ${l.status})`).join("; ")}</p>}
        </Card>)}
    </div>
  );
}

/* ---------------- Loans (dropbox) ---------------- */
function LoanTab({ slug, canWrite }) {
  const loans = useApi(`${base(slug)}/loans`); const techs = useApi(`${base(slug)}/technicians`);
  const [f, setF] = useState({ tech_id: "", to_shop: "", from_date: today(), to_date: "", reason: "" });
  const targets = LOCAL_SHOPS.filter((s) => s.slug !== slug && !["pco", "rpf", "administration", "cw-tdh-shed"].includes(s.slug));
  const act = async (fn, ok) => { try { await fn(); toast.success(ok); loans.reload(); techs.reload(); } catch (e) { toast.error(e.message); } };
  const row = (l, inbox) => (
    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f4f6] py-2 text-[12px]">
      <span><b className="font-mono">{l.tech_code}</b> {l.tech_name} ({l.trade}) · {inbox ? `from ${shopName(l.from_shop)}` : `to ${shopName(l.to_shop)}`} · {fmtDate(l.from_date)}{l.to_date ? ` – ${fmtDate(l.to_date)}` : " onwards"} · <b>{l.status}</b>{l.reason ? ` · ${l.reason}` : ""}{l.decision_note ? ` · note: ${l.decision_note}` : ""}</span>
      {canWrite && <span className="flex gap-1.5">
        {inbox && l.status === "Pending" && <><button className={btnPrimary} onClick={() => act(() => apiRequest(`${base(slug)}/loans/${l.id}/decision`, { method: "POST", body: { accept: true } }), "Imported to your shop")}>Import</button>
          <button className={btnGhost} onClick={() => { const r = window.prompt("Reason for declining?"); if (r) act(() => apiRequest(`${base(slug)}/loans/${l.id}/decision`, { method: "POST", body: { accept: false, reason: r } }), "Declined"); }}>Decline</button></>}
        {["Pending", "Accepted"].includes(l.status) && <button className={btnGhost} onClick={() => act(() => apiRequest(`${base(slug)}/loans/${l.id}/end`, { method: "POST", body: {} }), inbox ? "Returned" : "Recalled")}>{inbox ? "Return early" : "Recall"}</button>}
      </span>}
    </li>);
  return (
    <div className="space-y-4">
      <Err msg={loans.error} />
      {canWrite && (
        <Card className="space-y-3 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F2747]"><Send className="h-4 w-4" /> Send a technician to another shop</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <L t="Technician"><select className={inputCls} value={f.tech_id} onChange={(e) => setF({ ...f, tech_id: e.target.value })}><option value="">— select —</option>{(techs.data?.technicians || []).filter((t) => !t.on_loan_from).map((t) => <option key={t.id} value={t.id}>{t.tech_code} · {t.name}</option>)}</select></L>
            <L t="To shop"><select className={inputCls} value={f.to_shop} onChange={(e) => setF({ ...f, to_shop: e.target.value })}><option value="">— select —</option>{targets.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></L>
            <L t="From"><input type="date" className={inputCls} value={f.from_date} onChange={(e) => setF({ ...f, from_date: e.target.value })} /></L>
            <L t="Until (optional)"><input type="date" className={inputCls} value={f.to_date} onChange={(e) => setF({ ...f, to_date: e.target.value })} /></L>
          </div>
          <L t="Reason"><input className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></L>
          <button className={btnPrimary} disabled={!f.tech_id || !f.to_shop} onClick={() => act(() => apiRequest(`${base(slug)}/loans`, { method: "POST", body: { ...f, tech_id: Number(f.tech_id) } }), "Request sent to the other SSE's dropbox")}>Send request</button>
        </Card>)}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4"><h3 className="text-sm font-bold text-[#0F2747]">Dropbox — requests to my shop</h3><ul>{(loans.data?.inbox || []).map((l) => row(l, true))}{loans.data && loans.data.inbox.length === 0 && <p className="mt-2 text-[12px] text-[#66788a]">Nothing waiting.</p>}</ul></Card>
        <Card className="p-4"><h3 className="text-sm font-bold text-[#0F2747]">Sent from my shop</h3><ul>{(loans.data?.outbox || []).map((l) => row(l, false))}{loans.data && loans.data.outbox.length === 0 && <p className="mt-2 text-[12px] text-[#66788a]">None.</p>}</ul></Card>
      </div>
    </div>
  );
}

/* ---------------- Work list ---------------- */
function CatalogTab({ slug, canWrite }) {
  const cat = useApi(`${base(slug)}/catalog?all=1`); const [name, setName] = useState(""); const [applies, setApplies] = useState("BOTH");
  const add = async () => { try { await apiRequest(`${base(slug)}/catalog`, { method: "POST", body: { name, applies_to: applies } }); setName(""); cat.reload(); } catch (e) { toast.error(e.message); } };
  const toggle = async (c) => { try { await apiRequest(`${base(slug)}/catalog/${c.id}`, { method: "PATCH", body: { is_active: !c.is_active } }); cat.reload(); } catch (e) { toast.error(e.message); } };
  return (
    <div className="space-y-4">
      <Err msg={cat.error} />
      <p className="text-[12px] text-[#66788a]">The default work items come from the manual (s2009 MOH, s2010 POH and chapters). Items marked "to be confirmed" are inferred because the manual does not name this shop's work. You can switch items off or add your own.</p>
      {canWrite && <Card className="flex flex-wrap items-end gap-3 p-4"><div className="min-w-[260px] flex-1"><L t="Add a work item"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></L></div>
        <L t="Applies to"><select className={inputCls} value={applies} onChange={(e) => setApplies(e.target.value)}><option value="BOTH">MOH + POH</option><option>MOH</option><option>POH</option></select></L><button className={btnPrimary} disabled={name.trim().length < 3} onClick={add}>Add</button></Card>}
      <Card className="overflow-x-auto"><table className="w-full text-[12px]"><tbody>{(cat.data || []).map((c) => (
        <tr key={c.id} className={`border-t border-[#f5f8fa] ${c.is_active ? "" : "text-[#9aa7b4] line-through"}`}><td className="px-3 py-2 font-mono text-[11px]">{c.code}</td><td className="px-3 py-2">{c.name}{c.inferred && <span className="ml-1 text-[10px] text-amber-700">(to be confirmed)</span>}{!c.is_default && <span className="ml-1 text-[10px] text-indigo-700">(custom)</span>}</td>
          <td className="px-3 py-2 text-[#66788a]">{c.manual_ref}</td><td className="px-3 py-2">{c.applies_to === "BOTH" ? "MOH+POH" : c.applies_to}</td>
          <td className="px-3 py-2">{canWrite && <button className={btnGhost} onClick={() => toggle(c)}>{c.is_active ? "Switch off" : "Switch on"}</button>}</td></tr>))}</tbody></table></Card>
    </div>
  );
}

/* ---------------- Statistics ---------------- */
function StatsTab({ slug }) {
  const [from, setFrom] = useState(new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)); const [to, setTo] = useState(today());
  const st = useApi(`${base(slug)}/stats?from=${from}&to=${to}`);
  const d = st.data;
  const Table = ({ title, rows, cols }) => (
    <Card className="p-4"><h3 className="mb-2 text-sm font-bold text-[#0F2747]">{title}</h3>
      {rows.length === 0 ? <p className="text-[12px] text-[#66788a]">No data in this period.</p> : <table className="w-full text-[12px]"><tbody>{rows.map((r, i) => <tr key={i} className="border-t border-[#f1f4f6]">{cols.map((c) => <td key={c} className="py-1.5 pr-3">{r[c]}</td>)}</tr>)}</tbody></table>}</Card>);
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4"><L t="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></L><L t="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></L>
        {d && <p className="text-[13px] text-[#334b60]"><b>{d.days_submitted}</b> day(s) submitted · average <b>{d.avg_present}</b> present</p>}</Card>
      <Err msg={st.error} />
      {d && <div className="grid gap-4 lg:grid-cols-2">
        <Table title="Hours by technician" rows={d.by_technician.map((r) => ({ a: r.tech_code, b: r.name, c: `${r.hours} h`, e: `${r.lines} lines` }))} cols={["a", "b", "c", "e"]} />
        <Table title="Hours by coach" rows={d.by_coach.map((r) => ({ a: `Coach ${r.coach_number}`, b: r.visit_type, c: `${r.hours} h`, e: `${r.lines} lines` }))} cols={["a", "b", "c", "e"]} />
        <Table title="Most frequent work" rows={d.by_work.map((r) => ({ a: r.work_name, c: `${r.hours} h`, e: `${r.lines}×` }))} cols={["a", "c", "e"]} />
        <Table title="Held-up work by reason" rows={d.held_up.map((r) => ({ a: r.hold_reason, e: `${r.lines}×` }))} cols={["a", "e"]} />
      </div>}
    </div>
  );
}

export default function DailyWorkModule({ shopSlug, initialTab = "day" }) {
  const role = currentRole();
  const readOnlyViewer = ["IC_TDH", "MASTER", "DME", "AME", "PCO"].includes(role) || role === "SSE_CARRIAGE";
  const [slug, setSlug] = useState(shopSlug);
  const [tab, setTab] = useState(initialTab);
  // Only the shop's own SSE writes; the parent shop, PCO and IC/TDH can look at any shop.
  // SSE_PAINT can write to paint-shop; SSE can write to their home shop.
  const own = !readOnlyViewer || (role === "SSE_CARRIAGE" && slug === "carriage-wagon") || (role === "SSE_PAINT" && (slug === "paint-shop" || slug === "painting"));
  const canWrite = own && !["IC_TDH", "MASTER", "DME", "AME", "PCO"].includes(role);
  const shops = useMemo(() => LOCAL_SHOPS.filter((s) => !["pco", "rpf", "administration", "cw-tdh-shed"].includes(s.slug)), []);
  return (
    <section className="space-y-5" data-testid="daily-work-module">
      <ModuleHeader title="Daily Work Report" subtitle="Technicians, daily work recorded from the manual's work list, loans between shops and statistics. Every entry also updates the coach passport." />
      {readOnlyViewer && <Card className="flex flex-wrap items-center gap-3 p-3"><L t="Viewing shop (read-only unless it is your own)"><select className={inputCls} value={slug} onChange={(e) => setSlug(e.target.value)}>{shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></L></Card>}
      <div className="flex flex-wrap gap-2">{TABS.map(([id, label]) => <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={`rounded-full border px-3 py-1 text-[11px] font-bold ${tab === id ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{label}</button>)}</div>
      {tab === "day" && <DayTab key={slug} slug={slug} canWrite={canWrite} />}
      {tab === "techs" && <TechTab key={slug} slug={slug} canWrite={canWrite} />}
      {tab === "loans" && <LoanTab key={slug} slug={slug} canWrite={canWrite} />}
      {tab === "catalog" && <CatalogTab key={slug} slug={slug} canWrite={canWrite} />}
      {tab === "stats" && <StatsTab key={slug} slug={slug} />}
    </section>
  );
}
