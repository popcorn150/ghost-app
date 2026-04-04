function parseBoolean(value: string | undefined, fallback = false) {
  if (value === undefined || value === "") return fallback;
  const normalized = value.trim().replace(/^['"]|['"]$/g, "").toLowerCase();
  return ["1", "true", "yes", "on"].includes(normalized);
}

export const FEATURE_ACHIEVEMENTS = parseBoolean(
  process.env.NEXT_PUBLIC_FEATURE_ACHIEVEMENTS,
  false,
);
