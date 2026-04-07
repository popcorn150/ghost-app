# Ghost Backend API

NestJS + Prisma backend for a marketplace that sells gaming accounts with escrow protection, dispute handling, and admin resolution.

## What This Backend Does

- Authenticates users with Supabase bearer tokens.
- Lets sellers create/update/delete account listings.
- Lets buyers start Paystack payments for listings.
- Confirms payments via Paystack webhook and starts escrow.
- Lets seller reveal credentials and start escrow review timer.
- Lets buyer confirm release, or contact admin for disputes.
- Supports chat and credential-request flow during escrow.
- Supports admin dispute open/freeze/unfreeze/resolve actions.
- Audits payment webhook events and admin actions.

## Tech Stack

- `NestJS 11`
- `Prisma + PostgreSQL`
- `Supabase Auth`
- `Paystack` (payment initialize + webhook verify)
- `Resend` (email notifications)

## Core Domain

- `Profile`: buyer/seller identity mapped from Supabase user.
- `Account`: listing uploaded by seller (`price` is in kobo).
- `Order`: payment lifecycle (`PENDING_PAYMENT`, `PAID`, `COMPLETED`, etc).
- `Escrow`: credentials reveal state + release timer.
- `Dispute`: admin workflow over disputed escrow.
- `Message`: buyer/seller chat by order.
- `CredentialRequest`: buyer asks seller for more credentials.
- `PaymentWebhookEvent`: webhook audit trail.
- `AdminAuditLog`: admin action audit trail.

Schema source: `prisma/schema.prisma`

## Project Structure

- `src/accounts` seller listing CRUD
- `src/orders` payment initialize + webhook processing
- `src/escrow` reveal/confirm/contact-admin + scheduler logic
- `src/admin-disputes` admin endpoints + audit writes
- `src/messages` buyer/seller messaging
- `src/credentials` credential request flow
- `src/common` rate limit + middleware + shared DTOs
- `src/config` environment validation
- `src/notifications` email templates and senders

## Environment Variables

Validated in `src/config/env.validation.ts`.

Required outside `NODE_ENV=test`:

- `DATABASE_URL`
- `DIRECT_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`
- `FROM_EMAIL`
- `ADMIN_EMAIL`
- `PAYSTACK_SECRET_KEY`
- `PAYSTACK_CALLBACK_URL`
- `ADMIN_API_KEY`

Optional:

- `PORT` default `3000`
- `ESCROW_EXPIRY_HOURS` default `24`
- `FEATURE_ACHIEVEMENTS` default `false`

## Local Setup

1. Install dependencies:
```bash
npm ci
```

2. Configure `.env`.

3. Generate Prisma client:
```bash
npx prisma generate
```

4. Run migrations:
```bash
npx prisma migrate dev
```

5. Start dev server:
```bash
npm run start:dev
```

## Build and Test

- Build:
```bash
npm run build
```

- Unit tests:
```bash
npm test
```

- E2E tests:
```bash
npm run test:e2e
```

Note: if e2e fails with `listen EPERM` in restricted environments, run e2e locally or CI where socket binding is allowed.

## API Summary

Public routes:

- `GET /health`
- `GET /listings`
- `GET /listings/:id`
- `POST /orders/webhook/paystack` (requires `x-paystack-signature`)
- `GET /admin/disputes/*` and `POST /admin/disputes/*` (requires `x-admin-key`)

Auth routes (Supabase bearer token):

- `GET /auth/me`
- `GET /profile/me`
- `POST /profile/complete`
- `POST /accounts`
- `PATCH /accounts/:id`
- `DELETE /accounts/:id`
- `POST /orders`
- `POST /escrow/:orderId/confirm`
- `POST /escrow/:orderId/contact-admin`
- `GET /messages/:orderId`
- `POST /messages/:orderId`
- `POST /credential-requests/:orderId/request`
- `POST /credential-requests/:requestId/close`

Admin routes (all require `x-admin-key`):

- `GET /admin/disputes`
- `GET /admin/disputes/audit-logs?action=&disputeId=&orderId=&from=&to=&page=&limit=`
- `POST /admin/disputes/orders/:orderId/open`
- `POST /admin/disputes/:disputeId/freeze`
- `POST /admin/disputes/:disputeId/unfreeze`
- `POST /admin/disputes/:disputeId/resolve`

## Escrow and Payment Flow

1. Buyer calls `POST /orders` with `accountId`.
2. Backend creates `PENDING_PAYMENT` order and initializes Paystack.
3. Paystack webhook calls `POST /orders/webhook/paystack`.
4. Backend verifies signature, marks order `PAID`, creates escrow, sets account `IN_ESCROW`.
5. Backend starts escrow and sets `credentialsRevealedAt` + `expiresAt` after payment success.
6. Buyer can call `POST /escrow/:orderId/confirm` to complete/release.
7. Buyer can call `POST /escrow/:orderId/contact-admin` to pause and escalate.
8. Admin resolves dispute to buyer refund or seller release.

## Operational Notes

- Request logging middleware adds and returns `x-request-id`.
- Rate limiting is applied to Paystack webhook route.
- Rate limiting is applied to admin dispute routes.
- Admin actions are written to `AdminAuditLog`.
- Webhook events are written to `PaymentWebhookEvent`.

## Deploy (Render)

Use `production_runbook.md` for final production checklist.

Recommended Render commands:

- Build command:
```bash
npm ci && npx prisma generate && npm run build
```

- Start command:
```bash
npx prisma migrate deploy && npm run start:prod
```
