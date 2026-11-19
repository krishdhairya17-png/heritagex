/**
 * HeritageX — Coach Service
 * CSV import, validation, deduplication, and search.
 */
import Papa from "papaparse";
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { apiRequest, getApiToken } from "./apiClient";

const fromApi = (c) => ({ id: c.id, coach_no: c.coach_number, type: c.coach_type, built_year: c.built_year, built_at: c.built_at, brake_type: c.brake_type, bearing_type: c.bearing_type, seating_capacity: c.seating_capacity, is_heritage: !!c.is_heritage, status: c.status, notes: c.notes });

let _coaches = [];

// ─── CSV Parsing ─────────────────────────────────────────────────────────────

export function parseCSV(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (results) => resolve(results),
      error: (err) => reject(err),
    });
  });
}

// ─── Row Validation ──────────────────────────────────────────────────────────

export function validateRow(row, index) {
  const errors = [];
  if (!row.coach_no?.toString().trim()) errors.push("coach_no is required");
  if (!row.type?.toString().trim()) errors.push("type is required");
  const year = parseInt(row.built_year, 10);
  if (row.built_year && (isNaN(year) || year < 1800 || year > 2030)) errors.push(`built_year invalid: ${row.built_year}`);
  const cap = parseInt(row.seating_capacity, 10);
  if (row.seating_capacity !== "" && row.seating_capacity !== undefined && isNaN(cap)) errors.push(`seating_capacity invalid: ${row.seating_capacity}`);
  return errors;
}

export function mapRow(raw) {
  return {
    sl_no: raw.sl_no ? parseInt(raw.sl_no, 10) : null,
    type: (raw.type || "").trim(),
    coach_no: (raw.coach_no || "").toString().trim(),
    built_year: raw.built_year ? parseInt(raw.built_year, 10) : null,
    built_at: (raw.built_at || "").trim(),
    brake_type: (raw.brake_type || "").trim(),
    bearing_type: (raw.bearing_type || "").trim(),
    seating_capacity: raw.seating_capacity !== "" && raw.seating_capacity !== undefined ? parseInt(raw.seating_capacity, 10) : null,
    is_heritage: raw.is_heritage === "1" || raw.is_heritage === 1 || raw.is_heritage === true,
    status: (raw.status || "ACTIVE").trim(),
    notes: (raw.notes || "").trim(),
  };
}

// ─── Import ───────────────────────────────────────────────────────────────────

export async function importCoachesFromParsed(rows) {
  const summary = { inserted: 0, updated: 0, skipped: 0, duplicates: [], invalid: [] };

  const validRows = [];
  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const errors = validateRow(raw, i);
    if (errors.length) {
      summary.invalid.push({ row: i + 2, coach_no: raw.coach_no, errors });
      continue;
    }
    validRows.push(mapRow(raw));
  }

  if (isSupabaseConfigured) {
    // Batch upsert with conflict on coach_no
    const BATCH = 50;
    for (let i = 0; i < validRows.length; i += BATCH) {
      const batch = validRows.slice(i, i + BATCH);
      const { data, error } = await supabase
        .from("coaches")
        .upsert(batch, { onConflict: "coach_no", ignoreDuplicates: false })
        .select();
      if (!error && data) summary.inserted += data.length;
      else if (error) summary.invalid.push({ error: error.message });
    }
  } else {
    // Local fallback
    for (const row of validRows) {
      const existing = _coaches.findIndex((c) => c.coach_no === row.coach_no);
      if (existing >= 0) {
        summary.duplicates.push({ coach_no: row.coach_no, action: "updated" });
        _coaches[existing] = { ..._coaches[existing], ...row };
        summary.updated++;
      } else {
        _coaches.push({ id: `local-${row.coach_no}`, ...row, imported_at: new Date().toISOString() });
        summary.inserted++;
      }
    }
  }

  return summary;
}

// ─── Fetch ────────────────────────────────────────────────────────────────────

export async function fetchCoaches({ query = "", status = "", isHeritage = null, page = 1, perPage = 500 } = {}) {
  if (getApiToken()) {
    const qs = new URLSearchParams({ ...(query ? { q: query } : {}), ...(status ? { status } : {}), ...(isHeritage !== null ? { is_heritage: isHeritage ? "1" : "0" } : {}) }).toString();
    const rows = (await apiRequest(`/coaches${qs ? `?${qs}` : ""}`)).map(fromApi);
    return { coaches: rows.slice((page - 1) * perPage, page * perPage), total: rows.length, error: null };
  }
  if (isSupabaseConfigured) {
    let q = supabase.from("coaches").select("*", { count: "exact" });
    if (query) q = q.or(`coach_no.ilike.%${query}%,type.ilike.%${query}%,built_at.ilike.%${query}%`);
    if (status) q = q.eq("status", status);
    if (isHeritage !== null) q = q.eq("is_heritage", isHeritage);
    q = q.order("sl_no", { ascending: true, nullsFirst: false }).range((page - 1) * perPage, page * perPage - 1);
    const { data, count, error } = await q;
    return { coaches: data || [], total: count || 0, error };
  }

  let result = [..._coaches];
  if (query) {
    const lq = query.toLowerCase();
    result = result.filter(
      (c) => c.coach_no?.toString().toLowerCase().includes(lq) || c.type?.toLowerCase().includes(lq) || c.built_at?.toLowerCase().includes(lq)
    );
  }
  if (status) result = result.filter((c) => c.status === status);
  if (isHeritage !== null) result = result.filter((c) => c.is_heritage === isHeritage);
  const total = result.length;
  const coaches = result.slice((page - 1) * perPage, page * perPage);
  return { coaches, total, error: null };
}

export async function fetchCoachStats() {
  if (getApiToken()) {
    const rows = (await apiRequest("/coaches")).map(fromApi);
    return { total: rows.length, heritage: rows.filter((c) => c.is_heritage).length, active: rows.filter((c) => c.status === "ACTIVE").length };
  }
  if (isSupabaseConfigured) {
    const { count: total } = await supabase.from("coaches").select("id", { count: "exact", head: true });
    const { count: heritage } = await supabase.from("coaches").select("id", { count: "exact", head: true }).eq("is_heritage", true);
    const { count: active } = await supabase.from("coaches").select("id", { count: "exact", head: true }).eq("status", "ACTIVE");
    return { total: total || 0, heritage: heritage || 0, active: active || 0 };
  }
  return {
    total: _coaches.length,
    heritage: _coaches.filter((c) => c.is_heritage).length,
    active: _coaches.filter((c) => c.status === "ACTIVE").length,
  };
}
