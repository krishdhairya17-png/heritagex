/**
 * HeritageX — Working Calendar Service
 * An official uploads the month's calendar PDF and confirms the weekly offs / holidays.
 * Every shop's Daily Progress Report then shows how many working days the month has.
 */
import { useCallback, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { load, save, subscribeStore } from "@/lib/localDb";
import { fetchShops } from "./shopService";
import { hasBackendSession, fetchBackendCalendars, publishBackendCalendar } from "./cwService";
import { notifyShops } from "./notificationService";

const KEY = "work-calendars";
export const DEFAULT_WEEKLY_OFF = [0]; // Sunday
export const monthKey = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function fetchCalendars() {
  if (hasBackendSession()) { try { return await fetchBackendCalendars(); } catch { /* fall through to the local copy */ } }
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("work_calendars").select("*");
    return Object.fromEntries((data || []).map((r) => [r.month_key, { ...r, monthKey: r.month_key, weeklyOff: r.weekly_off, uploadedBy: r.uploaded_by, uploadedByShop: r.uploaded_by_shop, uploadedAt: r.uploaded_at }]));
  }
  return load(KEY, {});
}

export async function publishCalendar({ year, month, file, weeklyOff, holidays, uploadedBy, uploadedByShop, uploadedByShopId }) {
  const key = monthKey(year, month);
  const uploadedAt = new Date().toISOString();
  const previous = (await fetchCalendars())[key];
  const entry = { monthKey: key, year, month, file: file || previous?.file || null, weeklyOff, holidays, uploadedBy, uploadedByShop, uploadedAt };
  if (hasBackendSession()) {
    await publishBackendCalendar(key, { weeklyOff, holidays, file: entry.file });
  } else if (isSupabaseConfigured) {
    const { error } = await supabase.from("work_calendars").upsert({ month_key: key, year, month, file: entry.file, weekly_off: weeklyOff, holidays, uploaded_by: uploadedBy, uploaded_by_shop: uploadedByShop, uploaded_at: uploadedAt }, { onConflict: "month_key" });
    if (error) throw error;
  } else {
    save(KEY, { ...load(KEY, {}), [key]: entry });
  }
  const shops = await fetchShops();
  const label = new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const stats = workingDayStats(year, month, { [key]: entry });
  await notifyShops(shops.map((s) => s.id), { type: "calendar", title: `Working calendar for ${label} published`, body: `${stats.total} working days · uploaded by ${uploadedBy}`, metadata: { monthKey: key } }, uploadedByShopId);
  return entry;
}

export function useCalendars() {
  const [calendars, setCalendars] = useState({});
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => fetchCalendars().then(setCalendars).finally(() => setLoading(false)), []);
  useEffect(() => { reload(); const t = setInterval(reload, 30000); const off = subscribeStore(KEY, reload); return () => { clearInterval(t); off(); }; }, [reload]);
  return { calendars, loading, reload };
}

/** Is this date a working day? Falls back to "Sunday off" for months with no calendar published. */
export function isWorkingDay(date, calendars = {}) {
  const entry = calendars[monthKey(date.getFullYear(), date.getMonth() + 1)];
  const weeklyOff = entry?.weeklyOff ?? DEFAULT_WEEKLY_OFF;
  if (weeklyOff.includes(date.getDay())) return false;
  return !(entry?.holidays || []).some((h) => h.date === ymd(date));
}

export function workingDayStats(year, month, calendars = {}, today = new Date()) {
  const entry = calendars[monthKey(year, month)];
  const days = new Date(year, month, 0).getDate();
  let total = 0, elapsed = 0;
  const todayStr = ymd(today);
  for (let d = 1; d <= days; d++) {
    const date = new Date(year, month - 1, d);
    if (!isWorkingDay(date, calendars)) continue;
    total++;
    if (ymd(date) <= todayStr) elapsed++;
  }
  const inMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
  const past = new Date(year, month - 1, days) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const done = past ? total : inMonth ? elapsed : 0;
  return { total, elapsed: done, remaining: total - done, holidays: entry?.holidays || [], hasCalendar: Boolean(entry), entry, todayIsWorking: isWorkingDay(today, calendars) };
}

/** Date on which `n` working days (counting the start date as day 1) will have been completed. */
export function addWorkingDays(start, n, calendars = {}) {
  const d = new Date(start); let counted = 0, guard = 0;
  while (guard++ < 400) {
    if (isWorkingDay(d, calendars)) { counted++; if (counted >= n) return d; }
    d.setDate(d.getDate() + 1);
  }
  return d;
}

export function workingDaysBetween(from, to, calendars = {}) {
  let count = 0; const d = new Date(from);
  while (ymd(d) <= ymd(to)) { if (isWorkingDay(d, calendars)) count++; d.setDate(d.getDate() + 1); }
  return count;
}
