# CSMRDA Encroachment API — Phase 1

This is a new, independent backend for the existing native Expo app. It does not modify or remove the Expo client, Appwrite functions, or Appwrite configuration; the legacy backend remains in place during client migration.

## Stack and scope

- Next.js App Router, TypeScript strict mode, PostgreSQL, Prisma, Auth.js credentials, bcrypt, Zod, and Vitest.
- Roles are exactly `SITE_VISITOR` and `ADMIN`.
- The foundation schema includes users, villages, cases, twelve neutral checklist item slots and results, notices, service/handover records, khulasa, compliance, panchnama, authority actions, evidence metadata, outward numbering, alerts, audit logs, and hashed mobile refresh sessions.
- Notice records hold status and a document storage key only; no legal notice text or template is supplied by this backend.
- This phase provides authentication, case list/create/read/update, and basic administrator user list/create/update. It does not implement later field-workflow routes or evidence file storage.

## Requirements and local setup

Use Node.js 20.9 or newer and PostgreSQL.

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` to a PostgreSQL database and set two independent random secrets of at least 32 bytes for `NEXTAUTH_SECRET` and `MOBILE_TOKEN_SECRET`. Backend-created passwords must be at least 12 characters and at most 72 UTF-8 bytes (the bcrypt input limit). For example, generate each server secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Do not commit `.env`; keep all credentials and production secrets in the deployment secret manager. Then:

```powershell
npm run db:generate
npm run db:deploy
npm run dev
```

The initial migration is included under `prisma/migrations`. To create the first administrator, run `npm run admin:create` from an interactive terminal while the database has no users. The password prompt is not echoed; the password is bcrypt-hashed and is never written to a seed file. After bootstrap, administrators can manage users through the API.

## Authentication

- Web clients use the Auth.js credentials provider and JWT-backed, HTTP-only Auth.js sessions. Auth.js and mobile login call the same `verifyCredentials` function and therefore share email normalization and password verification.
- Mobile clients call `POST /api/auth/mobile/login` with `{ "email": "...", "password": "..." }`. The response contains a short-lived access token and a one-time rotating refresh token. Store the refresh token only in the platform secure store (Android Keystore/iOS Keychain), keep access tokens in memory when practical, send access tokens as `Authorization: Bearer <token>`, and never log either token.
- Call `POST /api/auth/mobile/refresh` with the current refresh token to rotate it. Each refresh token is stored as a SHA-256 digest; reuse of a revoked token revokes its active token family. `POST /api/auth/mobile/logout` revokes the presented token family. Responses containing tokens are marked `Cache-Control: no-store`.
- The access-token lifetime defaults to 10 minutes and may be configured up to one hour. Refresh lifetime defaults to 30 days and is capped at 90 days.

## API foundation

| Method | Path | Access |
| --- | --- | --- |
| Auth.js | `/api/auth/[...nextauth]` | Credentials web session |
| POST | `/api/auth/mobile/login` | Public |
| POST | `/api/auth/mobile/refresh` | Public; requires refresh token |
| POST | `/api/auth/mobile/logout` | Public; requires refresh token |
| GET, POST | `/api/cases` | Authenticated; visitor-owned list/create, admin can read all |
| GET, PATCH | `/api/cases/{caseId}` | Authenticated; visitors read their own and update their own open cases; admins read only |
| GET, POST | `/api/admin/users` | Admin only |
| PATCH | `/api/admin/users/{userId}` | Admin only |
| GET | `/api/admin/dashboard/summary` | Admin only |

All API route handlers check the current active database user and enforce role/ownership rules on the server. Case updates do not accept ownership or status changes. The twelve checklist keys are neutral `ITEM_01`…`ITEM_12` placeholders; populate labels only from approved project requirements. No legal notice language is embedded.

The dashboard summary returns total cases, case counts by status, issued-or-served Notice 1/2/3 counts, and the `first_notice_count` alias for Notice 1. Draft and cancelled notices are excluded. It contains PostgreSQL data only; the Expo app has not yet been migrated to this backend.

## Checks

```powershell
npm run typecheck
npm test
npm run build
```

No sample users or personal data are seeded.
