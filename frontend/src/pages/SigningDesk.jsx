/** SigningDesk - incoming / outgoing register for coaches on MOH / POH (manual s3011 / s3012). RPF, PCO, C&W Shop SSE and IC/TDH sign their steps digitally. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, FileSignature, Plus, CheckCircle2, Circle, X } from "lucide-react";
import { toast } from "sonner";
import DhrLogo from "@/components/DhrLogo";
import { changeVisitType, fetchDefectShops, fetchPassportOverview, fetchVisits, openVisit, saveVisitSheet, signVisit, useLive } from "@/services/cwService";
import { getProfile } from "@/lib/rbac";
import { currentRole } from "@/lib/identity";
import { Card, btnGhost, btnPrimary, fmtDate, fmtDateTime, inputCls } from "@/components/shopmodules/ui";

// Items of the manual's INCOMING (s3011) and OUTGOING (s3012) check sheets.
const INCOMING = [
  ["Accompanying documents", ["Accompanying Coach Repair / History Book", "Accident Report Form (if applicable)", "Other works to be undertaken"]],
  ["Underframe", ["Clean then check for rot"]], ["Bogies", ["Wheel diameter", "Wheel flange profile", "Safety chains & hooks"]],
  ["Air brakes (if applicable)", ["Single Car Air Brake Test — all components working"]],
  ["Exterior bodywork", ["All panels (including roof) secure, undamaged, without corrosion", "Rot in the body frame", "Water-ingress check with hosepipe"]],
  ["Interior bodywork (incl. toilet)", ["Panels (including ceiling) secure", "Linoleum floor covering integrity", "Floor rot under linoleum", "Seat frames and covers undamaged and secured", "Luggage racks secured"]],
  ["Doors & windows (incl. toilet)", ["Doors — corrosion, fit, handles, latches, locks", "Windows — cracks, operation, latches, felts and rubbers"]],
  ["Electrical", ["Test all components"]], ["Toilet system", ["Components function and do not leak", "Taps drip into basin / pan", "Condition of commode chute"]],
];
const OUTGOING = [
  ["Completion of incoming items", ["Standard INCOMING items completed", "Additional INCOMING items completed", "Overall quality to World Class standard"]],
  ["Underframe", ["Cleaned, painted, free from corrosion", "Draw bars, coupling pins", "Safety chains & hooks", "Springs, pins, bolts, nuts, split pins"]],
  ["Bogies", ["Wheel diameter and flange profile stated", "Springs — depression on camber", "Axleboxes correctly assembled, oiled / greased", "Clearance of wheels & horn guides", "Turning plate & dome plate greased", "Trammel gauge squareness; level on track", "Buffer height"]],
  ["Brake gear", ["Pull rods, levers, safety loops correctly assembled", "Pivot points & sliders lubricated, split pins", "Slack adjuster working", "Foot or screw brake working"]],
  ["Air brake equipment (if applicable)", ["Cleaned and assembled correctly; hoses good", "Single Car Air Brake Test performed", "Manual brake release test; guard's valve test", "Brake pipe pressure against master gauge; piston travel", "No air leaks; 100% brake power"]],
  ["Exterior bodywork", ["Rot / corrosion attended; panel joints neat and capped", "Painting / lettering / lining straight and sharp", "Water-tightness test by hosepipe"]],
  ["Interior bodywork, doors, windows", ["Interior washed / painted; floor panels and covering renewed", "Doors fit and operate; rubber stops", "No cracked glass; sliding windows and latches working"]],
  ["Interior fittings, electrical, toilet", ["Seats, covers, racks, seat numbers complete", "Light fittings complete, wiring neat, plug & socket connections", "Electrical system tested", "Toilet system tested — no leaks"]],
];
const SHEET_DEFS = { incoming: INCOMING, outgoing: OUTGOING };

function Chain({ v }) {
  return (
    <ol className="space-y-2">{v.steps.map((s) => (
      <li key={s.key} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 ${s.is_next ? "border-[#C89B3C] bg-[#fffbea]" : "border-[#eef1f4]"}`}>
        {s.signed ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> : <Circle className={`mt-0.5 h-4 w-4 ${s.is_next ? "text-[#C89B3C]" : "text-slate-300"}`} />}
        <div className="min-w-0 flex-1 text-[12px]"><p className="font-bold text-[#203246]">{s.label} <span className="font-normal text-[#66788a]">· {s.by}</span></p>
          {s.signed ? <p className="text-[#146e6c]"><FileSignature className="mr-1 inline h-3 w-3" />Signed by {s.signature.signer_name} ({s.signature.signer_employee_id}) · {fmtDateTime(s.signature.signed_at)} · <span className="font-mono text-[10px] text-[#66788a]">{s.signature.hash.slice(0, 12)}…</span></p> : s.is_next ? <p className="font-semibold text-amber-800">Waiting for {s.by}</p> : null}</div>
      </li>))}</ol>
  );
}

function SheetForm({ v, phase, onSaved }) {
  const existing = v[`${phase}_sheet`];
  // The server issues the checklist for this coach's overhaul type (POH or MOH); the built-in list is only a fallback.
  const def = v.sheet_template?.[phase] ? v.sheet_template[phase].map((sec) => [sec.title, sec.items]) : SHEET_DEFS[phase];
  const { data: shops } = useLive(fetchDefectShops, [], 600000);
  const [ans, setAns] = useState(() => { const m = {}; (existing?.sections || []).forEach((s) => s.items.forEach((it, i) => { m[`${s.title}#${i}`] = it; })); return m; });
  const [busy, setBusy] = useState(false);
  const keyOf = (t, i) => `${t}#${i}`;
  const set = (k, p) => setAns((a) => ({ ...a, [k]: { ...a[k], ...p } }));
  async function save() {
    const sections = def.map(([title, items]) => ({ title, items: items.map((text, i) => { const a = ans[keyOf(title, i)] || {}; return { text, state: a.state, remark: a.defect?.description || a.remark || "", ...(a.state === "defect" ? { defect: a.defect } : {}) }; }) }));
    if (sections.some((s) => s.items.some((i) => !i.state))) return toast.error("Answer every item.");
    setBusy(true);
    try { await saveVisitSheet(v.id, phase, { sections }); toast.success("Check sheet saved"); onSaved(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <p className="text-[12px] text-[#66788a]">{phase === "incoming" ? "{v.visit_type} incoming check sheet (manual s3011) — only the {v.visit_type} checklist applies to this coach. Mark a defect to send it to the responsible shop." : "Outgoing check sheet (manual s3012) — zero defects: every shop memo must be completed first."}</p>
      {def.map(([title, items]) => <div key={title} className="rounded-lg border border-[#eef1f4]"><p className="bg-[#f8fafb] px-3 py-1.5 text-[12px] font-bold">{title}</p>{items.map((text, i) => { const k = keyOf(title, i); const a = ans[k] || {}; return (
        <div key={k} className="border-t border-[#f1f4f6] px-3 py-1.5 text-[12px]"><div className="flex flex-wrap items-center gap-2"><span className="min-w-[200px] flex-1">{text}</span>
          {(phase === "incoming" ? ["ok", "defect", "na"] : ["ok", "na"]).map((st) => <button key={st} type="button" onClick={() => set(k, { state: st })} aria-pressed={a.state === st} className={`rounded border px-2 py-0.5 text-[11px] font-bold ${a.state === st ? (st === "defect" ? "border-rose-600 bg-rose-600 text-white" : "border-emerald-600 bg-emerald-600 text-white") : "border-[#dfe6ee]"}`}>{st === "na" ? "N/A" : st.toUpperCase()}</button>)}</div>
          {a.state === "defect" && <div className="mt-1.5 grid gap-1.5 sm:grid-cols-[200px_1fr]"><select className={inputCls} value={a.defect?.shop_slug || ""} onChange={(e) => set(k, { defect: { severity: "Major", ...a.defect, shop_slug: e.target.value } })}><option value="">Shop to rectify…</option>{(shops || []).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select><input className={inputCls} placeholder="Describe the defect" value={a.defect?.description || ""} onChange={(e) => set(k, { defect: { severity: "Major", ...a.defect, description: e.target.value } })} /></div>}</div>); })}</div>)}
      <button className={btnPrimary} disabled={busy} onClick={save}>Save check sheet</button>
    </div>
  );
}

function VisitCard({ v, reload, me }) {
  const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false); const [showSheet, setShowSheet] = useState(false);
  const [pickedType, setPickedType] = useState(v.visit_type);
  useEffect(() => { setPickedType(v.visit_type); }, [v.visit_type]);
  const next = v.steps.find((s) => s.is_next);
  const sheetPhase = next?.sheet && next.can_sign ? next.sheet : null;
  const sheetSaved = sheetPhase && v[`${sheetPhase}_sheet`];
  async function sign() {
    setBusy(true);
    try { await signVisit(v.id, { password: pw, visit_type: pickedType }); toast.success("Digitally signed"); setPw(""); reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <Card className="space-y-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-mono text-[11px] text-[#66788a]">{v.visit_no}</p><h3 className="text-lg font-bold text-[#0F2747]">Coach {v.coach_number} · <span className={`rounded px-2 py-0.5 text-sm ${v.visit_type === "POH" ? "bg-indigo-100 text-indigo-800" : "bg-teal-100 text-teal-800"}`} data-testid="visit-type-badge">{v.visit_type}</span>{v.type_locked && <span className="ml-2 text-[11px] font-semibold text-[#66788a]">type locked by PCO</span>}</h3>
        <p className="text-[12px] text-[#66788a]">Arrived {fmtDate(v.arrival_date)}{v.accepted_on ? ` · accepted ${fmtDate(v.accepted_on)} · target ${fmtDate(v.target_date)} (${v.working_days_used}/${v.allowance_days} working days)` : ""}</p></div>
        <div className="flex items-center gap-2"><Link to={`/coach-passport/${v.coach_id}`} className={btnGhost}>Passport</Link><span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${v.status === "COMPLETED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>{v.status.replaceAll("_", " ")}</span></div></div>
      <Chain v={v} />
      {v.open_defects > 0 && v.status !== "COMPLETED" && <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-800">{v.open_defects} defect work order(s) still open — outgoing steps stay blocked until the shops complete them.</p>}
      {!v.verification.valid && <p className="rounded-lg bg-rose-100 px-3 py-2 text-[12px] font-bold text-rose-900">Signature check failed: {v.verification.reason}</p>}
      {next?.can_sign && (
        <div className="space-y-3 rounded-lg border border-[#d0e8e6] bg-[#f1f9f8] p-4">
          <p className="text-[13px] font-bold text-[#146e6c]">Your signature is needed: {next.label}</p>
          {next.key === "in_pco" && (
            <div className="rounded-lg border border-[#C89B3C]/40 bg-[#fffbea] p-3" data-testid="pco-type-confirm">
              <label className="mb-1 block text-[12px] font-bold text-[#7a5a10]">Overhaul type for this coach (applies to every shop and to the incoming check sheet)</label>
              <div className="flex flex-wrap items-center gap-2">
                <select className={`${inputCls} max-w-[160px]`} value={pickedType} onChange={async (e) => { const t = e.target.value; setPickedType(t); try { await changeVisitType(v.id, { visit_type: t }); toast.success(`Registered as ${t}`); reload(); } catch (err) { toast.error(err.message); setPickedType(v.visit_type); } }}><option>POH</option><option>MOH</option></select>
                <span className="text-[11px] text-[#7a5a10]">Signing locks it. After that only IC/TDH can change it, with a reason.</span>
              </div>
            </div>)}
          {sheetPhase && <><button className={btnGhost} onClick={() => setShowSheet((x) => !x)}>{showSheet ? "Hide check sheet" : sheetSaved ? "Review check sheet" : "Fill check sheet"}</button>{showSheet && <SheetForm v={v} phase={sheetPhase} onSaved={reload} />}</>}
          <div className="flex flex-wrap items-center gap-2"><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Re-enter your password to sign" className={`${inputCls} max-w-xs`} />
            <button className={btnPrimary} disabled={!pw || busy || (sheetPhase && !sheetSaved)} onClick={sign}><FileSignature className="h-3.5 w-3.5" /> Sign digitally</button></div>
          <p className="text-[11px] text-[#4d7f7d]">Recorded with your employee ID, time and a tamper-evident hash chained to the earlier signatures.</p>
        </div>)}
    </Card>
  );
}

export default function SigningDesk() {
  const role = currentRole(); const profile = getProfile(role);
  const { data: visits, error, reload } = useLive(() => fetchVisits({}), []);
  const { data: fleet } = useLive(fetchPassportOverview, [], 60000);
  const [adding, setAdding] = useState(false); const [form, setForm] = useState({ coach_id: "", visit_type: "POH" });
  const canOpen = ["SSE_CARRIAGE", "IC_TDH", "PCO", "RPF"].includes(role);
  const mine = (visits || []).filter((v) => v.steps.some((s) => s.can_sign));
  const others = (visits || []).filter((v) => !mine.includes(v));
  async function add(e) { e.preventDefault(); try { await openVisit({ coach_id: Number(form.coach_id), visit_type: form.visit_type }); toast.success("Coach registered — awaiting gate-in signature"); setAdding(false); reload(); } catch (err) { toast.error(err.message); } }
  return (
    <section className="space-y-5" data-testid="signing-desk">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-4"><DhrLogo className="h-14 w-auto" /><div><h2 className="text-2xl font-bold text-[#0F2747]">Incoming / Outgoing register</h2><p className="text-sm text-[#6C757D]">MOH and POH coaches. Signed in as <b>{profile.label}</b>.</p></div></div>
        {canOpen && <button className={btnPrimary} onClick={() => setAdding((x) => !x)}><Plus className="h-3.5 w-3.5" /> Register arriving coach</button>}</div>
      {adding && <Card className="p-4"><form onSubmit={add} className="flex flex-wrap items-end gap-3"><div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Coach</label><select required className={inputCls} value={form.coach_id} onChange={(e) => setForm({ ...form, coach_id: e.target.value })}><option value="">Select…</option>{(fleet || []).filter((f) => f.service_status !== "STATIC" && !f.visit).map((f) => <option key={f.coach_id} value={f.coach_id}>{f.coach_number} — {f.coach_type}</option>)}</select></div>
        <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Overhaul</label><select className={inputCls} value={form.visit_type} onChange={(e) => setForm({ ...form, visit_type: e.target.value })}><option>POH</option><option>MOH</option></select></div><button className={btnPrimary}>Register</button></form></Card>}
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] text-rose-800">Cannot reach the server: {error.message}</p>}
      <div><h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#0F2747]"><ShieldCheck className="h-4 w-4" /> Waiting for your signature ({mine.length})</h3>
        {mine.length === 0 ? <Card className="p-6 text-center text-sm text-[#66788a]">Nothing is waiting for you right now.</Card> : <div className="space-y-4">{mine.map((v) => <VisitCard key={v.id} v={v} reload={reload} />)}</div>}</div>
      <div><h3 className="mb-2 text-sm font-bold text-[#0F2747]">All visits ({others.length})</h3><div className="space-y-4">{others.map((v) => <VisitCard key={v.id} v={v} reload={reload} />)}</div></div>
    </section>
  );
}
