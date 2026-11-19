/**
 * ChatWindow — displays messages for a conversation
 */
import { useEffect, useRef } from "react";
import { Loader2, AlertCircle, MessageSquare } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { Link } from "react-router-dom";
import { LOCAL_SHOPS } from "@/services/shopService";
import { modulePath } from "@/lib/identity";
import AttachmentView from "./AttachmentView";

function shopName(id, shopDirectory = LOCAL_SHOPS) {
  const s = shopDirectory.find((x) => x.id === id || x.slug === id) || LOCAL_SHOPS.find((x) => x.id === id || x.slug === id);
  return s ? s.name : id;
}

function shopEmoji(id, shopDirectory = LOCAL_SHOPS) {
  const s = shopDirectory.find((x) => x.id === id || x.slug === id) || LOCAL_SHOPS.find((x) => x.id === id || x.slug === id);
  return s?.logo_emoji || "🔧";
}

function renderContent(content, mentions = []) {
  // Replace @slug references with styled spans
  const parts = (content || "").split(/(@[\w-]+)/g);
  return parts.map((part, i) => {
    if (part.toLowerCase() === "@all") {
      return <span key={i} className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1 text-[12px] font-bold text-red-700">📢 @all</span>;
    }
    if (part.startsWith("@")) {
      const slug = part.slice(1);
      const mentioned = LOCAL_SHOPS.find((s) => s.slug === slug);
      if (mentioned) {
        return (
          <span key={i} className="inline-flex items-center gap-0.5 bg-[#C89B3C]/20 text-[#C89B3C] font-semibold rounded px-1 text-[12px]">
            {mentioned.logo_emoji} {part}
          </span>
        );
      }
    }
    return <span key={i}>{part}</span>;
  });
}

export default function ChatWindow({ messages, loading, error, currentShopId, targetShopId, shopDirectory = LOCAL_SHOPS }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F2747]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center gap-2 text-[#DC3545] p-6 text-sm">
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-[#ADB5BD] gap-3">
        <MessageSquare className="w-10 h-10" />
        <p className="text-sm">No messages yet. Start the conversation!</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3" role="log" aria-label="Messages">
      {messages.map((msg, i) => {
        const isMe = msg.sender_shop_id === currentShopId;
        const prev = i > 0 ? messages[i - 1] : null;
        const sameAuthor = prev?.sender_shop_id === msg.sender_shop_id;
        const ts = msg.created_at ? new Date(msg.created_at) : null;

        return (
          <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
            <div className={`flex gap-2 max-w-[75%] ${isMe ? "flex-row-reverse" : "flex-row"}`}>
              {/* Avatar */}
              {!sameAuthor && (
                <div className="w-8 h-8 rounded-full flex-shrink-0 bg-[#E9ECEF] text-[#0F2747] flex items-center justify-center text-base font-bold select-none">
                  {shopEmoji(msg.sender_shop_id, shopDirectory)}
                </div>
              )}
              {sameAuthor && <div className="w-8 flex-shrink-0" />}

              <div>
                {/* Sender name */}
                {!sameAuthor && !isMe && (
                  <p className="text-[11px] font-semibold text-[#495057] mb-1 ml-1">
                    {shopName(msg.sender_shop_id, shopDirectory)}
                  </p>
                )}

                {/* Bubble */}
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                    isMe
                      ? "bg-[#0F2747] text-white rounded-tr-sm"
                      : "bg-white border border-[#E9ECEF] text-[#0F2747] rounded-tl-sm"
                  }`}
                >
                  {msg.ref_memo_id && <Link to={`${modulePath("memos")}?memo=${msg.ref_memo_id}`} className={`mb-1.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${isMe ? "bg-white/15 text-white" : "bg-[#C89B3C]/15 text-[#8a6a1f]"}`}>📄 About memo {msg.ref_memo_id.replace("memo-", "").toUpperCase().slice(0, 12)}</Link>}
                  {msg.content && <div className="whitespace-pre-wrap">{renderContent(msg.content, msg.message_mentions)}</div>}
                  {msg.attachments?.length > 0 && (
                    <div className={`space-y-2 ${msg.content ? "mt-2" : ""}`}>
                      {msg.attachments.map((att) => <AttachmentView key={att.id} att={att} onDark={isMe} />)}
                    </div>
                  )}
                </div>

                {/* Timestamp */}
                {ts && (
                  <p className={`text-[10px] text-[#ADB5BD] mt-1 ${isMe ? "text-right" : "text-left"} ml-1`}>
                    {format(ts, "HH:mm")} · {formatDistanceToNow(ts, { addSuffix: true })}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
