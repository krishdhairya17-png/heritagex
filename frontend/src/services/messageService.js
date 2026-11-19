/**
 * HeritageX — Message Service
 * Conversations, messages, @mentions (including @all), attachments and read receipts.
 * Uses Supabase when configured, otherwise a persistent local store (localStorage + IndexedDB).
 */
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { load, save, newId, putBlob, getBlob } from "@/lib/localDb";
import { LOCAL_SHOPS } from "./shopService";

export const BROADCAST_ID = "all-shops";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_FILES = "application/pdf,image/*,.doc,.docx,.xls,.xlsx,.csv,.txt";

const CONV_KEY = "conversations";
const MSG_KEY = "messages";
const READ_KEY = "read-receipts";

function localConversations() {
  const list = load(CONV_KEY, []);
  if (!list.some((c) => c.id === BROADCAST_ID)) {
    const now = new Date().toISOString();
    list.unshift({ id: BROADCAST_ID, title: "All shops", kind: "broadcast", participants: LOCAL_SHOPS.map((s) => s.id), created_at: now, updated_at: now });
    save(CONV_KEY, list);
  }
  return list;
}

// ---------- Attachments ----------
export async function uploadAttachment(file, folder = "attachments") {
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error(`${file.name} is larger than ${MAX_ATTACHMENT_BYTES / 1048576} MB.`);
  const meta = { id: newId("file"), name: file.name, type: file.type || "application/octet-stream", size: file.size };
  if (isSupabaseConfigured) {
    const path = `${folder}/${meta.id}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error } = await supabase.storage.from("attachments").upload(path, file, { contentType: meta.type });
    if (error) throw error;
    return { ...meta, path };
  }
  await putBlob(meta.id, file);
  return meta;
}

/** Returns a URL the browser can open/preview for an attachment. */
export async function getAttachmentUrl(att) {
  if (isSupabaseConfigured && att.path) {
    const { data } = await supabase.storage.from("attachments").createSignedUrl(att.path, 3600);
    return data?.signedUrl || null;
  }
  const blob = await getBlob(att.id);
  return blob ? URL.createObjectURL(blob) : null;
}

// ---------- Conversations ----------
export async function fetchConversations(shopId) {
  if (isSupabaseConfigured) {
    const { data } = await supabase
      .from("conversation_participants")
      .select("conversation_id, conversations(id, title, kind, created_at, updated_at, last_message, conversation_participants(shop_id, shops:shop_id(id, name, slug, logo_emoji)))")
      .eq("shop_id", shopId);
    const list = (data || []).map((d) => d.conversations).filter(Boolean);
    const { data: broadcast } = await supabase.from("conversations").select("id, title, kind, created_at, updated_at, last_message, conversation_participants(shop_id, shops:shop_id(id, name, slug, logo_emoji))").eq("kind", "broadcast");
    (broadcast || []).forEach((b) => { if (!list.some((c) => c.id === b.id)) list.push(b); });
    return sortConversations(list);
  }
  return sortConversations(localConversations().filter((c) => c.participants.includes(shopId)));
}

function sortConversations(list) {
  return [...list].sort((a, b) => (b.kind === "broadcast") - (a.kind === "broadcast") || new Date(b.updated_at) - new Date(a.updated_at));
}

export async function getOrCreateConversation(shopAId, shopBId, title = "") {
  if (isSupabaseConfigured) {
    const { data: existing } = await supabase.rpc("find_direct_conversation", { shop_a: shopAId, shop_b: shopBId });
    if (existing?.length) return existing[0];
    const { data: conv } = await supabase.from("conversations").insert({ title, created_by: shopAId, kind: "direct" }).select().single();
    if (conv) await supabase.from("conversation_participants").insert([{ conversation_id: conv.id, shop_id: shopAId }, { conversation_id: conv.id, shop_id: shopBId }]);
    return conv;
  }
  const list = localConversations();
  let conv = list.find((c) => c.kind !== "broadcast" && c.participants.length === 2 && c.participants.includes(shopAId) && c.participants.includes(shopBId));
  if (!conv) {
    const now = new Date().toISOString();
    conv = { id: newId("conv"), title, kind: "direct", participants: [shopAId, shopBId], created_at: now, updated_at: now };
    save(CONV_KEY, [...list, conv]);
  }
  return conv;
}

/** Group conversation about a topic (e.g. a memo query) with several shops. */
export async function createGroupConversation(creatorShopId, shopIds, title) {
  const participants = Array.from(new Set([creatorShopId, ...shopIds]));
  if (isSupabaseConfigured) {
    const { data: conv } = await supabase.from("conversations").insert({ title, created_by: creatorShopId, kind: "group" }).select().single();
    if (conv) await supabase.from("conversation_participants").insert(participants.map((shop_id) => ({ conversation_id: conv.id, shop_id })));
    return conv;
  }
  const now = new Date().toISOString();
  const conv = { id: newId("conv"), title, kind: "group", participants, created_at: now, updated_at: now };
  save(CONV_KEY, [...localConversations(), conv]);
  return conv;
}

// ---------- Messages ----------
export async function fetchMessages(conversationId, limit = 200, offset = 0) {
  if (isSupabaseConfigured) {
    const { data } = await supabase
      .from("messages")
      .select("*, message_mentions(mentioned_shop_id, shops:mentioned_shop_id(name, slug))")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .range(offset, offset + limit - 1);
    return data || [];
  }
  return load(MSG_KEY, []).filter((m) => m.conversation_id === conversationId).slice(offset, offset + limit);
}

export async function sendMessage(conversationId, senderShopId, content, mentionedShopIds = [], attachments = [], extra = {}) {
  const now = new Date().toISOString();
  const mentionsAll = mentionedShopIds.includes("__all__");
  const realMentions = mentionedShopIds.filter((id) => id !== "__all__");
  const preview = content || (attachments.length ? `📎 ${attachments[0].name}${attachments.length > 1 ? ` +${attachments.length - 1}` : ""}` : "");

  if (isSupabaseConfigured) {
    const { data: msg, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_shop_id: senderShopId, content, attachments, mentions_all: mentionsAll, ref_memo_id: extra.memoId || null })
      .select().single();
    if (error) throw error;
    if (realMentions.length) await supabase.from("message_mentions").insert(realMentions.map((sid) => ({ message_id: msg.id, mentioned_shop_id: sid })));
    await supabase.from("conversations").update({ updated_at: now, last_message: preview.slice(0, 120) }).eq("id", conversationId);
    return msg;
  }

  const msg = {
    id: newId("msg"), conversation_id: conversationId, sender_shop_id: senderShopId, content, attachments,
    mentions_all: mentionsAll, ref_memo_id: extra.memoId || null, created_at: now,
    message_mentions: realMentions.map((sid) => ({ mentioned_shop_id: sid })),
  };
  save(MSG_KEY, [...load(MSG_KEY, []), msg]);
  save(CONV_KEY, localConversations().map((c) => (c.id === conversationId ? { ...c, updated_at: now, last_message: preview.slice(0, 120) } : c)));
  return msg;
}

// ---------- Unread ----------
export async function getUnreadCount(conversationId, shopId) {
  const key = `${conversationId}-${shopId}`;
  if (isSupabaseConfigured) {
    const { data: rr } = await supabase.from("read_receipts").select("last_read_at").eq("conversation_id", conversationId).eq("shop_id", shopId).maybeSingle();
    const { count } = await supabase.from("messages").select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId).neq("sender_shop_id", shopId).gt("created_at", rr?.last_read_at || "1970-01-01T00:00:00Z");
    return count || 0;
  }
  const lastRead = load(READ_KEY, {})[key] || "1970-01-01T00:00:00Z";
  return load(MSG_KEY, []).filter((m) => m.conversation_id === conversationId && m.sender_shop_id !== shopId && m.created_at > lastRead).length;
}

export async function markConversationRead(conversationId, shopId) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured) {
    await supabase.from("read_receipts").upsert({ conversation_id: conversationId, shop_id: shopId, last_read_at: now }, { onConflict: "conversation_id,shop_id" });
    return;
  }
  save(READ_KEY, { ...load(READ_KEY, {}), [`${conversationId}-${shopId}`]: now });
}

// ---------- Realtime ----------
export function subscribeToMessages(conversationId, callback) {
  if (!isSupabaseConfigured) {
    // Local mode: other tabs/roles write to localStorage, so re-read on every store change.
    let known = new Set(load(MSG_KEY, []).filter((m) => m.conversation_id === conversationId).map((m) => m.id));
    const check = () => load(MSG_KEY, []).filter((m) => m.conversation_id === conversationId && !known.has(m.id)).forEach((m) => { known.add(m.id); callback(m); });
    window.addEventListener("storage", check);
    return () => window.removeEventListener("storage", check);
  }
  const channel = supabase.channel(`messages:${conversationId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (p) => callback(p.new))
    .subscribe();
  return () => supabase.removeChannel(channel);
}

export async function fetchConversationWithParticipants(conversationId) {
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("conversations").select("*, conversation_participants(shop_id, shops:shop_id(id, name, slug, logo_emoji))").eq("id", conversationId).single();
    return data;
  }
  return localConversations().find((c) => c.id === conversationId) || null;
}
