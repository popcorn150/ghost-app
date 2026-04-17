# Withdrawal OTP Runbook (Support/Admin)

## Purpose
Use this when a seller payout enters OTP flow (`PROCESSING` + OTP required) and needs admin action.

## Normal Flow
1. Seller creates withdrawal request (`PENDING`).
2. Admin clicks **Execute Payout**.
3. If Paystack returns `otp`, withdrawal stays `PROCESSING` and OTP is sent to admin.
4. Admin enters OTP in admin panel (**Submit OTP**).
5. System verifies transfer and settles:
   - `SUCCEEDED`: seller payout completed.
   - `FAILED`: amount is rolled back to seller available balance.

## New Controls
- **Resend OTP**:
  - Available for `PROCESSING` withdrawals.
  - Calls Paystack `POST /transfer/resend_otp` with `reason: resend_otp`.
  - Useful when OTP is delayed/expired.
- **OTP Required badge**:
  - Visible on `PROCESSING` payout cards and OTP modal.

## Fast Triage Checklist
1. Confirm admin panel is using the current backend URL.
2. Confirm Paystack key mode (test/live) matches current environment.
3. Check withdrawal status:
   - `PENDING`: not executed yet (click Execute Payout).
   - `PROCESSING`: waiting for OTP/provider completion.
4. If OTP not received:
   - click **Resend OTP**
   - retry **Submit OTP** once OTP arrives.
5. If still stuck in `PROCESSING`:
   - inspect transfer on Paystack dashboard by reference.
   - check audit logs for `WITHDRAWAL_EXECUTED`, `WITHDRAWAL_OTP_RESENT`, `WITHDRAWAL_OTP_FINALIZED`.

## Audit Events To Watch
- `WITHDRAWAL_REQUEST_CREATED`
- `WITHDRAWAL_EXECUTED`
- `WITHDRAWAL_OTP_RESENT`
- `WITHDRAWAL_OTP_FINALIZED`
- `WITHDRAWAL_SETTLED`
- `WITHDRAWAL_FAILED`
- `WITHDRAWAL_EXECUTION_FAILED`

## Recovery Notes
- If transfer already `success`, backend auto-settles on next OTP action/reconcile.
- If transfer already `failed/reversed`, backend auto-rolls back wallet and marks request `FAILED`.
- Avoid manual DB edits unless absolutely necessary.
