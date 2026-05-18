"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FaBars, FaSignOutAlt } from "react-icons/fa";
import { toast } from "sonner";
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/api/notifications";
import { getSupabaseClient } from "@/lib/supabase/client";

export function NotificationBell() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) {
        return;
      }

      setAccessToken(session?.access_token ?? null);
    };

    loadSession();

    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((_, session) => {
      if (mounted) {
        setAccessToken(session?.access_token ?? null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setUnreadCount(0);
      return;
    }

    let mounted = true;

    const loadCount = async () => {
      try {
        const result = await fetchUnreadNotificationCount(accessToken);
        if (mounted) {
          setUnreadCount(result.unreadCount);
        }
      } catch {
        // keep UI stable on intermittent failures
      }
    };

    loadCount();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadCount();
      }
    }, 30_000);

    return () => {
      mounted = false;
      window.clearInterval(poll);
    };
  }, [accessToken]);

  useEffect(() => {
    if (!isOpen || !accessToken) {
      return;
    }

    let mounted = true;

    const loadNotifications = async () => {
      setIsLoading(true);
      try {
        const result = await fetchNotifications(accessToken, { limit: 20 });
        if (mounted) {
          setNotifications(result.items);
          setError(null);
        }
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load notifications.");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    loadNotifications();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadNotifications();
      }
    }, 30_000);

    return () => {
      mounted = false;
      window.clearInterval(poll);
    };
  }, [isOpen, accessToken]);

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const hasUnread = unreadCount > 0;

  const sortedNotifications = useMemo(
    () => [...notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [notifications],
  );

  const handleOpenNotification = async (notification: AppNotification) => {
    if (!accessToken) {
      return;
    }

    try {
      if (!notification.readAt) {
        await markNotificationRead(accessToken, notification.id);
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id
              ? {
                  ...item,
                  readAt: new Date().toISOString(),
                }
              : item,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }

      router.push(notification.link || "/dashboard");
      setIsOpen(false);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Failed to open notification.");
      router.push("/dashboard");
      setIsOpen(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (!accessToken || unreadCount === 0) {
      return;
    }

    setIsMarkingAll(true);
    setError(null);

    try {
      await markAllNotificationsRead(accessToken);
      setNotifications((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Failed to mark all as read.");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    setIsLoggingOut(true);

    try {
      await supabase.auth.signOut({ scope: "local" });
    } finally {
      setIsOpen(false);
      router.replace("/");
      window.setTimeout(() => {
        window.location.replace("/");
      }, 120);
      router.refresh();
      setIsLoggingOut(false);
    }
  };

  if (!accessToken) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="relative w-10">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-card/90 text-foreground shadow-lg shadow-black/30 backdrop-blur-sm hover:bg-card"
        aria-label="Menu"
      >
        <FaBars className="text-sm" />
        {hasUnread ? (
          <span className="absolute -top-1 -right-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <section className="absolute top-[calc(100%+0.5rem)] right-0 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/15 bg-card/95 p-3 shadow-2xl shadow-black/40 backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-foreground">Menu</h2>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
            >
              <FaSignOutAlt className="text-[10px]" />
              {isLoggingOut ? "..." : "Logout"}
            </button>
          </div>

          <header className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-muted-foreground uppercase">Notifications</h3>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={isMarkingAll || unreadCount === 0}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isMarkingAll ? "Updating..." : "Mark all read"}
            </button>
          </header>

          {isLoading ? <p className="text-xs text-muted-foreground">Loading notifications...</p> : null}
          {error ? <p className="mb-2 text-xs text-red-300">{error}</p> : null}

          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {!isLoading && sortedNotifications.length === 0 ? (
              <p className="text-xs text-muted-foreground">No notifications yet.</p>
            ) : null}

            {sortedNotifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => handleOpenNotification(notification)}
                className={`w-full rounded-xl border px-3 py-2 text-left hover:bg-white/10 ${
                  notification.readAt
                    ? "border-white/10 bg-background/45"
                    : "border-blue-300/25 bg-blue-400/10"
                }`}
              >
                <p className="text-xs font-medium text-foreground">{notification.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{notification.body}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{new Date(notification.createdAt).toLocaleString()}</p>
              </button>
            ))}
          </div>
        </section>
      ) : null}
      </div>
    </div>
  );
}
