/**
 * CalendarModule — working calendar. Officials upload the calendar PDF and confirm weekly offs / holidays;
 * the working-day count then appears in every shop's Daily Progress Report.
 */
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, FileUp, Lock, Send } from "lucide-react";
import { toast } from "sonner";
import { useCalendars, publishCalendar, workingDayStats, isWorkingDay, ymd, DEFAULT_WEEKLY_OFF, monthKey } from "@/services/calendarService";
import { uploadAttachment } from "@/services/messageService";
import { hasBackendSession, uploadCalendarPdf } from "@/services/cwService";
import { apiBlobUrl } from "@/services/apiClient";
import { fetchShops, LOCAL_SHOPS } from "@/services/shopService";
import { getProfile } from "@/lib/rbac";
import { currentRole, canUploadCalendar } from "@/lib/identity";
import { useAttachmentUrl } from "@/components/messaging/AttachmentView";
import { Card, ModuleHeader, btnGhost, btnPrimary, fmtDateTime, inputCls } from "./ui";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** PDFs stored on the backend need the login token, so they are fetched as a blob and shown from a blob: URL. */
function BackendPdfFrame({ file }) {
  const [url, setUrl] = useState(null); const [error, setError] = useState("");
  useEffect(() => {
    let active = true; let created = null; setUrl(null); setError("");
    apiBlobUrl(`/calendar/files/${file.id}`).then((u) => { created = u; if (active) setUrl(u); else URL.revokeObjectURL(u); }).catch((e) => active && setError(e.message));
    return () => { active = false; if (created) URL.revokeObjectURL(created); };
  }, [file.id]);
  if (error) return <div className="flex h-40 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-4 text-center text-sm text-rose-700">{error}</div>;
  if (!url) return <div className="flex h-64 items-center justify-center text-sm text-[#66788a]">Loading calendar PDF…</div>;
  return (<div className="space-y-2"><iframe title="Working calendar PDF" src={url} className="h-[560px] w-full rounded-lg border border-[#dfe6ee] bg-white" /><a href={url} download={file.name || "calendar.pdf"} className="text-[12px] font-semibold text-[#147f83] underline">Download PDF</a></div>);
}

function PdfFrame({ file }) { return file.backend ? <BackendPdfFrame file={file} /> : <LocalPdfFrame file={file} />; }

function LocalPdfFrame({ file }) {
  const url = useAttachmentUrl(file);
  if (!url) return <div className="flex h-64 items-center justify-center text-sm text-[#66788a]">Loading calendar PDF…</div>;
  return <iframe title="Working calendar PDF" src={url} className="h-[560px] w-full rounded-lg border border-[#dfe6ee] bg-white" />;
}

export default function CalendarModule({ shopSlug }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear()); const [month, setMonth] = useState(now.getMonth() + 1);
  const { calendars } = useCalendars();
  const role = currentRole(); const profile = getProfile(role); const canEdit = canUploadCalendar(role);
  const entry = calendars[monthKey(year, month)];
  const [weeklyOff, setWeeklyOff] = useState(DEFAULT_WEEKLY_OFF); const [holidays, setHolidays] = useState([]);
  const [file, setFile] = useState(null); const [holidayName, setHolidayName] = useState(""); const [busy, setBusy] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopId, setShopId] = useState("");
  useEffect(() => { fetchShops().then((all) => { const s = all.find((x) => x.slug === (profile.homeShopSlug || "administration")) || LOCAL_SHOPS.find((x) => x.slug === "administration"); setShopName(s?.name || ""); setShopId(s?.id || ""); }).catch(() => {}); }, [profile.homeShopSlug]);
  // Reset the editor only when the published month really changes. The calendars reload every 30 s and return new
  // objects each time; depending on `entry` itself used to wipe the IC/TDH's unsaved edits and the attached PDF.
  const entrySig = JSON.stringify(entry ? [entry.weeklyOff, entry.holidays, entry.file?.id ?? null, entry.uploadedAt] : null);
  useEffect(() => { setWeeklyOff(entry?.weeklyOff ?? DEFAULT_WEEKLY_OFF); setHolidays(entry?.holidays ?? []); setFile(null); }, [entrySig, year, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useMemo(() => ({ [monthKey(year, month)]: { weeklyOff, holidays } }), [weeklyOff, holidays, year, month]);
  const stats = workingDayStats(year, month, canEdit ? draft : calendars);
  const view = canEdit ? draft : calendars;
  const first = new Date(year, month - 1, 1).getDay();
  const dim = new Date(year, month, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  const shift = (d) => { const t = new Date(year, month - 1 + d, 1); setYear(t.getFullYear()); setMonth(t.getMonth() + 1); };
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  function toggleDay(day) {
    if (!canEdit) return;
    const date = ymd(new Date(year, month - 1, day));
    setHolidays((h) => h.some((x) => x.date === date) ? h.filter((x) => x.date !== date) : [...h, { date, name: holidayName.trim() || "Holiday" }]);
  }
  async function pickFile(e) {
    const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
    if (f.type !== "application/pdf") return toast.error("Please choose a PDF calendar.");
    try { setFile(hasBackendSession() ? await uploadCalendarPdf(f, monthKey(year, month)) : await uploadAttachment(f, "calendars")); toast.success("PDF attached — now confirm the working days and publish."); } catch (err) { toast.error(err.message); }
  }
  async function publish() {
    setBusy(true);
    try {
      await publishCalendar({ year, month, file, weeklyOff, holidays, uploadedBy: profile.name, uploadedByShop: shopName, uploadedByShopId: shopId });
      toast.success(`${monthLabel} calendar published — ${stats.total} working days sent to every shop`);
    } catch (err) { toast.error(err.message || "Could not publish the calendar."); } finally { setBusy(false); }
  }
  const dirty = canEdit && (file || JSON.stringify(weeklyOff) !== JSON.stringify(entry?.weeklyOff ?? DEFAULT_WEEKLY_OFF) || JSON.stringify(holidays) !== JSON.stringify(entry?.holidays ?? []) || !entry);
  const pdf = file || entry?.file;

  return (
    <section className="space-y-5" data-testid="calendar-module">
      <ModuleHeader title="Working calendar" subtitle="The published calendar sets the working days used in every shop's Daily Progress Report and in the MOH / POH completion targets."
        actions={<div className="flex items-center gap-1 rounded-lg border border-[#dfe6ee] bg-white p-1"><button onClick={() => shift(-1)} className="rounded p-1.5 hover:bg-[#f5f8fa]" aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button><span className="min-w-[130px] text-center text-[13px] font-bold text-[#0F2747]">{monthLabel}</span><button onClick={() => shift(1)} className="rounded p-1.5 hover:bg-[#f5f8fa]" aria-label="Next month"><ChevronRight className="h-4 w-4" /></button></div>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Working days", stats.total, "in " + monthLabel], ["Completed", stats.elapsed, "working days so far"], ["Remaining", stats.remaining, "working days left"], ["Holidays", stats.holidays.length, "declared this month"]].map(([l, v, s]) => (
          <Card key={l} className="p-4"><p className="text-[12px] text-[#66788a]">{l}</p><p className="mt-1 text-2xl font-black text-[#203246]">{v}</p><p className="text-[11px] text-[#66788a]">{s}</p></Card>))}
      </div>
      {!entry && <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">{canEdit ? "No calendar has been published for this month. Upload the PDF below, confirm weekly offs and holidays, then publish." : "No calendar has been published for this month yet. Sundays are treated as off until an official publishes it."}</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Card className="p-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#66788a]">{DOW.map((d) => <div key={d} className="py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <div key={`e${i}`} />;
              const date = new Date(year, month - 1, day); const working = isWorkingDay(date, view);
              const holiday = (view[monthKey(year, month)]?.holidays || []).find((h) => h.date === ymd(date)); const today = ymd(date) === ymd(now);
              return <button key={day} type="button" disabled={!canEdit} onClick={() => toggleDay(day)} title={holiday?.name} aria-label={`${day} ${monthLabel}: ${working ? "working day" : holiday ? holiday.name : "weekly off"}`}
                className={`aspect-square rounded-lg border text-[12px] font-semibold ${working ? "border-emerald-200 bg-emerald-50 text-emerald-800" : holiday ? "border-rose-200 bg-rose-100 text-rose-800" : "border-slate-200 bg-slate-100 text-slate-500"} ${today ? "ring-2 ring-[#C89B3C]" : ""} ${canEdit ? "cursor-pointer hover:brightness-95" : "cursor-default"}`}>{day}</button>;
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[#66788a]"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-emerald-200" />Working</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-slate-300" />Weekly off</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-rose-300" />Holiday</span></div>
          {stats.holidays.length > 0 && <ul className="mt-3 space-y-1 border-t border-[#f1f4f6] pt-3 text-[12px]">{[...stats.holidays].sort((a, b) => a.date.localeCompare(b.date)).map((h) => <li key={h.date} className="flex justify-between"><span className="font-semibold text-[#203246]">{h.name}</span><span className="text-[#66788a]">{new Date(`${h.date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</span></li>)}</ul>}
        </Card>
        <div className="space-y-4">
          {canEdit ? (
            <Card className="space-y-4 p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#0F2747]"><CalendarDays className="h-4 w-4" /> Publish this month's calendar</div>
              <label className={`${btnGhost} cursor-pointer`}><FileUp className="h-3.5 w-3.5" /> {file ? "Replace PDF" : entry?.file ? "Upload a new PDF" : "Upload calendar PDF"}<input type="file" accept="application/pdf" onChange={pickFile} className="hidden" /></label>
              <div><p className="mb-1.5 text-[12px] font-bold text-[#203246]">Weekly offs</p><div className="flex flex-wrap gap-1.5">{DOW.map((d, i) => <button key={d} type="button" aria-pressed={weeklyOff.includes(i)} onClick={() => setWeeklyOff((w) => w.includes(i) ? w.filter((x) => x !== i) : [...w, i])} className={`rounded-full border px-3 py-1 text-[11px] font-bold ${weeklyOff.includes(i) ? "border-slate-500 bg-slate-600 text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{d}</button>)}</div></div>
              <div><p className="mb-1.5 text-[12px] font-bold text-[#203246]">Holidays</p><input value={holidayName} onChange={(e) => setHolidayName(e.target.value)} placeholder="Holiday name (optional) — then click dates on the calendar" className={inputCls} /></div>
              <button disabled={busy || !dirty} onClick={publish} className={`${btnPrimary} w-full`}><Send className="h-3.5 w-3.5" /> {busy ? "Publishing…" : `Publish to all shops (${stats.total} working days)`}</button>
              <p className="text-[11px] text-[#66788a]">The PDF is stored for everyone to view. Working days are counted from the weekly offs and holidays you confirm here.</p>
            </Card>
          ) : <p className="flex items-center gap-2 rounded-lg border border-[#dfe6ee] bg-white px-4 py-2.5 text-[12px] text-[#66788a]"><Lock className="h-3.5 w-3.5" /> Only the Incharge TDH (IC/TDH) can edit the working calendar and holidays. You can view it.</p>}
          {entry && <p className="text-[12px] text-[#66788a]">Published by <b className="text-[#203246]">{entry.uploadedBy}</b>{entry.uploadedByShop ? ` (${entry.uploadedByShop})` : ""} · {fmtDateTime(entry.uploadedAt)}</p>}
          {pdf ? <PdfFrame key={pdf.id} file={pdf} /> : <Card className="flex h-40 items-center justify-center text-sm text-[#66788a]">No calendar PDF uploaded for this month.</Card>}
        </div>
      </div>
    </section>
  );
}
