# PASS Command — Super Admin Provisioning & Password Reset Guide

> **Security Notice:** Never commit `.env.local` or hardcode Super Admin credentials in frontend code. Replace development credentials with a unique, private password stored in your secret manager before production deployment.

## 1. Environment Variables (`.env.local`)

Configure these server-only variables in `.env.local` (which is gitignored):

```env
PASS_SUPER_ADMIN_EMAIL=<your-super-admin-email>
PASS_SUPER_ADMIN_PASSWORD=<strong-unique-password-min-10-chars>
```

## 2. Initial Account Provisioning (Idempotent)

Run the server-side provisioning script once after the local store exists (`.data/pass-command-store.json`):

```bash
node scripts/seed-superadmin.mjs
```

What this script does:
- Reads `PASS_SUPER_ADMIN_EMAIL` and `PASS_SUPER_ADMIN_PASSWORD` from `.env.local` or process environment.
- Hashes the password using Node `crypto.scryptSync` (`N=16384, r=8, p=1`, random 16-byte salt, 64-byte key).
- Assigns the `SUPER_ADMIN` permission (`permissions: ["SUPER_ADMIN"]`).
- Sets `mustChangePassword: true` so the Super Admin **must** change the initial password after first login at `/superadmin`.
- Logs an immutable audit entry in `auditLogs`.
- **Idempotent:** Re-running `node scripts/seed-superadmin.mjs` will **never** recreate or overwrite an existing Super Admin account.

## 3. First Login Flow

1. Navigate to `/superadmin`.
2. Sign in with the provisioned email and initial password.
3. Because `mustChangePassword` is `true`, you are automatically redirected to `/superadmin/change-password`.
   - `/api/command/overview` also enforces this server-side (`403` with `mustChangePassword: true`) until the password is changed.
4. Set a new password (minimum 10 characters, different from the initial password).
5. On success, you are redirected to `/superadmin/dashboard`.

## 4. Rotating or Resetting the Super Admin Password

To rotate or recover the account from the server CLI:

1. Update `PASS_SUPER_ADMIN_PASSWORD` in `.env.local` (or pass it inline via your secure environment).
2. Run:

```bash
node scripts/seed-superadmin.mjs --reset
```

This:
- Replaces the stored `scrypt` password hash.
- Revokes **all** active Super Admin sessions.
- Sets `mustChangePassword: true` again for the next sign-in.
- Writes an audit log record.

## 6. Event Account Provisioning (Automatic — No Activation Links)

When Super Admin creates an event in `/superadmin/events`:
- The backend atomically creates the **Event**, **Internal Client Record**, **Event-Owned Account** (`Active`), and **Operations Workspace**.
- A unique username (`<slug>-<eventCode>@ops.pass.ng`) and a strong random temporary password are generated automatically.
- Only the salted `scrypt` password hash is stored in the database; the temporary password is displayed once in the credentials card with **Show/hide**, **Copy**, and **Regenerate Password** controls.
- Regenerating a password invalidates the previous password immediately, revokes all active sessions for that event account, and logs an audit entry.

When migrating to the NestJS + PostgreSQL backend:
- Move the same provisioning logic into `prisma/seed.ts` reading `PASS_SUPER_ADMIN_EMAIL` / `PASS_SUPER_ADMIN_PASSWORD` from your secret manager.
- Use Argon2id for hashing, store `mustChangePassword` on `SuperAdminUsers`, and enforce `SUPER_ADMIN` permission checks in NestJS route guards.
