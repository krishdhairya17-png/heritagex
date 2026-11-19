/**
 * InspectionModule - checklists from the DHR C&W Maintenance Manual (Annexure 2).
 * Daily + Schedules A/B/C are recorded only by the SSE of C&W/TDH (running shed); MOH + POH only by the SSE of the C&W Shop/TDH (workshop).
 * Marking an item "Defect" opens a box: pick the shop that must rectify it and a memo is sent to that shop. When the shop completes
 * the memo the item shows as fixed here, on the coach passport and in every shop list.
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Printer, Save, History, Lock, Send, X } from "lucide-react";
import { toast } from "sonner";
import { SCHEDULES, SCHEDULE_BY_ID, OVERDUE_RULES } from "@/data/maintenanceSchedules";
import { LOCAL_SHOPS } from "@/services/shopService";
import { getProfile } from "@/lib/rbac";
import { currentRole } from "@/lib/identity";
import { escapeHtml, printHtml, printStamp } from "@/lib/printMemo";
import { DHR_LOGO_SVG } from "@/components/DhrLogo";
import { fetchDefectShops, fetchExamination, fetchExaminations, fetchPassport, recordExamination, useLive } from "@/services/cwService";
import { useShopCoaches } from "@/services/shopCoaches";
import { DefectPill } from "./DefectWorkOrders";
import { Card, ModuleHeader, btnGhost, btnPrimary, fmtDate, inputCls } from "./ui";

const STATE = { ok: "OK", defect: "Defect", na: "N/A" };
const TONES = { barred: "bg-rose-50 text-rose-700 border-rose-200", overdue: "bg-amber-50 text-amber-700 border-amber-200", due_soon: "bg-amber-50 text-amber-700 border-amber-200", ok: "bg-emerald-50 text-emerald-700 border-emerald-200", no_record: "bg-slate-100 text-slate-600 border-slate-200" };

function sheetHtml(rec) {
  const rows = (rec.sections || []).map((s) => `<tr class="sec"><td colspan="4">${escapeHtml(s.title)}</td></tr>${s.items.map((it, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(it.text)}${it.defect ? `<br/><small>Defect → ${escapeHtml(it.defect.shop_name)} (${escapeHtml(it.defect.memo_number)}): ${escapeHtml(it.remark)}</small>` : ""}</td><td class="c">${escapeHtml(STATE[it.state] || "")}</td><td>${escapeHtml(it.defect ? (it.fixed ? "FIXED" : "Open") : it.remark || "")}</td></tr>`).join("")}`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"/><title>Check sheet</title><style>
  @page{size:A4;margin:14mm} body{font:10.5pt Arial,sans-serif;color:#111} .brand{display:flex;align-items:center;gap:12px;border-bottom:2px solid #0F2747;padding-bottom:6px} .brand svg{height:58px;width:auto;color:#0F2747} h1{margin:0;font-size:15pt;color:#0F2747} .sub{color:#444;font-size:9.5pt;margin:6px 0}
  table{width:100%;border-collapse:collapse;margin-top:8px} td,th{border:1px solid #777;padding:3px 6px;vertical-align:top;font-size:9.5pt} th{background:#eef1f4;text-align:left} .sec td{background:#dfe7ef;font-weight:bold} .c{text-align:center;width:60px}
  .meta{display:grid;grid-template-columns:1fr 1fr;gap:2px 20px;margin:8px 0;font-size:10pt} .sig{display:flex;justify-content:space-between;margin-top:42px} .sig div{border-top:1px solid #111;padding-top:3px;min-width:210px;text-align:center}
  .fit{margin-top:10px;padding:6px 10px;border:2px solid ${rec.fit ? "#15803d" : "#b00020"};font-weight:bold;color:${rec.fit ? "#15803d" : "#b00020"}}</style></head><body>
  <div class="brand">${DHR_LOGO_SVG}<div><h1>Darjeeling Himalayan Railway</h1><div>${escapeHtml(SCHEDULE_BY_ID[rec.schedule]?.label || rec.schedule)} · Check sheet ${escapeHtml(rec.sheet_no)}</div></div></div>
  <div class="meta"><div><b>Coach:</b> ${escapeHtml(rec.coach_number)}</div><div><b>Date:</b> ${fmtDate(rec.examined_on)}</div><div><b>Shop:</b> ${escapeHtml(rec.shop_name)}</div><div><b>Attended by:</b> ${escapeHtml(rec.examiner_name)}</div></div>
  <table><tr><th>Sl</th><th>Check</th><th>Result</th><th>Remarks</th></tr>${rows}</table>${rec.remarks ? `<p><b>Remarks:</b> ${escapeHtml(rec.remarks)}</p>` : ""}
  <div class="fit">${rec.fit ? "CERTIFICATE OF FITNESS — zero defects on completion." : `${rec.defects_count} defect(s) were sent to the responsible shops by memo.`}</div>
  <div class="sig"><div>Signature of technician<br/>${escapeHtml(rec.examiner_name)}</div><div>Signature of SSE</div></div><p style="font-size:8.5pt;color:#555">Printed ${printStamp(new Date())}</p></body></html>`;
}

function DefectDialog({ item, shops, initial, onSave, onCancel }) {
  const [shop, setShop] = useState(initial?.shop_slug || "");
  const [severity, setSeverity] = useState(initial?.severity || "Major");
  const [description, setDescription] = useState(initial?.description || "");
  const ok = shop && description.trim();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Report defect">
      <div className="w-full max-w-lg space-y-4 rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold text-[#0F2747]">Report defect</h3><p className="text-[12px] text-[#66788a]">{item}</p></div><button onClick={onCancel} aria-label="Close" className="rounded p-1 hover:bg-slate-100"><X className="h-4 w-4" /></button></div>
        <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Send memo to shop *</label>
          <select autoFocus value={shop} onChange={(e) => setShop(e.target.value)} className={inputCls}><option value="">Select the shop that will rectify this…</option>{shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></div>
        <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Severity</label><div className="flex gap-2">{["Minor", "Major", "Critical"].map((s) => <button key={s} type="button" aria-pressed={severity === s} onClick={() => setSeverity(s)} className={`flex-1 rounded-lg border px-3 py-2 text-[12px] font-bold ${severity === s ? (s === "Critical" ? "border-red-600 bg-red-600 text-white" : "border-[#0F2747] bg-[#0F2747] text-white") : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{s}</button>)}</div></div>
        <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">What is wrong? *</label><textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputCls} resize-none`} placeholder="Describe the defect and the work required" /></div>
        <p className="text-[11px] text-[#66788a]">The memo is sent when you save the check sheet. The shop completes it and the fix shows here automatically.</p>
        <div className="flex justify-end gap-2"><button className={btnGhost} onClick={onCancel}>Cancel</button><button disabled={!ok} className={btnPrimary} onClick={() => onSave({ shop_slug: shop, severity, description: description.trim() })}><Send className="h-3.5 w-3.5" /> Add defect</button></div>
      </div>
    </div>
  );
}

function SheetDetail({ id }) {
  const { data } = useLive(() => fetchExamination(id), [id], 10000);
  if (!data) return <p className="p-4 text-[12px] text-[#66788a]">Loading…</p>;
  const byId = Object.fromEntries((data.defects || []).map((d) => [d.id, d]));
  const sections = data.sections.map((s) => ({ ...s, items: s.items.map((it) => ({ ...it, fixed: it.defect && byId[it.defect.defect_id]?.status === "Rectified" })) }));
  return (
    <div className="space-y-2 p-4">
      {sections.map((s) => <div key={s.title}><p className="text-[12px] font-bold text-[#203246]">{s.title}</p>{s.items.map((it, i) => (
        <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f4f6] py-1 text-[12px]"><span className="min-w-[200px] flex-1">{it.text}</span>
          {it.defect ? <span className="flex items-center gap-2"><span className="text-[11px] text-[#66788a]">→ {it.defect.shop_name} · {it.defect.memo_number}</span><DefectPill status={byId[it.defect.defect_id]?.status || "Memo sent"} /></span> : <span className="text-[#66788a]">{STATE[it.state]}</span>}</div>))}</div>)}
      <button className={btnGhost} onClick={() => printHtml(sheetHtml({ ...data, coach_number: data.coach_number, sections }))}><Printer className="h-3.5 w-3.5" /> Print</button>
    </div>
  );
}

export default function InspectionModule({ shopSlug }) {
  const [params] = useSearchParams();
  const role = currentRole(); const profile = getProfile(role);
  const shop = LOCAL_SHOPS.find((s) => s.slug === shopSlug);
  const allowed = profile.schedules || [];
  const isShopRecorder = (role === "SSE_CW_SHED" && shopSlug === "cw-tdh-shed") || (role === "SSE_CARRIAGE" && shopSlug === "carriage-wagon");
  const mySchedules = isShopRecorder ? SCHEDULES.filter((s) => allowed.includes(s.id)) : [];
  const viewable = shopSlug === "cw-tdh-shed" ? SCHEDULES.filter((s) => ["daily", "A", "B", "C"].includes(s.id)) : shopSlug === "carriage-wagon" ? SCHEDULES.filter((s) => ["MOH", "POH"].includes(s.id)) : SCHEDULES;
  const [coaches] = useShopCoaches(shopSlug);
  const { data: shops } = useLive(fetchDefectShops, [], 600000);
  const { data: records } = useLive(() => fetchExaminations({ shop: shopSlug, limit: 100 }), [shopSlug]);
  const [scheduleId, setScheduleId] = useState((mySchedules[0] || viewable[0]).id);
  const [coachId, setCoachId] = useState(params.get("coach") || "");
  const [mineOnly, setMineOnly] = useState(false);
  const [answers, setAnswers] = useState({}); const [remarks, setRemarks] = useState(""); const [tab, setTab] = useState("check");
  const [dialog, setDialog] = useState(null); const [open, setOpen] = useState(null); const [busy, setBusy] = useState(false);
  const schedule = SCHEDULE_BY_ID[scheduleId];
  const canRecord = isShopRecorder && allowed.includes(scheduleId);
  useEffect(() => { if (!coachId && coaches[0]) setCoachId(String(coaches[0].coach_id)); }, [coaches]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAnswers({}); setRemarks(""); }, [scheduleId, coachId, mineOnly]);
  const { data: passport } = useLive(() => (coachId ? fetchPassport(coachId) : Promise.resolve(null)), [coachId], 30000);
  const due = passport?.schedules?.find((s) => s.id === (scheduleId === "daily" ? "daily" : scheduleId));

  const sections = useMemo(() => schedule.sections.filter((s) => !mineOnly || s.shops.includes(shopSlug)).map((s) => ({ ...s, key: s.title })), [schedule, mineOnly, shopSlug]);
  const keyOf = (sec, i) => `${sec.key}#${i}`;
  const all = sections.flatMap((s) => s.items.map((_, i) => keyOf(s, i)));
  const answered = all.filter((k) => answers[k]?.state).length;
  const defects = all.filter((k) => answers[k]?.state === "defect");
  const set = (k, patch) => setAnswers((a) => ({ ...a, [k]: { ...a[k], ...patch } }));
  const markAll = (sec, state) => setAnswers((a) => ({ ...a, ...Object.fromEntries(sec.items.map((_, i) => [keyOf(sec, i), { ...a[keyOf(sec, i)], state }])) }));

  async function submit() {
    if (!coachId) return toast.error("Choose the coach being examined.");
    if (answered < all.length) return toast.error(`${all.length - answered} item(s) still unanswered.`);
    setBusy(true);
    try {
      const res = await recordExamination({ coach_id: Number(coachId), schedule: scheduleId, remarks, sections: sections.map((s) => ({ title: s.title, items: s.items.map((text, i) => { const a = answers[keyOf(s, i)]; return { text, state: a.state, remark: a.defect?.description || "", ...(a.state === "defect" ? { defect: a.defect } : {}) }; }) })) });
      toast.success(res.message); setAnswers({}); setRemarks(""); setTab("history");
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-5" data-testid="inspection-module">
      <ModuleHeader title="Inspection checklist" subtitle="Checklists from the DHR C&W Operating & Maintenance Manual (Annexure 2). Mark an item Defect to send a memo to the shop that must fix it." />
      {!isShopRecorder && <p className="flex items-center gap-2 rounded-lg border border-[#dfe6ee] bg-white px-4 py-2.5 text-[12px] text-[#66788a]"><Lock className="h-3.5 w-3.5" /> {shopSlug === "cw-tdh-shed" ? "Daily and Schedule A, B, C check sheets are recorded only by the SSE of C&W/TDH (running shed)." : shopSlug === "carriage-wagon" ? "MOH and POH check sheets are recorded only by the SSE of the Carriage & Wagon Shop/TDH." : "Examinations are recorded by the C&W/TDH running shed (Daily, A, B, C) and the C&W Shop/TDH workshop (MOH, POH). You can view the checklists and sheets."}</p>}
      <div className="flex flex-wrap gap-2">{[["check", canRecord ? "Examine a coach" : "Checklist", BadgeCheck], ["history", `Check sheets (${records?.length || 0})`, History]].map(([id, l, I]) => <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={`flex items-center gap-1.5 rounded-lg border px-4 py-2 text-[12px] font-bold ${tab === id ? "border-[#57afa4] bg-[#e1f2ef] text-[#126d66]" : "border-[#d1dce5] bg-white text-[#334b60] hover:bg-[#f5f8fa]"}`}><I className="h-3.5 w-3.5" />{l}</button>)}</div>

      {tab === "history" ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-[12px]"><thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Sheet", "Date", "Coach", "Schedule", "Result", "By", ""].map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead>
            <tbody>{!records?.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-[#66788a]">No check sheets yet.</td></tr>}
              {(records || []).map((r) => <><tr key={r.id} className="border-t border-[#f5f8fa]"><td className="px-3 py-2 font-mono text-[11px]">{r.sheet_no}</td><td className="px-3 py-2">{fmtDate(r.examined_on)}</td><td className="px-3 py-2 font-semibold text-[#203246]">{r.coach_number}</td><td className="px-3 py-2">{SCHEDULE_BY_ID[r.schedule]?.short}</td>
                <td className="px-3 py-2"><span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${r.fit ? TONES.ok : r.open_defects ? TONES.barred : TONES.ok}`}>{r.fit ? "Fit" : r.open_defects ? `${r.open_defects} open defect(s)` : "All defects fixed"}</span></td><td className="px-3 py-2">{r.examiner_name}</td>
                <td className="px-3 py-2"><button className={btnGhost} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Hide" : "View"}</button></td></tr>
                {open === r.id && <tr key={`o${r.id}`}><td colSpan={7} className="bg-[#fbfcfd]"><SheetDetail id={r.id} /></td></tr>}</>)}</tbody></table>
        </Card>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{viewable.map((s) => (
            <button key={s.id} onClick={() => setScheduleId(s.id)} aria-pressed={scheduleId === s.id} className={`rounded-xl border p-3 text-left transition-colors ${scheduleId === s.id ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white hover:bg-[#f8fafb]"}`}>
              <p className="text-[13px] font-bold">{s.short}</p><p className={`text-[10px] ${scheduleId === s.id ? "text-white/70" : "text-[#66788a]"}`}>{s.frequency}</p></button>))}</div>
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#334b60]"><span><b>{schedule.label}</b> · §{schedule.clause}</span><span>{schedule.location}</span><span>{schedule.manpower}</span></div>
            <p className="text-[12px] text-[#66788a]">{schedule.note}</p>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Coach / wagon (from server)</label>
                <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className={inputCls}><option value="">Select coach…</option>{coaches.map((c) => <option key={c.id} value={c.coach_id}>{c.coach} — {c.type}{c.openDefects ? ` · ${c.openDefects} open defect(s)` : ""}</option>)}</select></div>
              {due && <div className={`flex items-center rounded-lg border px-3 py-2 text-[12px] font-bold ${TONES[due.status]}`} title="Annexure 3 §3001 overdue limits">{due.status === "barred" && <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />}{schedule.short}: {due.last_on ? (due.days_left >= 0 ? `due in ${due.days_left}d` : `overdue ${-due.days_left}d`) : "no record"}{due.last_on && <span className="ml-1.5 font-normal opacity-80">(last {fmtDate(due.last_on)})</span>}</div>}
            </div>
            <label className="flex items-center gap-2 text-[12px] text-[#334b60]"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="h-4 w-4 accent-[#168c8c]" /> Show only the items {shop?.name || "this shop"} carries out</label>
          </Card>
          {sections.map((sec) => (
            <Card key={sec.key} className="overflow-hidden">
              <div className="flex items-center justify-between bg-[#f8fafb] px-4 py-2.5"><h3 className="text-[13px] font-bold text-[#203246]">{sec.title}</h3>
                {canRecord && <div className="flex gap-1"><button className="rounded px-2 py-1 text-[11px] font-bold text-[#147f83] hover:bg-[#e1f2ef]" onClick={() => markAll(sec, "ok")}>All OK</button><button className="rounded px-2 py-1 text-[11px] font-bold text-[#66788a] hover:bg-slate-100" onClick={() => markAll(sec, "na")}>All N/A</button></div>}</div>
              <ul>{sec.items.map((text, i) => { const k = keyOf(sec, i); const a = answers[k] || {}; return (
                <li key={k} className="border-t border-[#f1f4f6] px-4 py-2.5">
                  <div className="flex flex-wrap items-start gap-3"><p className="min-w-[220px] flex-1 text-[12.5px] text-[#203246]"><span className="mr-1.5 text-[#adb5bd]">{i + 1}.</span>{text}</p>
                    {canRecord && <div className="flex gap-1" role="group" aria-label={`Result for item ${i + 1}`}>{[["ok", "OK", "emerald"], ["defect", "Defect", "rose"], ["na", "N/A", "slate"]].map(([v, l, c]) => <button key={v} type="button" aria-pressed={a.state === v} onClick={() => (v === "defect" ? (set(k, { state: "defect" }), setDialog({ k, text, initial: a.defect })) : set(k, { state: v, defect: undefined }))} className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${a.state === v ? (c === "emerald" ? "border-emerald-600 bg-emerald-600 text-white" : c === "rose" ? "border-rose-600 bg-rose-600 text-white" : "border-slate-500 bg-slate-500 text-white") : "border-[#dfe6ee] bg-white text-[#66788a] hover:bg-[#f5f8fa]"}`}>{l}</button>)}</div>}</div>
                  {a.state === "defect" && <button type="button" onClick={() => setDialog({ k, text, initial: a.defect })} className={`mt-2 w-full rounded-lg border px-3 py-2 text-left text-[12px] ${a.defect ? "border-rose-200 bg-rose-50 text-rose-800" : "border-dashed border-rose-300 text-rose-700"}`}>{a.defect ? <>→ <b>{shops?.find((s) => s.slug === a.defect.shop_slug)?.name}</b> · {a.defect.severity} · {a.defect.description} <span className="underline">edit</span></> : "Select the shop and describe the defect (required)"}</button>}
                </li>); })}</ul>
            </Card>))}
          {canRecord && (
            <Card className="space-y-3 p-4">
              <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} placeholder="Overall remarks…" className={`${inputCls} resize-none`} />
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={submit} disabled={busy || defects.some((k) => !answers[k]?.defect)} className={btnPrimary}><Save className="h-3.5 w-3.5" /> {defects.length ? `Save and send ${defects.length} defect memo(s)` : "Save check sheet"}</button>
                <p className="text-[12px] text-[#66788a]">{answered} of {all.length} answered · {defects.length} defect(s)</p>
                {answered === all.length && defects.length === 0 && <span className="text-[12px] font-bold text-emerald-700">Zero defects — certificate of fitness will be recorded</span>}
              </div>
            </Card>)}
          <Card className="p-4"><p className="mb-2 text-[12px] font-bold text-[#203246]">Overdue limits — a coach may not be used in service beyond these (Annexure 3 §3001)</p>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-[#334b60]">{OVERDUE_RULES.map(([k, v]) => <span key={k}>{k}: <b>{v}</b></span>)}</div></Card>
        </>)}
      {dialog && <DefectDialog item={dialog.text} shops={shops || []} initial={dialog.initial} onCancel={() => { if (!dialog.initial) set(dialog.k, { state: undefined }); setDialog(null); }} onSave={(defect) => { set(dialog.k, { state: "defect", defect }); setDialog(null); }} />}
    </section>
  );
}
