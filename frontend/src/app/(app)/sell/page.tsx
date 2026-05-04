"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ChangeEvent } from "react";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FaDiceD20, FaGamepad, FaInfoCircle } from "react-icons/fa";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { createAccount } from "@/lib/api/accounts";
import { fetchWalletConfig, type WalletConfig } from "@/lib/api/wallet";
import { buildLoginRedirect } from "@/features/auth/login-redirect";
import { getSupabaseClient } from "@/lib/supabase/client";
import { uploadListingScreenshot } from "@/lib/supabase/storage";

export const dynamic = "force-dynamic";

const MAX_SCREENSHOTS = 10;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

type UploadedScreenshot = {
  id: string;
  name: string;
  file: File;
  previewUrl: string;
};

const credentialSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(64),
  value: z.string().trim().min(1, "Value is required").max(512),
});

const sellSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(120),
  description: z.string().trim().min(20, "Description is too short"),
  priceNaira: z.number().int().min(1, "Price must be at least 1 NGN"),
  genre: z.string().trim().min(2, "Genre is required").max(60),
  credentials: z.array(credentialSchema).min(1, "Add at least one delivery detail"),
});

type SellFormValues = z.infer<typeof sellSchema>;

export default function SellPage() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [uploadedScreenshots, setUploadedScreenshots] = useState<UploadedScreenshot[]>([]);
  const [walletConfig, setWalletConfig] = useState<WalletConfig | null>(null);
  const [walletConfigError, setWalletConfigError] = useState<string | null>(null);
  const [isFeeCalculating, setIsFeeCalculating] = useState(false);
  const router = useRouter();

  const form = useForm<SellFormValues>({
    resolver: zodResolver(sellSchema),
    defaultValues: {
      title: "",
      description: "",
      priceNaira: 0,
      genre: "",
      credentials: [{ label: "", value: "" }],
    },
  });

  const credentials = useFieldArray({
    control: form.control,
    name: "credentials",
  });

  useEffect(() => {
    return () => {
      uploadedScreenshots.forEach((shot) => URL.revokeObjectURL(shot.previewUrl));
    };
  }, [uploadedScreenshots]);

  useEffect(() => {
    let mounted = true;

    const loadWalletConfig = async () => {
      try {
        const supabase = getSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          return;
        }

        const config = await fetchWalletConfig(session.access_token);
        if (mounted) {
          setWalletConfig(config);
          setWalletConfigError(null);
        }
      } catch (error) {
        if (mounted) {
          setWalletConfigError(error instanceof Error ? error.message : "Failed to load fee config.");
        }
      }
    };

    loadWalletConfig();

    return () => {
      mounted = false;
    };
  }, []);

  const priceNaira = form.watch("priceNaira");

  useEffect(() => {
    if (!walletConfig) return;

    setIsFeeCalculating(true);
    const timeoutId = window.setTimeout(() => setIsFeeCalculating(false), 350);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [priceNaira, walletConfig]);

  const priceKobo = Number.isFinite(priceNaira) && priceNaira > 0 ? Math.floor(priceNaira * 100) : 0;
  const platformFeeKobo = walletConfig
    ? Math.floor((priceKobo * walletConfig.platformFeeBps) / 10_000)
    : 0;
  const sellerNetKobo = Math.max(0, priceKobo - platformFeeKobo);
  const targetNetNaira = Number.isFinite(priceNaira) && priceNaira > 0 ? Math.floor(priceNaira) : 0;
  const requiredGrossKobo =
    walletConfig && walletConfig.platformFeeBps < 10_000
      ? Math.ceil((targetNetNaira * 100 * 10_000) / (10_000 - walletConfig.platformFeeBps))
      : 0;

  const handleScreenshotUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);

    if (files.length === 0) {
      return;
    }

    setScreenshotError(null);

    if (uploadedScreenshots.length + files.length > MAX_SCREENSHOTS) {
      const message = `You can upload up to ${MAX_SCREENSHOTS} screenshots.`;
      setScreenshotError(message);
      toast.error(message);
      event.target.value = "";
      return;
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        const message = "Only image files are allowed for screenshots.";
        setScreenshotError(message);
        toast.error(message);
        event.target.value = "";
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        const message = "Each screenshot must be 5MB or smaller.";
        setScreenshotError(message);
        toast.error(message);
        event.target.value = "";
        return;
      }
    }

    const next = files.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setUploadedScreenshots((prev) => [...prev, ...next]);
    event.target.value = "";
  };

  const removeScreenshot = (id: string) => {
    setUploadedScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
    setScreenshotError(null);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null);

    if (uploadedScreenshots.length === 0) {
      const message = "Upload at least one screenshot.";
      setScreenshotError(message);
      toast.error(message);
      return;
    }

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token || !session.user?.id) {
        router.replace(buildLoginRedirect("/sell"));
        return;
      }

      const screenshotUrls = await Promise.all(
        uploadedScreenshots.map((item) => uploadListingScreenshot(item.file, session.user.id)),
      );

      const created = await createAccount(session.access_token, {
        title: values.title,
        description: values.description,
        price: values.priceNaira * 100,
        genre: values.genre,
        screenshots: screenshotUrls,
        credentials: values.credentials.map((item: { label: string; value: string }) => ({
          label: item.label.trim(),
          value: item.value.trim(),
        })),
      });

      toast.success("Listing published", {
        description: "Your listing is now live in the catalog.",
      });
      router.replace(`/marketplace/${created.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create listing";
      setSubmitError(message);
      toast.error(message);
    }
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-3 py-10 sm:px-10">
      <section className="space-y-6 py-1 sm:py-2">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Publisher Flow</p>
            <h1 className="mt-2 inline-flex items-center gap-2 text-3xl font-semibold text-foreground sm:text-4xl">
              <FaGamepad className="text-cyan-300" />
              Create Listing
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Publish a gaming-related listing so authenticated users can review it and check out securely.
            </p>
          </div>

          <Link
            href="/marketplace"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
          >
            Back to Listings
          </Link>
        </header>

        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm text-foreground/90">Title</span>
              <input
                {...form.register("title")}
                placeholder="Elden Ring Endgame Account"
                className="w-full rounded-xl border border-white/15 bg-background/55 px-4 py-3 text-sm text-foreground outline-none focus:border-blue-300/50"
              />
              {form.formState.errors.title ? (
                <p className="text-xs text-red-300">{form.formState.errors.title.message}</p>
              ) : null}
            </label>

            <label className="space-y-2">
              <span className="text-sm text-foreground/90">Genre</span>
              <input
                {...form.register("genre")}
                placeholder="RPG"
                className="w-full rounded-xl border border-white/15 bg-background/55 px-4 py-3 text-sm text-foreground outline-none focus:border-blue-300/50"
              />
              {form.formState.errors.genre ? (
                <p className="text-xs text-red-300">{form.formState.errors.genre.message}</p>
              ) : null}
            </label>
          </div>

          <label className="block space-y-2">
            <span className="text-sm text-foreground/90">Description</span>
            <textarea
              {...form.register("description")}
              rows={5}
              placeholder="Add key item details, inventory highlights, rank, skins, and any relevant delivery notes..."
              className="w-full rounded-xl border border-white/15 bg-background/55 px-4 py-3 text-sm text-foreground outline-none focus:border-blue-300/50"
            />
            {form.formState.errors.description ? (
              <p className="text-xs text-red-300">{form.formState.errors.description.message}</p>
            ) : null}
          </label>

          <label className="block max-w-xs space-y-2">
            <span className="text-sm text-foreground/90">Price (NGN)</span>
            <input
              type="number"
              min={1}
              {...form.register("priceNaira", { valueAsNumber: true })}
              className="w-full rounded-xl border border-white/15 bg-background/55 px-4 py-3 text-sm text-foreground outline-none focus:border-blue-300/50"
            />
            {form.formState.errors.priceNaira ? (
              <p className="text-xs text-red-300">{form.formState.errors.priceNaira.message}</p>
            ) : null}
          </label>

          <motion.article
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="steam-panel space-y-2 rounded-xl p-4"
          >
            <h2 className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
              <FaDiceD20 className="text-cyan-300" />
              Payout Preview
            </h2>
            <p className="text-xs text-muted-foreground">
              Platform maintenance fee is{" "}
              {walletConfig ? `${walletConfig.platformFeePercent}%` : "configured on backend"} per completed sale.
            </p>
            {walletConfigError ? <p className="text-xs text-red-300">{walletConfigError}</p> : null}
            {isFeeCalculating ? (
              <p className="text-xs text-muted-foreground">Calculating fees...</p>
            ) : (
              <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                <p>Listing price: ₦{(priceKobo / 100).toLocaleString()}</p>
                <p>Platform fee: ₦{(platformFeeKobo / 100).toLocaleString()}</p>
                <p className="font-medium text-foreground">
                  You receive: ₦{(sellerNetKobo / 100).toLocaleString()}
                </p>
                {walletConfig && targetNetNaira > 0 ? (
                  <p>
                    To receive ₦{targetNetNaira.toLocaleString()}, list at about ₦
                    {(requiredGrossKobo / 100).toLocaleString()}.
                  </p>
                ) : null}
              </div>
            )}
            <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <FaInfoCircle className="text-[10px]" />
              Fees are deducted when the sale completes, before wallet credit.
            </p>
          </motion.article>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-background/45 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-foreground">Screenshots</h2>
              <label className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-foreground hover:bg-white/10">
                Upload images
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleScreenshotUpload}
                  className="hidden"
                />
              </label>
            </div>

            <p className="text-xs text-muted-foreground">
              Upload up to {MAX_SCREENSHOTS} images. Max 5MB each. Images are stored in Supabase Storage.
            </p>

            {uploadedScreenshots.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {uploadedScreenshots.map((shot) => (
                  <div key={shot.id} className="overflow-hidden rounded-xl border border-white/10 bg-background/45">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.previewUrl} alt={shot.name} className="h-40 w-full object-cover" />
                    <div className="flex items-center justify-between gap-3 p-2">
                      <p className="truncate text-xs text-muted-foreground">{shot.name}</p>
                      <button
                        type="button"
                        onClick={() => removeScreenshot(shot.id)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {screenshotError ? <p className="text-xs text-red-300">{screenshotError}</p> : null}
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-background/45 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-foreground">Delivery Details</h2>
              <button
                type="button"
                onClick={() => credentials.append({ label: "", value: "" })}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-foreground hover:bg-white/10"
              >
                Add detail
              </button>
            </div>

            <div className="space-y-4">
              {credentials.fields.map((field, index) => (
                <div key={field.id} className="rounded-xl border border-white/10 bg-background/45 p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-2">
                      <span className="text-xs text-foreground/80">Detail Label</span>
                      <input
                        {...form.register(`credentials.${index}.label`)}
                        placeholder="Username / Player ID / Email"
                        className="w-full rounded-lg border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                      />
                      {form.formState.errors.credentials?.[index]?.label ? (
                        <p className="text-xs text-red-300">
                          {form.formState.errors.credentials[index]?.label?.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-2">
                      <span className="text-xs text-foreground/80">Value</span>
                      <input
                        {...form.register(`credentials.${index}.value`)}
                        placeholder="Enter delivery value"
                        className="w-full rounded-lg border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-blue-300/50"
                      />
                      {form.formState.errors.credentials?.[index]?.value ? (
                        <p className="text-xs text-red-300">
                          {form.formState.errors.credentials[index]?.value?.message}
                        </p>
                      ) : null}
                    </label>
                  </div>

                  {credentials.fields.length > 1 ? (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => credentials.remove(index)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Remove entry
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {typeof form.formState.errors.credentials?.message === "string" ? (
              <p className="text-xs text-red-300">{form.formState.errors.credentials.message}</p>
            ) : null}
          </div>

          {submitError ? <p className="text-sm text-red-300">{submitError}</p> : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {form.formState.isSubmitting ? "Uploading & Publishing..." : "Publish Listing"}
            </button>

            <Link
              href="/dashboard"
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm text-foreground hover:bg-white/10"
            >
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </main>
  );
}
