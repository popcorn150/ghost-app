"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { completeMyProfile, fetchMyProfile } from "@/lib/api/profile";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(24, "Username must not exceed 24 characters")
    .regex(/^[^\s/]+$/, 'Special characters allowed, but no spaces or "/"'),
});

type UsernameForm = z.infer<typeof usernameSchema>;

export default function OnboardingPage() {
  const router = useRouter();
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const form = useForm<UsernameForm>({
    resolver: zodResolver(usernameSchema),
    defaultValues: {
      username: "",
    },
  });

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(buildLoginRedirect("/onboarding"));
          return;
        }

        const profile = await fetchMyProfile(session.access_token);

        if (!mounted) {
          return;
        }

        if (profile.status === "ACTIVE") {
          router.replace("/dashboard");
          return;
        }

        if (profile.username) {
          form.setValue("username", profile.username);
        }
      } catch (error) {
        if (mounted) {
          setApiError(error instanceof Error ? error.message : "Failed to load profile");
        }
      } finally {
        if (mounted) {
          setIsLoadingProfile(false);
        }
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [form, router]);

  const onSubmit = form.handleSubmit(async (values) => {
    setApiError(null);

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace(buildLoginRedirect("/onboarding"));
        return;
      }

      await completeMyProfile(session.access_token, values.username);
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Failed to complete profile");
    }
  });

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-3 py-14 sm:px-10">
      <section className="w-full py-1 sm:py-2">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">Onboarding</p>
        <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">
          Choose your Ghost username
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
          This is required once. Special characters are allowed, but no spaces or &quot/&quot.
        </p>

        {isLoadingProfile ? (
          <div className="mt-8 space-y-3">
            <div className="ghost-skeleton h-12 max-w-md" />
            <div className="ghost-skeleton h-12 max-w-md" />
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 max-w-md space-y-4">
            <div className="space-y-2">
              <label htmlFor="username" className="text-sm text-foreground/90">
                Username
              </label>
              <input
                id="username"
                type="text"
                placeholder="ghost.player+pro"
                autoComplete="username"
                className="w-full rounded-xl border border-white/15 bg-background/55 px-4 py-3 text-sm text-foreground outline-none focus:border-blue-300/50"
                {...form.register("username")}
              />
              {form.formState.errors.username ? (
                <p className="text-sm text-red-300">{form.formState.errors.username.message}</p>
              ) : null}
            </div>

            {apiError ? <p className="text-sm text-red-300">{apiError}</p> : null}

            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {form.formState.isSubmitting ? "Saving..." : "Complete Profile"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
