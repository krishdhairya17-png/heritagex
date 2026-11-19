/** HeritageX - Carriage & Wagon backend service (coach holding, examinations, defects, passports, MOH/POH register, calendar). */
import { apiRequest, apiUpload, getApiToken } from "@/services/apiClient";

export const hasBackendSession = () => Boolean(getApiToken());
export const notifyChanged = () => window.dispatchEvent(new CustomEvent("heritagex:cw-changed"));
const q = (params) => { const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString(); return s ? `?${s}` : ""; };
const write = async (path, opts) => { const r = await apiRequest(path, opts); notifyChanged(); return r; };

export const fetchHolding = (shop) => apiRequest(`/holding${q({ shop })}`);
export const receiveCoachInShop = (body) => write("/holding", { method: "POST", body });
export const patchHolding = (id, body) => write(`/holding/${id}`, { method: "PATCH", body });
export const releaseHolding = (id) => write(`/holding/${id}`, { method: "DELETE" });

export const fetchDefectShops = () => apiRequest("/directory/shops?defects=1");
export const fetchExaminations = (params) => apiRequest(`/examinations${q(params)}`);
export const fetchExamination = (id) => apiRequest(`/examinations/${id}`);
export const recordExamination = (body) => write("/examinations", { method: "POST", body });
export const fetchDefects = (params) => apiRequest(`/defects${q(params)}`);

export const fetchPassport = (coachId) => apiRequest(`/passport/${coachId}`);
export const fetchPassportOverview = () => apiRequest("/passport");

export const fetchVisits = (params) => apiRequest(`/visits${q(params)}`);
export const openVisit = (body) => write("/visits", { method: "POST", body });
export const saveVisitSheet = (id, phase, body) => write(`/visits/${id}/sheet/${phase}`, { method: "PUT", body });
export const changeVisitType = (id, body) => write(`/visits/${id}/type`, { method: "PATCH", body });
export const signVisit = (id, body) => write(`/visits/${id}/sign`, { method: "POST", body });

export const memoAction = (id, action, body = {}) => write(`/memos/${id}/${action}`, { method: "PATCH", body });

export const fetchBackendCalendars = () => apiRequest("/calendar");
export function uploadCalendarPdf(file, monthKey) {
  const fd = new FormData(); fd.append("file", file); if (monthKey) fd.append("monthKey", monthKey);
  return apiUpload("/calendar/files", fd);
}
export const publishBackendCalendar = (monthKey, body) => write(`/calendar/${monthKey}`, { method: "PUT", body });

/** Re-runs `load` on mount, whenever any C&W data changes, and every `ms` milliseconds - keeps screens live. */
import { useCallback, useEffect, useState } from "react";
export function useLive(load, deps = [], ms = 15000) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const run = useCallback(() => load().then((data) => setState({ data, error: null, loading: false })).catch((error) => setState((s) => ({ data: s.data, error, loading: false }))), deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    run();
    const t = setInterval(run, ms);
    window.addEventListener("heritagex:cw-changed", run);
    return () => { clearInterval(t); window.removeEventListener("heritagex:cw-changed", run); };
  }, [run, ms]);
  return { ...state, reload: run };
}
