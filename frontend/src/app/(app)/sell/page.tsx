"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ChangeEvent } from "react";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { createAccount } from "@/lib/api/accounts";
import { getSupabaseClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const MAX_SCREENSHOTS = 10;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_SCREENSHOT_WIDTH = 1600;
const IMAGE_QUALITY = 0.82;

type UploadedScreenshot = {
  id: string;
  name: string;
  dataUrl: string;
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
  credentials: z.array(credentialSchema).min(1, "Add at least one credential entry"),
});

type SellFormValues = z.infer<typeof sellSchema>;

function compressImageToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      const { width, height } = image;

      const ratio = width > MAX_SCREENSHOT_WIDTH ? MAX_SCREENSHOT_WIDTH / width : 1;
      const targetWidth = Math.round(width * ratio);
      const targetHeight = Math.round(height * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Failed to process screenshot file."));
        return;
      }

      context.drawImage(image, 0, 0, targetWidth, targetHeight);
      const dataUrl = canvas.toDataURL("image/jpeg", IMAGE_QUALITY);
      URL.revokeObjectURL(objectUrl);
      resolve(dataUrl);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to read screenshot file."));
    };

    image.src = objectUrl;
  });
}

export default function SellPage() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [uploadedScreenshots, setUploadedScreenshots] = useState<UploadedScreenshot[]>([]);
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

  const handleScreenshotUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);

    if (files.length === 0) {
      return;
    }

    setScreenshotError(null);

    if (uploadedScreenshots.length + files.length > MAX_SCREENSHOTS) {
      setScreenshotError(`You can upload up to ${MAX_SCREENSHOTS} screenshots.`);
      event.target.value = "";
      return;
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setScreenshotError("Only image files are allowed for screenshots.");
        event.target.value = "";
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setScreenshotError("Each screenshot must be 5MB or smaller.");
        event.target.value = "";
        return;
      }
    }

    try {
      const next = await Promise.all(
        files.map(async (file) => ({
          id: crypto.randomUUID(),
          name: file.name,
          dataUrl: await compressImageToDataUrl(file),
        })),
      );

      setUploadedScreenshots((prev) => [...prev, ...next]);
    } catch (error) {
      setScreenshotError(error instanceof Error ? error.message : "Failed to process screenshot.");
    } finally {
      event.target.value = "";
    }
  };

  const removeScreenshot = (id: string) => {
    setUploadedScreenshots((prev) => prev.filter((item) => item.id !== id));
    setScreenshotError(null);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null);

    if (uploadedScreenshots.length === 0) {
      setScreenshotError("Upload at least one screenshot.");
      return;
    }

    try {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace("/login");
        return;
      }

      const created = await createAccount(session.access_token, {
        title: values.title,
        description: values.description,
        price: values.priceNaira * 100,
        genre: values.genre,
        screenshots: uploadedScreenshots.map((item) => item.dataUrl),
        credentials: values.credentials.map((item: { label: string; value: string }) => ({
          label: item.label.trim(),
          value: item.value.trim(),
        })),
      });

      router.replace(`/marketplace/${created.id}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Failed to create listing");
    }
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-6 py-10 sm:px-10">
      <section className="space-y-6 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Seller Flow</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">Create Listing</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Upload a gaming account so other authenticated users can discover and buy it.
            </p>
          </div>

          <Link
            href="/marketplace"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
          >
            Back to Marketplace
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
              placeholder="Add account level, inventory highlights, rank, skins, and transfer details..."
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
              Upload up to {MAX_SCREENSHOTS} images. Max 5MB each (auto-compressed on upload).
            </p>

            {uploadedScreenshots.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {uploadedScreenshots.map((shot) => (
                  <div key={shot.id} className="overflow-hidden rounded-xl border border-white/10 bg-background/45">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.dataUrl} alt={shot.name} className="h-40 w-full object-cover" />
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
              <h2 className="text-sm font-medium text-foreground">Credentials</h2>
              <button
                type="button"
                onClick={() => credentials.append({ label: "", value: "" })}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-foreground hover:bg-white/10"
              >
                Add credential
              </button>
            </div>

            <div className="space-y-4">
              {credentials.fields.map((field, index) => (
                <div key={field.id} className="rounded-xl border border-white/10 bg-background/45 p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-2">
                      <span className="text-xs text-foreground/80">Label</span>
                      <input
                        {...form.register(`credentials.${index}.label`)}
                        placeholder="name"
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
                        placeholder="credential value"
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
              {form.formState.isSubmitting ? "Publishing..." : "Publish Listing"}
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
