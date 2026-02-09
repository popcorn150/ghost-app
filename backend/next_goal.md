# Ghost Backend — Status and Next Steps

This document summarizes what is already implemented in the backend and the remaining steps to complete it.

## What’s Done (Current Functionality)

### Core Architecture
- NestJS app with modular structure and global auth guard. (`backend/src/app.module.ts`)
- Prisma schema with Profile, Account, Order, Escrow, CredentialRequest, Message, Dispute models. (`backend/prisma/schema.prisma`)

### Authentication + Profiles
- Supabase JWT auth guard that attaches `req.user` and `req.profile`. (`backend/src/auth/guards/supabase-auth.guard.ts`)
- Auto-create Profile on first authenticated request.
- Profile completion endpoint to set username and activate account. (`backend/src/profile/*`)

### Accounts + Listings
- Sellers can create, update (30-minute window), and delete accounts. (`backend/src/accounts/*`)
- Listings are read-only public views of available accounts. (`backend/src/listings/*`)

### Orders + Escrow (MVP)
- Order creation simulates payment by setting `status = PAID` and creates escrow in `IN_ESCROW`. (`backend/src/orders/orders.service.ts`)
- Account is moved to `IN_ESCROW` at purchase time.
- Buyer can confirm escrow, which completes order and marks account `SOLD`. (`backend/src/escrow/*`)
- Auto-release job runs every 5 minutes and completes escrow after expiry. (`backend/src/escrow/escrow.scheduler.ts`)
- Buyer can contact admin to pause escrow and trigger dispute emails. (`backend/src/escrow/escrow.service.ts`)

### Notifications
- Email service via Resend with templates for seller purchase, buyer credentials available, funds released, admin dispute, and seller warning. (`backend/src/notifications/*`)

## What’s Partially Done

### Payment Flow
- Payment is simulated; orders are created as `PAID` immediately.
- `EXPIRY_HOURS` is set to `0.05` (3 minutes) but comment says 24 hours. (`backend/src/orders/orders.service.ts`)

### Escrow State Coverage
- Escrow enum includes `FROZEN`, but it is not used.
- Dispute model exists but no admin resolution endpoints exist.

### Messaging + Credential Requests
- Credential request endpoints exist but no visibility/gating logic connects them to escrow status or chat availability. (`backend/src/credentials/*`, `backend/prisma/schema.prisma`)
- `messages` module is empty (no implementation). (`backend/src/messages/*`)

## What’s Left To Do (Step-by-Step)

### 1) Finalize Payment Integration
1. Add payment provider integration (e.g., Paystack/Stripe) and store payment reference on order/escrow.
2. Change order creation flow:
   - Create order with `PENDING_PAYMENT` and escrow with `IN_ESCROW` only after payment confirmation.
   - Move `account.status` to `IN_ESCROW` after payment is verified.
3. Add webhook handler to confirm payment and transition order to `PAID`.
4. Update email triggers to run after real payment confirmation.

### 2) Fix Escrow Timing and Reveal Step
1. Set `EXPIRY_HOURS` to 24 or drive it from config.
2. Add explicit “credentials revealed” event:
   - Store `credentialsRevealedAt` when seller reveals.
   - Only start expiry timer after reveal.
3. Decide who reveals credentials (seller action or auto-unlock) and create the endpoint.

### 3) Complete Admin / Dispute Workflow
1. Add admin API endpoints:
   - List disputes and escrow pauses.
   - Resolve dispute (refund buyer or release to seller).
   - Freeze/unfreeze escrow.
2. Write service logic to:
   - Update `Dispute` records.
   - Set escrow status (`FROZEN`, `CONFIRMED`, or refund path).
   - Update order + account status correctly.
3. Add admin notification templates for outcomes.

### 4) Finish Messaging + Credential Request Flow
1. Implement `messages` service/controller.
2. Enforce gating rules:
   - Only allow chat after payment + credential reveal.
3. Connect credential requests to escrow state:
   - Allow buyer to request only after reveal.
   - Allow seller to respond only for active order.
4. Add message list endpoints per order.

### 5) Harden Validation + Authorization
1. Add DTO validation everywhere (currently only `CreateOrderDto` uses class-validator).
2. Enforce ownership checks across all endpoints (some are present, but not consistent).
3. Add checks for profile status on all seller actions.

### 6) Add Tests and QA Coverage
1. Unit tests for escrow transitions, order creation, disputes.
2. E2E tests for main flows (buy, confirm, auto-release, dispute).
3. Test email integration failure handling.

### 7) Production Readiness
1. Centralize config with `@nestjs/config` for env validation.
2. Add logging and metrics for escrow state changes.
3. Add rate limiting and audit logs for admin actions.

## Recommended Immediate Fixes
- Update `EXPIRY_HOURS` in `backend/src/orders/orders.service.ts` to 24 (or config-based).
- Decide whether “credentials revealed” is a seller action or automatic and implement it.
- Start a minimal admin API for dispute resolution to unblock real escrow cases.

---

If you want, I can start implementing any of the steps above and open a PR-style change set.
