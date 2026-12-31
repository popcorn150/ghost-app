# GhostPlay Portfolio Demo

This branch is a static, read-only portfolio presentation of the existing GhostPlay frontend. It uses fictional local fixtures and does not connect to the NestJS backend or any external auth, storage,
payment, email, or database service.

## Local development

```bash
npm ci
npm run typecheck
npm run dev
```

No environment variables or secrets are required.

## Netlify deployment

The repository includes `netlify.toml` configured for static export:

- Build command: `npm run build`
- Publish directory: `out`

In Netlify, choose this `frontend` directory as the base directory. Deploy from the
`portfolio-demo` branch. The build settings may also be selected as:

```text
Base directory: frontend
Build command: npm run build
Publish directory: out
```

The Netlify redirects rule sends refresh and direct-navigation requests to the exported site.

## Production build

```bash
npm run typecheck
npm run build
```

The generated static site is in `frontend/out`.

## Demo limitations

- Purchases, withdrawals, payouts, credential submission, uploads, messages, account changes,
  tournament registration, and administrative actions are disabled.
- Mutating actions show a friendly demo-only notice and never transmit credentials or initiate
  payments.
- Search, filters, tabs, modals, detail routes, profile routes, and navigation remain interactive.
- Dynamic routes are pre-generated for the fictional sample listings, profiles, messages,
  and share pages; arbitrary unknown IDs may use the static not-found route.
