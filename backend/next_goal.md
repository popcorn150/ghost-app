# Ghost Backend — Status and Next Steps

This document tracks what is done, what is now in progress, and what remains to complete the backend.

## Completed So Far

### 1) Real Payment Integration
- `POST /orders` now initializes Paystack payment and creates `PENDING_PAYMENT` order.
- `POST /orders/webhook/paystack` verifies signature and transitions order to `PAID`.
- Escrow is created only after confirmed payment.
- Account moves to `IN_ESCROW` only after payment confirmation.
- Duplicate pending payments per account are blocked with DB unique index.
- Webhook events are audited in `PaymentWebhookEvent`.

### 2) Escrow Timing + Credential Reveal
- Escrow timer starts only when seller reveals credentials.
- Added `POST /escrow/:orderId/reveal-credentials`.
- Buyer confirm is blocked until credentials are revealed.
- Auto-release only processes revealed escrows with expired timer.

### 3) Admin/Dispute Workflow
- Added admin endpoints to open, freeze, unfreeze, and resolve disputes.
- Added admin API key guard (`x-admin-key`, `ADMIN_API_KEY`).
- Resolution paths implemented:
  - buyer refund -> order cancelled, account relisted
  - seller release -> order completed, account sold
- Added outcome emails for admin resolutions.

### 4) Messaging + Credential Request Flow
- Implemented messages module:
  - list messages per order
  - send message per order
- Chat gating enforced:
  - only order buyer/seller
  - only after credential reveal
  - blocked for invalid order states
- Credential requests hardened:
  - buyer request only after reveal and valid states
  - duplicate pending request prevention
  - seller response only for pending/respondable request

## API Contract Additions (Frontend Reference)

### Payment
- `POST /orders`
  - Auth required
  - Body: `{ "accountId": "..." }`
  - Returns pending order + Paystack authorization URL/access code/reference
- `POST /orders/webhook/paystack`
  - Public route
  - Requires header: `x-paystack-signature`

### Escrow
- `POST /escrow/:orderId/reveal-credentials`
  - Seller only
  - Starts timer and returns `revealedAt`, `expiresAt`
- `POST /escrow/:orderId/confirm`
  - Buyer only
  - Requires credentials already revealed
- `POST /escrow/:orderId/contact-admin`
  - Buyer only
  - Pauses escrow and triggers dispute escalation emails

### Admin Disputes
- `GET /admin/disputes?status=OPEN|SELLER_WARNED|RESOLVED_BUYER_REFUND|RESOLVED_SELLER_RELEASE|CLOSED`
  - Header: `x-admin-key`
- `POST /admin/disputes/orders/:orderId/open`
  - Header: `x-admin-key`
  - Body: `{ "openedByProfileId"?: "...", "reason"?: "..." }`
- `POST /admin/disputes/:disputeId/freeze`
  - Header: `x-admin-key`
- `POST /admin/disputes/:disputeId/unfreeze`
  - Header: `x-admin-key`
- `POST /admin/disputes/:disputeId/resolve`
  - Header: `x-admin-key`
  - Body: `{ "outcome": "BUYER_REFUND" | "SELLER_RELEASE", "note"?: "..." }`

### Messages
- `GET /messages/:orderId`
  - Buyer/seller only, gated by reveal
- `POST /messages/:orderId`
  - Buyer/seller only, gated by reveal
  - Body: `{ "content": "..." }`

### Credential Requests
- `POST /credential-requests/:orderId/request`
  - Buyer only
  - Body: `{ "message": "..." }`
- `POST /credential-requests/:requestId/responded`
  - Seller only

## Remaining Work

### 5) Harden Validation + Authorization (In Progress)
Done now:
- Global `ValidationPipe` enabled (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Profile completion now uses DTO validation.
- Global auth guard now uses the correct Supabase/profile guard with `@Public()` support.
- `CreateOrderDto` tightened with non-empty validation.

Still to finish:
- Add DTO/query validation for remaining endpoints with raw params.
- Add stricter seller/buyer state checks where business-critical.
- Add request throttling for sensitive routes (auth/admin/dispute).

### 6) Add Tests and QA Coverage
- Add unit tests for escrow transitions and payment edge cases.
- Add e2e flows:
  - buy -> paid -> reveal -> confirm
  - buy -> paid -> reveal -> auto-release
  - dispute open -> resolve refund/release
- Add tests for webhook signature rejection and idempotency.

### 7) Production Readiness
- Centralize env validation with `@nestjs/config` + schema.
- Add structured logs and metrics for escrow/payment/disputes.
- Add admin action audit trail endpoints and operational dashboards.
- Add rate limits on admin and payment webhook routes.

## Recommended Next Priority
- Continue and finish `#5` (Validation + Authorization hardening), then proceed to `#6` tests/e2e.
