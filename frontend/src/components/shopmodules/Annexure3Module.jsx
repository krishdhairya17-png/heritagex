/**
 * Annexure 3 forms (DHR C&W Operating & Maintenance Manual) and the MOH / POH extension register.
 *  - Certificate of Fitness = "Manual Brake Certificate" (s3008): printable only.
 *  - Weekly Cleaning Schedule (s3002), Wheel Pressing Record (s3016/3017), Carriage Repair Book (s3001, s3013-3015): saved in the backend.
 *  - MOH / POH extension (Annexure 2 s2001): +3 months, MOH once, POH twice, with the ADME's written permission and an extra Schedule C.
 * The server enforces who may record each form; the buttons here only mirror those rules.
 */
import { useMemo, useState } from "react";
import { Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/services/apiClient";
import { fetchPassportOverview, useLive, hasBackendSession } from "@/services/cwService";
import { currentRole } from "@/lib/identity";
import { printForm, esc, blank } from "@/lib/printForm";
import { Card, ModuleHeader, btnGhost, btnPrimary, fmtDate, inputCls } from "./ui";

const TABS = [
  { id: "fitness", label: "Certificate of Fitness" },
  { id: "cleaning", label: "Weekly Cleaning" },
  { id: "wheel", label: "Wheel Pressing Record" },
  { id: "book", label: "Carriage Repair Book" },
  { id: "extension", label: "MOH / POH extension" },
];
const CLEANING_ROWS = [
  "Brush dirt off roof",
  "Wash exterior sides, doors, ends with water and detergent; wash off, polish dry",
  "Brush seats; vacuum cloth seats; remove stains from seat covers",
  "Sweep out coaches; dispose of litter responsibly",
  "Wipe interior ceilings, walls, luggage racks, sills, shelf tops, seatbacks, handrails, door handles",
  "Clean & polish all windows (inside & outside), light shades and mirrors",
  "Scrub ingrained dirt on floors; mop floors",
  "Thoroughly clean & mop toilet compartment with disinfectant, pest control and cleaning agents",
  "Spray air freshener in coach",
];
// Who may record (mirrors backend/routes/formRoutes.js and extensionRoutes.js)
const CAN = { cleaning: ["SSE_CW_SHED", "SSE_CARRIAGE"], wheel: ["SSE_CARRIAGE"], book: ["SSE_CW_SHED", "SSE_CARRIAGE"], extension: ["SSE_CARRIAGE", "IC_TDH"] };
const today = () => new Date().toISOString().slice(0, 10);
const L = ({ t, children }) => <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">{t}</label>{children}</div>;

function CoachPicker({ coaches, value, onChange }) {
  return <L t="Coach"><select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}><option value="">— select coach —</option>{coaches.map((c) => <option key={c.coach_id} value={c.coach_id}>{c.coach_number} · {c.coach_type}</option>)}</select></L>;
}
const NoAccess = ({ roles }) => <p className="rounded-lg border border-[#dfe6ee] bg-white px-4 py-2.5 text-[12px] text-[#66788a]">You can view and print this record. Recording is restricted to {roles.map((r) => ({ SSE_CW_SHED: "SSE C&W/TDH (running shed)", SSE_CARRIAGE: "SSE C&W Shop/TDH (workshop)", IC_TDH: "IC/TDH" }[r])).join(" and ")}.</p>;

/* ---------- Certificate of Fitness (print only) ---------- */
function FitnessForm({ coaches }) {
  const [f, setF] = useState({ sl: "", date: today(), train: "", loco: "", out: "", onLoad: "", load: "", ext: "", extCoach: "" });
  const [rows, setRows] = useState(Array.from({ length: 6 }, () => ({ coach: "", ok: "", bad: "", pct: "", remarks: "" })));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setRow = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  function print() {
    const trs = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.coach)}</td><td>${esc(r.ok)}</td><td>${esc(r.bad)}</td><td>${esc(r.pct)}</td><td>${esc(r.remarks)}</td></tr>`).join("");
    const ok = printForm({ title: "Manual Brake Certificate — Certificate of Fitness", clause: "Annexure 3 s3008", body: `
      <div class="row"><span>Sl. No. ${blank(f.sl, 10)}</span><span>Date: ${blank(f.date, 12)}</span></div>
      <div class="row"><span>Train No. ${blank(f.train)}</span><span>Loco No. ${blank(f.loco)}</span></div>
      <div class="row"><span>Time loco out of shed: ${blank(f.out, 8)} hrs</span><span>Time loco on load: ${blank(f.onLoad, 8)} hrs</span></div>
      <div class="row"><span>Load: ${blank(f.load)}</span></div>
      <table><thead><tr><th>Sl. No.</th><th>Coach Nos.</th><th>Brakes operative</th><th>Brakes inoperative</th><th>% of Brake Power</th><th>Remarks</th></tr></thead><tbody>${trs}</tbody></table>
      <div class="row"><span>Fire Extinguisher ${blank(f.ext, 12)} is supplied in Coach No. ${blank(f.extCoach, 12)}</span></div>
      <p><b>STATEMENT</b><br>1. All coaches are fit to run<br>2. We have jointly checked the coaches and found all parts are in intact condition</p>
      <div class="sig"><div>Signature of Guard or Jamader</div><div>Signature of SSE/C&amp;W (NG)</div></div>
      <p class="nb">NB (1) To be issued by SSE/C&amp;W at the starting station of the train and en-route on any detachment / attachment. If SSE/C&amp;W is not available the Guard fills it in and signs jointly with the Station Master.<br>(2) Made in duplicate: one copy retained by SSE/C&amp;W, one given to the Guard.</p>` });
    if (!ok) toast.error("Allow pop-ups to print the certificate.");
  }
  return (
    <Card className="space-y-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <L t="Sl. No."><input className={inputCls} value={f.sl} onChange={set("sl")} /></L><L t="Date"><input type="date" className={inputCls} value={f.date} onChange={set("date")} /></L>
        <L t="Train No."><input className={inputCls} value={f.train} onChange={set("train")} /></L><L t="Loco No."><input className={inputCls} value={f.loco} onChange={set("loco")} /></L>
        <L t="Loco out of shed (hrs)"><input className={inputCls} value={f.out} onChange={set("out")} /></L><L t="Loco on load (hrs)"><input className={inputCls} value={f.onLoad} onChange={set("onLoad")} /></L>
        <L t="Load"><input className={inputCls} value={f.load} onChange={set("load")} /></L><L t="Fire extinguisher no. / coach"><div className="flex gap-2"><input className={inputCls} value={f.ext} onChange={set("ext")} placeholder="No." /><input className={inputCls} value={f.extCoach} onChange={set("extCoach")} placeholder="Coach" /></div></L>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left text-[#66788a]"><tr>{["#", "Coach no.", "Brakes operative", "Brakes inoperative", "% brake power", "Remarks"].map((h) => <th key={h} className="px-2 py-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-[#f1f4f6]"><td className="px-2 py-1.5">{i + 1}</td>
          <td className="px-1"><select className={inputCls} value={r.coach} onChange={(e) => setRow(i, "coach", e.target.value)}><option value="">—</option>{coaches.map((c) => <option key={c.coach_id}>{c.coach_number}</option>)}</select></td>
          {["ok", "bad", "pct", "remarks"].map((k) => <td key={k} className="px-1"><input className={inputCls} value={r[k]} onChange={(e) => setRow(i, k, e.target.value)} /></td>)}</tr>)}</tbody></table></div>
      <button onClick={print} className={btnPrimary}><Printer className="h-3.5 w-3.5" /> Print certificate</button>
      <p className="text-[11px] text-[#66788a]">Issued by the SSE/C&W to the Guard / ASM after a satisfactory examination (Annexure 2 s2002). The signatures are written on the printed copy.</p>
    </Card>
  );
}

/* ---------- Saved forms ---------- */
function useRecords(type, coachId) {
  return useLive(() => (coachId ? apiRequest(`/forms?type=${type}&coach_id=${coachId}`) : Promise.resolve([])), [type, coachId]);
}

function CleaningForm({ coaches, can }) {
  const [coachId, setCoachId] = useState(""); const [date, setDate] = useState(today());
  const [rows, setRows] = useState(CLEANING_ROWS.map(() => ({ by: "", remarks: "" }))); const [sig, setSig] = useState({ cleaner: "", sse: "" });
  const recs = useRecords("cleaning", coachId); const coach = coaches.find((c) => String(c.coach_id) === String(coachId));
  const setRow = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const data = () => ({ coach_no: coach?.coach_number, rows: CLEANING_ROWS.map((t, i) => ({ sl: i + 1, clean: t, ...rows[i] })), cleaner: sig.cleaner, sse: sig.sse });
  const html = (d, dt) => `<div class="row"><span>Coach or Wagon No: <b>${blank(d.coach_no)}</b></span><span>Date: <b>${blank(dt, 12)}</b></span></div>
    <table><thead><tr><th>Sl</th><th>CLEAN</th><th>Attended by</th><th>Remarks</th></tr></thead><tbody>${d.rows.map((r) => `<tr><td>${r.sl}</td><td>${esc(r.clean)}</td><td>${esc(r.by)}</td><td>${esc(r.remarks)}</td></tr>`).join("")}</tbody></table>
    <div class="sig"><div>Signature of cleaner ${esc(d.cleaner)}</div><div>Signature of SSE/SE/JE ${esc(d.sse)}</div></div>`;
  async function save() {
    try { await apiRequest("/forms", { method: "POST", body: { form_type: "cleaning", coach_id: Number(coachId), record_date: date, data: data() } }); toast.success("Weekly cleaning schedule saved"); recs.reload(); } catch (e) { toast.error(e.message); }
  }
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3"><CoachPicker coaches={coaches} value={coachId} onChange={setCoachId} /><L t="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></L></div>
        <table className="w-full text-[12px]"><tbody>{CLEANING_ROWS.map((t, i) => <tr key={t} className="border-t border-[#f1f4f6]"><td className="w-8 py-1.5">{i + 1}</td><td className="py-1.5 pr-2 text-[#203246]">{t}</td><td className="w-40 px-1"><input className={inputCls} placeholder="Attended by" value={rows[i].by} onChange={(e) => setRow(i, "by", e.target.value)} /></td><td className="w-48 px-1"><input className={inputCls} placeholder="Remarks" value={rows[i].remarks} onChange={(e) => setRow(i, "remarks", e.target.value)} /></td></tr>)}</tbody></table>
        <div className="grid gap-3 sm:grid-cols-2"><L t="Cleaner (name)"><input className={inputCls} value={sig.cleaner} onChange={(e) => setSig({ ...sig, cleaner: e.target.value })} /></L><L t="SSE / SE / JE (name)"><input className={inputCls} value={sig.sse} onChange={(e) => setSig({ ...sig, sse: e.target.value })} /></L></div>
        <div className="flex flex-wrap gap-2">
          <button disabled={!coachId || !can} onClick={save} className={btnPrimary}><Save className="h-3.5 w-3.5" /> Save record</button>
          <button disabled={!coachId} onClick={() => printForm({ title: "Weekly Cleaning Schedule", clause: "Annexure 3 s3002", body: html(data(), date) })} className={btnGhost}><Printer className="h-3.5 w-3.5" /> Print</button>
        </div>
        {!can && <NoAccess roles={CAN.cleaning} />}
      </Card>
      <HistoryList recs={recs.data || []} title="Saved cleaning schedules" render={(r) => `${fmtDate(r.record_date)} · ${r.data.rows?.filter((x) => x.by).length || 0}/9 items attended · ${r.created_by_name}`} onPrint={(r) => printForm({ title: "Weekly Cleaning Schedule", clause: "Annexure 3 s3002", body: html(r.data, r.record_date) })} />
    </div>
  );
}

function HistoryList({ recs, title, render, onPrint }) {
  if (!recs.length) return null;
  return <Card className="p-4"><p className="mb-2 text-[12px] font-bold text-[#0F2747]">{title}</p><ul className="divide-y divide-[#f1f4f6] text-[12px]">{recs.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2"><span className="text-[#203246]">{render(r)}</span><button onClick={() => onPrint(r)} className={btnGhost}><Printer className="h-3.5 w-3.5" /> Print</button></li>)}</ul></Card>;
}

const WHEEL_FIELDS = [["wheel_no", "Wheel no. *"], ["axle_no", "Axle no. *"], ["wheel_seat_dia", "Wheel seat dia (mm)"], ["bore_dia", "Wheel bore dia (mm)"], ["interference", "Interference (mm)"], ["press_force", "Pressing force (tonnes)"], ["gauge_reading", "Pressure gauge reading"], ["fitted_by", "Pressed by"]];
function WheelForm({ coaches, can }) {
  const [coachId, setCoachId] = useState(""); const [date, setDate] = useState(today()); const [d, setD] = useState({});
  const recs = useRecords("wheel_pressing", coachId);
  const html = (x, dt) => `<div class="row"><span>Date: <b>${blank(dt, 12)}</b></span></div><table><tbody>${WHEEL_FIELDS.map(([k, l]) => `<tr><th style="width:38%">${esc(l.replace(" *", ""))}</th><td>${esc(x[k])}</td></tr>`).join("")}<tr><th>Remarks</th><td>${esc(x.remarks)}</td></tr></tbody></table><div class="sig"><div>Signature of SSE/C&amp;W/WS/TDH</div><div>Signature of SSE/PCO/WS/TDH</div></div><p class="nb">Kept at Tindharia Workshops for the life of the component, then filed at the Office of Director/DHR (Annexure 3 s3001).</p>`;
  async function save() {
    try { await apiRequest("/forms", { method: "POST", body: { form_type: "wheel_pressing", coach_id: Number(coachId), record_date: date, data: d } }); toast.success("Wheel pressing record saved"); setD({}); recs.reload(); } catch (e) { toast.error(e.message); }
  }
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3"><CoachPicker coaches={coaches} value={coachId} onChange={setCoachId} /><L t="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></L></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{WHEEL_FIELDS.map(([k, l]) => <L key={k} t={l}><input className={inputCls} value={d[k] || ""} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></L>)}</div>
        <L t="Remarks"><input className={inputCls} value={d.remarks || ""} onChange={(e) => setD({ ...d, remarks: e.target.value })} /></L>
        <div className="flex gap-2"><button disabled={!coachId || !can} onClick={save} className={btnPrimary}><Save className="h-3.5 w-3.5" /> Save record</button><button disabled={!coachId} onClick={() => printForm({ title: "Wheel Pressing Record", clause: "Annexure 3 s3016-3017", body: html(d, date) })} className={btnGhost}><Printer className="h-3.5 w-3.5" /> Print</button></div>
        {!can && <NoAccess roles={CAN.wheel} />}
      </Card>
      <HistoryList recs={recs.data || []} title="Wheel pressing history" render={(r) => `${fmtDate(r.record_date)} · wheel ${r.data.wheel_no} / axle ${r.data.axle_no} · ${r.data.press_force || "—"} t`} onPrint={(r) => printForm({ title: "Wheel Pressing Record", clause: "Annexure 3 s3016-3017", body: html(r.data, r.record_date) })} />
    </div>
  );
}

function RepairBook({ coaches, can }) {
  const [coachId, setCoachId] = useState(""); const [date, setDate] = useState(today()); const [work, setWork] = useState(""); const [remarks, setRemarks] = useState("");
  const book = useLive(() => (coachId ? apiRequest(`/forms/repair-book/${coachId}`) : Promise.resolve(null)), [coachId]);
  async function add() {
    try { await apiRequest("/forms", { method: "POST", body: { form_type: "repair_book", coach_id: Number(coachId), record_date: date, data: { work_done: work.trim(), remarks } } }); toast.success("Entry added to the repair book"); setWork(""); setRemarks(""); book.reload(); } catch (e) { toast.error(e.message); }
  }
  const entries = book.data?.entries || [];
  function print() {
    const c = book.data.coach;
    printForm({ title: `Individual Carriage Repair Book — Coach ${c.coach_number}`, clause: "Annexure 3 s3001, s3013-3015", body: `<div class="row"><span>Coach: <b>${esc(c.coach_number)}</b> (${esc(c.coach_type)})</span><span>Built: ${esc(c.built_year)}</span></div><table><thead><tr><th>Date</th><th>Entry</th><th>Check sheet / ref.</th><th>Details</th><th>By</th></tr></thead><tbody>${entries.map((e) => `<tr><td>${esc(e.date)}</td><td>${esc(e.kind)}</td><td>${esc(e.ref)}</td><td>${esc(e.text)}</td><td>${esc(e.by)}</td></tr>`).join("")}</tbody></table>` });
  }
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3"><CoachPicker coaches={coaches} value={coachId} onChange={setCoachId} /><L t="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></L></div>
        <L t="Work done / repair entry"><textarea rows={2} className={inputCls} value={work} onChange={(e) => setWork(e.target.value)} placeholder="e.g. Replaced two brake blocks; draw gear pin renewed" /></L>
        <L t="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></L>
        <div className="flex gap-2"><button disabled={!coachId || !work.trim() || !can} onClick={add} className={btnPrimary}><Save className="h-3.5 w-3.5" /> Add entry</button><button disabled={!coachId || !entries.length} onClick={print} className={btnGhost}><Printer className="h-3.5 w-3.5" /> Print history</button></div>
        {!can && <NoAccess roles={CAN.book} />}
      </Card>
      {coachId && <Card className="overflow-x-auto"><table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Date", "Entry", "Check sheet / ref.", "Details", "By"].map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead>
        <tbody>{entries.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-[#66788a]">No history recorded for this coach yet.</td></tr>}
          {entries.map((e, i) => <tr key={i} className="border-t border-[#f5f8fa]"><td className="px-3 py-2.5 text-[#66788a]">{fmtDate(e.date)}</td><td className="px-3 py-2.5 font-semibold text-[#203246]">{e.kind}</td><td className="px-3 py-2.5">{e.ref || "—"}</td><td className="px-3 py-2.5">{e.text}</td><td className="px-3 py-2.5 text-[#66788a]">{e.by || "—"}</td></tr>)}</tbody></table></Card>}
    </div>
  );
}

function ExtensionPanel({ coaches, can }) {
  const [coachId, setCoachId] = useState("");
  const [f, setF] = useState({ schedule: "MOH", adme_name: "", adme_letter_no: "", adme_letter_date: today(), reason: "", schedule_c_exam_id: "" });
  const data = useLive(() => (coachId ? apiRequest(`/extensions?coach_id=${coachId}`) : Promise.resolve(null)), [coachId]);
  const el = data.data?.eligibility?.[f.schedule];
  async function submit(e) {
    e.preventDefault();
    try { await apiRequest("/extensions", { method: "POST", body: { ...f, coach_id: Number(coachId), schedule_c_exam_id: Number(f.schedule_c_exam_id) } }); toast.success(`${f.schedule} extended by 3 months`); setF({ ...f, adme_letter_no: "", reason: "", schedule_c_exam_id: "" }); data.reload(); } catch (err) { toast.error(err.message); }
  }
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <p className="text-[12px] text-[#66788a]">Annexure 2 s2001: the MOH date can be extended by 3 months once, and the POH date by 3 months twice, each time with the ADME's written permission and an extra Schedule C examination.</p>
        <div className="grid gap-3 sm:grid-cols-3"><CoachPicker coaches={coaches} value={coachId} onChange={setCoachId} />
          <L t="Overhaul to extend"><select className={inputCls} value={f.schedule} onChange={(e) => setF({ ...f, schedule: e.target.value })}><option>MOH</option><option>POH</option></select></L></div>
        {el && <p className={`rounded-lg border px-3 py-2 text-[12px] ${el.can_extend ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>{el.last_on ? `Last ${f.schedule}: ${fmtDate(el.last_on)} · extensions used ${el.used} of ${el.max}.` : `No completed ${f.schedule} on record - nothing to extend.`} {el.last_on && !el.can_extend ? "No extension left." : ""}</p>}
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <L t="ADME name"><input required className={inputCls} value={f.adme_name} onChange={(e) => setF({ ...f, adme_name: e.target.value })} /></L>
          <L t="ADME letter no."><input required className={inputCls} value={f.adme_letter_no} onChange={(e) => setF({ ...f, adme_letter_no: e.target.value })} /></L>
          <L t="Letter date"><input required type="date" max={today()} className={inputCls} value={f.adme_letter_date} onChange={(e) => setF({ ...f, adme_letter_date: e.target.value })} /></L>
          <L t="Extra Schedule C (already recorded)"><select required className={inputCls} value={f.schedule_c_exam_id} onChange={(e) => setF({ ...f, schedule_c_exam_id: e.target.value })}><option value="">— select —</option>{(data.data?.unused_schedule_c || []).map((c) => <option key={c.id} value={c.id}>{c.sheet_no} · {fmtDate(c.examined_on)}</option>)}</select></L>
          <div className="sm:col-span-2"><L t="Reason"><input className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></L></div>
          <div className="sm:col-span-2"><button disabled={!coachId || !can || (el && !el.can_extend)} className={btnPrimary}>Record 3-month extension</button></div>
        </form>
        {!can && <NoAccess roles={CAN.extension} />}
        <p className="text-[11px] text-[#66788a]">Record the extra Schedule C first (running-shed SSE, Schedule C check sheet), then record the extension here.</p>
      </Card>
      {(data.data?.extensions || []).length > 0 && <Card className="p-4"><p className="mb-2 text-[12px] font-bold text-[#0F2747]">Extensions granted</p><ul className="divide-y divide-[#f1f4f6] text-[12px]">{data.data.extensions.map((x) => <li key={x.id} className="py-2">{x.schedule} #{x.ext_no}: {fmtDate(x.previous_due)} → <b>{fmtDate(x.new_due)}</b> · ADME {x.adme_name}, letter {x.adme_letter_no} ({fmtDate(x.adme_letter_date)})</li>)}</ul></Card>}
    </div>
  );
}

export default function Annexure3Module() {
  const [tab, setTab] = useState("fitness");
  const role = currentRole();
  const overview = useLive(() => fetchPassportOverview(), []);
  const coaches = useMemo(() => (overview.data || []).filter((c) => !String(c.status).startsWith("STATIC")), [overview.data]);
  const needsBackend = tab !== "fitness" && !hasBackendSession();
  return (
    <section className="space-y-5" data-testid="annexure3-module">
      <ModuleHeader title="Annexure 3 forms" subtitle="Certificate of Fitness, Weekly Cleaning Schedule, Wheel Pressing Record, Carriage Repair Book and the MOH / POH extension register." />
      <div className="flex flex-wrap gap-2">{TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={`rounded-full border px-3 py-1 text-[11px] font-bold ${tab === t.id ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{t.label}</button>)}</div>
      {needsBackend && <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">Sign in with the backend running to use this form - it is stored on the server.</p>}
      {!needsBackend && tab === "fitness" && <FitnessForm coaches={coaches} />}
      {!needsBackend && tab === "cleaning" && <CleaningForm coaches={coaches} can={CAN.cleaning.includes(role)} />}
      {!needsBackend && tab === "wheel" && <WheelForm coaches={coaches} can={CAN.wheel.includes(role)} />}
      {!needsBackend && tab === "book" && <RepairBook coaches={coaches} can={CAN.book.includes(role)} />}
      {!needsBackend && tab === "extension" && <ExtensionPanel coaches={coaches} can={CAN.extension.includes(role)} />}
    </section>
  );
}
