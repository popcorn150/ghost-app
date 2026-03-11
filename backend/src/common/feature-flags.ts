export function parseBoolean(value: string | undefined, fallback = false) {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

export function isAchievementsEnabled() {
  return parseBoolean(process.env.FEATURE_ACHIEVEMENTS, false);
}
