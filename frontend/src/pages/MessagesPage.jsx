import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Plus } from "lucide-react";
import ConversationList from "@/components/messaging/ConversationList";
import ChatWindow from "@/components/messaging/ChatWindow";
import MessageComposer from "@/components/messaging/MessageComposer";
import { fetchShops, LOCAL_SHOPS } from "@/services/shopService";
import { fetchConversations, getOrCreateConversation } from "@/services/messageService";
import { useMessages } from "@/hooks/useMessages";
import { getProfile } from "@/lib/rbac";

function withLocalParticipants(conversation) {
  if (conversation.conversation_participants) return conversation;
  return { ...conversation, conversation_participants: (conversation.participants || []).map((shopId) => ({ shop_id: shopId, shops: LOCAL_SHOPS.find((shop) => shop.id === shopId || shop.slug === shopId) })) };
}

function ConversationPanel({ conversation, currentShop, shops }) {
  const participants = conversation?.conversation_participants?.map((item) => item.shop_id) || [];
  const { messages, loading, error, sending, sendMessage } = useMessages({
    conversationId: conversation?.id,
    currentShopId: currentShop.id,
    currentShopName: currentShop.name,
    participants,
  });
  const target = conversation?.conversation_participants?.find((item) => item.shop_id !== currentShop.id)?.shops;
  if (!conversation) return <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-[#6C757D]"><MessageSquare className="h-10 w-10 text-[#ADB5BD]"/><p className="text-sm">Choose a shop to start a conversation.</p></div>;
  return <div className="flex min-h-0 flex-1 flex-col"><div className="flex items-center gap-3 border-b border-[#E9ECEF] bg-white px-5 py-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8F9FA] text-lg">{target?.logo_emoji || "💬"}</div><div><p className="text-sm font-bold text-[#0F2747]">{target?.name || conversation.title || "Conversation"}</p><p className="text-[11px] text-[#6C757D]">Shop conversation</p></div></div><ChatWindow messages={messages} loading={loading} error={error} currentShopId={currentShop.id} targetShopId={target?.id}/><MessageComposer onSend={sendMessage} sending={sending} shops={shops.filter((shop) => shop.id !== currentShop.id)} /></div>;
}

export default function MessagesPage() {
  const location = useLocation(); const { shopId } = useParams();
  const [shops, setShops] = useState([]); const [conversations, setConversations] = useState([]); const [selected, setSelected] = useState(null); const [loading, setLoading] = useState(true); const [query, setQuery] = useState(""); const [error, setError] = useState("");
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const requestedSlug = shopId || params.get("shop");
  const role = window.sessionStorage.getItem("heritagex-auth-role") || "MASTER";
  const homeShopSlug = getProfile(role).homeShopSlug || "machine-shop";
  const currentShop = shops.find((shop) => shop.slug === homeShopSlug) || LOCAL_SHOPS.find((shop) => shop.slug === homeShopSlug) || LOCAL_SHOPS[0];

  const loadConversations = useCallback(async (current) => {
    if (!current?.id) return;
    setLoading(true);
    try { const data = await fetchConversations(current.id); setConversations(data.map(withLocalParticipants)); }
    catch (err) { setError(err.message || "Unable to load conversations."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchShops().then(setShops).catch(() => setShops(LOCAL_SHOPS)); }, []);
  useEffect(() => { loadConversations(currentShop); }, [currentShop.id, loadConversations]);
  useEffect(() => {
    if (!requestedSlug || !currentShop?.id || !shops.length) return;
    const target = shops.find((shop) => shop.slug === requestedSlug);
    if (!target || target.id === currentShop.id) return;
    getOrCreateConversation(currentShop.id, target.id).then((conversation) => {
      if (!conversation) return;
      const prepared = withLocalParticipants(conversation);
      setConversations((previous) => previous.some((item) => item.id === prepared.id) ? previous : [prepared, ...previous]);
      setSelected(prepared);
    }).catch((err) => setError(err.message || "Unable to create the conversation."));
  }, [requestedSlug, currentShop.id, shops]);
  useEffect(() => { const requestedConversation = params.get("conv"); if (requestedConversation) setSelected((current) => current || conversations.find((item) => item.id === requestedConversation) || null); }, [params, conversations]);

  const select = (conversation) => setSelected(withLocalParticipants(conversation));
  return <section className="flex h-[calc(100vh-10rem)] min-h-[560px] flex-col" data-testid="messages-page"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-2xl font-bold text-[#0F2747]">Shop messages</h2><p className="mt-1 text-sm text-[#6C757D]">Coordinate work between workshop teams. Use @ to notify a shop directly.</p></div><Link to="/shops" className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9ECEF] bg-white px-3 py-2 text-xs font-bold text-[#0F2747] hover:bg-[#F8F9FA]"><Plus className="h-3.5 w-3.5"/> New conversation</Link></div>{error && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}<div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-[#E9ECEF] bg-white shadow-sm"><aside className="w-full max-w-[340px] shrink-0"><ConversationList conversations={conversations} loading={loading} selectedId={selected?.id} onSelect={select} currentShopId={currentShop.id} query={query} onQueryChange={setQuery}/></aside><div className="hidden min-w-0 flex-1 border-l border-[#E9ECEF] md:flex"><ConversationPanel conversation={selected} currentShop={currentShop} shops={shops.length ? shops : LOCAL_SHOPS}/></div></div></section>;
}
