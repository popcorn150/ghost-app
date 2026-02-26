const REQUIRED_IN_PROD = [
  'DATABASE_URL',
  'DIRECT_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'RESEND_API_KEY',
  'FROM_EMAIL',
  'FRONTEND_BASE_URL',
  'PAYSTACK_SECRET_KEY',
  'PAYSTACK_CALLBACK_URL',
  'ADMIN_API_KEY',
] as const;

function requireInteger(name: string, value: string | undefined, fallback: number) {
  if (value === undefined || value === '') return fallback;

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return parsed;
}

export function validateEnv(config: Record<string, unknown>) {
  const env = config as Record<string, string | undefined>;

  const nodeEnv = env.NODE_ENV ?? 'development';

  if (nodeEnv !== 'test') {
    const missing = REQUIRED_IN_PROD.filter((key) => !env[key]);
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }

  const port = requireInteger('PORT', env.PORT, 3000);
  const escrowExpiryHours = requireInteger(
    'ESCROW_EXPIRY_HOURS',
    env.ESCROW_EXPIRY_HOURS,
    24,
  );

  return {
    ...env,
    NODE_ENV: nodeEnv,
    PORT: port,
    ESCROW_EXPIRY_HOURS: String(escrowExpiryHours),
  };
}
