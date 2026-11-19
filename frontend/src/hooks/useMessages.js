/**
 * useMessages — React hook for conversation messages with realtime delivery
 */
import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchMessages,
  sendMessage as svcSendMessage,
  subscribeToMessages,
  markConversationRead,
  getUnreadCount,
} from "@/services/messageService";
import {
  notifyConversationParticipants,
} from "@/services/notificationService";

export function useMessages({ conversationId, currentShopId, currentShopName, participants = [] }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const unsubRef = useRef(null);

  const load = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMessages(conversationId);
      setMessages(data);
      await markConversationRead(conversationId, currentShopId);
      const u = await getUnreadCount(conversationId, currentShopId);
      setUnread(u);
    } catch (err) {
      setError(err.message || "Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [conversationId, currentShopId]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!conversationId) return;
    load();
    unsubRef.current = subscribeToMessages(conversationId, (newMsg) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      if (newMsg.sender_shop_id !== currentShopId) {
        setUnread((u) => u + 1);
      }
    });
    return () => {
      if (unsubRef.current) unsubRef.current();
    };
  }, [conversationId, currentShopId, load]);

  const sendMessage = useCallback(
    async (content, mentionedShopIds = [], attachments = [], extra = {}) => {
      if ((!content.trim() && !attachments.length) || !conversationId) return;
      setSending(true);
      setError(null);
      try {
        const msg = await svcSendMessage(conversationId, currentShopId, content, mentionedShopIds, attachments, extra);
        // Optimistic local update
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        await markConversationRead(conversationId, currentShopId);
        setUnread(0);
        // Notify participants (server-side in production; client-side for demo)
        const recipientIds = participants.filter((id) => id !== currentShopId);
        await notifyConversationParticipants({
          senderShopId: currentShopId,
          senderShopName: currentShopName,
          conversationId,
          messageId: msg.id,
          content,
          mentionedShopIds,
          participantShopIds: recipientIds,
          hasAttachments: attachments.length > 0,
        });
      } catch (err) {
        setError(err.message || "Failed to send message");
      } finally {
        setSending(false);
      }
    },
    [conversationId, currentShopId, currentShopName, participants]
  );

  return { messages, loading, error, sending, unread, sendMessage, reload: load };
}
