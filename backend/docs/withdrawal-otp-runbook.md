# Withdrawal Status Runbook (Support/Admin)

## Purpose
Use this when a seller payout request needs manual review and final status update by admin.

## Normal Flow
1. Seller creates withdrawal request (`PENDING`).
2. Admin processes payout manually outside Ghost.
3. Admin opens withdrawal modal in admin panel and marks:
   - `SUCCEEDED`: payout completed.
   - `FAILED`: payout failed and reason is recorded.
4. System updates wallet balances and sends seller email with receipt details.

## New Controls
- **Receipt required**:
  - Admin must include a receipt/proof image URL for both success and failure updates.
- **Failure reason required**:
  - Required when marking withdrawal as `FAILED`.

## Fast Triage Checklist
1. Confirm admin panel is using the current backend URL.
2. Confirm withdrawal request status:
   - `PENDING` or `PROCESSING` can be updated by admin.
   - `SUCCEEDED` or `FAILED` are final.
3. Check withdrawal status:
   - `PENDING`: awaiting admin payout handling.
   - `PROCESSING`: in progress and can be finalized by admin.
4. If payout was sent successfully:
   - mark **Succeeded** and attach receipt.
5. If payout failed:
   - mark **Failed**, provide failure reason, attach receipt/proof.

## Audit Events To Watch
- `WITHDRAWAL_REQUEST_CREATED`
- `WITHDRAWAL_STATUS_UPDATED`
- `WITHDRAWAL_SETTLED`
- `WITHDRAWAL_FAILED`

## Recovery Notes
- If admin marks `SUCCEEDED`, pending balance is settled.
- If admin marks `FAILED`, funds are rolled back to available balance.
- Avoid manual DB edits unless absolutely necessary.
