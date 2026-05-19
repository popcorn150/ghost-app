# Production Runbook (Render)

This runbook is the final production-hardening checklist for the Ghost backend on Render.

## 1) Pre-Deploy Checklist

- Confirm `npm run build` passes locally.
- Confirm unit tests pass: `npm test -- --runInBand`.
- Ensure Render environment variables are set:
  - `NODE_ENV=production`
  - `DATABASE_URL`
  - `DIRECT_URL`
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `RESEND_API_KEY`
  - `FROM_EMAIL`
  - `ADMIN_EMAIL`
  - `KORAPAY_SECRET_KEY`
  - `KORAPAY_CALLBACK_URL`
  - `ADMIN_API_KEY`
  - `ESCROW_EXPIRY_HOURS=24`
- Confirm Korapay webhook URL points to:
  - `https://ghost-backend-bqpf.onrender.com/orders/webhook/korapay`

## 2) Render Build + Start Commands

Use these in Render service settings:

- Build Command:
```bash
npm ci && npx prisma generate && npm run build
```

- Start Command:
```bash
npx prisma migrate deploy && npm run start:prod
```

Notes:
- `start:prod` already points to `node dist/src/main.js`.
- Running `prisma migrate deploy` on start ensures schema is current.

## 3) Health + Smoke Verification After Deploy

- Health check:
  - `GET /health` should return 200.
- Validate request logging:
  - Hit any endpoint and confirm JSON logs include `requestId`, `statusCode`, `durationMs`.
- Validate admin protection:
  - `GET /admin/disputes` without `x-admin-key` should return 401.
- Validate admin audit endpoint:
  - `GET /admin/disputes/audit-logs?page=1&limit=20` with `x-admin-key` should return paginated data.

## 4) Monitoring and Alerts (Render-Focused)

Configure alerting for:

- Error-rate spike:
  - Trigger when 5xx responses increase quickly.
- Webhook failures:
  - Track 401/400 on `/orders/webhook/korapay`.
- Escrow scheduler failures:
  - Alert on log patterns containing escrow release errors.
- Dispute volume anomaly:
  - Alert if dispute opens/resolutions spike unexpectedly.

Minimum log patterns to watch:
- `Invalid Korapay signature`
- `Payment webhook not configured`
- `Rate limit exceeded`
- `Escrow`
- `DISPUTE_`

## 5) Backup and Restore Drill (Postgres)

- Ensure automated backups are enabled for your Render Postgres.
- Monthly drill:
  - Restore latest backup to a temporary DB.
  - Point a staging service to restored DB.
  - Run sanity checks:
    - Can query orders/disputes/escrow tables.
    - Latest migrations are present.
- Record drill date and result in an internal log.

## 6) Secret Rotation Runbook

Rotate at least quarterly or immediately after any leak suspicion.

Secrets to rotate:
- `ADMIN_API_KEY`
- `KORAPAY_SECRET_KEY`
- `RESEND_API_KEY`
- `SUPABASE_ANON_KEY` (if required by your auth policy)

Rotation process:

1. Generate new secret.
2. Add new value in Render env vars.
3. Deploy service.
4. Verify critical endpoints:
   - Korapay webhook still verifies.
   - Admin routes accept new `x-admin-key`.
5. Revoke old secret in provider dashboard.
6. Record rotation date.

## 7) Incident Playbooks

### A) Korapay webhook failing

1. Check Render logs for signature/config errors.
2. Confirm `KORAPAY_SECRET_KEY` matches Korapay dashboard.
3. Confirm webhook URL is exactly correct and reachable.
4. Replay missed events from Korapay dashboard if supported.

### B) Escrow release stuck

1. Check scheduler logs for errors.
2. Inspect disputed/frozen escrows first (expected no auto-release).
3. Manually resolve via admin dispute endpoints if needed.
4. Capture root cause and patch.

### C) Admin key compromise

1. Rotate `ADMIN_API_KEY` immediately.
2. Redeploy backend.
3. Review `AdminAuditLog` entries around incident window.
4. Invalidate any leaked key from all clients/tools.

## 8) Production Exit Criteria

You are production-ready when all are true:

- Build and unit tests pass on main branch.
- Migrations apply successfully on Render.
- Health check and smoke checks pass after deploy.
- Alerts are configured and tested.
- Backup restore drill has been completed at least once.
- Secret rotation process is documented and tested.
