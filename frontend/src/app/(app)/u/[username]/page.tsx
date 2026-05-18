"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  FaDiscord,
  FaInstagram,
  FaLink,
  FaTiktok,
  FaTrophy,
  FaTwitch,
  FaTwitter,
  FaUpload,
  FaUserCircle,
  FaYoutube,
} from "react-icons/fa";
import { AchievementGrid } from "@/components/shared/achievement-grid";
import { RiskBadge } from "@/components/shared/risk-badge";
import {
  fetchPublicAchievements,
  type AchievementsResponse,
} from "@/lib/api/achievements";
import { formatListingPrice } from "@/lib/api/listings";
import { fetchPublicProfileByUsername, type PublicProfile } from "@/lib/api/public-profile";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";

function getSocialIcon(url: string) {
  const normalized = url.trim().toLowerCase();

  if (normalized.includes("youtube.com") || normalized.includes("youtu.be")) {
    return <FaYoutube className="text-red-300" />;
  }
  if (normalized.includes("instagram.com")) {
    return <FaInstagram className="text-pink-300" />;
  }
  if (normalized.includes("x.com") || normalized.includes("twitter.com")) {
    return <FaTwitter className="text-sky-300" />;
  }
  if (normalized.includes("twitch.tv")) {
    return <FaTwitch className="text-violet-300" />;
  }
  if (normalized.includes("discord.gg") || normalized.includes("discord.com")) {
    return <FaDiscord className="text-indigo-300" />;
  }
  if (normalized.includes("tiktok.com")) {
    return <FaTiktok className="text-foreground" />;
  }

  return <FaLink className="text-muted-foreground" />;
}

export default function PublicUserProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username || "");
  const router = useRouter();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [achievementSummary, setAchievementSummary] =
    useState<AchievementsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(buildLoginRedirect(`/u/${encodeURIComponent(username)}`));
          return;
        }

        const achievementsPromise = fetchPublicAchievements(username, session.access_token);

        const [nextProfile, achievements] = await Promise.all([
          fetchPublicProfileByUsername(username, session.access_token),
          achievementsPromise,
        ]);

        if (!mounted) {
          return;
        }

        setProfile(nextProfile);
        setAchievementSummary(achievements);
        setError(null);
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load profile.");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    if (username) {
      load();
    } else {
      setIsLoading(false);
      setError("Invalid username.");
    }

    return () => {
      mounted = false;
    };
  }, [router, username]);

  const availableUploads = useMemo(
    () => (profile ? profile.uploads.filter((item) => item.status === "AVAILABLE") : []),
    [profile],
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-3 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Public Seller Profile</p>
          <Link
            href="/marketplace"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-foreground hover:bg-white/10"
          >
            Back to Marketplace
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="ghost-skeleton h-24" />
            <div className="ghost-skeleton h-40" />
            <div className="ghost-skeleton h-56" />
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}

        {!isLoading && !error && profile ? (
          <>
            <header className="rounded-2xl border border-white/10 bg-background/50 p-5">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-background/60">
                  {profile.profilePicUrl ? (
                    <Image
                      src={profile.profilePicUrl}
                      alt={profile.username}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <FaUserCircle className="text-5xl text-foreground/65" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-semibold text-foreground">@{profile.username}</h1>
                    <RiskBadge riskLevel={profile.riskLevel} className="text-xs" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {profile.bio || "No bio yet."}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <article className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs text-muted-foreground">Uploads</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">{profile.stats.uploads}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs text-muted-foreground">Sold</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">{profile.stats.sold}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs text-muted-foreground">Bought</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">{profile.stats.bought}</p>
                </article>
                <article className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <FaTrophy className="text-[10px]" /> Achievements
                  </p>
                  <p className="mt-1 text-lg font-semibold text-foreground">
                    {achievementSummary?.unlockedCount ?? profile.achievementsCount}
                  </p>
                </article>
              </div>

              {profile.socials.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.socials.map((social, index) => (
                    <a
                      key={`${social.label}-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label={social.label || "Social link"}
                      title={social.label || social.url}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-foreground hover:bg-white/10"
                    >
                      {getSocialIcon(social.url)}
                    </a>
                  ))}
                </div>
              ) : null}
            </header>

            <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-5">
              <header>
                <h2 className="inline-flex items-center gap-2 text-base font-medium text-foreground">
                  <FaTrophy className="text-sm text-cyan-300" /> Claimed Achievements
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Public milestones earned by {profile.username}
                </p>
              </header>
              <AchievementGrid
                achievementItems={achievementSummary?.items}
                soldCount={profile.stats.sold}
                claimedOnly
                showClaimedSection={false}
                shareUsername={profile.username}
              />
            </section>

            <section className="space-y-3 rounded-2xl border border-white/10 bg-background/50 p-5">
              <header>
                <h2 className="inline-flex items-center gap-2 text-base font-medium text-foreground">
                  <FaUpload className="text-sm text-blue-300" /> Uploaded Listings
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Showing currently available uploads from this seller.
                </p>
              </header>

              {availableUploads.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active uploads yet.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {availableUploads.map((upload) => {
                    const cover = upload.screenshots[0];

                    return (
                      <article key={upload.id} className="overflow-hidden rounded-xl border border-white/10 bg-card/65">
                        <div className="h-36 w-full bg-linear-to-br from-blue-500/20 via-cyan-300/10 to-transparent">
                          {cover ? (
                            <Image
                              src={cover}
                              alt={upload.title}
                              width={600}
                              height={144}
                              className="h-full w-full object-cover opacity-80"
                              unoptimized
                            />
                          ) : null}
                        </div>

                        <div className="space-y-2 p-3">
                          <h3 className="line-clamp-1 text-sm font-medium text-foreground">{upload.title}</h3>
                          <p className="line-clamp-2 text-xs text-muted-foreground">{upload.description}</p>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">
                                {upload.genre}
                              </span>
                              <RiskBadge riskLevel={profile.riskLevel} />
                            </div>
                            <span className="text-sm font-semibold text-foreground">{formatListingPrice(upload.price)}</span>
                          </div>
                          <Link
                            href={`/marketplace/${upload.id}`}
                            className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
                          >
                            View Listing
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </section>
    </main>
  );
}
