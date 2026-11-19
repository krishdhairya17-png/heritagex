/**
 * useNotifications — React hook for persistent dashboard notifications
 */
import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead as svcMarkRead,
  markAllNotificationsRead as svcMarkAllRead,
  subscribeToNotifications,
} from "@/services/notificationService";

export function useNotifications(shopId) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const unsubRef = useRef(null);

  const load = useCallback(async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const [data, count] = await Promise.all([
        fetchNotifications(shopId),
        fetchUnreadCount(shopId),
      ]);
      setNotifications(data);
      setUnreadCount(count);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    if (!shopId) return;
    load();
    unsubRef.current = subscribeToNotifications(shopId, (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev]);
      setUnreadCount((c) => c + 1);
    });
    return () => {
      if (unsubRef.current) unsubRef.current();
    };
  }, [shopId, load]);

  const markRead = useCallback(async (id) => {
    await svcMarkRead(id, shopId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  }, [shopId]);

  const markAllRead = useCallback(async () => {
    await svcMarkAllRead(shopId);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }, [shopId]);

  return { notifications, unreadCount, loading, markRead, markAllRead, reload: load };
}
