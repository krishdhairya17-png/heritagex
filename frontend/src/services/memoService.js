/**
 * HeritageX — Memo Service
 * Official memos between shops: compose → send (To / Cc tags) → receiver confirms receipt →
 * receiver updates Pending / Received / In progress / Completed → sender tracks status.
 * Local persistent store when Supabase is not configured.
 */
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { load, save, newId } from "@/lib/localDb";
import { LOCAL_SHOPS } from "./shopService";
import { createGroupConversation } from "./messageService";
import { notifyShops } from "./notificationService";
import { apiRequest } from "./apiClient";
import { hasBackendSession } from "./cwService";

export const MEMO_STATUSES = ["Pending", "Received", "In progress", "Completed"];
const KEY = "memos";

const shopOf = (id) => LOCAL_SHOPS.find((s) => s.id === id || s.slug === id);
export const shopLabel = (id) => shopOf(id)?.name || id;

const CODES = { "machine-shop": "MS", "carriage-wagon": "C&W", electrical: "ELEC", "wheel-shop": "WHL", "boiler-welding": "B&W", blacksmith: "BS", "tin-copper": "T&C", erecting: "ERC", "admin-stores": "ADM/STR", carpenter: "CARP", welding: "WLD", administration: "ADMN" };

function nextRefNo(fromShopId) {
  const year = new Date().getFullYear();
  const counters = load("memo-counters", {});
  const n = (counters[year] || 0) + 1;
  save("memo-counters", { ...counters, [year]: n });
  return `DHR/TDH/${CODES[fromShopId] || "SHOP"}/MEMO/${year}/${String(n).padStart(3, "0")}`;
}

/** Overall memo status derived from every recipient. */
export function overallStatus(memo) {
  const to = memo.recipients.filter((r) => r.role === "to");
  const list = to.length ? to : memo.recipients;
  if (!list.length) return "Pending";
  if (list.every((r) => r.status === "Completed")) return "Completed";
  if (list.some((r) => r.status === "In progress")) return "In progress";
  if (list.every((r) => r.status === "Pending")) return "Pending";
  return "Received";
}

function fromRows(m, recs) {
  return {
    id: m.id, ref_no: m.ref_no, from_shop_id: m.from_shop_id, from_name: m.from_name, from_designation: m.from_designation,
    subject: m.subject, body: m.body, priority: m.priority, attachments: m.attachments || [], conversation_id: m.conversation_id,
    created_at: m.created_at,
    recipients: (recs || []).map((r) => ({ shop_id: r.shop_id, role: r.role, status: r.status, received_at: r.received_at, received_by: r.received_by, completed_at: r.completed_at, remark: r.remark || "" })),
  };
}

export async function fetchMemos(shopId, { all = false } = {}) {
  if (hasBackendSession()) return apiRequest(`/office-memos?shop=${encodeURIComponent(shopId)}${all ? "&all=1" : ""}`);
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("memos").select("*, memo_recipients(*)").order("created_at", { ascending: false });
    const memos = (data || []).map((m) => fromRows(m, m.memo_recipients));
    return all ? memos : memos.filter((m) => m.from_shop_id === shopId || m.recipients.some((r) => r.shop_id === shopId));
  }
  const memos = load(KEY, []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return all ? memos : memos.filter((m) => m.from_shop_id === shopId || m.recipients.some((r) => r.shop_id === shopId));
}

/** One memo by id (used when a notification link opens a memo the list has not loaded). */
export async function fetchMemo(id, shopId) {
  if (hasBackendSession()) return apiRequest(`/office-memos/${encodeURIComponent(id)}?shop=${encodeURIComponent(shopId)}`);
  const found = load(KEY, []).find((m) => String(m.id) === String(id));
  if (!found) throw new Error("Memo not found");
  return found;
}

export async function createMemo({ fromShopId, fromName, fromDesignation, to = [], cc = [], subject, body, priority = "Normal", attachments = [] }) {
  if (!subject?.trim() || !body?.trim()) throw new Error("A memo needs a subject and a message.");
  if (!to.length) throw new Error("Select at least one shop to send this memo to.");
  if (hasBackendSession()) return apiRequest("/office-memos", { method: "POST", body: { fromShopId, fromName, fromDesignation, to, cc, subject, body, priority, attachments } }); // backend numbers the memo and notifies every receiving shop
  const now = new Date().toISOString();
  const ref_no = nextRefNo(fromShopId);
  const recipients = [
    ...to.map((shop_id) => ({ shop_id, role: "to", status: "Pending", received_at: null, received_by: null, completed_at: null, remark: "" })),
    ...cc.filter((id) => !to.includes(id)).map((shop_id) => ({ shop_id, role: "cc", status: "Pending", received_at: null, received_by: null, completed_at: null, remark: "" })),
  ];
  let memo;
  if (isSupabaseConfigured) {
    const { data: row, error } = await supabase.from("memos").insert({ ref_no, from_shop_id: fromShopId, from_name: fromName, from_designation: fromDesignation, subject: subject.trim(), body: body.trim(), priority, attachments }).select().single();
    if (error) throw error;
    const { data: recs } = await supabase.from("memo_recipients").insert(recipients.map((r) => ({ ...r, memo_id: row.id }))).select();
    memo = fromRows(row, recs);
  } else {
    memo = { id: newId("memo"), ref_no, from_shop_id: fromShopId, from_name: fromName, from_designation: fromDesignation, subject: subject.trim(), body: body.trim(), priority, attachments, conversation_id: null, created_at: now, recipients };
    save(KEY, [memo, ...load(KEY, [])]);
  }
  await notifyShops(recipients.map((r) => r.shop_id), {
    type: "memo", title: `${priority === "Urgent" ? "URGENT memo" : "New memo"} from ${shopLabel(fromShopId)}`, body: `${ref_no} — ${memo.subject}`,
    metadata: { memoId: memo.id, fromShopId },
  }, fromShopId);
  return memo;
}

async function patchRecipient(memo, shopId, patch) {
  if (hasBackendSession()) return; // backend routes below do the update
  if (isSupabaseConfigured) {
    await supabase.from("memo_recipients").update({ ...patch, updated_at: new Date().toISOString() }).eq("memo_id", memo.id).eq("shop_id", shopId);
    return;
  }
  save(KEY, load(KEY, []).map((m) => (m.id !== memo.id ? m : { ...m, recipients: m.recipients.map((r) => (r.shop_id === shopId ? { ...r, ...patch } : r)) })));
}

/** Receiver clicks "Confirm receipt" — the sender is told immediately. */
export async function confirmReceipt(memo, shopId, personName) {
  if (hasBackendSession()) { await apiRequest(`/office-memos/${memo.id}/recipient`, { method: "PATCH", body: { shop_id: shopId, action: "receive" } }); return; }
  const now = new Date().toISOString();
  await patchRecipient(memo, shopId, { status: "Received", received_at: now, received_by: personName });
  await notifyShops([memo.from_shop_id], { type: "memo_ack", title: `${shopLabel(shopId)} received your memo`, body: `${memo.ref_no} — confirmed by ${personName}`, metadata: { memoId: memo.id, shopId } }, shopId);
}

export async function updateRecipientStatus(memo, shopId, status, remark = "") {
  if (hasBackendSession()) { await apiRequest(`/office-memos/${memo.id}/recipient`, { method: "PATCH", body: { shop_id: shopId, action: "status", status, remark } }); return; }
  const now = new Date().toISOString();
  await patchRecipient(memo, shopId, { status, remark, completed_at: status === "Completed" ? now : null });
  await notifyShops([memo.from_shop_id], { type: "memo_ack", title: `${shopLabel(shopId)}: memo ${status.toLowerCase()}`, body: `${memo.ref_no}${remark ? ` — ${remark}` : ""}`, metadata: { memoId: memo.id, shopId, status } }, shopId);
}

/** Tag more shops onto an existing memo (they are notified and must confirm receipt). */
export async function tagShops(memo, shopIds, byShopId) {
  const fresh = shopIds.filter((id) => !memo.recipients.some((r) => r.shop_id === id));
  if (!fresh.length) return;
  if (hasBackendSession()) { await apiRequest(`/office-memos/${memo.id}/tag`, { method: "POST", body: { shop_ids: fresh, by_shop_id: byShopId } }); return; }
  const rows = fresh.map((shop_id) => ({ shop_id, role: "cc", status: "Pending", received_at: null, received_by: null, completed_at: null, remark: "" }));
  if (isSupabaseConfigured) await supabase.from("memo_recipients").insert(rows.map((r) => ({ ...r, memo_id: memo.id })));
  else save(KEY, load(KEY, []).map((m) => (m.id === memo.id ? { ...m, recipients: [...m.recipients, ...rows] } : m)));
  await notifyShops(fresh, { type: "memo", title: `${shopLabel(byShopId)} tagged your shop on a memo`, body: `${memo.ref_no} — ${memo.subject}`, metadata: { memoId: memo.id, fromShopId: byShopId } }, byShopId);
}

export async function remindPending(memo, byShopId) {
  if (hasBackendSession()) return (await apiRequest(`/office-memos/${memo.id}/remind`, { method: "POST", body: {} })).reminded;
  const pending = memo.recipients.filter((r) => r.status === "Pending").map((r) => r.shop_id);
  await notifyShops(pending, { type: "memo", title: `Reminder: memo awaiting your confirmation`, body: `${memo.ref_no} — ${memo.subject}`, metadata: { memoId: memo.id, fromShopId: byShopId } }, byShopId);
  return pending.length;
}

/** Opens (or reuses) a conversation about this memo with the sender and every tagged shop. */
export async function openMemoDiscussion(memo, byShopId) {
  if (memo.conversation_id) return memo.conversation_id;
  const people = [memo.from_shop_id, ...memo.recipients.map((r) => r.shop_id)];
  const conv = await createGroupConversation(byShopId, people, `Memo ${memo.ref_no.split("/").slice(-2).join("/")}: ${memo.subject}`.slice(0, 80));
  if (hasBackendSession()) await apiRequest(`/office-memos/${memo.id}/conversation`, { method: "PATCH", body: { conversation_id: conv.id } });
  else if (isSupabaseConfigured) await supabase.from("memos").update({ conversation_id: conv.id }).eq("id", memo.id);
  else save(KEY, load(KEY, []).map((m) => (m.id === memo.id ? { ...m, conversation_id: conv.id } : m)));
  return conv.id;
}

/** Digitally sign or countersign a memo after entering password. */
export async function signMemo(memoId, password) {
  if (hasBackendSession()) {
    return apiRequest(`/office-memos/${memoId}/sign`, {
      method: "POST",
      body: { password },
    });
  }
  throw new Error("Signing requires an active session");
}

/** Edit memo subject/body (removes existing signatures). */
export async function editMemo(memoId, patch) {
  if (hasBackendSession()) {
    return apiRequest(`/office-memos/${memoId}`, {
      method: "PATCH",
      body: patch,
    });
  }
  throw new Error("Editing requires an active session");
}
