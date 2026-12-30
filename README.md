# GhostPlay (GHOST)

**A full-stack digital gaming marketplace built around trust, protected transactions, and the gaming community.**

GhostPlay was born from my desire to build something meaningful for gamers in Nigeria. I wanted to create a platform where players could discover and trade gaming accounts with a structured payment and escrow process, rather than relying entirely on informal arrangements between strangers.

I designed and developed the product across the frontend, backend, database, transaction engine, and administrative tools. What began as a marketplace grew into a broader vision for a gaming ecosystem, with tournaments, achievements, and community-focused experiences.

## What I Built

### Marketplace
- Gaming account listings with screenshots, search, and filters.
- Buyer and seller dashboards, profiles, and purchase/sales history.
- Google authentication and account onboarding.
- Order-specific messaging and controlled delivery of purchase details.

### Payment and Escrow Engine
- Korapay checkout integration and signed payment webhook handling.
- Order state management and payment amount/currency validation.
- Configurable escrow review periods and scheduled fund release.
- Buyer confirmation, dispute escalation, and administrative resolution workflows.

### Wallet and Payouts
- Seller wallets with available and pending balances.
- Platform fee accounting and transaction history.
- Nigerian bank account resolution and withdrawal requests.
- Provider payout integration, reconciliation, and failure recovery.

### Administration and Communication
- Administrative dashboard for disputes, users, withdrawals, tournaments, and audit logs.
- In-app notifications and transactional emails.
- Seller risk indicators and dispute history.

### Gaming Ecosystem
- Achievement badges and progression tracking.
- Shareable listings and achievements.
- Free and paid tournament registration for individual gamers and guilds.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | NestJS, Node.js, REST APIs |
| Database | PostgreSQL, Prisma ORM |
| Authentication & Storage | Supabase, Google OAuth |
| Payments | Korapay |
| Notifications | Resend |
| Testing | Jest, Supertest |

## Architecture

GhostPlay uses a separate Next.js frontend and a modular NestJS backend. The backend is organized around business domains such as accounts, listings, orders, escrow, payments, wallets, disputes, and tournaments. PostgreSQL and Prisma manage the relationships and lifecycle of those records.

A typical marketplace transaction follows this sequence:

1. A seller publishes a listing.
2. A buyer initiates checkout through Korapay.
3. The backend validates payment confirmation and creates an escrow record.
4. The buyer reviews the delivered purchase details.
5. Funds are released after buyer confirmation or expiry of the review period, unless a dispute requires administrative intervention.
6. Seller earnings are credited to the wallet and can enter the withdrawal workflow.

This transaction lifecycle was the most challenging and rewarding part of building GhostPlay.

## Repository Structure

- [frontend/](./frontend) — Next.js application and user-facing interfaces.
- [backend/](./backend) — NestJS API and business logic.
- [backend/prisma/](./backend/prisma) — Database schema and migrations.
- [backend/test/](./backend/test) — API end-to-end test scenarios.
- [docs/](./docs) — Engineering documentation and payment migration notes.

## Quality and Reliability

The repository includes automated backend tests covering payment webhook behavior, escrow confirmation, messaging restrictions, and dispute resolution, alongside request validation, audit logging, scheduled reconciliation, and operational documentation.

- [Backend setup and API documentation](./backend/README.md)
- [Production deployment and operations runbook](./backend/production_runbook.md)
- [Frontend setup](./frontend/README.md)

The tests include mocked dependencies. They do not establish production payment or payout readiness.

## Project Status

GhostPlay is no longer in active development. After investing significant time in building the product, I found that the interest from my intended gaming audience was not sufficient to sustain it.

I have chosen to preserve the codebase as it stood when I paused development. Some planned experiences, including Ghost Academy, Gaming Gear, and Announcements, remain incomplete. Further security hardening, financial reconciliation testing, and frontend automation would be needed before any relaunch. This repository is a portfolio and engineering reference, not an active trading service.

## What GhostPlay Taught Me

Building GhostPlay taught me that developing a product is about far more than writing code. It requires understanding business rules, designing for failure, protecting user trust, maintaining complex systems, and validating whether people actually need the solution.

Although GhostPlay didn't become what I originally envisioned, I'm proud of what I built. I'm keeping it public as a record of my work, my growth as an engineer, and the lessons I'll carry into the next product I build.

**Built by David Damian.**
