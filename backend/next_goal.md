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
- `GET /admin/disputes/audit-logs?action=...&disputeId=...&orderId=...&from=...&to=...&page=1&limit=20`
  - Header: `x-admin-key`
  - Returns paginated admin audit history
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

### 7) Production Readiness
- Add operational dashboards/alerts (Render + log provider) for webhook errors, dispute volume, and escrow release failures.
- Add periodic backup/restore checks for Postgres and secret rotation runbook.
