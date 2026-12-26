# Frontend ↔ PostgreSQL Backend Integration Contract

This document prepares the handoff between the **Expo / React Native mobile app** (`app/`, `src/`) and the **Next.js + Prisma + PostgreSQL backend** (`backend/`).

No files inside `backend/` or `backend/prisma/` were modified by the frontend preparation pass.

---

## 1. Frontend Preparations Already Completed

- **Environment variable added** in `.env.example`:
  - `EXPO_PUBLIC_API_BASE_URL` (HTTPS required in production; `http://localhost`, `http://127.0.0.1`, and `http://10.0.2.2` are permitted in `__DEV__`).
  - Existing Appwrite variables remain untouched until migration is complete.
- **Typed REST client created**: [`src/apiClient.ts`](./src/apiClient.ts)
  - Mirrors `backend/src/lib/schemas.ts`, `backend/src/lib/mobile-tokens.ts`, and existing route handlers.
  - Access tokens are kept **in memory only**.
  - Rotating refresh tokens are persisted in **`expo-secure-store`** on Android/iOS (memory-only on web).
  - Includes a **single-flight refresh lock** so concurrent `401` responses do not replay the same refresh token and accidentally revoke the token family.
- **TanStack Query hooks aligned**: [`src/hooks/useCases.ts`](./src/hooks/useCases.ts), [`src/hooks/useCasesWithSync.ts`](./src/hooks/useCasesWithSync.ts), and [`src/CasesList.tsx`](./src/CasesList.tsx)
  - Replaced broken relative `fetch('/api/cases')` + `credentials: 'include'` with `postgresCasesApi` (`Bearer` token + `EXPO_PUBLIC_API_BASE_URL`).
  - Guarded `window.addEventListener('online', ...)` behind `Platform.OS === 'web'` and added `AppState` foreground sync for Android/iOS.
- **Validation schema aligned**: [`src/schemas/caseSchema.ts`](./src/schemas/caseSchema.ts)
  - `origin`: `'department_inspection' | 'complaint'` (matches `src/types.ts`).
  - Added `district` and `complaintReceivedAt` (`YYYY-MM-DD` validated).
  - `citizenAction`: `'none' | 'regularisation_request' | 'removed_or_rectified' | 'other'` (matches `src/types.ts`).

---

## 2. Existing Backend Endpoints Already Matched by `src/apiClient.ts`

| Method | Path | Request / Response Shape |
| --- | --- | --- |
| `POST` | `/api/auth/mobile/login` | `{ email, password }` → `{ accessToken, tokenType, expiresIn, refreshToken, refreshExpiresAt, user }` |
| `POST` | `/api/auth/mobile/refresh` | `{ refreshToken }` → rotated `BackendTokenResponse` |
| `POST` | `/api/auth/mobile/logout` | `{ refreshToken }` → `200` / `204` |
| `GET` | `/api/cases` | Bearer → `{ cases: BackendCase[] }` |
| `POST` | `/api/cases` | Bearer (`SITE_VISITOR`) → `{ case: BackendCase }` (`201`) |
| `GET` | `/api/cases/:caseId` | Bearer → `{ case: BackendCase }` |
| `PATCH` | `/api/cases/:caseId` | Bearer (owner, `OPEN` case) → `{ case: BackendCase }` |
| `GET` | `/api/admin/users` | Bearer (`ADMIN`) → `{ users: BackendUser[] }` |
| `POST` | `/api/admin/users` | Bearer (`ADMIN`) → `{ user: BackendUser }` (`201`) |
| `PATCH` | `/api/admin/users/:userId` | Bearer (`ADMIN`) → `{ user: BackendUser }` |
| `GET` | `/api/admin/dashboard/summary` | Bearer (`ADMIN`) → `{ generatedAt, totalCases, casesByStatus, totalNotices, noticesByNumber, first_notice_count }` |

---

## 3. Gaps the Backend & Database Team Needs to Resolve Before Full Cutover

### A. Roles & Permissions Mismatch
- Mobile app currently supports 4 roles: `admin`, `supervisor`, `officer`, `viewer` (`src/auth.ts`).
- `backend/` currently has 2 roles: `ADMIN`, `SITE_VISITOR`.
- **Decision needed**: either add `SUPERVISOR` and `VIEWER` to `UserRole` enum in Prisma, or confirm the frontend should collapse into `ADMIN` / `SITE_VISITOR`.

### B. Villages Seed & Endpoint
- `POST /api/cases` requires a valid PostgreSQL `villageId`.
- Mobile app currently bundles the approved 299-village list statically in `src/villages.ts`.
- **Needed**:
  1. Seed the approved villages from `src/villages.ts` into the `villages` table (preserving English/Marathi names and talukas).
  2. Add `GET /api/villages` so the mobile app can map village selections to `villageId`.

### C. Case Fields Missing from Current `EncroachmentCase` Model / DTOs
The mobile case creation & detail views track:
- `ownerName`, `mobile`, `maujeNumber`, `gatNo` (currently only `surveyNumber` / `plotNumber`)
- `origin` (`department_inspection` | `complaint`), `complaintReference`, `complaintReceivedAt`
- `pendingFirstNotice` boolean and `uniqueId` / `referenceNumber` auto-generation (`CS-YYYY-NNNN` via `outward_sequences` or a dedicated case sequence)
- `revision` (optimistic concurrency control, used by `src/store.ts`)
- Case statuses: current backend has `OPEN | CLOSED`; mobile distinguishes `open | panchnama | closed | no_notice` and closure reasons (`authorized | complied | action_taken | documents_verified | regularized`).

### D. Field-Workflow Endpoints Still Missing
Although Prisma models already exist in `backend/prisma/schema.prisma`, REST routes are still needed for:
1. **Checklist results**: save the 12-item inspection checklist (`checklist_results`).
2. **Notices (1 / 2 / 3)**: issue First Notice with `dueAt` (`+10d / +7d / +24h`), outward numbering (`outward_sequences`), serve/status updates, and soft-copy PDF reference (`documentStorageKey`).
3. **Khulasa** (Notice 1 reply & verdict).
4. **Compliance & Town Planning tracking** (Notice 2/3 responses, post-expiry `NoticeReview` required before issuing Notice 2/3 or Panchnama).
5. **Panchnama & closure / demolition actions**.
6. **Timeline / Audit logs**: `GET /api/cases/:caseId/audit` (or include recent entries in `GET /api/cases/:caseId`).
7. **Alerts**: `GET /api/alerts` + push-token registration endpoints (`push.register` / `push.unregister` replacement) and scheduled expiry alert dispatch.

### E. File / Evidence Storage
Currently Appwrite Storage handles inspection PDFs and Notice PDFs.
- **Needed**: object-storage upload/download flow (e.g., S3/MinIO/R2 presigned URLs or authenticated streaming routes) for:
  - Inspection checklist PDFs (max 10 MB, validated `%PDF-` header)
  - Notice soft-copy PDFs (Notice 1 with embedded GPS photo annex)
  - GPS-tagged site photos & panchnama/demolition photo/video evidence (`evidence` table)
  - Legacy notice PDFs linked from GIS

### F. Historical / Legacy CSV Import
- `app/legacy.tsx` and `app/legacy-import.tsx` expect list & batch-import endpoints (up to 500 rows/batch, matching `src/legacyCsv.ts`).

### G. Web & Mobile Hosting Requirements
- Configure CORS headers if the Expo **web** client calls `backend/` from a different origin.
- Provide HTTPS in staging/production (Android cleartext HTTP is disabled in `app.json`).
- Return consistent `{ error: string }` JSON bodies on `4xx` / `5xx` responses (already handled by `src/apiClient.ts`).
