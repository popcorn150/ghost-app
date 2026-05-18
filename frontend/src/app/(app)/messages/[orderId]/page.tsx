"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FaCheckCircle, FaPaperPlane } from "react-icons/fa";
import {
  closeCredentialRequest,
  fetchMyCredentialRequests,
  fetchOrderMessages,
  sendOrderMessage,
  type CredentialRequestSummary,
  type OrderMessage,
} from "@/lib/api/messaging";
import { requestEscrowAdminIntervention } from "@/lib/api/orders";
import { fetchMyProfile } from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function OrderMessagesPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;
  const router = useRouter();

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [requests, setRequests] = useState<CredentialRequestSummary[]>([]);
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isRequestingAdmin, setIsRequestingAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadThread = useCallback(
    async (token: string) => {
      const [nextRequests, nextMessages] = await Promise.all([
        fetchMyCredentialRequests(token),
        fetchOrderMessages(token, orderId),
      ]);

      setRequests(nextRequests);
      setMessages(nextMessages);
    },
    [orderId],
  );

  useEffect(() => {
    let mounted = true;

    const boot = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          throw new Error("Session expired. Please sign in again.");
        }

        const profile = await fetchMyProfile(session.access_token);
        if (!mounted) {
          return;
        }

        setAccessToken(session.access_token);
        setMyProfileId(profile.id);
        await loadThread(session.access_token);
        setError(null);
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load conversation.");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    boot();

    return () => {
      mounted = false;
    };
  }, [loadThread]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const poll = window.setInterval(() => {
      loadThread(accessToken).catch(() => {
        // keep previous view; hard errors are shown on manual actions
      });
    }, 8000);

    return () => window.clearInterval(poll);
  }, [accessToken, loadThread]);

  const threadRequest = useMemo(
    () => requests.find((item) => item.orderId === orderId) ?? null,
    [requests, orderId],
  );

  const amBuyer = threadRequest ? threadRequest.buyerId === myProfileId : false;
  const canCloseRequest = Boolean(threadRequest && amBuyer && threadRequest.status === "PENDING");
  const canRequestAdmin = Boolean(
    threadRequest &&
      amBuyer &&
      threadRequest.status === "PENDING" &&
      threadRequest.order.status !== "DISPUTED",
  );

  useEffect(() => {
    if (threadRequest?.status === "RESOLVED" || threadRequest?.order.status === "COMPLETED") {
      router.replace("/dashboard");
    }
  }, [router, threadRequest?.order.status, threadRequest?.status]);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();

    const content = draft.trim();
    if (!content || !accessToken) {
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      await sendOrderMessage(accessToken, orderId, content);
      setDraft("");
      await loadThread(accessToken);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseRequest = async () => {
    if (!accessToken || !threadRequest) {
      return;
    }

    setIsClosing(true);
    setError(null);

    try {
      await closeCredentialRequest(accessToken, threadRequest.id);
      router.replace("/dashboard");
    } catch (respondError) {
      setError(respondError instanceof Error ? respondError.message : "Failed to close request.");
    } finally {
      setIsClosing(false);
    }
  };

  const handleRequestAdmin = async () => {
    if (!accessToken || !threadRequest) {
      return;
    }

    setIsRequestingAdmin(true);
    setError(null);

    try {
      await requestEscrowAdminIntervention(accessToken, orderId);
      router.replace("/dashboard");
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Failed to request admin intervention.",
      );
    } finally {
      setIsRequestingAdmin(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl px-3 py-12 sm:px-10">
      <section className="w-full space-y-5 py-1 sm:py-2">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Escrow Chat</p>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              {threadRequest?.order.account.title || "Order conversation"}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">Order: {orderId}</p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/requests"
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
            >
              All requests
            </Link>
            {canCloseRequest ? (
              <button
                type="button"
                onClick={handleCloseRequest}
                disabled={isClosing}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <FaCheckCircle />
                {isClosing ? "Closing..." : "Close request"}
              </button>
            ) : null}
            {canRequestAdmin ? (
              <button
                type="button"
                onClick={handleRequestAdmin}
                disabled={isRequestingAdmin}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isRequestingAdmin ? "Requesting..." : "Request Admin"}
              </button>
            ) : null}
          </div>
        </header>

        {threadRequest ? (
          <div className="rounded-xl border border-white/10 bg-background/55 p-3 text-xs text-muted-foreground">
            Request status: <span className="text-foreground">{threadRequest.status}</span>
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-2">
            <div className="ghost-skeleton h-14" />
            <div className="ghost-skeleton h-14" />
            <div className="ghost-skeleton h-14" />
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        <div className="max-h-[50vh] space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-background/55 p-3">
          {!isLoading && messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : null}

          {messages.map((message) => {
            const isMine = message.senderId === myProfileId;

            return (
              <article
                key={message.id}
                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                  isMine
                    ? "ml-auto border border-blue-300/20 bg-blue-400/15 text-blue-100"
                    : "border border-white/10 bg-card text-foreground"
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{new Date(message.createdAt).toLocaleString()}</p>
              </article>
            );
          })}
        </div>

        <form onSubmit={handleSend} className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Type your message..."
            rows={3}
            maxLength={2000}
            className="min-h-[78px] flex-1 resize-y rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
          />
          <button
            type="submit"
            disabled={isSending || draft.trim().length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <FaPaperPlane />
            {isSending ? "Sending..." : "Send"}
          </button>
        </form>
      </section>
    </main>
  );
}
