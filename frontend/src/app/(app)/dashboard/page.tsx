"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  FaCamera,
  FaComments,
  FaCopy,
  FaDiscord,
  FaHome,
  FaInstagram,
  FaKey,
  FaMedal,
  FaPencilAlt,
  FaPlusSquare,
  FaShoppingCart,
  FaShieldAlt,
  FaSave,
  FaSyncAlt,
  FaStore,
  FaTiktok,
  FaTwitch,
  FaTrash,
  FaTrophy,
  FaTwitter,
  FaUserCog,
  FaWallet,
  FaTimes,
  FaYoutube,
} from "react-icons/fa";
import { toast } from "sonner";
import { AchievementGrid } from "@/components/shared/achievement-grid";
import {
  claimAchievement,
  fetchMyAchievements,
  type AchievementsResponse,
} from "@/lib/api/achievements";
import {
  deleteAccount,
  fetchMyAccounts,
  type SellerAccount,
  updateAccount,
} from "@/lib/api/accounts";
import { formatListingPrice } from "@/lib/api/listings";
import { fetchUnreadNotificationCount } from "@/lib/api/notifications";
import { fetchOwnedAccounts, type OwnedAccountOrder } from "@/lib/api/orders";
import {
  fetchMyTournamentRegistrations,
  fetchTournaments,
  initializeTournamentCheckout,
  type TournamentItem,
  type TournamentRegistrationItem,
} from "@/lib/api/tournaments";
import {
  clearWalletTransactions,
  createWithdrawalRequest,
  deleteWalletTransaction,
  fetchMyWallet,
  type WalletSnapshot,
} from "@/lib/api/wallet";
import {
  deleteMyAccount,
  fetchMyProfile,
  fetchPayoutReadiness,
  type PayoutReadiness,
  type ProfileMe,
  updateMyPayoutSettings,
  updateMyProfileSettings,
} from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";
import { uploadProfileAvatar } from "@/lib/supabase/storage";

export const dynamic = "force-dynamic";

type DashboardTab =
  | "overview"
  | "listings"
  | "owned"
  | "sold"
  | "achievements"
  | "tournaments"
  | "wallet"
  | "settings";
type ThemePreference = "ghost-dark" | "midnight";

type ListingDraftMap = Record<
  string,
  {
    title: string;
    description: string;
    price: string;
  }
>;

type SocialPlatformKey = "youtube" | "instagram" | "twitter" | "twitch" | "discord" | "tiktok";

const SUPPORTED_SOCIAL_PLATFORMS: Array<{
  key: SocialPlatformKey;
  label: string;
  matcher: (normalizedUrl: string) => boolean;
  icon: ReactNode;
}> = [
  {
    key: "youtube",
    label: "YouTube",
    matcher: (url) => url.includes("youtube.com") || url.includes("youtu.be"),
    icon: <FaYoutube className="text-red-300" />,
  },
  {
    key: "instagram",
    label: "Instagram",
    matcher: (url) => url.includes("instagram.com"),
    icon: <FaInstagram className="text-pink-300" />,
  },
  {
    key: "twitter",
    label: "X / Twitter",
    matcher: (url) => url.includes("x.com") || url.includes("twitter.com"),
    icon: <FaTwitter className="text-sky-300" />,
  },
  {
    key: "twitch",
    label: "Twitch",
    matcher: (url) => url.includes("twitch.tv"),
    icon: <FaTwitch className="text-violet-300" />,
  },
  {
    key: "discord",
    label: "Discord",
    matcher: (url) => url.includes("discord.gg") || url.includes("discord.com"),
    icon: <FaDiscord className="text-indigo-300" />,
  },
  {
    key: "tiktok",
    label: "TikTok",
    matcher: (url) => url.includes("tiktok.com"),
    icon: <FaTiktok className="text-foreground" />,
  },
];

function detectSocialPlatform(rawUrl: string) {
  const normalized = rawUrl.trim().toLowerCase();
  if (!normalized) return null;
  return SUPPORTED_SOCIAL_PLATFORMS.find((platform) => platform.matcher(normalized)) || null;
}

function sanitizeNairaInput(value: string) {
  const cleaned = value.replace(/[^\d.]/g, "");
  const parts = cleaned.split(".");
  const whole = parts[0] ?? "";
  const fraction = parts.slice(1).join("");
  const trimmedFraction = fraction.slice(0, 2);
  return trimmedFraction.length > 0 ? `${whole}.${trimmedFraction}` : whole;
}

function formatNairaInput(value: string) {
  if (!value) return "";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return numeric.toFixed(2);
}

function parseNairaInput(value: string) {
  const numeric = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(numeric) ? numeric : NaN;
}

function formatCountdown(targetDateIso: string, nowMs: number) {
  const targetMs = new Date(targetDateIso).getTime();
  const diff = targetMs - nowMs;
  if (diff <= 0) return "Starting now";

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}


export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [profile, setProfile] = useState<ProfileMe | null>(null);
  const [ownedAccounts, setOwnedAccounts] = useState<OwnedAccountOrder[]>([]);
  const [sellerAccounts, setSellerAccounts] = useState<SellerAccount[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [ownedError, setOwnedError] = useState<string | null>(null);
  const [listingsError, setListingsError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isOwnedLoading, setIsOwnedLoading] = useState(true);
  const [isListingsLoading, setIsListingsLoading] = useState(true);
  const [isPayoutReadinessLoading, setIsPayoutReadinessLoading] = useState(true);
  const [isWalletLoading, setIsWalletLoading] = useState(true);

  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [achievementSummary, setAchievementSummary] =
    useState<AchievementsResponse | null>(null);
  const [payoutReadiness, setPayoutReadiness] = useState<PayoutReadiness | null>(null);
  const [payoutReadinessError, setPayoutReadinessError] = useState<string | null>(null);
  const [walletSnapshot, setWalletSnapshot] = useState<WalletSnapshot | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [withdrawalAmountDraft, setWithdrawalAmountDraft] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isCreatingWithdrawal, setIsCreatingWithdrawal] = useState(false);
  const [withdrawalActionError, setWithdrawalActionError] = useState<string | null>(null);
  const [withdrawalActionSuccess, setWithdrawalActionSuccess] = useState<string | null>(null);
  const [isDeletingWalletTransaction, setIsDeletingWalletTransaction] = useState(false);
  const [isClearingWalletTransactions, setIsClearingWalletTransactions] = useState(false);
  const [isDeleteWalletTransactionModalOpen, setIsDeleteWalletTransactionModalOpen] = useState(false);
  const [isClearWalletTransactionsModalOpen, setIsClearWalletTransactionsModalOpen] = useState(false);
  const [pendingDeleteWalletTransactionId, setPendingDeleteWalletTransactionId] = useState<string | null>(null);
  const [readyAchievementItems, setReadyAchievementItems] = useState<Array<{ id: string; title: string }>>([]);
  const [tournamentNowMs, setTournamentNowMs] = useState(() => Date.now());
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [myTournamentRegistrations, setMyTournamentRegistrations] = useState<TournamentRegistrationItem[]>([]);
  const [isTournamentsLoading, setIsTournamentsLoading] = useState(true);
  const [tournamentsError, setTournamentsError] = useState<string | null>(null);
  const [registeringTournamentId, setRegisteringTournamentId] = useState<string | null>(null);
  const [isTournamentModalOpen, setIsTournamentModalOpen] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<"FREELANCE_GAMER" | "GAMER_GUILD">("FREELANCE_GAMER");
  const [useGhostUsername, setUseGhostUsername] = useState(true);
  const [freelancePlayerName, setFreelancePlayerName] = useState("");
  const [useDefaultGuildName, setUseDefaultGuildName] = useState(true);
  const [guildName, setGuildName] = useState("");
  const [guildRepresentativeName, setGuildRepresentativeName] = useState("");

  const [bioDraft, setBioDraft] = useState("");
  const [socialsDraft, setSocialsDraft] = useState<Array<{ label: string; url: string }>>([]);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [listingDrafts, setListingDrafts] = useState<ListingDraftMap>({});
  const [listingActionError, setListingActionError] = useState<string | null>(null);
  const [listingActionSuccess, setListingActionSuccess] = useState<string | null>(null);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [isDeleteListingModalOpen, setIsDeleteListingModalOpen] = useState(false);
  const [pendingDeleteListingId, setPendingDeleteListingId] = useState<string | null>(null);

  const [themePreference, setThemePreference] = useState<ThemePreference>("ghost-dark");
  const [payoutBankName, setPayoutBankName] = useState("");
  const [payoutBankCode, setPayoutBankCode] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [payoutSaveError, setPayoutSaveError] = useState<string | null>(null);
  const [payoutSaveSuccess, setPayoutSaveSuccess] = useState<string | null>(null);
  const [isSavingPayout, setIsSavingPayout] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

const router = useRouter();
const EDIT_WINDOW_MINUTES = 30;
const soldAccounts = sellerAccounts.filter((item) => item.status === "SOLD");
const manageableAccounts = sellerAccounts.filter((item) => item.status !== "SOLD");
const readyToGoStepsCompleted = useMemo(() => {
  if (!profile) return 0;

  let steps = 0;
  if (profile.username) steps += 1;
  if (profile.avatarUrl) steps += 1;
  if (profile.bio) steps += 1;
  if (profile.socials && profile.socials.length > 0) steps += 1;
  if (sellerAccounts.length > 0) steps += 1;
  if (profile.status === "ACTIVE") steps += 1;

  return steps;
}, [profile, sellerAccounts.length]);

const myRegistrationsByTournamentId = useMemo(() => {
  const map = new Map<string, TournamentRegistrationItem>();
  for (const registration of myTournamentRegistrations) {
    map.set(registration.tournamentId, registration);
  }
  return map;
}, [myTournamentRegistrations]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setTournamentNowMs(Date.now());
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  const openTournamentModal = (tournamentId: string, track: "FREELANCE_GAMER" | "GAMER_GUILD") => {
    setSelectedTournamentId(tournamentId);
    setSelectedTrack(track);
    setUseGhostUsername(true);
    setFreelancePlayerName("");
    setUseDefaultGuildName(true);
    setGuildName("");
    setGuildRepresentativeName("");
    setIsTournamentModalOpen(true);
  };

  const closeTournamentModal = () => {
    if (registeringTournamentId) return;
    setIsTournamentModalOpen(false);
    setSelectedTournamentId(null);
  };

  const handleConfirmTournamentRegistration = async () => {
    if (!selectedTournamentId) return;

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Sign in again.");
      }

      setRegisteringTournamentId(selectedTournamentId);
      if (selectedTrack === "FREELANCE_GAMER") {
        const checkout = await initializeTournamentCheckout(session.access_token, selectedTournamentId, {
          track: "FREELANCE_GAMER",
          useGhostUsername,
          playerName: useGhostUsername ? undefined : freelancePlayerName.trim(),
        });
        if (checkout.mode === "FREE") {
          const regs = await fetchMyTournamentRegistrations(session.access_token);
          setMyTournamentRegistrations(regs);
          setIsTournamentModalOpen(false);
          setSelectedTournamentId(null);
          toast.success("You are registered for this free tournament.");
          return;
        }
        window.sessionStorage.setItem("ghost:last_tournament_payment_ref", checkout.payment.reference);
        window.location.href = checkout.payment.authorizationUrl;
      } else {
        const checkout = await initializeTournamentCheckout(session.access_token, selectedTournamentId, {
          track: "GAMER_GUILD",
          useDefaultGuildName,
          guildName: useDefaultGuildName ? undefined : guildName.trim(),
          representativeName: guildRepresentativeName.trim(),
        });
        if (checkout.mode === "FREE") {
          const regs = await fetchMyTournamentRegistrations(session.access_token);
          setMyTournamentRegistrations(regs);
          setIsTournamentModalOpen(false);
          setSelectedTournamentId(null);
          toast.success("You are registered for this free tournament.");
          return;
        }
        window.sessionStorage.setItem("ghost:last_tournament_payment_ref", checkout.payment.reference);
        window.location.href = checkout.payment.authorizationUrl;
      }
    } catch (registerError) {
      toast.error(registerError instanceof Error ? registerError.message : "Registration failed.");
    } finally {
      setRegisteringTournamentId(null);
    }
  };

  useEffect(() => {
    let mounted = true;

    const loadTournaments = async () => {
      try {
        const items = await fetchTournaments();
        if (mounted) {
          setTournaments(items);
          setTournamentsError(null);
        }
      } catch (loadError) {
        if (mounted) {
          setTournamentsError(loadError instanceof Error ? loadError.message : "Failed to load tournaments.");
        }
      } finally {
        if (mounted) {
          setIsTournamentsLoading(false);
        }
      }
    };

    loadTournaments();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (mounted) {
            setError("No active access token found.");
          }
          return;
        }

        // Load profile first so INCOMPLETE users are routed to onboarding
        // before calling ACTIVE-only endpoints (which can 403 and mask redirect).
        const me = await fetchMyProfile(session.access_token);

        if (!mounted) {
          return;
        }

        if (me.status === "INCOMPLETE") {
          router.replace("/onboarding");
          return;
        }

        const achievementsPromise = fetchMyAchievements(session.access_token);

        const [owned, mine, notificationSummary, readiness, wallet, achievements, tournamentRegistrations] =
          await Promise.all([
            fetchOwnedAccounts(session.access_token),
            fetchMyAccounts(session.access_token),
            fetchUnreadNotificationCount(session.access_token),
            fetchPayoutReadiness(session.access_token),
            fetchMyWallet(session.access_token),
            achievementsPromise,
            fetchMyTournamentRegistrations(session.access_token),
          ]);

        setProfile(me);
        setBioDraft(me.bio || "");
        setSocialsDraft(me.socials || []);
        setPayoutBankName(me.payoutBankName || "");
        setPayoutBankCode(me.payoutBankCode || "");
        setPayoutAccountNumber(me.payoutAccountNumber || "");
        setPayoutAccountName(me.payoutAccountName || "");
        setPayoutReadiness(readiness);
        setPayoutReadinessError(null);
        setWalletSnapshot(wallet);
        setWalletError(null);
        setOwnedAccounts(owned);
        setSellerAccounts(mine);
        setMyTournamentRegistrations(tournamentRegistrations);
        setUnreadNotifications(notificationSummary.unreadCount);
        setAchievementSummary(achievements);

        setError(null);
        setOwnedError(null);
        setListingsError(null);

      } catch (loadError) {
        const message =
          loadError instanceof Error ? loadError.message : "Failed to verify backend auth.";
        if (mounted) {
          setError(message);
          setOwnedError(message);
          setListingsError(message);
          setPayoutReadinessError(message);
          setWalletError(message);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
          setIsOwnedLoading(false);
          setIsListingsLoading(false);
          setIsPayoutReadinessLoading(false);
          setIsWalletLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);
  useEffect(() => {
    if (listingsError) toast.error(listingsError);
  }, [listingsError]);
  useEffect(() => {
    if (listingActionError) toast.error(listingActionError);
  }, [listingActionError]);
  useEffect(() => {
    if (listingActionSuccess) toast.success(listingActionSuccess);
  }, [listingActionSuccess]);
  useEffect(() => {
    if (saveError) toast.error(saveError);
  }, [saveError]);
  useEffect(() => {
    if (saveSuccess) toast.success(saveSuccess);
  }, [saveSuccess]);
  useEffect(() => {
    if (payoutSaveError) toast.error(payoutSaveError);
  }, [payoutSaveError]);
  useEffect(() => {
    if (payoutSaveSuccess) toast.success(payoutSaveSuccess);
  }, [payoutSaveSuccess]);
  useEffect(() => {
    if (withdrawalActionError) {
      toast.error("Withdrawal request failed", {
        description: withdrawalActionError,
      });
    }
  }, [withdrawalActionError]);
  useEffect(() => {
    if (withdrawalActionSuccess) {
      toast.success("Withdrawal request submitted", {
        description: withdrawalActionSuccess,
      });
    }
  }, [withdrawalActionSuccess]);

  useEffect(() => {
    let mounted = true;

    const pollUnread = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token || !mounted) {
          return;
        }

        const summary = await fetchUnreadNotificationCount(session.access_token);
        if (mounted) {
          setUnreadNotifications(summary.unreadCount);
        }
      } catch {
        // keep previous count
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        pollUnread();
      }
    }, 45_000);
    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [avatarFile]);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("ghost-theme") as ThemePreference | null;
    const nextTheme = savedTheme === "midnight" ? "midnight" : "ghost-dark";
    setThemePreference(nextTheme);
    document.documentElement.dataset.ghostTheme = nextTheme;
  }, []);

  const addSocialDraft = () => {
    setSocialsDraft((prev) => [...prev, { label: "", url: "" }]);
  };

  const removeSocialDraft = (index: number) => {
    setSocialsDraft((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  };

  const updateSocialDraft = (index: number, field: "label" | "url", value: string) => {
    setSocialsDraft((prev) =>
      prev.map((entry, itemIndex) =>
        itemIndex === index
          ? {
              ...entry,
              [field]: value,
            }
          : entry,
      ),
    );
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token || !session.user?.id) {
        throw new Error("Session expired. Please sign in again.");
      }

      const avatarUrl = avatarFile
        ? await uploadProfileAvatar(avatarFile, session.user.id)
        : profile?.avatarUrl || undefined;

      const rawSocials = socialsDraft
        .map((item) => item.url.trim())
        .filter((url) => url.length > 0);

      const invalidSocials = rawSocials.filter((url) => !detectSocialPlatform(url));
      if (invalidSocials.length > 0) {
        throw new Error("Only YouTube, Instagram, X/Twitter, Twitch, Discord, and TikTok links are allowed.");
      }

      const normalizedSocials = rawSocials
        .map((url) => {
          const platform = detectSocialPlatform(url);
          if (!platform) return null;
          return {
            label: platform.label,
            url,
          };
        })
        .filter((item): item is { label: string; url: string } => Boolean(item));

      const updated = await updateMyProfileSettings(session.access_token, {
        bio: bioDraft.trim(),
        avatarUrl,
        socials: normalizedSocials,
      });

      setProfile(updated);
      setBioDraft(updated.bio || "");
      setSocialsDraft(updated.socials || []);
      setAvatarFile(null);
      setSaveSuccess("Profile updated successfully.");
    } catch (updateError) {
      setSaveError(updateError instanceof Error ? updateError.message : "Failed to update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const startEditingListing = (account: SellerAccount) => {
    setListingActionError(null);
    setListingActionSuccess(null);
    setEditingListingId(account.id);
    setListingDrafts((prev) => ({
      ...prev,
      [account.id]: {
        title: account.title,
        description: account.description,
        price: String(account.price),
      },
    }));
  };

  const cancelEditingListing = () => {
    setEditingListingId(null);
  };

  const updateListingDraft = (
    accountId: string,
    field: "title" | "description" | "price",
    value: string,
  ) => {
    setListingDrafts((prev) => ({
      ...prev,
      [accountId]: {
        ...(prev[accountId] || { title: "", description: "", price: "" }),
        [field]: value,
      },
    }));
  };

  const handleSaveListing = async (accountId: string) => {
    const draft = listingDrafts[accountId];
    if (!draft) {
      return;
    }

    setBusyListingId(accountId);
    setListingActionError(null);
    setListingActionSuccess(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      const parsedPrice = Number(draft.price.trim());
      if (!Number.isInteger(parsedPrice) || parsedPrice < 1) {
        throw new Error("Price must be a valid amount in kobo.");
      }

      const updated = await updateAccount(session.access_token, accountId, {
        title: draft.title.trim(),
        description: draft.description.trim(),
        price: parsedPrice,
      });

      setSellerAccounts((prev) => prev.map((item) => (item.id === accountId ? updated : item)));
      setEditingListingId(null);
      setListingActionSuccess("Listing updated.");
    } catch (listingError) {
      setListingActionError(
        listingError instanceof Error ? listingError.message : "Failed to update listing.",
      );
    } finally {
      setBusyListingId(null);
    }
  };

  const handleDeleteListing = (accountId: string) => {
    const listing = sellerAccounts.find((item) => item.id === accountId);
    if (listing?.status === "IN_ESCROW") {
      setListingActionError("You cannot delete this listing while it is in escrow.");
      setListingActionSuccess(null);
      return;
    }

    if (busyListingId === accountId) {
      return;
    }

    setPendingDeleteListingId(accountId);
    setIsDeleteListingModalOpen(true);
  };

  const closeDeleteListingModal = () => {
    if (pendingDeleteListingId && busyListingId === pendingDeleteListingId) {
      return;
    }
    setIsDeleteListingModalOpen(false);
    setPendingDeleteListingId(null);
  };

  const confirmDeleteListing = async () => {
    if (!pendingDeleteListingId) {
      return;
    }

    const accountId = pendingDeleteListingId;
    setBusyListingId(accountId);
    setListingActionError(null);
    setListingActionSuccess(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      await deleteAccount(session.access_token, accountId);
      setSellerAccounts((prev) => prev.filter((item) => item.id !== accountId));
      if (editingListingId === accountId) {
        setEditingListingId(null);
      }
      setListingActionSuccess("Listing deleted.");
      closeDeleteListingModal();
    } catch (listingError) {
      setListingActionError(
        listingError instanceof Error ? listingError.message : "Failed to delete listing.",
      );
    } finally {
      setBusyListingId(null);
    }
  };

  const openDeleteModal = () => {
    setDeleteReason("");
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (isDeletingAccount) {
      return;
    }
    setIsDeleteModalOpen(false);
    setDeleteError(null);
  };

  const handleDeleteAccount = async () => {
    const trimmed = deleteReason.trim();
    if (!trimmed) {
      setDeleteError("Please tell us why you want to delete your account.");
      return;
    }

    setIsDeletingAccount(true);
    setDeleteError(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      await deleteMyAccount(session.access_token, trimmed);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await supabase.auth.signOut({ scope: "local" });
      window.location.replace("/");
    } catch (deleteError) {
      setDeleteError(deleteError instanceof Error ? deleteError.message : "Failed to delete account.");
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleShareListing = async (accountId: string, listingTitle?: string) => {
    const url = `${window.location.origin}/share/${accountId}`;
    const message = `I just published a listing on Ghost. Check it out: ${
      listingTitle ? `"${listingTitle}"` : ""
    }\n${url}`.trim();

    try {
      await navigator.clipboard.writeText(message);
      setListingActionSuccess("Share text copied to clipboard.");
      setListingActionError(null);
    } catch {
      setListingActionError(`Unable to copy share text. Use this manually:\n${message}`);
    }
  };

  const handleThemeChange = (value: ThemePreference) => {
    setThemePreference(value);
    document.documentElement.dataset.ghostTheme = value;
    window.localStorage.setItem("ghost-theme", value);
  };

  const handleClaimAchievement = async (id: string) => {
    const supabase = getSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      throw new Error("Session expired. Please sign in again.");
    }

    await claimAchievement(session.access_token, id);
    const refreshed = await fetchMyAchievements(session.access_token);
    setAchievementSummary(refreshed);
  };

  const handleSavePayoutSettings = async () => {
    setPayoutSaveError(null);
    setPayoutSaveSuccess(null);
    setIsSavingPayout(true);

    try {
      const bankName = payoutBankName.trim();
      const bankCode = payoutBankCode.trim();
      const accountNumber = payoutAccountNumber.trim();
      const accountName = payoutAccountName.trim();

      if (!bankName) {
        throw new Error("Bank name is required.");
      }
      if (!/^\d{10}$/.test(accountNumber)) {
        throw new Error("Account number must be exactly 10 digits.");
      }
      if (!accountName) {
        throw new Error("Account name is required.");
      }

      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      const updated = await updateMyPayoutSettings(session.access_token, {
        bankName,
        bankCode: bankCode || "MANUAL",
        accountNumber,
        accountName,
      });

      setProfile(updated);
      setPayoutBankName(updated.payoutBankName || "");
      setPayoutBankCode(updated.payoutBankCode || "");
      setPayoutAccountNumber(updated.payoutAccountNumber || "");
      setPayoutAccountName(updated.payoutAccountName || "");
      setPayoutSaveSuccess("Payout details saved.");
      setPayoutReadiness({
        isReady: true,
        missingFields: [],
        message: "Payout setup complete. Your account is ready for withdrawals.",
        updatedAt: updated.payoutUpdatedAt,
      });
      setPayoutReadinessError(null);
    } catch (saveError) {
      setPayoutSaveError(saveError instanceof Error ? saveError.message : "Failed to save payout details.");
    } finally {
      setIsSavingPayout(false);
    }
  };

  useEffect(() => {
    if (!profile?.id || readyAchievementItems.length === 0) {
      return;
    }

    const storageKey = `ghost-achievement-ready-notified:${profile.id}`;
    const seen = new Set<string>();
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as string[];
        parsed.forEach((id) => seen.add(id));
      } catch {
        // ignore parse error and overwrite below
      }
    }

    const newlyReady = readyAchievementItems.filter((item) => !seen.has(item.id));
    if (newlyReady.length === 0) {
      return;
    }

    if (newlyReady.length === 1) {
      toast("Achievement ready to claim", {
        description: `${newlyReady[0].title} is ready. Open Achievements to claim it.`,
      });
    } else {
      toast("Achievements ready to claim", {
        description: `${newlyReady.length} achievements are ready. Open Achievements to claim them.`,
      });
    }

    newlyReady.forEach((item) => seen.add(item.id));
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(seen)));
  }, [profile?.id, readyAchievementItems]);

  useEffect(() => {
    if (activeTab !== "achievements") {
      return;
    }

    let mounted = true;

    const refreshAchievements = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          return;
        }

        const refreshed = await fetchMyAchievements(session.access_token);
        if (mounted) {
          setAchievementSummary(refreshed);
        }
      } catch {
        // keep last loaded summary if refresh fails
      }
    };

    refreshAchievements();

    return () => {
      mounted = false;
    };
  }, [activeTab]);

  const reloadWalletSnapshot = useCallback(async (accessToken?: string) => {
    let resolvedToken = accessToken;
    if (!resolvedToken) {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      resolvedToken = session?.access_token;
    }

    if (!resolvedToken) {
      throw new Error("Session expired. Please sign in again.");
    }

    const refreshed = await fetchMyWallet(resolvedToken);
    setWalletSnapshot(refreshed);
    setWalletError(null);
  }, []);

  const handleCreateWithdrawal = async () => {
    setWithdrawalActionError(null);
    setWithdrawalActionSuccess(null);

    try {
      const amountNaira = parseNairaInput(withdrawalAmountDraft);
      if (!Number.isFinite(amountNaira) || amountNaira <= 0) {
        throw new Error("Enter a valid withdrawal amount in naira.");
      }

      const amount = Math.round(amountNaira * 100);

      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      setIsCreatingWithdrawal(true);
      await createWithdrawalRequest(session.access_token, amount);
      await reloadWalletSnapshot(session.access_token);
      setWithdrawalAmountDraft("");
      setWithdrawalActionSuccess("Withdrawal request submitted.");
      setWalletError(null);
    } catch (createError) {
      setWithdrawalActionError(
        createError instanceof Error ? createError.message : "Failed to create withdrawal request.",
      );
    } finally {
      setIsCreatingWithdrawal(false);
    }
  };

  const openDeleteWalletTransactionModal = (transactionId: string) => {
    setPendingDeleteWalletTransactionId(transactionId);
    setIsDeleteWalletTransactionModalOpen(true);
  };

  const closeDeleteWalletTransactionModal = () => {
    if (isDeletingWalletTransaction) return;
    setIsDeleteWalletTransactionModalOpen(false);
    setPendingDeleteWalletTransactionId(null);
  };

  const confirmDeleteWalletTransaction = async () => {
    if (!pendingDeleteWalletTransactionId) return;

    try {
      setIsDeletingWalletTransaction(true);

      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      await deleteWalletTransaction(session.access_token, pendingDeleteWalletTransactionId);
      await reloadWalletSnapshot(session.access_token);
      toast.success("Transaction deleted.");
      setIsDeleteWalletTransactionModalOpen(false);
      setPendingDeleteWalletTransactionId(null);
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Failed to delete transaction.");
    } finally {
      setIsDeletingWalletTransaction(false);
    }
  };

  const openClearWalletTransactionsModal = () => {
    setIsClearWalletTransactionsModalOpen(true);
  };

  const closeClearWalletTransactionsModal = () => {
    if (isClearingWalletTransactions) return;
    setIsClearWalletTransactionsModalOpen(false);
  };

  const confirmClearWalletTransactions = async () => {
    try {
      setIsClearingWalletTransactions(true);

      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Session expired. Please sign in again.");
      }

      await clearWalletTransactions(session.access_token);
      await reloadWalletSnapshot(session.access_token);
      toast.success("Transaction history cleared.");
      setIsClearWalletTransactionsModalOpen(false);
    } catch (clearError) {
      toast.error(clearError instanceof Error ? clearError.message : "Failed to clear history.");
    } finally {
      setIsClearingWalletTransactions(false);
    }
  };

  const isEditWindowOpen = (createdAt: string) => {
    const createdAtMs = new Date(createdAt).getTime();
    const ageMs = Date.now() - createdAtMs;
    return ageMs <= EDIT_WINDOW_MINUTES * 60 * 1000;
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-350 px-3 py-12 sm:px-10">
      <section className="w-full space-y-8 py-1 sm:py-2">
        <header className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="flex flex-col items-center sm:flex-row sm:items-start sm:justify-between">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="relative h-16 w-16 overflow-hidden rounded-full border border-white/20 bg-background/60 sm:h-12 sm:w-12"
              aria-label="Change profile photo"
            >
              {avatarFile ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarPreviewUrl || ""} alt="Preview" className="h-full w-full object-cover" />
              ) : profile?.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt="Profile avatar"
                  width={64}
                  height={64}
                  className="h-full w-full object-cover"
                  unoptimized
                />
              ) : (
                <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">
                  No avatar
                </div>
              )}
              <span className="absolute right-0 bottom-0 inline-flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-black/70 text-[10px] text-foreground">
                <FaCamera />
              </span>
            </button>

            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)}
              className="hidden"
            />

            <p className="py-3 text-center text-xs text-muted-foreground sm:py-0 sm:text-left">
              @{profile?.username || "user"}
            </p>
          </div>

          <div className="mt-1 w-full">
            <div className="relative">
              <input
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                maxLength={160}
                placeholder="Add your bio headline..."
                className="w-full rounded-lg border border-white/15 bg-background/60 px-3 py-2 pr-16 text-xs text-foreground outline-none focus:border-blue-300/50"
              />
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={isSavingProfile}
                className="absolute top-1 right-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:brightness-110 disabled:opacity-70"
              >
                {isSavingProfile ? "..." : "Save"}
              </button>
            </div>
          </div>
        </header>

        <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max snap-x snap-mandatory gap-2">
          <TabButton
            active={activeTab === "overview"}
            label="Overview"
            icon={<FaHome className="text-[11px]" />}
            onClick={() => setActiveTab("overview")}
          />
          <TabButton
            active={activeTab === "tournaments"}
            label="Tournaments"
            icon={<FaTrophy className="text-[11px]" />}
            onClick={() => setActiveTab("tournaments")}
          />
          <TabButton
            active={activeTab === "listings"}
            label="Manage Listings"
            icon={<FaStore className="text-[11px]" />}
            onClick={() => setActiveTab("listings")}
          />
          <TabButton
            active={activeTab === "owned"}
            label="Purchases"
            icon={<FaKey className="text-[11px]" />}
            onClick={() => setActiveTab("owned")}
          />
          <TabButton
            active={activeTab === "sold"}
            label="Sales"
            icon={<FaShoppingCart className="text-[11px]" />}
            onClick={() => setActiveTab("sold")}
          />
          <TabButton
            active={activeTab === "achievements"}
            label="Achievements"
            icon={<FaMedal className="text-[11px]" />}
            onClick={() => setActiveTab("achievements")}
            showAlertDot={readyAchievementItems.length > 0}
          />
          <TabButton
            active={activeTab === "wallet"}
            label="Wallet"
            icon={<FaWallet className="text-[11px]" />}
            onClick={() => setActiveTab("wallet")}
          />
          <TabButton
            active={activeTab === "settings"}
            label="Account Settings"
            icon={<FaShieldAlt className="text-[11px]" />}
            onClick={() => setActiveTab("settings")}
          />
          </div>
        </div>

        {activeTab === "overview" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="text-lg font-medium text-foreground">Overview</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your private control center for listings, purchases, and profile setup.
              </p>
            </header>

            {isLoading ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="ghost-skeleton h-20" />
                <div className="ghost-skeleton h-20" />
                <div className="ghost-skeleton h-20" />
              </div>
            ) : null}
            {error ? <p className="text-sm text-red-300">{error}</p> : null}

            {!isLoading && !error ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-muted-foreground">Active Listings</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{manageableAccounts.length}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-muted-foreground">Purchases</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{ownedAccounts.length}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-muted-foreground">Sales</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{soldAccounts.length}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-muted-foreground">Achievements</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">
                    {achievementSummary?.unlockedCount ?? profile?.achievementsCount ?? 0}
                  </p>
                </article>
              </div>
            ) : null}

            <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max snap-x snap-mandatory gap-3">
              <Link
                href="/sell"
                className="inline-flex shrink-0 snap-start items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                <FaPlusSquare className="text-xs" />
                Create Listing
              </Link>
              <Link
                href="/requests"
                className="inline-flex shrink-0 snap-start items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
              >
                <FaComments className="text-xs" />
                Open Requests{unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex shrink-0 snap-start items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
              >
                Browse Marketplace
              </Link>
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === "listings" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium text-foreground">Manage Listings</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Edit, share, and remove listings you published.
                </p>
              </div>
              <Link
                href="/sell"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                <FaPlusSquare className="text-xs" />
                Add Listing
              </Link>
            </header>

            {isListingsLoading ? <p className="text-sm text-muted-foreground">Loading listings...</p> : null}
            {listingsError ? <p className="text-sm text-red-300">{listingsError}</p> : null}
            {listingActionError ? <p className="text-sm text-red-300">{listingActionError}</p> : null}
            {listingActionSuccess ? <p className="text-sm text-emerald-300">{listingActionSuccess}</p> : null}

            {!isListingsLoading && !listingsError && manageableAccounts.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-muted-foreground">No listings uploaded yet.</p>
              </div>
            ) : null}

            {!isListingsLoading && !listingsError && manageableAccounts.length > 0 ? (
              <div className="grid gap-4">
                {manageableAccounts.map((account) => {
                  const isEditing = editingListingId === account.id;
                  const draft = listingDrafts[account.id];
                  const isBusy = busyListingId === account.id;
                  const canEdit = isEditWindowOpen(account.createdAt);
                  const canDelete = account.status !== "IN_ESCROW" && !isBusy;

                  return (
                    <article key={account.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <input
                              value={draft?.title || ""}
                              onChange={(event) =>
                                updateListingDraft(account.id, "title", event.target.value)
                              }
                              className="w-full rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                            />
                          ) : (
                            <h3 className="text-base font-medium text-foreground">{account.title}</h3>
                          )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            Status: {account.status} • Created: {new Date(account.createdAt).toLocaleString()}
                          </p>
                          {!canEdit ? (
                            <p className="mt-1 text-xs text-amber-300">
                              Edit window closed ({EDIT_WINDOW_MINUTES} mins limit).
                            </p>
                          ) : null}
                        </div>

                        <div className="text-right">
                          {isEditing ? (
                            <input
                              value={draft?.price || ""}
                              onChange={(event) =>
                                updateListingDraft(account.id, "price", event.target.value)
                              }
                              className="w-32 rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-right text-sm text-foreground outline-none focus:border-blue-300/50"
                            />
                          ) : (
                            <p className="text-sm font-semibold text-foreground">
                              {formatListingPrice(account.price)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        {isEditing ? (
                          <textarea
                            rows={3}
                            value={draft?.description || ""}
                            onChange={(event) =>
                              updateListingDraft(account.id, "description", event.target.value)
                            }
                            className="w-full rounded-lg border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground">{account.description}</p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSaveListing(account.id)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <FaSave className="text-[10px]" />
                              {isBusy ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditingListing}
                              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditingListing(account)}
                            disabled={!canEdit}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
                          >
                            <FaPencilAlt className="text-[10px]" />
                            {canEdit ? "Edit" : "Edit Locked"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleShareListing(account.id, account.title)}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
                        >
                          <FaCopy className="text-[10px]" />
                          Share
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteListing(account.id)}
                          disabled={!canDelete}
                          className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                          title={account.status === "IN_ESCROW" ? "Listing in escrow cannot be deleted" : undefined}
                        >
                          <FaTrash className="text-[10px]" />
                          {isBusy ? "Deleting..." : account.status === "IN_ESCROW" ? "Locked" : "Delete"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        {activeTab === "owned" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="text-lg font-medium text-foreground">Completed Purchases</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Completed purchases appear here with the delivery details available to the purchaser.
              </p>
            </header>

            {isOwnedLoading ? (
              <p className="text-sm text-muted-foreground">Loading owned accounts...</p>
            ) : null}

            {ownedError ? <p className="text-sm text-red-300">{ownedError}</p> : null}

            {!isOwnedLoading && !ownedError && ownedAccounts.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-muted-foreground">No completed purchases yet.</p>
              </div>
            ) : null}

            {!isOwnedLoading && !ownedError && ownedAccounts.length > 0 ? (
              <div className="grid gap-4">
                {ownedAccounts.map((owned) => (
                  <article key={owned.orderId} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-medium text-foreground">{owned.account.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          Order: {owned.orderId} • Status: {owned.orderStatus}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {formatListingPrice(owned.account.price)}
                      </p>
                    </div>

                    <p className="mt-3 text-sm text-muted-foreground">{owned.account.description}</p>

                    <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-background/50 p-3">
                      <p className="inline-flex items-center gap-2 text-xs tracking-wide text-muted-foreground uppercase">
                        <FaKey className="text-blue-300" /> Delivery details
                      </p>
                      {owned.account.credentials.length > 0 ? (
                        <div className="space-y-1.5">
                          {owned.account.credentials.map((credential, index) => (
                            <p key={`${credential.label}-${index}`} className="text-xs text-foreground/90">
                              {credential.label}: <span className="font-mono">{credential.value}</span>
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No delivery details attached.</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {activeTab === "sold" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="text-lg font-medium text-foreground">Completed Sales</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Completed sales from your listings.
              </p>
            </header>

            {soldAccounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sold accounts yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {soldAccounts.map((account) => (
                  <article key={account.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <h3 className="text-sm font-medium text-foreground">{account.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {account.genre} • {formatListingPrice(account.price)}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{account.description}</p>
                    <span className="mt-3 inline-flex rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-300">
                      SOLD
                    </span>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {activeTab === "achievements" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="inline-flex items-center gap-2 text-lg font-medium text-foreground">
                <FaMedal className="text-cyan-300" /> Achievements
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your badges and milestones across uploads, sales, and trust.
              </p>
            </header>

            <AchievementGrid
              achievementItems={achievementSummary?.items}
              readyToGoStepsCompleted={readyToGoStepsCompleted}
              soldCount={soldAccounts.length}
              disputeCount={profile?.disputeCount ?? null}
              onClaim={handleClaimAchievement}
              showClaimedSection={false}
              onReadyToClaimChange={(payload) => setReadyAchievementItems(payload.items)}
              shareUsername={profile?.username}
            />
          </section>
        ) : null}

        {activeTab === "tournaments" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="inline-flex items-center gap-2 text-lg font-medium text-foreground">
                <FaTrophy className="text-amber-300" /> Tournaments
              </h2>
            </header>
            {isTournamentsLoading ? <div className="ghost-skeleton h-64" /> : null}
            {tournamentsError ? <p className="text-sm text-red-300">{tournamentsError}</p> : null}
            {!isTournamentsLoading && tournaments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                There are currently no available tournament - follow socials for updates on the next one.
              </p>
            ) : null}

            {tournaments.map((tournament) => {
              const myRegistration = myRegistrationsByTournamentId.get(tournament.id) || null;
              const statusStyles =
                tournament.status === "LIVE"
                  ? "border-emerald-300/40 bg-emerald-400/15 text-emerald-200"
                  : tournament.status === "ENDED"
                    ? "border-rose-300/40 bg-rose-400/15 text-rose-200"
                    : "border-yellow-300/40 bg-yellow-400/15 text-yellow-200";
              const dotStyles =
                tournament.status === "LIVE"
                  ? "bg-emerald-300"
                  : tournament.status === "ENDED"
                    ? "bg-rose-300"
                    : "bg-yellow-300";

              return (
                <article key={tournament.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                  <div className="relative h-52 w-full sm:h-64">
                    <img
                      src={tournament.imageUrl}
                      alt={`${tournament.gameName} tournament artwork`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-transparent" />
                    <div className="absolute right-3 bottom-3">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${statusStyles}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${dotStyles}`} />
                        {tournament.status}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="space-y-1">
                      <p className="text-xs text-cyan-200/90">{tournament.seasonName}</p>
                      <h3 className="text-xl font-semibold text-foreground">{tournament.gameName}</h3>
                      <p className="text-sm text-muted-foreground">{tournament.tournamentName}</p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-xl border border-white/10 bg-background/55 p-3">
                        <p className="text-[11px] text-muted-foreground">Entry Fee</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {tournament.entryFeeKobo <= 0 ? "FREE" : formatListingPrice(tournament.entryFeeKobo)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-background/55 p-3">
                        <p className="text-[11px] text-muted-foreground">Start Time</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">{formatCountdown(tournament.startsAt, tournamentNowMs)}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{new Date(tournament.startsAt).toLocaleString()}</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-background/55 p-3">
                        <p className="text-[11px] text-muted-foreground">Prize Pool</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">{tournament.prizePoolText}</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-background/55 p-3">
                        <p className="text-[11px] text-muted-foreground">Status</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">{tournament.status}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-background/45 p-3.5">
                      <p className="text-xs font-medium text-foreground">Rules</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-6 text-muted-foreground sm:text-sm">
                        {tournament.rules.map((rule) => (
                          <li key={rule}>{rule}</li>
                        ))}
                      </ul>
                    </div>

                    {myRegistration ? (
                      <article className="relative overflow-hidden rounded-xl border border-emerald-300/35 bg-emerald-500/10">
                        <div className="absolute inset-0">
                          <img
                            src={tournament.imageUrl}
                            alt={`${tournament.gameName} pass background`}
                            className="h-full w-full object-cover opacity-25"
                            loading="lazy"
                          />
                        </div>
                        <div className="absolute inset-0 bg-linear-to-r from-black/80 via-black/65 to-black/40" />
                        <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3">
                            {profile?.avatarUrl ? (
                              <img
                                src={profile.avatarUrl}
                                alt={profile.username ? `${profile.username} avatar` : "Player avatar"}
                                className="h-12 w-12 rounded-full border border-white/25 object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-sm font-semibold text-foreground">
                                {(profile?.username || "GP").slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="text-[11px] uppercase tracking-wide text-emerald-200">Registered Pass</p>
                              <p className="text-sm font-semibold text-white">{myRegistration.playerName}</p>
                              <p className="text-xs text-emerald-100/90">
                                {myRegistration.track === "GAMER_GUILD" ? "Gamer Guild" : "Freelance Gamer"}
                              </p>
                            </div>
                          </div>
                          <div className="text-xs text-emerald-100 sm:text-right">
                            <p className="font-medium text-white">{tournament.tournamentName}</p>
                            <p>Starts: {new Date(tournament.startsAt).toLocaleString()}</p>
                          </div>
                        </div>
                      </article>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openTournamentModal(tournament.id, "FREELANCE_GAMER")}
                        className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                      >
                        Register (Freelance Gamer)
                      </button>
                      <button
                        type="button"
                        onClick={() => openTournamentModal(tournament.id, "GAMER_GUILD")}
                        className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10"
                      >
                        Register (Gamer Guild)
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : null}

        {activeTab === "wallet" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="inline-flex items-center gap-2 text-lg font-medium text-foreground">
                <FaWallet className="text-blue-300" /> Wallet
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Track balances and request withdrawals.</p>
            </header>

            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-muted-foreground">Available Balance</p>
                <p className="mt-1 text-xl font-semibold text-foreground">
                  {walletSnapshot
                    ? formatListingPrice(walletSnapshot.wallet.availableBalance)
                    : "—"}
                </p>
              </article>
              <article className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-muted-foreground">Pending Withdrawals</p>
                <p className="mt-1 text-xl font-semibold text-foreground">
                  {walletSnapshot ? formatListingPrice(walletSnapshot.wallet.pendingBalance) : "—"}
                </p>
              </article>
            </div>

            <p className="text-xs text-muted-foreground">
              `Available` is what you can withdraw now after platform fee deduction on completed sales. `Pending`
              is only for withdrawal requests currently being processed by admin/provider.
            </p>

            {isWalletLoading ? (
              <div className="space-y-2">
                <div className="ghost-skeleton h-16" />
                <div className="ghost-skeleton h-16" />
              </div>
            ) : null}
            {walletError ? <p className="text-sm text-red-300">{walletError}</p> : null}

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Request Withdrawal</h3>
              <p className="text-xs text-muted-foreground">
                Enter amount in naira. Minimum withdrawal is ₦500.00. Funds move from available balance to pending until admin processes payout.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={withdrawalAmountDraft}
                  onChange={(event) =>
                    setWithdrawalAmountDraft(sanitizeNairaInput(event.target.value))
                  }
                  onBlur={() =>
                    setWithdrawalAmountDraft((prev) => formatNairaInput(prev))
                  }
                  inputMode="decimal"
                  placeholder="e.g. 700.00"
                  className="w-40 rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                />
                <button
                  type="button"
                  onClick={handleCreateWithdrawal}
                  disabled={isCreatingWithdrawal || isWalletLoading || !walletSnapshot}
                  className="rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isCreatingWithdrawal ? "Submitting..." : "Request Withdrawal"}
                </button>
              </div>

              {withdrawalActionSuccess ? (
                <p className="text-xs text-emerald-300">{withdrawalActionSuccess}</p>
              ) : null}
              {withdrawalActionError ? (
                <p className="text-xs text-red-300">{withdrawalActionError}</p>
              ) : null}
            </article>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Withdrawal Readiness</h3>
              <p className="text-sm text-muted-foreground">
                Payout readiness checks are currently disabled.
              </p>
            </article>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-foreground">Recent Transactions</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => reloadWalletSnapshot().catch((refreshError) => {
                      toast.error(
                        refreshError instanceof Error
                          ? refreshError.message
                          : "Failed to refresh transactions.",
                      );
                    })}
                    disabled={isWalletLoading}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-foreground hover:bg-white/10 disabled:opacity-60"
                  >
                    <FaSyncAlt className={`${isWalletLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={openClearWalletTransactionsModal}
                    disabled={
                      isWalletLoading ||
                      !walletSnapshot ||
                      walletSnapshot.transactions.length === 0 ||
                      isClearingWalletTransactions
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/35 bg-red-500/10 px-2 py-1 text-[11px] text-red-100 hover:bg-red-500/20 disabled:opacity-60"
                  >
                    <FaTrash className="text-[10px]" />
                    Delete all withdrawals
                  </button>
                </div>
              </div>
              {!walletSnapshot || walletSnapshot.transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No wallet transactions yet.</p>
              ) : (
                <div className="space-y-2">
                  {walletSnapshot.transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-background/45 px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-medium text-foreground">{tx.type}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {tx.description || "Wallet transaction"} • {new Date(tx.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-foreground">{formatListingPrice(tx.amount)}</p>
                        <button
                          type="button"
                          onClick={() => openDeleteWalletTransactionModal(tx.id)}
                          disabled={isDeletingWalletTransaction || isWalletLoading}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-400/35 bg-red-500/10 text-red-100 hover:bg-red-500/20 disabled:opacity-60"
                          aria-label="Delete transaction"
                          title="Delete transaction"
                        >
                          <FaTrash className="text-[11px]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Withdrawal Requests</h3>
              {!walletSnapshot || walletSnapshot.withdrawals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No withdrawal requests yet.</p>
              ) : (
                <div className="space-y-2">
                  {walletSnapshot.withdrawals.map((request) => (
                    <div
                      key={request.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-background/45 px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-medium text-foreground">{request.status}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {request.reference} • {new Date(request.createdAt).toLocaleString()}
                        </p>
                        {request.failureReason ? (
                          <p className="text-[11px] text-red-300">{request.failureReason}</p>
                        ) : null}
                      </div>
                      <p className="text-xs font-semibold text-foreground">
                        {formatListingPrice(request.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
        ) : null}

        {isTournamentModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
            <button
              type="button"
              onClick={closeTournamentModal}
              className="absolute inset-0 h-full w-full cursor-default"
              aria-label="Close tournament registration modal"
            />
            <section className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  {selectedTrack === "FREELANCE_GAMER" ? "Freelance Gamer Registration" : "Gamer Guild Registration"}
                </h2>
                <button
                  type="button"
                  onClick={closeTournamentModal}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                  aria-label="Close"
                >
                  <FaTimes />
                </button>
              </div>

              {selectedTrack === "FREELANCE_GAMER" ? (
                <div className="mt-4 space-y-3">
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="radio"
                      checked={useGhostUsername}
                      onChange={() => setUseGhostUsername(true)}
                    />
                    Use my Ghost username
                  </label>
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="radio"
                      checked={!useGhostUsername}
                      onChange={() => setUseGhostUsername(false)}
                    />
                    Use a unique tournament name
                  </label>
                  {!useGhostUsername ? (
                    <input
                      value={freelancePlayerName}
                      onChange={(event) => setFreelancePlayerName(event.target.value)}
                      placeholder="Tournament player name"
                      className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                    />
                  ) : null}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="radio"
                      checked={useDefaultGuildName}
                      onChange={() => setUseDefaultGuildName(true)}
                    />
                    Use my default account username as guild name
                  </label>
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="radio"
                      checked={!useDefaultGuildName}
                      onChange={() => setUseDefaultGuildName(false)}
                    />
                    Use a custom guild name
                  </label>
                  {!useDefaultGuildName ? (
                    <input
                      value={guildName}
                      onChange={(event) => setGuildName(event.target.value)}
                      placeholder="Guild name"
                      className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                    />
                  ) : null}
                  <input
                    value={guildRepresentativeName}
                    onChange={(event) => setGuildRepresentativeName(event.target.value)}
                    placeholder="Representative player name"
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmTournamentRegistration}
                disabled={Boolean(registeringTournamentId)}
                className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:opacity-60"
              >
                {registeringTournamentId ? "Registering..." : "Register"}
              </button>
            </section>
          </div>
        ) : null}

        {activeTab === "settings" ? (
          <section className="space-y-4 rounded-2xl border border-white/10 bg-background/55 p-5">
            <header>
              <h2 className="inline-flex items-center gap-2 text-lg font-medium text-foreground">
                <FaUserCog className="text-cyan-300" /> Account Settings
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Personal preferences and account-level controls.
              </p>
            </header>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Theme Preference</h3>
              <p className="text-xs text-muted-foreground">
                Pick your dashboard look. Theme is saved in this browser.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleThemeChange("ghost-dark")}
                  className={`rounded-xl px-3 py-2 text-xs ${
                    themePreference === "ghost-dark"
                      ? "bg-primary font-medium text-primary-foreground"
                      : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                  }`}
                >
                  Ghost Dark
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeChange("midnight")}
                  className={`rounded-xl px-3 py-2 text-xs ${
                    themePreference === "midnight"
                      ? "bg-primary font-medium text-primary-foreground"
                      : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                  }`}
                >
                  Midnight Blue
                </button>
              </div>
            </article>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Social Links</h3>
              <p className="text-xs text-muted-foreground">
                Manage links shown on your public profile.
              </p>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Social links</p>
                  <button
                    type="button"
                    onClick={addSocialDraft}
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-xs text-foreground hover:bg-white/10"
                  >
                    Add Social
                  </button>
                </div>

                {socialsDraft.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No socials yet.</p>
                ) : (
                  <div className="space-y-2">
                    {socialsDraft.map((social, index) => (
                      <div
                        key={`${index}-${social.label}`}
                        className="grid grid-cols-[auto_1fr_auto] items-center gap-2"
                      >
                        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-background/60 text-sm">
                          {detectSocialPlatform(social.url)?.icon || <FaPlusSquare className="text-muted-foreground" />}
                        </div>
                        <input
                          value={social.url}
                          onChange={(event) => updateSocialDraft(index, "url", event.target.value)}
                          placeholder="Paste YouTube, Instagram, X, Twitch, Discord, or TikTok link"
                          className="rounded-lg border border-white/15 bg-background/60 px-2.5 py-2 text-xs text-foreground outline-none focus:border-blue-300/50"
                        />
                        <button
                          type="button"
                          onClick={() => removeSocialDraft(index)}
                          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs text-foreground hover:bg-white/10"
                        >
                          <FaTrash className="sm:hidden" />
                          <span className="hidden sm:inline">Remove</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSavingProfile}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSavingProfile ? "Saving..." : "Save Profile Links"}
                </button>
              </div>
            </article>

            <article className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="text-sm font-medium text-foreground">Payout Details</h3>
              <p className="text-xs text-muted-foreground">
                Enter payout details manually. You can update these details anytime.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs text-muted-foreground">Bank Name</span>
                  <input
                    value={payoutBankName}
                    onChange={(event) => setPayoutBankName(event.target.value)}
                    placeholder="e.g. Access Bank"
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-muted-foreground">Account Number</span>
                  <input
                    value={payoutAccountNumber}
                    onChange={(event) =>
                      setPayoutAccountNumber(event.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="0123456789"
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-muted-foreground">Account Name</span>
                  <input
                    value={payoutAccountName}
                    onChange={(event) => setPayoutAccountName(event.target.value)}
                    placeholder="Name on bank account"
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs text-muted-foreground">Bank Code (optional)</span>
                  <input
                    value={payoutBankCode}
                    onChange={(event) => setPayoutBankCode(event.target.value)}
                    placeholder="Optional internal note"
                    className="w-full rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSavePayoutSettings}
                  disabled={isSavingPayout}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSavingPayout ? "Saving..." : "Save Payout Details"}
                </button>
                {profile?.payoutUpdatedAt ? (
                  <p className="text-xs text-muted-foreground">
                    Last updated: {new Date(profile.payoutUpdatedAt).toLocaleString()}
                  </p>
                ) : null}
              </div>

              {payoutSaveSuccess ? <p className="text-xs text-emerald-300">{payoutSaveSuccess}</p> : null}
              {payoutSaveError ? <p className="text-xs text-red-300">{payoutSaveError}</p> : null}
            </article>

            <article className="space-y-3 rounded-xl border border-red-500/25 bg-red-500/8 p-4">
              <h3 className="text-sm font-medium text-red-100">Danger Zone</h3>
              <p className="text-xs text-red-200/90">
                Deleting your account permanently removes your profile, listings, and order history.
              </p>
              <button
                type="button"
                onClick={openDeleteModal}
                className="inline-flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-100 hover:bg-red-500/25"
              >
                <FaTrash className="text-[10px]" />
                Delete Account
              </button>
            </article>
          </section>
        ) : null}
      </section>
      {isDeleteModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeDeleteModal}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close delete account modal"
          />
          <section className="relative w-full max-w-md rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">Delete your account</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us why you want to delete your Ghost account.
            </p>
            <div className="mt-4 space-y-2">
              <textarea
                value={deleteReason}
                onChange={(event) => setDeleteReason(event.target.value)}
                rows={4}
                placeholder="Share your reason..."
                className="w-full resize-none rounded-xl border border-white/15 bg-background/60 px-3 py-2 text-sm text-foreground outline-none focus:border-red-300/50"
              />
              {deleteError ? <p className="text-xs text-red-300">{deleteError}</p> : null}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeletingAccount}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeletingAccount}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-red-500/90 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeletingAccount ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {isDeleteListingModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeDeleteListingModal}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close delete listing modal"
          />
          <section className="relative w-full max-w-md rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">Delete this listing?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This action is permanent and removes the selected listing from the marketplace.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={closeDeleteListingModal}
                disabled={pendingDeleteListingId ? busyListingId === pendingDeleteListingId : false}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteListing}
                disabled={!pendingDeleteListingId || (pendingDeleteListingId ? busyListingId === pendingDeleteListingId : false)}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-red-500/90 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingDeleteListingId && busyListingId === pendingDeleteListingId ? "Deleting..." : "Delete Listing"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {isDeleteWalletTransactionModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeDeleteWalletTransactionModal}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close delete transaction modal"
          />
          <section className="relative w-full max-w-md rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">Delete transaction?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This removes the selected transaction from your wallet history.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={closeDeleteWalletTransactionModal}
                disabled={isDeletingWalletTransaction}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteWalletTransaction}
                disabled={!pendingDeleteWalletTransactionId || isDeletingWalletTransaction}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-red-500/90 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeletingWalletTransaction ? "Deleting..." : "Delete"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {isClearWalletTransactionsModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <button
            type="button"
            onClick={closeClearWalletTransactionsModal}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close clear transactions modal"
          />
          <section className="relative w-full max-w-md rounded-2xl border border-white/10 bg-card/95 p-5 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-semibold text-foreground">Delete withdrawal history?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This only clears withdrawal history entries. Sale credit records are kept.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={closeClearWalletTransactionsModal}
                disabled={isClearingWalletTransactions}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-foreground hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmClearWalletTransactions}
                disabled={isClearingWalletTransactions}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-red-500/90 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isClearingWalletTransactions ? "Deleting..." : "Delete All"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function TabButton({
  active,
  label,
  icon,
  onClick,
  showAlertDot = false,
}: {
  active: boolean;
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  showAlertDot?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex shrink-0 snap-start items-center gap-2 rounded-xl px-3 py-2 text-xs sm:px-4 sm:text-sm ${
        active
          ? "bg-primary font-medium text-primary-foreground"
          : "border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
      }`}
    >
      {showAlertDot ? (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 inline-flex h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.25)] animate-pulse"
        />
      ) : null}
      {icon}
      {label}
    </button>
  );
}
