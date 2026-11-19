import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, MessageSquare, AtSign, Activity, CheckCheck, X, FileText, CheckCircle2, CalendarDays, Package, Wrench } from "lucide-react";
import { modulePath } from "@/lib/identity";
import { useNotifications } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";
import { fetchShopBySlug } from "@/services/shopService";

const TYPE_ICON = {
  mention: AtSign,
  new_message: MessageSquare,
  conversation_activity: Activity,
  memo: FileText,
  memo_ack: CheckCircle2,
  calendar: CalendarDays,
  material: Package,
  defect_memo: Wrench,
  extension: CalendarDays,
  coach_received: Package,
};

const TYPE_COLOR = {
  mention: "text-amber-600 bg-amber-50",
  new_message: "text-blue-600 bg-blue-50",
  conversation_activity: "text-teal-600 bg-teal-50",
  memo: "text-rose-600 bg-rose-50",
  memo_ack: "text-emerald-600 bg-emerald-50",
  calendar: "text-indigo-600 bg-indigo-50",
  material: "text-orange-600 bg-orange-50",
  defect_memo: "text-rose-600 bg-rose-50",
  extension: "text-indigo-600 bg-indigo-50",
  coach_received: "text-teal-600 bg-teal-50",
};

export default function NotificationBell({ shopId }) {
  const [open, setOpen] = useState(false);
  const [recipientShopId, setRecipientShopId] = useState(shopId);
  const panelRef = useRef(null);
  const navigate = useNavigate();
  const { notifications, unreadCount, loading, markRead, markAllRead } = useNotifications(recipientShopId);

  // Layout identifies the current demo shop by its stable slug. Resolve it to the
  // database UUID when Supabase is enabled, while retaining the local fallback.
  useEffect(() => {
    let active = true;
    fetchShopBySlug(shopId).then((shop) => { if (active && shop?.id) setRecipientShopId(shop.id); });
    return () => { active = false; };
  }, [shopId]);

  // Close panel on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function handleNotifClick(notif) {
    markRead(notif.id);
    setOpen(false);
    // Backend rows keep ids inside `metadata`; local rows have them at the top level. Accept both.
    const meta = notif.metadata || {};
    const conversationId = notif.conversation_id || meta.conversationId;
    const messageId = notif.message_id || meta.messageId;
    const memoId = meta.memoId;
    const MEMO_TYPES = ["memo", "memo_ack", "defect_memo"];
    const MESSAGE_TYPES = ["mention", "new_message", "conversation_activity"];
    if (conversationId) navigate(`${modulePath("coordination")}?conv=${encodeURIComponent(conversationId)}${messageId ? `&msg=${encodeURIComponent(messageId)}` : ""}`);
    else if (memoId || MEMO_TYPES.includes(notif.type)) navigate(`${modulePath("memos")}${memoId ? `?memo=${encodeURIComponent(memoId)}` : ""}`);
    else if (MESSAGE_TYPES.includes(notif.type)) navigate(modulePath("coordination"));
    else if (notif.type === "calendar") navigate(modulePath("calendar"));
    else if (notif.type === "material") navigate(modulePath("materials"));
    else if (notif.type === "extension") navigate(modulePath("forms"));
    else if (notif.type === "coach_received") navigate("/signing"); // incoming register: fill and sign the s3011 sheet
  }

  const Icon = (type) => {
    const C = TYPE_ICON[type] || Bell;
    return C;
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        id="notifications-btn"
        data-testid="notifications-btn"
        aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg hover:bg-[#F8F9FA] text-[#0F2747] transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] rounded-full bg-[#DC3545] text-white text-[10px] font-bold flex items-center justify-center px-1 leading-none">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 max-h-[520px] flex flex-col bg-white border border-[#E9ECEF] rounded-xl shadow-2xl z-50">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E9ECEF]">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0F2747]" />
              <span className="font-bold text-[#0F2747] text-sm">Notifications</span>
              {unreadCount > 0 && (
                <span className="bg-[#DC3545] text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  title="Mark all as read"
                  className="p-1.5 rounded-lg hover:bg-[#F8F9FA] text-[#495057] hover:text-[#0F2747] transition-colors"
                  aria-label="Mark all notifications as read"
                >
                  <CheckCheck className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F8F9FA] text-[#495057]"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="overflow-y-auto flex-1">
            {loading && (
              <div className="p-6 text-center text-sm text-[#495057]">Loading…</div>
            )}
            {!loading && notifications.length === 0 && (
              <div className="p-10 text-center">
                <Bell className="w-8 h-8 text-[#ADB5BD] mx-auto mb-3" />
                <p className="text-sm text-[#495057]">No notifications yet</p>
              </div>
            )}
            {!loading && notifications.map((notif) => {
              const IconComp = Icon(notif.type);
              const colorClass = TYPE_COLOR[notif.type] || "text-slate-600 bg-slate-50";
              return (
                <button
                  key={notif.id}
                  onClick={() => handleNotifClick(notif)}
                  className={`w-full text-left flex gap-3 px-4 py-3 border-b border-[#F8F9FA] hover:bg-[#F8F9FA] transition-colors ${notif.is_read ? "opacity-60" : ""}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center ${colorClass}`}>
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-[13px] font-semibold text-[#0F2747] leading-tight ${!notif.is_read ? "" : "font-medium"}`}>
                        {notif.title}
                      </p>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-[#0F2747] flex-shrink-0 mt-1" />
                      )}
                    </div>
                    {notif.body && (
                      <p className="text-[11px] text-[#495057] mt-0.5 truncate">{notif.body}</p>
                    )}
                    <p className="text-[10px] text-[#ADB5BD] mt-1">
                      {notif.created_at
                        ? formatDistanceToNow(new Date(notif.created_at), { addSuffix: true })
                        : ""}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-[#E9ECEF] bg-[#F8F9FA] rounded-b-xl">
              <button
                onClick={() => { setOpen(false); navigate(modulePath("coordination")); }}
                className="text-[12px] font-semibold text-[#0F2747] hover:underline"
              >
                Open Coordination →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
