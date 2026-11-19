import { useEffect, useMemo, useState } from "react";
import { MessageSquare } from "lucide-react";
import ChatWindow from "@/components/messaging/ChatWindow";
import MessageComposer from "@/components/messaging/MessageComposer";
import { useMessages } from "@/hooks/useMessages";
import { getOrCreateConversation } from "@/services/messageService";
import { fetchShops, LOCAL_SHOPS } from "@/services/shopService";

export default function CarriageMessages() {
  const [shops, setShops] = useState(LOCAL_SHOPS);
  const [targetSlug, setTargetSlug] = useState("machine-shop");
  const [conversation, setConversation] = useState(null);
  const [error, setError] = useState("");
  const carriageShop = useMemo(() => shops.find((shop) => shop.slug === "carriage-wagon") || LOCAL_SHOPS.find((shop) => shop.slug === "carriage-wagon"), [shops]);
  const availableShops = useMemo(() => shops.filter((shop) => shop.id !== carriageShop?.id && shop.slug !== "carriage-wagon"), [shops, carriageShop]);
  const targetShop = availableShops.find((shop) => shop.slug === targetSlug) || availableShops[0];

  useEffect(() => {
    let active = true;
    fetchShops().then((data) => { if (active) setShops(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!carriageShop?.id || !targetShop?.id) return;
    let active = true;
    setConversation(null);
    getOrCreateConversation(carriageShop.id, targetShop.id)
      .then((item) => {
        if (!active || !item) return;
        setConversation({
          ...item,
          conversation_participants: [
            { shop_id: carriageShop.id, shops: carriageShop },
            { shop_id: targetShop.id, shops: targetShop },
          ],
        });
      })
      .catch((err) => { if (active) setError(err.message || "Unable to open this shop conversation."); });
    return () => { active = false; };
  }, [carriageShop?.id, targetShop?.id]);

  const participants = conversation?.conversation_participants?.map((participant) => participant.shop_id) || [];
  const { messages, loading, error: messagesError, sending, sendMessage } = useMessages({
    conversationId: conversation?.id,
    currentShopId: carriageShop?.id,
    currentShopName: carriageShop?.name,
    participants,
  });

  return (
    <div className="overflow-hidden rounded-xl border border-[#dfe6ee] bg-white" data-testid="carriage-messages">
      <div className="flex flex-col gap-3 border-b border-[#dfe6ee] bg-[#f8fafb] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2747] text-white"><MessageSquare className="h-4 w-4" /></div><div><h3 className="text-sm font-bold text-[#203246]">Shop coordination</h3><p className="text-[11px] text-[#66788a]">Discuss coach work, materials, and handovers with another shop.</p></div></div>
        <label className="text-[11px] font-semibold text-[#66788a]">Conversation with
          <select value={targetShop?.slug || ""} onChange={(event) => { setError(""); setTargetSlug(event.target.value); }} className="ml-2 rounded-lg border border-[#dfe6ee] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#203246] outline-none focus:border-[#168c8c]">
            {availableShops.map((shop) => <option key={shop.id || shop.slug} value={shop.slug}>{shop.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>}
      <div className="flex h-[510px] min-h-[420px] flex-col">
        {conversation ? <><ChatWindow messages={messages} loading={loading} error={messagesError} currentShopId={carriageShop.id} shopDirectory={shops} /><MessageComposer onSend={sendMessage} sending={sending} shops={availableShops} /></> : <div className="flex flex-1 items-center justify-center text-sm text-[#66788a]">Opening conversation…</div>}
      </div>
    </div>
  );
}
