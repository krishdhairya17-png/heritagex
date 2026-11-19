/**
 * ConversationList — sidebar list of conversations for the messages page
 */
import { Search, MessageSquare, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { LOCAL_SHOPS } from "@/services/shopService";

function otherShop(conv, currentShopId) {
  if (conv?.kind === "broadcast") return { name: "All shops (@all)", logo_emoji: "📢" };
  if (conv?.kind === "group") return { name: conv.title || "Group", logo_emoji: "👥" };
  if (!conv?.conversation_participants) return null;
  const other = conv.conversation_participants?.find((p) => p.shop_id !== currentShopId);
  return other?.shops || LOCAL_SHOPS.find((s) => s.id === other?.shop_id);
}

function shopById(id) {
  return LOCAL_SHOPS.find((s) => s.id === id || s.slug === id);
}

export default function ConversationList({
  conversations,
  loading,
  selectedId,
  onSelect,
  currentShopId,
  query,
  onQueryChange,
}) {
  const filtered = query
    ? conversations.filter((c) => {
        const other = otherShop(c, currentShopId);
        return (other?.name || c.title || "").toLowerCase().includes(query.toLowerCase());
      })
    : conversations;

  return (
    <div className="flex flex-col h-full border-r border-[#E9ECEF] bg-white">
      {/* Search */}
      <div className="p-3 border-b border-[#E9ECEF]">
        <div className="relative">
          <Search className="w-4 h-4 text-[#ADB5BD] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="conversation-search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search conversations…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E9ECEF] rounded-lg bg-[#F8F9FA] outline-none focus:border-[#0F2747] text-[#0F2747]"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-[#0F2747]" />
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <MessageSquare className="w-8 h-8 text-[#ADB5BD] mb-3" />
            <p className="text-sm text-[#6C757D]">No conversations yet</p>
            <p className="text-[11px] text-[#ADB5BD] mt-1">Open a shop and click "Message" to start one</p>
          </div>
        )}
        {!loading && filtered.map((conv) => {
          const other = otherShop(conv, currentShopId) || shopById(conv.other_shop_id);
          const isActive = conv.id === selectedId;
          return (
            <button
              key={conv.id}
              onClick={() => onSelect(conv)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 border-b border-[#F8F9FA] hover:bg-[#F8F9FA] transition-colors text-left ${isActive ? "bg-[#EEF2FF] border-l-2 border-l-[#0F2747]" : ""}`}
              aria-pressed={isActive}
            >
              <div className="w-10 h-10 rounded-full bg-[#E9ECEF] flex items-center justify-center text-lg flex-shrink-0">
                {other?.logo_emoji || "💬"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[13px] font-semibold text-[#0F2747] truncate">
                    {other?.name || conv.title || "Conversation"}
                  </p>
                  {conv.updated_at && (
                    <span className="text-[10px] text-[#ADB5BD] flex-shrink-0">
                      {formatDistanceToNow(new Date(conv.updated_at), { addSuffix: false })}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#6C757D] truncate mt-0.5">
                  {conv.last_message || "Start a conversation"}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
