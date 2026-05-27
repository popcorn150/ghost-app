"use client";

import { getSupabaseClient } from "@/lib/supabase/client";

function storageBucketName() {
  const bucket = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET;

  if (!bucket) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET");
  }

  return bucket;
}

function profileStorageBucketName() {
  return process.env.NEXT_PUBLIC_SUPABASE_PROFILE_BUCKET || "profile-avatars";
}

function tournamentStorageBucketName() {
  return process.env.NEXT_PUBLIC_SUPABASE_TOURNAMENT_BUCKET || storageBucketName();
}

function safeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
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

export async function uploadProfileAvatar(file: File, userId: string) {
  const supabase = getSupabaseClient();
  const bucket = profileStorageBucketName();
  const path = `${userId}/${Date.now()}-${safeFileName(file.name)}`;

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type || "image/jpeg",
  });

  if (uploadError) {
    throw new Error(`Profile avatar upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  if (!data.publicUrl) {
    throw new Error("Failed to get profile avatar public URL.");
  }

  return data.publicUrl;
}

export async function uploadTournamentImage(file: File, userId: string) {
  const supabase = getSupabaseClient();
  const bucket = tournamentStorageBucketName();
  const path = `tournaments/${userId}/${Date.now()}-${safeFileName(file.name)}`;

  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type || "image/jpeg",
  });

  if (uploadError) {
    throw new Error(`Tournament image upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  if (!data.publicUrl) {
    throw new Error("Failed to get tournament image public URL.");
  }

  return data.publicUrl;
}
