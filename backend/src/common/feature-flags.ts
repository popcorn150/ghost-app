export function parseBoolean(value: string | undefined, fallback = false) {
  if (value === undefined || value === '') return fallback;
  const normalized = value.trim().replace(/^['"]|['"]$/g, '').toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(normalized);
}

export function isAchievementsEnabled() {
  return parseBoolean(process.env.FEATURE_ACHIEVEMENTS, false);
}
