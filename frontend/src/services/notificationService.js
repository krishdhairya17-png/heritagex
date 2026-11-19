/**
 * HeritageX — Notification Service
 * Persistent dashboard notifications (messages, @mentions, @all, memos, memo confirmations, calendar).
 */
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { load, save, newId, subscribeStore } from "@/lib/localDb";
import { fetchShops } from "./shopService";
import { apiRequest } from "./apiClient";
import { hasBackendSession } from "./cwService";

const KEY = "notifications";
const mine = (shopId) => load(KEY, []).filter((n) => n.recipient_shop_id === shopId);

export async function fetchNotifications(recipientShopId, limit = 50) {
  if (hasBackendSession()) return (await apiRequest(`/notifications?shop=${encodeURIComponent(recipientShopId)}&limit=${limit}`)).notifications;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("notifications").select("*").eq("recipient_shop_id", recipientShopId).order("created_at", { ascending: false }).limit(limit);
    return data || [];
  }
  return mine(recipientShopId).slice(0, limit);
}

export async function fetchUnreadCount(recipientShopId) {
  if (hasBackendSession()) return (await apiRequest(`/notifications?shop=${encodeURIComponent(recipientShopId)}&limit=1`)).unread;
  if (isSupabaseConfigured) {
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_shop_id", recipientShopId).eq("is_read", false);
    return count || 0;
  }
  return mine(recipientShopId).filter((n) => !n.is_read).length;
}

export async function createNotification({ recipientShopId, type, messageId = null, conversationId = null, title, body = "", metadata = {} }) {
  const now = new Date().toISOString();
  if (hasBackendSession()) {
    // Bell rows live in the backend notifications table, keyed by the receiving shop's slug.
    await apiRequest("/notifications", { method: "POST", body: { recipients: [recipientShopId], type, title, body, metadata: { ...metadata, messageId, conversationId } } });
    return null;
  }
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("notifications")
      .insert({ recipient_shop_id: recipientShopId, type, message_id: messageId, conversation_id: conversationId, title, body, is_read: false, metadata })
      .select().single();
    return data;
  }
  const notif = { id: newId("notif"), recipient_shop_id: recipientShopId, type, message_id: messageId, conversation_id: conversationId, title, body, is_read: false, metadata, created_at: now };
  save(KEY, [notif, ...load(KEY, [])]);
  return notif;
}

export async function markNotificationRead(id, shopId) {
  if (hasBackendSession()) { await apiRequest(`/notifications/${id}/read`, { method: "PATCH", body: { shop: shopId } }); return; }
  if (isSupabaseConfigured) { await supabase.from("notifications").update({ is_read: true }).eq("id", id); return; }
  save(KEY, load(KEY, []).map((n) => (n.id === id ? { ...n, is_read: true } : n)));
}

export async function markAllNotificationsRead(recipientShopId) {
  if (hasBackendSession()) { await apiRequest("/notifications/read-all", { method: "POST", body: { shop: recipientShopId } }); return; }
  if (isSupabaseConfigured) { await supabase.from("notifications").update({ is_read: true }).eq("recipient_shop_id", recipientShopId).eq("is_read", false); return; }
  save(KEY, load(KEY, []).map((n) => (n.recipient_shop_id === recipientShopId ? { ...n, is_read: true } : n)));
}

export function subscribeToNotifications(recipientShopId, callback) {
  if (hasBackendSession()) {
    // Poll the backend every 10 s and hand any unseen notification to the bell.
    let known = null; let stopped = false;
    const tick = async () => {
      try {
        const list = await fetchNotifications(recipientShopId, 50);
        if (stopped) return;
        if (known === null) known = new Set(list.map((n) => n.id));
        else list.slice().reverse().forEach((n) => { if (!known.has(n.id)) { known.add(n.id); callback(n); } });
      } catch { /* backend briefly unreachable - try again next tick */ }
    };
    tick(); const timer = setInterval(tick, 10000);
    return () => { stopped = true; clearInterval(timer); };
  }
  if (!isSupabaseConfigured) {
    let known = new Set(mine(recipientShopId).map((n) => n.id));
    return subscribeStore(KEY, () => mine(recipientShopId).forEach((n) => { if (!known.has(n.id)) { known.add(n.id); callback(n); } }));
  }
  const channel = supabase.channel(`notifications:${recipientShopId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `recipient_shop_id=eq.${recipientShopId}` }, (p) => callback(p.new))
    .subscribe();
  return () => supabase.removeChannel(channel);
}

/** Notify an arbitrary list of shops (memos, confirmations, calendar updates). */
export async function notifyShops(shopIds, payload, exceptShopId) {
  await Promise.all(Array.from(new Set(shopIds)).filter((id) => id && id !== exceptShopId).map((recipientShopId) => createNotification({ ...payload, recipientShopId }).catch((e) => console.warn("Notification not sent:", e.message))));
}

/** Notifications after a new chat message. @all reaches every shop, even those outside the conversation. */
export async function notifyConversationParticipants({ senderShopId, senderShopName, conversationId, messageId, content, mentionedShopIds = [], participantShopIds = [], hasAttachments = false }) {
  const mentionsAll = mentionedShopIds.includes("__all__");
  let recipients = participantShopIds;
  if (mentionsAll) {
    const shops = await fetchShops();
    recipients = shops.map((s) => s.id);
  }
  const snippet = content ? (content.length > 120 ? `${content.slice(0, 120)}…` : content) : hasAttachments ? "Sent an attachment" : "";
  await Promise.all(Array.from(new Set(recipients)).filter((id) => id !== senderShopId).map((shopId) => {
    const direct = mentionsAll || mentionedShopIds.includes(shopId);
    return createNotification({
      recipientShopId: shopId, type: direct ? "mention" : "new_message", messageId, conversationId,
      title: mentionsAll ? `${senderShopName} mentioned @all` : direct ? `${senderShopName} mentioned your shop` : `New message from ${senderShopName}`,
      body: snippet, metadata: { senderShopId, senderShopName, mentionsAll },
    });
  }));
}
