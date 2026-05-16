# Korapay Migration Plan

## Purpose

This document maps the current Ghost payment implementation to a Korapay-based replacement.

Current state:

- Buyer checkout uses Paystack hosted checkout initialization.
- Payment confirmation is driven by Paystack webhooks.
- Seller withdrawals use Paystack transfers.
- Bank list and bank-account resolution for payout setup also use Paystack.

Recommended replacement:

- Use Korapay for NGN buyer checkout.
- Use Korapay for seller payouts.
- Use Korapay bank list and bank-account resolution for payout setup.

## Why Korapay For Ghost

Korapay is the closest fit to the current Ghost architecture because it supports:

- Hosted checkout redirect for pay-ins
- Webhook-driven charge confirmation
- Server-side charge verification
- Bank payouts from merchant balance
- Bank list and account resolution APIs

That reduces the amount of application redesign required.

## Current Paystack Surface

### Frontend

- `frontend/src/lib/api/orders.ts`
- `frontend/src/app/(app)/marketplace/[id]/page.tsx`
- `frontend/src/app/payment/complete/page.tsx`
- `frontend/src/lib/api/admin-disputes.ts`
- `frontend/src/lib/api/wallet.ts`

### Backend

- `backend/src/orders/orders.controller.ts`
- `backend/src/orders/orders.service.ts`
- `backend/src/wallet/wallet.service.ts`
- `backend/src/profile/profile.service.ts`
- `backend/src/config/env.validation.ts`

### Tests and docs

- `backend/src/orders/orders.service.spec.ts`
- `backend/test/app.e2e-spec.ts`
- `backend/README.md`
- `backend/production_runbook.md`
- `backend/docs/withdrawal-otp-runbook.md`

### Data model touchpoints

- `backend/prisma/schema.prisma`
  - `PaymentWebhookEvent`
  - `Escrow.paymentReference`
  - `WithdrawalRequest.reference`

## Migration Strategy

Use a phased swap, not a hard delete.

### Phase 1: Introduce provider abstraction

Add a thin internal payment provider layer so Ghost stops depending on Paystack-shaped responses.

Suggested backend interfaces:

- `initializeCheckout(...)`
- `verifyCheckout(...)`
- `handleWebhook(...)`
- `listBanks(...)`
- `resolveBankAccount(...)`
- `initiatePayout(...)`
- `verifyPayout(...)`

Suggested location:

- `backend/src/payments/`

Suggested initial files:

- `backend/src/payments/payments.module.ts`
- `backend/src/payments/payments.service.ts`
- `backend/src/payments/providers/korapay.provider.ts`
- `backend/src/payments/providers/payment-provider.types.ts`

### Phase 2: Replace buyer checkout

Current Paystack behavior:

1. Ghost creates an order in `PENDING_PAYMENT`
2. Backend calls Paystack initialize
3. Frontend redirects to returned URL
4. Webhook marks order paid and starts escrow
5. Completion page polls order status

Korapay replacement:

1. Ghost creates an order in `PENDING_PAYMENT`
2. Backend initializes Korapay checkout redirect
3. Frontend redirects to returned checkout URL
4. Korapay webhook is received
5. Backend verifies charge server-side before value release
6. Order is marked `PAID` and escrow starts
7. Completion page continues polling order status

Files to update:

- `backend/src/orders/orders.controller.ts`
- `backend/src/orders/orders.service.ts`
- `frontend/src/lib/api/orders.ts`
- `frontend/src/app/(app)/marketplace/[id]/page.tsx`
- `frontend/src/app/payment/complete/page.tsx`

Expected response shape change:

- Replace Paystack-specific `authorizationUrl` and `accessCode`
- Return a provider-neutral checkout payload such as:

```ts
{
  success: true,
  status: "PENDING_PAYMENT",
  orderId: string,
  payment: {
    provider: "KORAPAY",
    reference: string,
    checkoutUrl: string
  }
}
```

Frontend impact:

- Replace `init.payment.authorizationUrl` with `init.payment.checkoutUrl`
- Keep the completion page route and polling behavior

### Phase 3: Replace webhook handling

Current webhook route:

- `POST /orders/webhook/paystack`

Recommended change:

- Introduce a provider-neutral route, for example `POST /orders/webhook`
- Or use `POST /payments/webhook/korapay`

Korapay events to handle:

- `charge.success`
- `charge.failed`
- `transfer.success`
- `transfer.failed`

Important implementation rule:

- Do not release value on redirect alone.
- Always verify the Korapay charge on the server before moving the order to `PAID`.

Recommended webhook handling steps:

1. Verify `x-korapay-signature`
2. Persist webhook event
3. Extract merchant reference
4. Query Korapay charge verification endpoint
5. Confirm amount, currency, and status
6. Transition order state
7. Start escrow and send notifications

### Phase 4: Replace payouts

Current payout flow is Paystack-specific and includes:

- transfer recipient creation
- transfer initiation
- transfer verification
- OTP finalize
- OTP resend

Korapay payout flow is simpler for Ghost.

Recommended Ghost payout flow with Korapay:

1. Keep `WithdrawalRequest`
2. On admin execute, call Korapay payout API
3. Mark withdrawal as `PROCESSING`
4. Reconcile with Korapay webhook plus verify API
5. Mark `SUCCEEDED` or `FAILED`

Important change:

- Remove Paystack OTP-specific admin actions unless Korapay requires an equivalent flow in practice for your account type

Likely files to simplify:

- `backend/src/wallet/wallet.service.ts`
- `backend/src/wallet/admin-wallet.controller.ts`
- `frontend/src/app/(app)/admin/page.tsx`
- `frontend/src/lib/api/admin-disputes.ts`
- `backend/docs/withdrawal-otp-runbook.md`

Likely UI removals:

- finalize OTP action
- resend OTP action
- transfer-code-driven admin prompts

### Phase 5: Replace payout setup bank APIs

Current profile payout setup uses Paystack for:

- bank list
- account resolution

Replace with Korapay equivalents in:

- `backend/src/profile/profile.service.ts`

Frontend behavior can remain mostly the same if backend response shape stays stable.

## Environment Changes

### Remove later

- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_CALLBACK_URL`

### Add

- `KORAPAY_SECRET_KEY`
- `KORAPAY_PUBLIC_KEY`
- `KORAPAY_WEBHOOK_SECRET` or equivalent configured secret
- `KORAPAY_REDIRECT_URL`

Potentially also:

- provider base URL overrides for test/live separation if you want explicit config

Update:

- `backend/src/config/env.validation.ts`
- deployment secrets
- backend runbooks

## Database Notes

No destructive schema change is required for the first migration.

Recommended short-term approach:

- Keep `PaymentWebhookEvent`
- Change `provider` values from `PAYSTACK` to provider-neutral strings such as `KORAPAY`
- Keep `Escrow.paymentReference`
- Keep `WithdrawalRequest.reference`

Recommended optional cleanup later:

- rename `paymentReference` to `providerReference` if you want the schema to become provider-agnostic

That rename is optional and should not block the migration.

## API Compatibility Notes

### Orders

Keep these stable if possible:

- `POST /orders`
- `GET /orders/:orderId/status`
- `GET /orders/owned`

Change only the nested payment payload shape.

### Admin withdrawals

Expect breaking changes if you remove OTP-related actions:

- `POST /admin/wallet/withdrawals/:withdrawalId/finalize-otp`
- `POST /admin/wallet/withdrawals/:withdrawalId/resend-otp`

Recommendation:

- deprecate them in one pass
- remove from UI and controller together

## File-by-File Worklist

### Backend required

- `backend/src/orders/orders.controller.ts`
- `backend/src/orders/orders.service.ts`
- `backend/src/wallet/wallet.service.ts`
- `backend/src/profile/profile.service.ts`
- `backend/src/config/env.validation.ts`

### Frontend required

- `frontend/src/lib/api/orders.ts`
- `frontend/src/app/(app)/marketplace/[id]/page.tsx`
- `frontend/src/app/payment/complete/page.tsx`
- `frontend/src/app/(app)/admin/page.tsx`
- `frontend/src/lib/api/admin-disputes.ts`

### Tests required

- `backend/src/orders/orders.service.spec.ts`
- `backend/test/app.e2e-spec.ts`

### Docs required

- `backend/README.md`
- `backend/production_runbook.md`
- `backend/docs/withdrawal-otp-runbook.md`

## Recommended Execution Order

1. Add provider abstraction
2. Swap checkout initialization response shape
3. Add Korapay webhook and server-side charge verification
4. Migrate buyer payment flow end to end
5. Swap bank list and account resolution
6. Migrate payouts
7. Remove OTP payout UI and endpoints if unnecessary
8. Remove Paystack env requirements
9. Update tests and production docs
10. Delete Paystack-only code after verification

## NGN Now, USD Later

Recommendation:

- Start with `NGN` only now
- Design the provider layer and order/payment records so currency is explicit from day one
- Add `USD` when settlement, payout operations, and compliance rules are confirmed

I do **not** recommend launching USD from the first migration unless you already know:

- which provider account will settle your USD
- whether your payout side will remain NGN-only or become multi-currency
- how refunds and disputes will be handled across currencies
- whether your August/September USD launch needs different policy language

The right compromise is:

- build the integration in a currency-aware way now
- keep production checkout limited to `NGN` for the first release

## Practical Recommendation

Implement the Korapay migration in two production releases:

- Release 1: buyer checkout, webhook verification, bank resolution
- Release 2: payout migration and Paystack code removal

That is the lowest-risk path for Ghost.

## Current Implementation Status

As of May 15, 2026, Ghost has started the Korapay migration on the wallet side first:

- `ProfileService` bank list and bank-account resolution now use Korapay
- `WalletService.executeWithdrawalPayout(...)` now initiates payouts with Korapay
- payout webhook endpoint added at `POST /wallet/webhook/korapay`
- payout reconciliation now queries Korapay transaction status

Checkout and pay-in webhooks are still on the existing provider path and should be migrated separately.
