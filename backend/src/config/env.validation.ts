
import { parseBoolean } from '../common/feature-flags';

const REQUIRED_IN_PROD = [
  'DATABASE_URL',
  'DIRECT_URL',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'RESEND_API_KEY',
  'FROM_EMAIL',
  'ADMIN_EMAIL',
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

function requireIntegerMax(
  name: string,
  value: string | undefined,
  fallback: number,
  max: number,
) {
  const parsed = requireInteger(name, value, fallback);
  if (parsed > max) {
    throw new Error(`${name} must be less than or equal to ${max}`);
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
  const notificationUnreadEmailDelayMinutes = requireIntegerMax(
    'NOTIFICATION_UNREAD_EMAIL_DELAY_MINUTES',
    env.NOTIFICATION_UNREAD_EMAIL_DELAY_MINUTES,
    3,
    5,
  );
  const walletPlatformFeeBps = requireIntegerMax(
    'WALLET_PLATFORM_FEE_BPS',
    env.WALLET_PLATFORM_FEE_BPS,
    2000,
    5000,
  );
  const walletMinWithdrawalKobo = requireInteger(
    'WALLET_MIN_WITHDRAWAL_KOBO',
    env.WALLET_MIN_WITHDRAWAL_KOBO,
    50000,
  );
  const walletPayoutReconcileDelayMinutes = requireIntegerMax(
    'WALLET_PAYOUT_RECONCILE_DELAY_MINUTES',
    env.WALLET_PAYOUT_RECONCILE_DELAY_MINUTES,
    5,
    60,
  );
  const featureAchievementsEnabled = parseBoolean(
    env.FEATURE_ACHIEVEMENTS,
    false,
  );

  return {
    ...env,
    NODE_ENV: nodeEnv,
    PORT: port,
    ESCROW_EXPIRY_HOURS: String(escrowExpiryHours),
    NOTIFICATION_UNREAD_EMAIL_DELAY_MINUTES: String(notificationUnreadEmailDelayMinutes),
    WALLET_PLATFORM_FEE_BPS: String(walletPlatformFeeBps),
    WALLET_MIN_WITHDRAWAL_KOBO: String(walletMinWithdrawalKobo),
    WALLET_PAYOUT_RECONCILE_DELAY_MINUTES: String(walletPayoutReconcileDelayMinutes),
    FEATURE_ACHIEVEMENTS: String(featureAchievementsEnabled),
  };
}
