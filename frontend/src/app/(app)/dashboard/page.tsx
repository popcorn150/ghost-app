"use client";

import { useEffect, useState } from "react";
import { FaGlobe, FaPlusSquare, FaShieldAlt, FaUserCog } from "react-icons/fa";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/logout-button";
import { fetchMyProfile, type ProfileMe } from "@/lib/api/profile";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const [profile, setProfile] = useState<ProfileMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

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
            setIsLoading(false);
          }
          return;
        }

        const me = await fetchMyProfile(session.access_token);

        if (mounted) {
          if (me.status === "INCOMPLETE") {
            router.replace("/onboarding");
            return;
          }
          setProfile(me);
          setError(null);
        }
      } catch (loadError) {
        if (mounted) {
          const message =
            loadError instanceof Error
              ? loadError.message
              : "Failed to verify backend auth.";
          setError(message);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl px-6 py-12 sm:px-10">
      <section className="w-full space-y-8 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              Private Area
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
              Dashboard
            </h1>
          </div>
          <LogoutButton />
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs text-emerald-300">
              <FaUserCog />
              Account Controls
            </div>
            <p className="text-sm text-muted-foreground">
              Manage your personal profile and seller settings here.
            </p>
          </article>

          <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-400/15 px-3 py-1 text-xs text-blue-300">
              <FaShieldAlt />
              Backend Guard Check
            </div>
            <p className="text-sm text-muted-foreground">
              `/profile/me` is called with your bearer token to confirm backend auth.
            </p>
          </article>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
            <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
              <FaPlusSquare className="text-blue-300" />
              Manage Listings
            </div>
            <p className="text-sm text-muted-foreground">
              Create, edit, and control listing visibility from your private dashboard.
            </p>
            <Link
              href="/sell"
              className="mt-4 inline-flex rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Create Listing
            </Link>
          </article>

          <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
            <div className="mb-2 inline-flex items-center gap-2 text-sm text-foreground">
              <FaGlobe className="text-cyan-300" />
              Public Marketplace
            </div>
            <p className="text-sm text-muted-foreground">
              Buyers discover listings in the marketplace, separate from dashboard controls.
            </p>
          </article>

          <article className="rounded-2xl border border-white/10 bg-background/55 p-5">
            <Link
              href="/marketplace"
              className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
            >
              Visit Marketplace
            </Link>
          </article>
        </section>

        <section className="rounded-2xl border border-white/10 bg-background/55 p-5">
          <h2 className="text-sm font-medium text-foreground">Current User</h2>

          {isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">Checking backend session...</p>
          ) : null}

          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

          {profile ? (
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">ID</dt>
                <dd className="mt-1 break-all text-foreground">{profile.id}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-1 break-all text-foreground">{profile.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Profile Status</dt>
                <dd className="mt-1 text-foreground">{profile.status}</dd>
              </div>
            </dl>
          ) : null}
        </section>
      </section>
    </main>
  );
}
