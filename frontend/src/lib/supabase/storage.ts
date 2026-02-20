"use client";

import { getSupabaseClient } from "@/lib/supabase/client";

function storageBucketName() {
  const bucket = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET;

  if (!bucket) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET");
  }

  return bucket;
}

export async function uploadListingScreenshot(file: File, userId: string) {
  const supabase = getSupabaseClient();
  const bucket = storageBucketName();
  const path = `${userId}/${file.name}`;

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || "image/jpeg",
  });

  if (uploadError) {
    throw new Error(`Screenshot upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);

  if (!data.publicUrl) {
    throw new Error("Failed to get screenshot public URL.");
  }

  return data.publicUrl;
}
