"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ESCROW_EXPIRY_HOURS = void 0;
exports.computeEscrowExpiry = computeEscrowExpiry;
const DEFAULT_ESCROW_EXPIRY_HOURS = 24;
const parsedEscrowExpiryHours = Number(process.env.ESCROW_EXPIRY_HOURS);
exports.ESCROW_EXPIRY_HOURS = Number.isFinite(parsedEscrowExpiryHours) && parsedEscrowExpiryHours > 0
    ? parsedEscrowExpiryHours
    : DEFAULT_ESCROW_EXPIRY_HOURS;
function computeEscrowExpiry(from) {
    return new Date(from.getTime() + exports.ESCROW_EXPIRY_HOURS * 60 * 60 * 1000);
}
//# sourceMappingURL=escrow.constants.js.map