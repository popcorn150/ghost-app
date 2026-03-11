function parseBoolean(value: string | undefined, fallback = false) {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export const FEATURE_ACHIEVEMENTS = parseBoolean(
  process.env.NEXT_PUBLIC_FEATURE_ACHIEVEMENTS,
  false,
);
