const DEFAULT_ESCROW_EXPIRY_HOURS = 24;

const parsedEscrowExpiryHours = Number(process.env.ESCROW_EXPIRY_HOURS);

export const ESCROW_EXPIRY_HOURS =
  Number.isFinite(parsedEscrowExpiryHours) && parsedEscrowExpiryHours > 0
    ? parsedEscrowExpiryHours
    : DEFAULT_ESCROW_EXPIRY_HOURS;

export function computeEscrowExpiry(from: Date) {
  return new Date(from.getTime() + ESCROW_EXPIRY_HOURS * 60 * 60 * 1000);
}
