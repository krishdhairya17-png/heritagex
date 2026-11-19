/**
 * CoordinationView — the "conversation folder" for a shop.
 * Pinned "All shops" channel (@all), direct shop conversations, group threads,
 * file attachments (PDF / photos) and deep-links from notifications (?conv=…&msg=…).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Plus } from "lucide-react";
import ConversationList from "@/components/messaging/ConversationList";
import ChatWindow from "@/components/messaging/ChatWindow";
import MessageComposer from "@/components/messaging/MessageComposer";
import { fetchShops, LOCAL_SHOPS } from "@/services/shopService";
import { BROADCAST_ID, fetchConversations, getOrCreateConversation } from "@/services/messageService";
import { useMessages } from "@/hooks/useMessages";
import { subscribeStore } from "@/lib/localDb";

function withParticipants(conversation, shops) {
  if (conversation.conversation_participants) return conversation;
  const ids = conversation.participants || [];
  return { ...conversation, conversation_participants: ids.map((shop_id) => ({ shop_id, shops: shops.find((s) => s.id === shop_id || s.slug === shop_id) })) };
}

function Panel({ conversation, currentShop, shops, onBack }) {
  const participants = conversation?.conversation_participants?.map((p) => p.shop_id) || [];
  const { messages, loading, error, sending, sendMessage } = useMessages({ conversationId: conversation?.id, currentShopId: currentShop.id, currentShopName: currentShop.name, participants });
  const isBroadcast = conversation?.kind === "broadcast";
  const target = conversation?.conversation_participants?.find((p) => p.shop_id !== currentShop.id)?.shops;
  if (!conversation) return <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-[#6C757D]"><MessageSquare className="h-10 w-10 text-[#ADB5BD]" /><p className="text-sm">Pick a conversation, or start one with any shop.</p></div>;
  const title = isBroadcast ? "All shops" : conversation.kind === "group" ? conversation.title : target?.name || conversation.title || "Conversation";
  const subtitle = isBroadcast ? `Everyone sees this · ${LOCAL_SHOPS.length} shops` : conversation.kind === "group" ? `${participants.length} shops in this thread` : "Shop conversation";
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-[#E9ECEF] bg-white px-4 py-3">
        <button onClick={onBack} className="rounded-lg p-1.5 text-[#0F2747] hover:bg-[#F8F9FA] md:hidden" aria-label="Back to conversations"><ArrowLeft className="h-4 w-4" /></button>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8F9FA] text-lg">{isBroadcast ? "📢" : conversation.kind === "group" ? "👥" : target?.logo_emoji || "💬"}</div>
        <div className="min-w-0"><p className="truncate text-sm font-bold text-[#0F2747]">{title}</p><p className="text-[11px] text-[#6C757D]">{subtitle}</p></div>
      </div>
      <ChatWindow messages={messages} loading={loading} error={error} currentShopId={currentShop.id} shopDirectory={shops} />
      <MessageComposer onSend={sendMessage} sending={sending} shops={shops.filter((s) => s.id !== currentShop.id)}
        placeholder={isBroadcast ? "Message every shop… @all sends a notification to all" : undefined} />
    </div>
  );
}

export default function CoordinationView({ shopSlug, heading = "Coordination" }) {
  const [params, setParams] = useSearchParams();
  const [shops, setShops] = useState(LOCAL_SHOPS);
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState("");
  const currentShop = useMemo(() => shops.find((s) => s.slug === shopSlug) || LOCAL_SHOPS.find((s) => s.slug === shopSlug) || LOCAL_SHOPS[0], [shops, shopSlug]);
  const requestedConv = params.get("conv");
  const requestedShop = params.get("shop");

  const reload = useCallback(async () => {
    try { const data = await fetchConversations(currentShop.id); setConversations(data.map((c) => withParticipants(c, shops))); setError(""); }
    catch (err) { setError(err.message || "Unable to load conversations."); }
    finally { setLoading(false); }
  }, [currentShop.id, shops]);

  useEffect(() => { fetchShops().then((s) => s?.length && setShops(s)).catch(() => {}); }, []);
  useEffect(() => { reload(); return subscribeStore("conversations", reload); }, [reload]);

  // Deep link from a notification → open that conversation (default to the All-shops channel).
  useEffect(() => {
    if (requestedConv && conversations.some((c) => c.id === requestedConv)) setSelectedId(requestedConv);
    else if (!selectedId && conversations.length && !requestedShop && window.innerWidth >= 768) setSelectedId(conversations[0].id);
  }, [requestedConv, conversations]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deep link ?shop=slug → open (or create) a direct conversation with that shop.
  useEffect(() => {
    if (!requestedShop || !shops.length) return;
    const target = shops.find((s) => s.slug === requestedShop);
    if (!target || target.id === currentShop.id) return;
    getOrCreateConversation(currentShop.id, target.id).then((conv) => {
      if (!conv) return; setSelectedId(conv.id); reload();
      const next = new URLSearchParams(params); next.delete("shop"); next.set("conv", conv.id); setParams(next, { replace: true });
    }).catch((err) => setError(err.message || "Unable to open that conversation."));
  }, [requestedShop, currentShop.id, shops]); // eslint-disable-line react-hooks/exhaustive-deps

  async function startWith(slug) {
    const target = shops.find((s) => s.slug === slug);
    if (!target) return;
    const conv = await getOrCreateConversation(currentShop.id, target.id);
    await reload(); setSelectedId(conv.id); setPicker(false);
  }

  const selected = conversations.find((c) => c.id === selectedId) || null;
  const others = shops.filter((s) => s.id !== currentShop.id);
  return (
    <section className="flex h-[calc(100vh-11rem)] min-h-[520px] flex-col" data-testid="coordination-view">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold text-[#0F2747]">{heading}</h2><p className="mt-1 text-sm text-[#6C757D]">Conversation folder for {currentShop.name}. Share PDFs and photos, use @ to tag a shop or @all to alert everyone.</p></div>
        <div className="relative">
          <button onClick={() => setPicker((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9ECEF] bg-white px-3 py-2 text-xs font-bold text-[#0F2747] hover:bg-[#F8F9FA]"><Plus className="h-3.5 w-3.5" /> New conversation</button>
          {picker && (
            <div className="absolute right-0 z-30 mt-1 max-h-72 w-72 overflow-y-auto rounded-xl border border-[#E9ECEF] bg-white py-1 shadow-xl">
              {others.map((s) => <button key={s.id} onClick={() => startWith(s.slug)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#F8F9FA]"><span>{s.logo_emoji}</span><span className="font-semibold text-[#0F2747]">{s.name}</span></button>)}
            </div>
          )}
        </div>
      </div>
      {error && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-[#E9ECEF] bg-white shadow-sm">
        <aside className={`w-full shrink-0 md:block md:max-w-[320px] ${selected ? "hidden" : "block"}`}>
          <ConversationList conversations={conversations} loading={loading} selectedId={selectedId} onSelect={(c) => setSelectedId(c.id)} currentShopId={currentShop.id} query={query} onQueryChange={setQuery} />
        </aside>
        <div className={`min-w-0 flex-1 border-l border-[#E9ECEF] md:flex ${selected ? "flex" : "hidden"}`}>
          <Panel key={selected?.id || "none"} conversation={selected} currentShop={currentShop} shops={shops} onBack={() => setSelectedId(null)} />
        </div>
      </div>
    </section>
  );
}
export { BROADCAST_ID };
