# Ghost Frontend Plan (Live Roadmap)

Dev run command:
- `npm run dev -- --port 3001`

## 1. Project Direction
- Product model:
  - Marketplace: shared/public for authenticated users.
  - Dashboard: private per authenticated user.
- Auth model:
  - Google OAuth only (Supabase).
  - No email/password, no forgot/reset password.
- Theme direction:
  - Current functional theme approved.
  - Steam-like marketplace visual polish scheduled as a dedicated later phase.

## 2. Progress Tracker

### Completed
- [x] Frontend scaffold (Next.js + TypeScript + Tailwind + shadcn)
- [x] Theme foundation + typography baseline
- [x] Google OAuth auth flow
- [x] Session guard + onboarding/profile completion
- [x] Protected routing for dashboard + marketplace
- [x] Marketplace listing feed (`/marketplace`)
- [x] Listing detail page (`/marketplace/[id]`)
- [x] Seller create listing flow (`/sell`)
- [x] Screenshot upload switched to Supabase Storage URLs

### In Progress
- [ ] Stabilize listing image upload path/policies (final pass with your bucket rules)

### Pending
- [ ] Purchase flow from listing detail (`POST /orders`)
- [ ] Payment redirect + return state handling
- [ ] Seller "My Listings" management (view own listings)
- [ ] Edit/Delete listing actions (backend `PATCH/DELETE`)
- [ ] Basic order history for buyer/seller
- [ ] Escrow actions UI (reveal credentials/confirm/contact admin)
- [ ] Messaging flow (`/messages/:orderId`)
- [ ] Steam-style marketplace visual pass
- [ ] QA hardening (errors/empty states/loading states/accessibility)

## 3. Next Execution Order (Recommended)
1. Purchase initialization from listing detail
2. Payment return UX + order status handling
3. My Listings page + edit/delete controls
4. Orders overview page
5. Escrow core actions pages
6. Messaging/inbox
7. Steam-marketplace UI polish pass
8. Final QA + bugfix + release checklist

## 4. Immediate Next Task (Current)
- Implement **Purchase Flow v1**:
  - Add "Buy now" action on listing detail.
  - Call backend `POST /orders` with selected listing/account.
  - Redirect user to payment authorization URL.
  - Add clear loading + error states.

## 5. Technical Notes
- Keep all protected backend API calls authenticated with Supabase access token.
- Keep uploads going through Supabase Storage and store only resulting URLs in backend.
- Continue mobile-first responsive behavior on every new page.

## 6. Environment Checklist
Frontend (`frontend/.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_API_BASE_URL`
- `NEXT_PUBLIC_APP_URL`

Backend must allow:
- CORS for frontend origin
- Payload size enough for non-image metadata only (images now in storage)
