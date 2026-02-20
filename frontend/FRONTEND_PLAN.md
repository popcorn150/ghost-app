# Ghost Frontend Plan (Draft for Approval)

dev run cmd important! - `npm run dev -- --port 3001`

## Status
- This is a planning-only document.
- No frontend code should be generated until you approve this stack and flow.
- Approved by user on February 18, 2026 with auth scope adjustments below.

## Proposed Build Order
1. Project bootstrap and base architecture
2. Design system foundations (tokens, typography, spacing, reusable primitives)
3. Public landing page
4. Authentication flow (Google OAuth only)
5. Onboarding/profile completion flow
6. Authenticated app shell (navbar/sidebar/mobile nav)
7. Homepage/dashboard
8. Core marketplace flows (listings, listing details, create listing)
9. Order/escrow flows
10. Messages/inbox
11. Notifications and UX polish (loading/skeletons/empty states/errors)
12. QA pass, performance optimization, accessibility checks

## Tech Stack (Proposed)

### Core (Required by you)
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- React Icons
- Supabase Auth (Google OAuth)

### Animation Library (Recommended)
- Framer Motion
- Why: mature ecosystem, smooth page/element transitions, good with Next.js App Router

### Component Library (Recommended)
- shadcn/ui (with Radix UI primitives)
- Why: production-quality accessible primitives, highly customizable, avoids heavy pre-styled lock-in

## Dependency List (Initial)

### Runtime dependencies
- `next`
- `react`
- `react-dom`
- `react-icons`
- `framer-motion`
- `@supabase/supabase-js`
- `@tanstack/react-query`
- `axios`
- `zod`
- `react-hook-form`
- `@hookform/resolvers`
- `zustand`
- `sonner` (toast notifications)
- `date-fns`
- `clsx`
- `tailwind-merge`
- `class-variance-authority`
- `lucide-react` (optional secondary icon set used by shadcn)

### shadcn/radix dependencies (added as needed per component)
- `@radix-ui/react-dialog`
- `@radix-ui/react-dropdown-menu`
- `@radix-ui/react-select`
- `@radix-ui/react-tabs`
- `@radix-ui/react-tooltip`
- `@radix-ui/react-avatar`
- `@radix-ui/react-label`
- `@radix-ui/react-slot`

### Dev dependencies
- `typescript`
- `tailwindcss`
- `postcss`
- `autoprefixer`
- `eslint`
- `eslint-config-next`
- `prettier`
- `prettier-plugin-tailwindcss`
- `@types/node`
- `@types/react`
- `@types/react-dom`

## Architecture Decisions (Draft)
- Routing: Next.js App Router with route groups for `(public)` and `(app)`.
- State: React Query for server state, Zustand for light client/global UI state.
- Forms: React Hook Form + Zod for validation and typed schemas.
- API Layer: typed service layer per domain (`auth`, `listings`, `orders`, etc.).
- Styling: Tailwind utility-first + shared component variants via `cva`.
- UI System: shadcn components customized to a unique Ghost visual identity.
- Animations: Framer Motion for page transitions and key interaction moments only.
- Auth model: Supabase Google OAuth flow aligned with `backend/src/auth/auth-test/index.html`.
- Session handling: persist session and auto-refresh token in frontend auth client.

## Folder Structure (Planned)
```txt
frontend/
  src/
    app/
      (public)/
      (auth)/
      (app)/
    components/
      ui/
      shared/
      marketing/
    features/
      auth/
      listings/
      orders/
      messages/
      profile/
    lib/
      api/
      utils/
      validations/
    store/
    styles/
```

## UI/UX Direction (Initial)
- Not using generic boilerplate visuals.
- Build a distinctive brand style with custom typography, spacing rhythm, gradients/textures, and purposeful motion.
- Mobile-first responsive behavior from day one.

## Open Items for Your Approval
1. `Framer Motion`: Approved
2. `shadcn/ui + Radix`: Approved
3. Auth order: Build auth early unless it blocks speed; fallback is base pages first
4. Build order flexibility: landing page is optional to start first

## Auth Scope (Confirmed)
- No email/password auth.
- No forgot/reset password flow.
- Use Google OAuth login/logout session model from `backend/src/auth/auth-test/index.html`.

## After Approval
- Step 1: scaffold a `frontend` Next.js app with TypeScript + Tailwind.
- Step 2: initialize shadcn and base UI primitives.
- Step 3: implement Auth flow (Google OAuth) and protected app shell baseline.
- Step 4: implement core app pages (dashboard/listings/orders/messages), then landing page polish.
