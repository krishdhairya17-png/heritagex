/** useShopCoaches - the coaches a shop holds, read from the backend, in the shape the shop screens already use. */
import { useCallback, useMemo, useRef } from "react";
import { fetchHolding, patchHolding, useLive } from "@/services/cwService";

export function toShopCoach(c) {
  const a = c.assignment;
  return {
    id: a ? String(a.id) : `coach-${c.coach_id}`, assignmentId: a?.id || null, coach_id: c.coach_id,
    coach: c.coach_number, type: c.coach_type, category: a?.category || c.category, arrival: a?.arrival_date || null,
    job: a?.job || "", jobStatus: a?.job_status || "Pending", remarks: a?.remarks || "", steps: a?.steps || undefined,
    visitId: a?.visit_id || null, openDefects: c.open_defects, workOrders: c.work_orders || [], schedules: c.schedules, isHeritage: c.is_heritage,
  };
}

export function useShopCoaches(shopSlug) {
  const { data, error, loading, reload } = useLive(() => fetchHolding(shopSlug), [shopSlug]);
  const coaches = useMemo(() => (data?.coaches || []).map(toShopCoach), [data]);
  const ref = useRef(coaches); ref.current = coaches;
  /** Accepts the old setState-style updater: changed jobStatus / remarks / steps are saved to the backend. */
  const setCoaches = useCallback(async (next) => {
    const updated = typeof next === "function" ? next(ref.current) : next;
    for (const u of updated) {
      const old = ref.current.find((c) => c.id === u.id);
      if (!old || !u.assignmentId) continue;
      const body = {};
      if (u.jobStatus !== old.jobStatus) body.job_status = u.jobStatus;
      if (u.remarks !== old.remarks) body.remarks = u.remarks;
      if (JSON.stringify(u.steps) !== JSON.stringify(old.steps) && u.steps) body.steps = u.steps.map(({ id, label, status, remarks }) => ({ id, label, status, remarks }));
      if (Object.keys(body).length) await patchHolding(u.assignmentId, body);
    }
    reload();
  }, [reload]);
  return [coaches, setCoaches, { loading, error, reload, raw: data }];
}
