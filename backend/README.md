# PASS Backend Service (Render — Express + TypeScript + Prisma + PostgreSQL)

Independent backend extracted from the PASS Next.js application.

- **Frontend stays on Vercel** (`NEXT_PUBLIC_API_BASE_URL` points to Render API).
- **Backend runs on Render** (`rootDir: backend`, blueprint in root `render.yaml`).
- **Database:** Render PostgreSQL via Prisma ORM (`backend/prisma/schema.prisma`).
- **Media:** Cloudinary signed uploads (never stored on local disk).

## Quick Deploy on Render

1. Connect the GitHub repository in **Render → Blueprints → New Blueprint Instance**.
2. Render reads root `render.yaml` and provisions:
   - `pass-postgres` (PostgreSQL database)
   - `pass-api` (Node Web Service, `rootDir: backend`, `healthCheckPath: /health`)
3. Set the `sync: false` environment variables on `pass-api`:
   - `PASS_SUPER_ADMIN_EMAIL`
   - `PASS_SUPER_ADMIN_PASSWORD`
   - `ALLOWED_ORIGINS` (e.g. `https://pass.ng,https://your-app.vercel.app`)
   - `COOKIE_DOMAIN` (optional, e.g. `.pass.ng` when using `pass.ng` + `api.pass.ng`)
   - `NEXT_PUBLIC_APP_URL` (e.g. `https://pass.ng`)
   - `PAYSTACK_SECRET_KEY`
   - `RESEND_API_KEY`, `PASS_FROM_EMAIL`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
4. On Vercel, set:
   - `NEXT_PUBLIC_API_BASE_URL=https://api.pass.ng` (or your Render `onrender.com` URL)
5. Update your **Paystack Webhook URL** to:
   - `https://<your-render-api-domain>/api/payments/paystack/webhook`

## Rollback Procedure

Keep existing Next.js API routes untouched until Render is verified in production. To roll back instantly, remove or revert `NEXT_PUBLIC_API_BASE_URL` in Vercel and redeploy.

## Existing API Route Inventory (32 Routes Audited)

| Group | Existing Next.js Route | Target Render Endpoint | Status in `backend/` |
| --- | --- | --- | --- |
| Auth | `/api/auth/login`, `/logout`, `/me`, `/forgot-password`, `/reset-password` | `/api/auth/*` | Login, Logout, Me, Change Password migrated; Forgot/Reset ready for port |
| Command | `/api/command/overview`, `/organisations`, `/organisations/[id]` | `/api/command/*` | Migrated with PostgreSQL transactions & `sessionVersion` revocation |
| Command | `/api/command/events`, `/events/[id]`, `/event-accounts/[id]`, `/finance`, `/enquiries`, `/monitoring-links`, `/profile`, `/settings` | `/api/command/*` | Schema ready; remaining routes queued after Render DB verification |
| Org | `/api/org/[orgId]`, `/events`, `/events/upload-banner` | `/api/org/*` | Migrated with org isolation & Cloudinary signed upload |
| Org | `/api/org/[orgId]/events/[eventId]/publish` | `/api/org/:orgId/events/:eventId/publish` | Schema ready; queued after Render DB verification |
| Public | `/api/public/events/[slug]`, `/orders/[orderRef]` | `/api/public/*` | Migrated |
| Public | `/api/public/events/[slug]/checkout`, `/api/maps/resolve`, `/api/monitor/[token]` | `/api/public/*`, `/api/maps/resolve`, `/api/monitor/:token` | Schema ready; queued after Render DB verification |
| Payments | `/api/payments/paystack/webhook` | `/api/payments/paystack/webhook` | Migrated with raw body HMAC-SHA512 + idempotent Prisma tx |
| Payments | `/api/payments/paystack/initialize`, `/verify` | `/api/payments/paystack/*` | Queued after Render DB verification |
| Workspace | `/api/workspace/[eventId]`, `/ticketing`, `/checkin`, `/disputes` | `/api/workspace/:eventId/*` | Schema ready; queued after Render DB verification |
