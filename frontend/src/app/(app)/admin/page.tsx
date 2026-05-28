"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaRedo } from "react-icons/fa";
import { toast } from "sonner";
import {
  createAdminTournament,
  deleteAdminTournament,
  fetchAdminTournaments,
  fetchAdminPlatformFeeLedger,
  fetchAdminUsers,
  updateAdminTournament,
  updateAdminWithdrawalStatus,
  fetchAdminAuditLogs,
  fetchAdminDisputes,
  fetchAdminWithdrawals,
  freezeDispute,
  resolveDispute,
  unfreezeDispute,
  type AdminAuditLogItem,
  type AdminDeletedUser,
  type AdminDispute,
  type AdminPlatformFeeEntry,
  type AdminTournament,
  type AdminUser,
  type AdminWithdrawal,
} from "@/lib/api/admin-disputes";
import { fetchMyProfile, type ProfileMe } from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.toLowerCase() ?? null;

function formatRelativeTime(input: string) {
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "-";

  const now = Date.now();
  const diffMs = date.getTime() - now;
  const diffSeconds = Math.round(diffMs / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

  if (absSeconds < 60) return rtf.format(diffSeconds, 'second');
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, 'hour');
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) return rtf.format(diffDays, 'day');
  const diffWeeks = Math.round(diffDays / 7);
  if (Math.abs(diffWeeks) < 5) return rtf.format(diffWeeks, 'week');
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) return rtf.format(diffMonths, 'month');
  const diffYears = Math.round(diffDays / 365);
  return rtf.format(diffYears, 'year');
}

function formatKoboAmount(amountKobo: number | null) {
  if (!Number.isFinite(amountKobo)) return "-";
  return `₦${((amountKobo ?? 0) / 100).toLocaleString()}`;
}

function withdrawalLogTitle(log: AdminAuditLogItem) {
  const details = (log.details ?? {}) as Record<string, unknown>;
  const status = typeof details.status === "string" ? details.status : null;

  switch (log.action) {
    case "WITHDRAWAL_REQUEST_CREATED":
      return "Withdrawal requested";
    case "WITHDRAWAL_EXECUTED":
      return "Payout execution started";
    case "WITHDRAWAL_EXECUTION_FAILED":
      return "Payout execution failed";
    case "WITHDRAWAL_SETTLED":
      return "Payout settled";
    case "WITHDRAWAL_FAILED":
      return "Payout failed";
    case "WITHDRAWAL_STATUS_UPDATED":
      return status ? `Status updated: ${status}` : "Status updated";
    default:
      return log.action;
  }
}

export default function AdminPage() {
  const [accessReady, setAccessReady] = useState(false);
  const [profile, setProfile] = useState<ProfileMe | null>(null);
  const [adminApiKey, setAdminApiKey] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [primaryView, setPrimaryView] = useState<"disputes" | "users" | "tournaments">("disputes");
  const [activeView, setActiveView] = useState<"active" | "closed">("active");
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [logs, setLogs] = useState<AdminAuditLogItem[]>([]);
  const [platformFeeEntries, setPlatformFeeEntries] = useState<AdminPlatformFeeEntry[]>([]);
  const [tournaments, setTournaments] = useState<AdminTournament[]>([]);
  const [platformFeeTotalKobo, setPlatformFeeTotalKobo] = useState(0);
  const [platformFeeCount, setPlatformFeeCount] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersTotal, setUsersTotal] = useState<number | null>(null);
  const [usersPage, setUsersPage] = useState(1);
  const [usersLimit] = useState(50);
  const [usersTotalPages, setUsersTotalPages] = useState<number | null>(null);
  const [deletedUsers, setDeletedUsers] = useState<AdminDeletedUser[]>([]);
  const [deletedTotal, setDeletedTotal] = useState<number | null>(null);
  const [deletedPage, setDeletedPage] = useState(1);
  const [deletedTotalPages, setDeletedTotalPages] = useState<number | null>(null);
  const [usersFilter, setUsersFilter] = useState<"all" | "deleted">("all");
  const [loadingDisputes, setLoadingDisputes] = useState(false);
  const [loadingWithdrawals, setLoadingWithdrawals] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [loadingPlatformFees, setLoadingPlatformFees] = useState(false);
  const [loadingTournaments, setLoadingTournaments] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingDeletedUsers, setLoadingDeletedUsers] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionBusyWithdrawalId, setActionBusyWithdrawalId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<Record<string, string>>({});
  const [withdrawalsView, setWithdrawalsView] = useState<"active" | "history">("active");
  const [withdrawalActivityFilter, setWithdrawalActivityFilter] = useState<"all" | "failed">("all");
  const [auditLogFilter, setAuditLogFilter] = useState<"all" | "payment_validation_failed">("all");
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusModalWithdrawalId, setStatusModalWithdrawalId] = useState<string | null>(null);
  const [statusModalTarget, setStatusModalTarget] = useState<"SUCCEEDED" | "FAILED">("SUCCEEDED");
  const [statusReceiptImageUrl, setStatusReceiptImageUrl] = useState("");
  const [statusReason, setStatusReason] = useState("");
  const [statusAdminNote, setStatusAdminNote] = useState("");
  const [newTournamentGameName, setNewTournamentGameName] = useState("");
  const [newTournamentSeasonName, setNewTournamentSeasonName] = useState("");
  const [newTournamentName, setNewTournamentName] = useState("");
  const [newTournamentImageUrl, setNewTournamentImageUrl] = useState("");
  const [newTournamentAccessType, setNewTournamentAccessType] = useState<"FREE" | "PAID">("PAID");
  const [newTournamentEntryNaira, setNewTournamentEntryNaira] = useState("");
  const [newTournamentPrizeText, setNewTournamentPrizeText] = useState("");
  const [newTournamentStartsAt, setNewTournamentStartsAt] = useState("");
  const [newTournamentStatus, setNewTournamentStatus] = useState<"UPCOMING" | "LIVE" | "ENDED">("UPCOMING");
  const [newTournamentRulesText, setNewTournamentRulesText] = useState("");
  const [creatingTournament, setCreatingTournament] = useState(false);
  const [editingTournamentId, setEditingTournamentId] = useState<string | null>(null);
  const [editTournamentGameName, setEditTournamentGameName] = useState("");
  const [editTournamentSeasonName, setEditTournamentSeasonName] = useState("");
  const [editTournamentName, setEditTournamentName] = useState("");
  const [editTournamentImageUrl, setEditTournamentImageUrl] = useState("");
  const [editTournamentAccessType, setEditTournamentAccessType] = useState<"FREE" | "PAID">("PAID");
  const [editTournamentEntryNaira, setEditTournamentEntryNaira] = useState("");
  const [editTournamentPrizeText, setEditTournamentPrizeText] = useState("");
  const [editTournamentStartsAt, setEditTournamentStartsAt] = useState("");
  const [editTournamentStatus, setEditTournamentStatus] = useState<"UPCOMING" | "LIVE" | "ENDED">("UPCOMING");
  const [editTournamentRulesText, setEditTournamentRulesText] = useState("");
  const [updatingTournament, setUpdatingTournament] = useState(false);
  const [deletingTournamentId, setDeletingTournamentId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const boot = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (mounted) {
            setError("Session expired. Sign in again.");
          }
          return;
        }

        const me = await fetchMyProfile(session.access_token);

        if (!mounted) {
          return;
        }

        if (ADMIN_EMAIL && me.email.toLowerCase() !== ADMIN_EMAIL) {
          setError("Unauthorized for admin panel.");
          setAccessReady(true);
          return;
        }

        setProfile(me);
        setAccessReady(true);
      } catch (bootError) {
        if (mounted) {
          setError(bootError instanceof Error ? bootError.message : "Failed to initialize admin panel.");
          setAccessReady(true);
        }
      }
    };

    boot();

    return () => {
      mounted = false;
    };
  }, []);

  const loadAdminData = async (key: string) => {
    setLoadingDisputes(true);
    setLoadingWithdrawals(true);
    setLoadingLogs(true);
    setLoadingPlatformFees(true);
    setLoadingTournaments(true);
    setError(null);

    try {
      const [nextDisputes, nextWithdrawals, nextLogs, platformLedger, nextTournaments] = await Promise.all([
        fetchAdminDisputes(key),
        fetchAdminWithdrawals(key, { limit: 40 }),
        fetchAdminAuditLogs(key, { page: 1, limit: 40 }),
        fetchAdminPlatformFeeLedger(key, 20),
        fetchAdminTournaments(key),
      ]);

      setDisputes(nextDisputes);
      setWithdrawals(nextWithdrawals);
      setLogs(nextLogs.items);
      setPlatformFeeEntries(platformLedger.entries);
      setPlatformFeeTotalKobo(platformLedger.totalFeesCapturedKobo);
      setPlatformFeeCount(platformLedger.totalFeeEntries);
      setTournaments(nextTournaments);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load admin data.");
    } finally {
      setLoadingDisputes(false);
      setLoadingWithdrawals(false);
      setLoadingLogs(false);
      setLoadingPlatformFees(false);
      setLoadingTournaments(false);
    }
  };

  const handleCreateTournament = async () => {
    const key = adminApiKey.trim();
    if (!key) {
      setError("Admin API key is required.");
      return;
    }

    const entryFeeNaira = Number(newTournamentEntryNaira);
    const rules = newTournamentRulesText
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

    if (
      !newTournamentGameName.trim() ||
      !newTournamentSeasonName.trim() ||
      !newTournamentName.trim() ||
      !newTournamentImageUrl.trim() ||
      !newTournamentPrizeText.trim() ||
      !newTournamentStartsAt ||
      rules.length === 0
    ) {
      setError("Please complete all tournament fields.");
      return;
    }

    if (newTournamentAccessType === "PAID" && (!Number.isFinite(entryFeeNaira) || entryFeeNaira <= 0)) {
      setError("Paid tournaments must have an entry fee greater than 0.");
      return;
    }

    try {
      setCreatingTournament(true);
      setError(null);
      await createAdminTournament(key, {
        gameName: newTournamentGameName.trim(),
        seasonName: newTournamentSeasonName.trim(),
        tournamentName: newTournamentName.trim(),
        imageUrl: newTournamentImageUrl.trim(),
        startsAt: new Date(newTournamentStartsAt).toISOString(),
        status: newTournamentStatus,
        entryFeeKobo: newTournamentAccessType === "FREE" ? 0 : Math.round(entryFeeNaira * 100),
        prizePoolText: newTournamentPrizeText.trim(),
        rules,
      });
      const nextTournaments = await fetchAdminTournaments(key);
      setTournaments(nextTournaments);
      setNewTournamentGameName("");
      setNewTournamentSeasonName("");
      setNewTournamentName("");
      setNewTournamentImageUrl("");
      setNewTournamentAccessType("PAID");
      setNewTournamentEntryNaira("");
      setNewTournamentPrizeText("");
      setNewTournamentStartsAt("");
      setNewTournamentStatus("UPCOMING");
      setNewTournamentRulesText("");
      toast.success("Tournament uploaded.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Failed to create tournament.");
    } finally {
      setCreatingTournament(false);
    }
  };

  const openEditTournament = (tournament: AdminTournament) => {
    setEditingTournamentId(tournament.id);
    setEditTournamentGameName(tournament.gameName);
    setEditTournamentSeasonName(tournament.seasonName);
    setEditTournamentName(tournament.tournamentName);
    setEditTournamentImageUrl(tournament.imageUrl);
    setEditTournamentAccessType(tournament.entryFeeKobo <= 0 ? "FREE" : "PAID");
    setEditTournamentEntryNaira(String(tournament.entryFeeKobo / 100));
    setEditTournamentPrizeText(tournament.prizePoolText);
    setEditTournamentStartsAt(new Date(tournament.startsAt).toISOString().slice(0, 16));
    setEditTournamentStatus(tournament.status);
    setEditTournamentRulesText(tournament.rules.join("\n"));
  };

  const closeEditTournament = () => {
    if (updatingTournament) return;
    setEditingTournamentId(null);
  };

  const handleUpdateTournament = async () => {
    if (!editingTournamentId) return;
    const key = adminApiKey.trim();
    if (!key) {
      setError("Admin API key is required.");
      return;
    }

    const entryFeeNaira = Number(editTournamentEntryNaira);
    const rules = editTournamentRulesText
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

    if (
      !editTournamentGameName.trim() ||
      !editTournamentSeasonName.trim() ||
      !editTournamentName.trim() ||
      !editTournamentImageUrl.trim() ||
      !editTournamentPrizeText.trim() ||
      !editTournamentStartsAt ||
      rules.length === 0
    ) {
      setError("Please complete all tournament fields.");
      return;
    }

    if (editTournamentAccessType === "PAID" && (!Number.isFinite(entryFeeNaira) || entryFeeNaira <= 0)) {
      setError("Paid tournaments must have an entry fee greater than 0.");
      return;
    }

    try {
      setUpdatingTournament(true);
      await updateAdminTournament(key, editingTournamentId, {
        gameName: editTournamentGameName.trim(),
        seasonName: editTournamentSeasonName.trim(),
        tournamentName: editTournamentName.trim(),
        imageUrl: editTournamentImageUrl.trim(),
        entryFeeKobo: editTournamentAccessType === "FREE" ? 0 : Math.round(entryFeeNaira * 100),
        prizePoolText: editTournamentPrizeText.trim(),
        startsAt: new Date(editTournamentStartsAt).toISOString(),
        status: editTournamentStatus,
        rules,
      });
      setTournaments(await fetchAdminTournaments(key));
      setEditingTournamentId(null);
      toast.success("Tournament updated.");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Failed to update tournament.");
    } finally {
      setUpdatingTournament(false);
    }
  };

  const handleDeleteTournament = async (tournamentId: string) => {
    const key = adminApiKey.trim();
    if (!key) {
      setError("Admin API key is required.");
      return;
    }

    try {
      setDeletingTournamentId(tournamentId);
      await deleteAdminTournament(key, tournamentId);
      setTournaments(await fetchAdminTournaments(key));
      toast.success("Tournament deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete tournament.");
    } finally {
      setDeletingTournamentId(null);
    }
  };

  const loadUsers = useCallback(async (key: string, page = usersPage) => {
    setLoadingUsers(true);
    setError(null);

    try {
      const result = await fetchAdminUsers(key, { page, limit: usersLimit });
      setUsers(result.users as AdminUser[]);
      setUsersTotal(result.total);
      setUsersTotalPages(result.pagination.totalPages);
      setUsersPage(result.pagination.page);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [usersLimit, usersPage]);

  const loadDeletedUsers = useCallback(async (key: string, page = deletedPage) => {
    setLoadingDeletedUsers(true);
    setError(null);

    try {
      const result = await fetchAdminUsers(key, { page, limit: usersLimit, status: "DELETED" });
      setDeletedUsers(result.users as AdminDeletedUser[]);
      setDeletedTotal(result.total);
      setDeletedTotalPages(result.pagination.totalPages);
      setDeletedPage(result.pagination.page);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load deleted users.");
    } finally {
      setLoadingDeletedUsers(false);
    }
  }, [deletedPage, usersLimit]);

  useEffect(() => {
    if (!isUnlocked || primaryView !== "users") {
      return;
    }

    const key = adminApiKey.trim();
    if (!key) {
      setError("Admin API key is required.");
      return;
    }

    if (usersFilter === "all") {
      if (usersTotal !== null || users.length > 0) {
        return;
      }

      loadUsers(key, usersPage);
      return;
    }

    if (deletedTotal !== null || deletedUsers.length > 0) {
      return;
    }

    loadDeletedUsers(key, deletedPage);
  }, [
    adminApiKey,
    deletedPage,
    deletedTotal,
    deletedUsers.length,
    isUnlocked,
    loadDeletedUsers,
    loadUsers,
    primaryView,
    users.length,
    usersFilter,
    usersPage,
    usersTotal,
  ]);

  const handleUnlock = async (event: FormEvent) => {
    event.preventDefault();
    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    setIsUnlocked(true);
    await loadAdminData(adminApiKey.trim());
  };

  const runAction = async (
    disputeId: string,
    fn: (key: string, id: string) => Promise<unknown>,
  ) => {
    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    setActionBusyId(disputeId);
    setError(null);

    try {
      await fn(adminApiKey.trim(), disputeId);
      await loadAdminData(adminApiKey.trim());
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Admin action failed.");
    } finally {
      setActionBusyId(null);
    }
  };

  const visibleDisputes = useMemo(() => {
    const activeStatuses = new Set(["OPEN", "SELLER_WARNED"]);
    const closedStatuses = new Set(["RESOLVED_BUYER_REFUND", "RESOLVED_SELLER_RELEASE", "CLOSED"]);

    return disputes.filter((dispute) =>
      activeView === "active" ? activeStatuses.has(dispute.status) : closedStatuses.has(dispute.status),
    );
  }, [activeView, disputes]);

  const actionableWithdrawals = useMemo(
    () => withdrawals.filter((item) => item.status === "PENDING" || item.status === "PROCESSING"),
    [withdrawals],
  );
  const historicalWithdrawals = useMemo(
    () => withdrawals.filter((item) => item.status === "SUCCEEDED" || item.status === "FAILED"),
    [withdrawals],
  );
  const withdrawalActivityLogs = useMemo(() => {
    const allWithdrawalLogs = logs.filter((log) => log.action.startsWith("WITHDRAWAL_"));

    if (withdrawalActivityFilter === "all") {
      return allWithdrawalLogs.slice(0, 12);
    }

    return allWithdrawalLogs
      .filter((log) => {
        if (log.action === "WITHDRAWAL_FAILED" || log.action === "WITHDRAWAL_EXECUTION_FAILED") {
          return true;
        }

        if (log.action !== "WITHDRAWAL_STATUS_UPDATED") {
          return false;
        }

        const details = (log.details ?? {}) as Record<string, unknown>;
        return details.status === "FAILED";
      })
      .slice(0, 12);
  }, [logs, withdrawalActivityFilter]);

  const filteredAuditLogs = useMemo(() => {
    if (auditLogFilter === "all") {
      return logs;
    }
    return logs.filter((log) => log.action === "PAYMENT_VALIDATION_FAILED");
  }, [auditLogFilter, logs]);

  const openStatusModal = (withdrawalId: string, status: "SUCCEEDED" | "FAILED") => {
    setStatusModalWithdrawalId(withdrawalId);
    setStatusModalTarget(status);
    setStatusReceiptImageUrl("");
    setStatusReason("");
    setStatusAdminNote("");
    setStatusModalOpen(true);
    setError(null);
  };

  const closeStatusModal = () => {
    if (actionBusyWithdrawalId) {
      return;
    }
    setStatusModalOpen(false);
    setStatusModalWithdrawalId(null);
  };

  const handleSubmitWithdrawalStatus = async () => {
    const withdrawalId = statusModalWithdrawalId;
    if (!withdrawalId) {
      return;
    }

    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    if (!statusReceiptImageUrl.trim()) {
      setError("Receipt image URL is required.");
      return;
    }

    if (statusModalTarget === "FAILED" && !statusReason.trim()) {
      setError("Failure reason is required.");
      return;
    }

    setActionBusyWithdrawalId(withdrawalId);
    setError(null);

    try {
      await updateAdminWithdrawalStatus(adminApiKey.trim(), withdrawalId, {
        status: statusModalTarget,
        receiptImageUrl: statusReceiptImageUrl.trim(),
        adminNote: statusAdminNote.trim() || undefined,
        failureReason: statusModalTarget === "FAILED" ? statusReason.trim() : undefined,
      });
      await loadAdminData(adminApiKey.trim());
      closeStatusModal();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Failed to update withdrawal.");
    } finally {
      setActionBusyWithdrawalId(null);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  const handleRefreshWithdrawals = async () => {
    if (!adminApiKey.trim()) {
      setError("Admin API key is required.");
      return;
    }

    setLoadingWithdrawals(true);
    setError(null);

    try {
      const nextWithdrawals = await fetchAdminWithdrawals(adminApiKey.trim(), { limit: 40 });
      setWithdrawals(nextWithdrawals);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to refresh withdrawals.");
    } finally {
      setLoadingWithdrawals(false);
    }
  };

  if (!accessReady) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-350 px-3 py-12 sm:px-10">
        <section className="w-full py-1 text-sm text-muted-foreground">
          Checking admin access...
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-350 px-3 py-12 sm:px-10">
      <section className="w-full space-y-6 py-1 sm:py-2">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Private Admin</p>
            <h1 className="text-2xl font-semibold text-foreground">Dispute Control Room</h1>
            {profile ? <p className="text-xs text-muted-foreground">Signed in as {profile.email}</p> : null}
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
          >
            Back to Dashboard
          </Link>
        </header>

        {!isUnlocked ? (
          <form onSubmit={handleUnlock} className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
            <p className="text-sm text-muted-foreground">
              Enter admin API key to unlock dispute actions. Key is not stored permanently.
            </p>
            <input
              type="password"
              value={adminApiKey}
              onChange={(event) => setAdminApiKey(event.target.value)}
              placeholder="Enter admin API key"
              className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
            />
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Unlock Admin Panel
            </button>
          </form>
        ) : null}

        {isUnlocked ? (
          <>
            <section className="rounded-2xl border border-white/10 bg-background/50 p-4">
              <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrimaryView("disputes")}
                    className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                      primaryView === "disputes"
                        ? "bg-primary font-medium text-primary-foreground"
                        : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                    }`}
                  >
                    Disputes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrimaryView("users");
                      setUsers([]);
                      setUsersTotal(null);
                      setUsersTotalPages(null);
                      setUsersPage(1);
                      setDeletedUsers([]);
                      setDeletedTotal(null);
                      setDeletedTotalPages(null);
                      setDeletedPage(1);
                      setUsersFilter("all");
                    }}
                    className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                      primaryView === "users"
                        ? "bg-primary font-medium text-primary-foreground"
                        : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                    }`}
                  >
                    Users{usersTotal !== null ? ` (${usersTotal})` : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrimaryView("tournaments")}
                    className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                      primaryView === "tournaments"
                        ? "bg-primary font-medium text-primary-foreground"
                        : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                    }`}
                  >
                    Tournaments{tournaments.length > 0 ? ` (${tournaments.length})` : ""}
                  </button>
                </div>
              </div>
            </section>

            {primaryView === "disputes" ? (
              <>
                <section className="rounded-2xl border border-white/10 bg-background/50 p-4">
                  <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveView("active")}
                        className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                          activeView === "active"
                            ? "bg-primary font-medium text-primary-foreground"
                            : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                        }`}
                      >
                        Active Disputes
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView("closed")}
                        className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                          activeView === "closed"
                            ? "bg-primary font-medium text-primary-foreground"
                            : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                        }`}
                      >
                        Closed Disputes
                      </button>
                    </div>
                  </div>
                </section>

                <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
                  <h2 className="text-sm font-medium text-foreground">
                    {activeView === "active" ? "Active Disputes" : "Closed Disputes"}
                  </h2>
                  {loadingDisputes ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-14" />
                      <div className="ghost-skeleton h-14" />
                    </div>
                  ) : null}
                  {!loadingDisputes && visibleDisputes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No disputes found.</p>
                  ) : null}

                  <div className="space-y-3">
                    {visibleDisputes.map((dispute) => (
                      <article key={dispute.id} className="rounded-xl border border-white/10 bg-card/70 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-foreground">{dispute.order.account.title}</p>
                            <p className="text-xs text-muted-foreground">
                              Dispute: {dispute.id} • Order: {dispute.orderId}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Status: {dispute.status} • Escrow: {dispute.escrow.status} • Order: {dispute.order.status}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Buyer: {dispute.order.buyerProfile.username || dispute.order.buyerProfile.email}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Seller: {dispute.order.sellerProfile.username || dispute.order.sellerProfile.email}
                            </p>
                          </div>
                        </div>

                        {activeView === "active" ? (
                          <>
                            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              <button
                                type="button"
                                onClick={() => runAction(dispute.id, freezeDispute)}
                                disabled={actionBusyId === dispute.id}
                                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
                              >
                                Freeze
                              </button>
                              <button
                                type="button"
                                onClick={() => runAction(dispute.id, unfreezeDispute)}
                                disabled={actionBusyId === dispute.id}
                                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
                              >
                                Unfreeze
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(dispute.id, (key, id) =>
                                    resolveDispute(key, id, "BUYER_REFUND", actionNote[dispute.id]),
                                  )
                                }
                                disabled={actionBusyId === dispute.id}
                                className="rounded-lg bg-red-500/85 px-2.5 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-60"
                              >
                                Refund Buyer
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(dispute.id, (key, id) =>
                                    resolveDispute(key, id, "SELLER_RELEASE", actionNote[dispute.id]),
                                  )
                                }
                                disabled={actionBusyId === dispute.id}
                                className="rounded-lg bg-emerald-500/85 px-2.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
                              >
                                Release Seller
                              </button>
                            </div>

                            <textarea
                              value={actionNote[dispute.id] ?? ""}
                              onChange={(event) =>
                                setActionNote((prev) => ({
                                  ...prev,
                                  [dispute.id]: event.target.value,
                                }))
                              }
                              placeholder="Optional admin note"
                              className="mt-2 w-full rounded-lg border border-white/15 bg-background/60 px-2.5 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                              rows={2}
                            />
                          </>
                        ) : null}
                      </article>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
                  <h2 className="text-sm font-medium text-foreground">Platform Fee Earnings</h2>
                  {loadingPlatformFees ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-12" />
                      <div className="ghost-skeleton h-12" />
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <article className="rounded-xl border border-white/10 bg-card/70 p-3">
                      <p className="text-xs text-muted-foreground">Total Fee Captured</p>
                      <p className="text-lg font-semibold text-foreground">
                        ₦{(platformFeeTotalKobo / 100).toLocaleString()}
                      </p>
                    </article>
                    <article className="rounded-xl border border-white/10 bg-card/70 p-3">
                      <p className="text-xs text-muted-foreground">Fee Entries</p>
                      <p className="text-lg font-semibold text-foreground">{platformFeeCount}</p>
                    </article>
                  </div>

                  {platformFeeEntries.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No platform fee entries yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {platformFeeEntries.map((entry) => (
                        <article key={entry.id} className="rounded-xl border border-white/10 bg-card/70 p-3">
                          <p className="text-sm font-medium text-foreground">
                            + ₦{(entry.amount / 100).toLocaleString()} platform fee
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(entry.createdAt).toLocaleString()} • Order: {entry.orderId || "-"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Seller:{" "}
                            {entry.order?.sellerProfile.username || entry.order?.sellerProfile.email || "Unknown"}
                            {" • "}Listing: {entry.order?.account.title || "Unknown"}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-medium text-foreground">Wallet Payouts</h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRefreshWithdrawals}
                        disabled={loadingWithdrawals}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-foreground hover:bg-white/10 disabled:opacity-60"
                        aria-label="Refresh wallet payouts"
                        title="Refresh wallet payouts"
                      >
                        <FaRedo className={`text-[11px] ${loadingWithdrawals ? "animate-spin" : ""}`} />
                      </button>
                      <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setWithdrawalsView("active")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            withdrawalsView === "active"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          Active
                        </button>
                        <button
                          type="button"
                          onClick={() => setWithdrawalsView("history")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            withdrawalsView === "history"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          History
                        </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  {loadingWithdrawals ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-16" />
                      <div className="ghost-skeleton h-16" />
                    </div>
                  ) : null}
                  {!loadingWithdrawals && withdrawalsView === "active" && actionableWithdrawals.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No pending payouts.</p>
                  ) : null}
                  {!loadingWithdrawals && withdrawalsView === "history" && historicalWithdrawals.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No completed payouts yet.</p>
                  ) : null}

                  <div className="space-y-3">
                    {(withdrawalsView === "active" ? actionableWithdrawals : historicalWithdrawals).map((withdrawal) => (
                      <article key={withdrawal.id} className="rounded-xl border border-white/10 bg-card/70 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {(withdrawal.profile.username || withdrawal.profile.email) + " • " + withdrawal.amount} kobo
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Email: {withdrawal.profile.email}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {withdrawal.bankNameSnapshot} • {withdrawal.accountNumberSnapshot} • {withdrawal.accountNameSnapshot}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Status: {withdrawal.status} • Ref: {withdrawal.reference}
                            </p>
                            {withdrawal.processedAt ? (
                              <p className="text-xs text-muted-foreground">
                                Processed: {new Date(withdrawal.processedAt).toLocaleString()}
                              </p>
                            ) : null}
                            {withdrawal.failureReason ? (
                              <p className="text-xs text-red-300">Reason: {withdrawal.failureReason}</p>
                            ) : null}
                          </div>
                          {withdrawalsView === "active" ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => copyText(withdrawal.profile.email, "Email")}
                                className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-foreground hover:bg-white/10"
                              >
                                Copy Email
                              </button>
                              <button
                                type="button"
                                onClick={() => copyText(withdrawal.accountNumberSnapshot, "Account number")}
                                className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-foreground hover:bg-white/10"
                              >
                                Copy Account
                              </button>
                              {withdrawal.status === "PENDING" || withdrawal.status === "PROCESSING" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openStatusModal(withdrawal.id, "SUCCEEDED")}
                                    disabled={actionBusyWithdrawalId === withdrawal.id}
                                    className="rounded-lg bg-emerald-500/85 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
                                  >
                                    Mark Succeeded
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStatusModal(withdrawal.id, "FAILED")}
                                    disabled={actionBusyWithdrawalId === withdrawal.id}
                                    className="rounded-lg bg-rose-500/85 px-3 py-2 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-60"
                                  >
                                    Mark Failed
                                  </button>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 rounded-2xl border border-white/10 bg-background/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-medium text-foreground">Withdrawal Activity</h2>
                    <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setWithdrawalActivityFilter("all")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            withdrawalActivityFilter === "all"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setWithdrawalActivityFilter("failed")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            withdrawalActivityFilter === "failed"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          Failed only
                        </button>
                      </div>
                    </div>
                  </div>
                  {loadingLogs ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-12" />
                      <div className="ghost-skeleton h-12" />
                    </div>
                  ) : null}
                  {!loadingLogs && withdrawalActivityLogs.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No withdrawal activity yet.</p>
                  ) : null}
                  {withdrawalActivityLogs.map((log) => {
                    const details = (log.details ?? {}) as Record<string, unknown>;
                    const username =
                      typeof details.username === "string" && details.username.trim().length > 0
                        ? details.username
                        : null;
                    const email =
                      typeof details.email === "string" && details.email.trim().length > 0
                        ? details.email
                        : null;
                    const reference =
                      typeof details.reference === "string" && details.reference.trim().length > 0
                        ? details.reference
                        : "-";
                    const amountKobo =
                      typeof details.amountKobo === "number"
                        ? details.amountKobo
                        : typeof details.amountKobo === "string"
                          ? Number(details.amountKobo)
                          : null;
                    const reason =
                      typeof details.reason === "string" && details.reason.trim().length > 0
                        ? details.reason
                        : null;

                    return (
                      <article key={log.id} className="rounded-lg border border-white/10 bg-card/70 p-2.5 text-xs">
                        <p className="text-foreground">{withdrawalLogTitle(log)}</p>
                        <p className="text-muted-foreground">
                          {(username || email || "Unknown user") + " • " + formatKoboAmount(amountKobo)}
                        </p>
                        <p className="text-muted-foreground">
                          Ref: {reference} • {new Date(log.createdAt).toLocaleString()}
                        </p>
                        {reason ? <p className="text-red-300">Reason: {reason}</p> : null}
                      </article>
                    );
                  })}
                </section>

                <section className="space-y-2 rounded-2xl border border-white/10 bg-background/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-medium text-foreground">Recent Audit Logs</h2>
                    <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAuditLogFilter("all")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            auditLogFilter === "all"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setAuditLogFilter("payment_validation_failed")}
                          className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                            auditLogFilter === "payment_validation_failed"
                              ? "bg-primary font-medium text-primary-foreground"
                              : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                          }`}
                        >
                          Payment Validation
                        </button>
                      </div>
                    </div>
                  </div>
                  {loadingLogs ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-12" />
                      <div className="ghost-skeleton h-12" />
                    </div>
                  ) : null}
                  {!loadingLogs && filteredAuditLogs.length === 0 ? <p className="text-xs text-muted-foreground">No logs found.</p> : null}
                  {filteredAuditLogs.map((log) => (
                    <article key={log.id} className="rounded-lg border border-white/10 bg-card/70 p-2.5 text-xs">
                      <p className="text-foreground">{log.action}</p>
                      <p className="text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()} • Dispute: {log.disputeId || "-"} • Order: {log.orderId || "-"}
                      </p>
                    </article>
                  ))}
                </section>
              </>
            ) : primaryView === "tournaments" ? (
              <section className="space-y-4 rounded-2xl border border-white/10 bg-background/50 p-4">
                <header>
                  <h2 className="text-sm font-medium text-foreground">Upload Tournament</h2>
                  <p className="text-xs text-muted-foreground">
                    Create tournament cards that show up in users dashboard.
                  </p>
                </header>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={newTournamentGameName}
                    onChange={(event) => setNewTournamentGameName(event.target.value)}
                    placeholder="Game name (e.g. Fortnite)"
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  />
                  <input
                    value={newTournamentSeasonName}
                    onChange={(event) => setNewTournamentSeasonName(event.target.value)}
                    placeholder="Season name (e.g. Season 1)"
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  />
                  <input
                    value={newTournamentName}
                    onChange={(event) => setNewTournamentName(event.target.value)}
                    placeholder="Tournament title"
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50 sm:col-span-2"
                  />
                  <input
                    value={newTournamentImageUrl}
                    onChange={(event) => setNewTournamentImageUrl(event.target.value)}
                    placeholder="Tournament image URL"
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50 sm:col-span-2"
                  />
                  <select
                    value={newTournamentAccessType}
                    onChange={(event) => setNewTournamentAccessType(event.target.value as "FREE" | "PAID")}
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  >
                    <option value="PAID">PAID</option>
                    <option value="FREE">FREE</option>
                  </select>
                  <input
                    value={newTournamentEntryNaira}
                    onChange={(event) => setNewTournamentEntryNaira(event.target.value)}
                    placeholder={newTournamentAccessType === "FREE" ? "Entry fee disabled for FREE" : "Entry fee in naira"}
                    disabled={newTournamentAccessType === "FREE"}
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  />
                  <input
                    value={newTournamentPrizeText}
                    onChange={(event) => setNewTournamentPrizeText(event.target.value)}
                    placeholder="Prize pool text (e.g. ₦500,000 + goodies)"
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  />
                  <input
                    type="datetime-local"
                    value={newTournamentStartsAt}
                    onChange={(event) => setNewTournamentStartsAt(event.target.value)}
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  />
                  <select
                    value={newTournamentStatus}
                    onChange={(event) => setNewTournamentStatus(event.target.value as "UPCOMING" | "LIVE" | "ENDED")}
                    className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                  >
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="LIVE">LIVE</option>
                    <option value="ENDED">ENDED</option>
                  </select>
                </div>

                <textarea
                  value={newTournamentRulesText}
                  onChange={(event) => setNewTournamentRulesText(event.target.value)}
                  placeholder={"Rules (one line per rule)\nSolo only\nNo cheating"}
                  rows={5}
                  className="w-full rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                />

                  <button
                    type="button"
                    onClick={handleCreateTournament}
                  disabled={creatingTournament}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:opacity-60"
                >
                  {creatingTournament ? "Uploading..." : "Upload Tournament"}
                </button>

                <section className="space-y-3 rounded-xl border border-white/10 bg-card/70 p-3">
                  <h3 className="text-xs font-medium text-foreground">Tournaments & Registrants</h3>
                  {loadingTournaments ? (
                    <div className="space-y-2">
                      <div className="ghost-skeleton h-12" />
                      <div className="ghost-skeleton h-12" />
                    </div>
                  ) : null}
                  {!loadingTournaments && tournaments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No tournaments uploaded yet.</p>
                  ) : null}

                  {tournaments.map((tournament) => (
                    <article key={tournament.id} className="space-y-2 rounded-lg border border-white/10 bg-background/45 p-3">
                      <p className="text-sm font-medium text-foreground">
                        {tournament.gameName} • {tournament.tournamentName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {tournament.seasonName} • {tournament.status} • {new Date(tournament.startsAt).toLocaleString()}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Access: {tournament.entryFeeKobo <= 0 ? "FREE" : "PAID"} • Entry: {tournament.entryFeeKobo <= 0 ? "FREE" : `₦${(tournament.entryFeeKobo / 100).toLocaleString()}`} • Prize: {tournament.prizePoolText}
                      </p>

                      <div className="space-y-1">
                        <p className="text-[11px] text-foreground">Registrants ({tournament.registrations.length})</p>
                        {tournament.registrations.length === 0 ? (
                          <p className="text-[11px] text-muted-foreground">No registrations yet.</p>
                        ) : (
                          <div className="space-y-1">
                            {tournament.registrations.map((registration) => (
                              <p key={registration.id} className="text-[11px] text-muted-foreground">
                                {registration.profile.username || "No username"} • {registration.profile.email}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditTournament(tournament)}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTournament(tournament.id)}
                          disabled={deletingTournamentId === tournament.id}
                          className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-100 hover:bg-rose-500/20 disabled:opacity-60"
                        >
                          {deletingTournamentId === tournament.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              </section>
            ) : (
              <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-medium text-foreground">
                    Users {usersFilter === "all" ? usersTotal !== null ? `(${usersTotal})` : "" : deletedTotal !== null ? `(${deletedTotal})` : ""}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {usersFilter === "all" && usersTotalPages ? (
                      <span className="text-[11px] text-muted-foreground">
                        Page {usersPage} of {usersTotalPages}
                      </span>
                    ) : null}
                    {usersFilter === "deleted" && deletedTotalPages ? (
                      <span className="text-[11px] text-muted-foreground">
                        Page {deletedPage} of {deletedTotalPages}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        const key = adminApiKey.trim();
                        if (!key) {
                          setError("Admin API key is required.");
                          return;
                        }
                        if (usersFilter === "all") {
                          loadUsers(key, usersPage);
                        } else {
                          loadDeletedUsers(key, deletedPage);
                        }
                      }}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex w-max snap-x snap-mandatory items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUsersFilter("all");
                        setUsers([]);
                        setUsersTotal(null);
                        setUsersTotalPages(null);
                        setUsersPage(1);
                      }}
                      className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                        usersFilter === "all"
                          ? "bg-primary font-medium text-primary-foreground"
                          : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                      }`}
                    >
                      All Users
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUsersFilter("deleted");
                        setDeletedUsers([]);
                        setDeletedTotal(null);
                        setDeletedTotalPages(null);
                        setDeletedPage(1);
                      }}
                      className={`shrink-0 snap-start rounded-lg px-3 py-1.5 text-xs ${
                        usersFilter === "deleted"
                          ? "bg-primary font-medium text-primary-foreground"
                          : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                      }`}
                    >
                      Deleted Users
                    </button>
                  </div>
                </div>

                {usersFilter === "all" ? (
                  <>
                    {loadingUsers ? (
                      <div className="space-y-2">
                        <div className="ghost-skeleton h-12" />
                        <div className="ghost-skeleton h-12" />
                      </div>
                    ) : null}
                    {!loadingUsers && users.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No users found.</p>
                    ) : null}
                    {users.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-190 w-full text-left text-xs text-foreground">
                          <thead className="text-[11px] uppercase text-muted-foreground">
                            <tr>
                              <th className="py-2 pr-3">Username</th>
                              <th className="py-2 pr-3">Email</th>
                              <th className="py-2 pr-3">Last Active</th>
                              <th className="py-2 pr-3">Status</th>
                              <th className="py-2">Date Joined</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            {users.map((user) => {
                              const statusLabel = user.status === "ACTIVE" ? "active" : "not_active";
                              return (
                                <tr key={user.id}>
                                  <td className="py-2 pr-3">{user.username || "-"}</td>
                                  <td className="py-2 pr-3">{user.email}</td>
                                  <td className="py-2 pr-3">
                                  <div className="flex flex-col">
                                    <span>{formatRelativeTime(user.lastActiveAt)}</span>
                                    <span className="text-[10px] text-muted-foreground">{new Date(user.lastActiveAt).toLocaleString()}</span>
                                  </div>
                                </td>
                                  <td className="py-2 pr-3">{statusLabel}</td>
                                  <td className="py-2">{new Date(user.dateJoined).toLocaleString()}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                    {usersTotalPages && usersTotalPages > 1 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const key = adminApiKey.trim();
                            if (!key) {
                              setError("Admin API key is required.");
                              return;
                            }
                            const nextPage = Math.max(1, usersPage - 1);
                            setUsersPage(nextPage);
                            loadUsers(key, nextPage);
                          }}
                          disabled={usersPage <= 1 || loadingUsers}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const key = adminApiKey.trim();
                            if (!key) {
                              setError("Admin API key is required.");
                              return;
                            }
                            const maxPage = usersTotalPages ?? usersPage + 1;
                            const nextPage = Math.min(maxPage, usersPage + 1);
                            setUsersPage(nextPage);
                            loadUsers(key, nextPage);
                          }}
                          disabled={loadingUsers || (usersTotalPages ? usersPage >= usersTotalPages : false)}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
                        >
                          Next
                        </button>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    {loadingDeletedUsers ? (
                      <div className="space-y-2">
                        <div className="ghost-skeleton h-12" />
                        <div className="ghost-skeleton h-12" />
                      </div>
                    ) : null}
                    {!loadingDeletedUsers && deletedUsers.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No deleted users found.</p>
                    ) : null}
                    {deletedUsers.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-190 w-full text-left text-xs text-foreground">
                          <thead className="text-[11px] uppercase text-muted-foreground">
                            <tr>
                              <th className="py-2 pr-3">Username</th>
                              <th className="py-2 pr-3">Email</th>
                              <th className="py-2 pr-3">Reason</th>
                              <th className="py-2">Deleted At</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            {deletedUsers.map((user) => (
                              <tr key={user.id}>
                                <td className="py-2 pr-3">{user.username || "-"}</td>
                                <td className="py-2 pr-3">{user.email || "-"}</td>
                                <td className="py-2 pr-3">{user.reason || "-"}</td>
                                <td className="py-2">{new Date(user.deletedAt).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                    {deletedTotalPages && deletedTotalPages > 1 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const key = adminApiKey.trim();
                            if (!key) {
                              setError("Admin API key is required.");
                              return;
                            }
                            const nextPage = Math.max(1, deletedPage - 1);
                            setDeletedPage(nextPage);
                            loadDeletedUsers(key, nextPage);
                          }}
                          disabled={deletedPage <= 1 || loadingDeletedUsers}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const key = adminApiKey.trim();
                            if (!key) {
                              setError("Admin API key is required.");
                              return;
                            }
                            const maxPage = deletedTotalPages ?? deletedPage + 1;
                            const nextPage = Math.min(maxPage, deletedPage + 1);
                            setDeletedPage(nextPage);
                            loadDeletedUsers(key, nextPage);
                          }}
                          disabled={loadingDeletedUsers || (deletedTotalPages ? deletedPage >= deletedTotalPages : false)}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
                        >
                          Next
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </section>
            )}
          </>
        ) : null}

        {error ? <p className="text-sm text-red-300">{error}</p> : null}
      </section>
      {editingTournamentId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeEditTournament}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close tournament edit modal"
          />
          <section className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">Edit Tournament</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input value={editTournamentGameName} onChange={(event) => setEditTournamentGameName(event.target.value)} placeholder="Game name" className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50" />
              <input value={editTournamentSeasonName} onChange={(event) => setEditTournamentSeasonName(event.target.value)} placeholder="Season name" className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50" />
              <input value={editTournamentName} onChange={(event) => setEditTournamentName(event.target.value)} placeholder="Tournament title" className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50 sm:col-span-2" />
              <input value={editTournamentImageUrl} onChange={(event) => setEditTournamentImageUrl(event.target.value)} placeholder="Tournament image URL" className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50 sm:col-span-2" />
              <select value={editTournamentAccessType} onChange={(event) => setEditTournamentAccessType(event.target.value as "FREE" | "PAID")} className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50">
                <option value="PAID">PAID</option>
                <option value="FREE">FREE</option>
              </select>
              <input value={editTournamentEntryNaira} onChange={(event) => setEditTournamentEntryNaira(event.target.value)} placeholder={editTournamentAccessType === "FREE" ? "Entry fee disabled for FREE" : "Entry fee (naira)"} disabled={editTournamentAccessType === "FREE"} className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50" />
              <input value={editTournamentPrizeText} onChange={(event) => setEditTournamentPrizeText(event.target.value)} placeholder="Prize pool text" className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50" />
              <input type="datetime-local" value={editTournamentStartsAt} onChange={(event) => setEditTournamentStartsAt(event.target.value)} className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50" />
              <select value={editTournamentStatus} onChange={(event) => setEditTournamentStatus(event.target.value as "UPCOMING" | "LIVE" | "ENDED")} className="rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50">
                <option value="UPCOMING">UPCOMING</option>
                <option value="LIVE">LIVE</option>
                <option value="ENDED">ENDED</option>
              </select>
            </div>

            <textarea
              value={editTournamentRulesText}
              onChange={(event) => setEditTournamentRulesText(event.target.value)}
              rows={5}
              placeholder={"Rules (one per line)\nNo cheating"}
              className="mt-3 w-full rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
            />

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={closeEditTournament} disabled={updatingTournament} className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:opacity-60">Cancel</button>
              <button type="button" onClick={handleUpdateTournament} disabled={updatingTournament} className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-60">
                {updatingTournament ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {statusModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeStatusModal}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close withdrawal status modal"
          />
          <section className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">
              {statusModalTarget === "SUCCEEDED" ? "Mark withdrawal as succeeded" : "Mark withdrawal as failed"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add receipt details so the user receives a clear payout update email.
            </p>

            <div className="mt-4 space-y-3">
              <label className="space-y-1">
                <span className="text-xs text-muted-foreground">Receipt image URL</span>
                <input
                  value={statusReceiptImageUrl}
                  onChange={(event) => setStatusReceiptImageUrl(event.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                />
              </label>

              {statusModalTarget === "FAILED" ? (
                <label className="space-y-1">
                  <span className="text-xs text-muted-foreground">Failure reason</span>
                  <textarea
                    value={statusReason}
                    onChange={(event) => setStatusReason(event.target.value)}
                    rows={3}
                    placeholder="Reason payout failed..."
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </label>
              ) : null}

              <label className="space-y-1">
                <span className="text-xs text-muted-foreground">Admin note (optional)</span>
                <textarea
                  value={statusAdminNote}
                  onChange={(event) => setStatusAdminNote(event.target.value)}
                  rows={2}
                  placeholder="Extra context for the user..."
                  className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={closeStatusModal}
                disabled={Boolean(actionBusyWithdrawalId)}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitWithdrawalStatus}
                disabled={Boolean(actionBusyWithdrawalId)}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {actionBusyWithdrawalId ? "Submitting..." : "Send Update"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
