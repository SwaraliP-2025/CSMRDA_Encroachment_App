# Appwrite backend setup

This repository contains the mobile client and the `csmrda-api` Function source. A live Appwrite server/project is not included. Complete the steps below in a separate demo or production environment before giving an APK to the client.

## 1. Host the Appwrite service

- Deploy a currently supported self-hosted Appwrite release using its official Docker installation instructions on a server with a stable hostname.
- Put the console and API behind HTTPS. Permit access only through the required public API routes; keep database, Docker, SSH, and administrator interfaces restricted.
- Store Appwrite's database and storage data on persistent volumes. Configure encrypted backups, off-server copies, and restore tests before importing official records.
- Arrange OS/Appwrite security updates, monitoring, log retention, SMTP delivery, and a named service owner with the server partner.
- Create a dedicated Appwrite project for the demo. Disable public account creation.

## 2. Create the database tables

Create an Appwrite database with ID `csmrda`. For every table below, disable client table permissions; only the Function's server-side API key scopes should access the rows. Create the listed columns as required, using the indicated Appwrite type. Strings shown as `string` should have enough capacity for the maximum described value; JSON columns should be long-text columns.

| Table ID | Columns |
|---|---|
| `cases` | `unique_id` string, `status` string, `created_by` string, `payload` long text (serialized case JSON) |
| `legacy_records` | `payload` long text (serialized legacy record JSON) |
| `inspection_documents` | `case_id` string, `checklist_index` integer, `document_type` string, `file_id` string, `file_name` string, `original_file_name` string, `mime_type` string, `size_bytes` integer, `uploaded_by` string, `uploaded_at` string, `status` string |
| `legacy_notice_documents` | `record_id` string, `notice_no` integer, `file_id` string, `file_name` string, `original_file_name` string, `size_bytes` integer, `uploaded_by` string, `uploaded_at` string, `status` string |
| `push_tokens` | `user_id` string, `token` string, `platform` string, `updated_at` string |
| `alert_deliveries` | `key` string, `case_id` string, `kind` string, `notice_no` integer, `due_at` string, `status` string, `updated_at` string |

Add these indexes:

- `cases`: unique index on `unique_id`.
- `inspection_documents`: indexes on `(case_id, status)` and `(case_id, checklist_index, status)`.
- `legacy_notice_documents`: indexes on `(record_id, status)` and `(record_id, notice_no, status)`.
- `push_tokens`: unique index on `token`, plus an index on `(user_id, token)`.
- `alert_deliveries`: unique index on `key`.

The Function uses IDs from the environment, so custom IDs are supported if the matching environment values are changed. Do not expose a database/table permission to `Role.users()`.

## 3. Create private file buckets

Create two buckets:

| Bucket ID | Purpose | Maximum file size |
|---|---|---:|
| `inspection-documents` | Scanned inspection PDFs and issued First Notice PDFs with their embedded site-photo/GPS annex | 10 MiB |
| `legacy-notice-documents` | Historical notice PDFs used by GIS | 10 MiB |

Disable public file access. Allow PDF uploads only. The client attaches explicit file permissions: authenticated users with one of the four CSMRDA role labels can read, and only the uploading user can update/delete. Verify these permissions against an unassigned test account. The Function also checks the uploaded file's size and MIME type before marking a reservation complete.

## 4. Deploy the API Function

Create a Node.js 22 Appwrite Function:

- Function ID: `csmrda-api` (or set the chosen ID in the app and GIS settings).
- Entrypoint: `src/index.js`.
- Source directory: `appwrite/functions/csmrda-api`.
- Install dependencies from `package.json` (`node-appwrite` is included).
- Execution permission: authenticated users only. The Function still verifies staff labels and action-specific roles.
- Add the Function API scopes required for Users read/write, Database read/write, and Storage file read/write. Do not use a server API key in the mobile client.
- Configure the Function runtime timeout high enough for the expected CSV import size.

Set these Function environment variables to IDs matching the project resources:

```text
APPWRITE_DATABASE_ID=csmrda
APPWRITE_CASES_TABLE_ID=cases
APPWRITE_LEGACY_TABLE_ID=legacy_records
APPWRITE_INSPECTION_DOCUMENTS_TABLE_ID=inspection_documents
APPWRITE_NOTICE_DOCUMENTS_TABLE_ID=legacy_notice_documents
APPWRITE_PUSH_TOKENS_TABLE_ID=push_tokens
APPWRITE_ALERT_DELIVERIES_TABLE_ID=alert_deliveries
APPWRITE_INSPECTION_BUCKET_ID=inspection-documents
APPWRITE_LEGACY_BUCKET_ID=legacy-notice-documents
```

Appwrite supplies the Function runtime endpoint, project ID, and short-lived API key. The Function does not need a permanent API key embedded in its source.

Set a scheduled trigger on the Function for action `alerts.process` using the Appwrite Function schedule/event configuration. Confirm the runtime identifies scheduled invocations with the Appwrite schedule trigger header before enabling it. This action sends Expo push messages for notice deadlines; configure Expo/APNs/FCM credentials and test delivery first. Push delivery is not required for case data or manual in-app alerts.

## 5. Provision staff and client configuration

Create staff accounts from the Appwrite console or another trusted administrator process. Assign exactly one label to each account: `admin`, `supervisor`, `officer`, or `viewer`. Do not enable public registration. Keep at least two controlled administrator accounts to avoid lockout.

Copy `.env.example` to `.env`, then set the real Appwrite endpoint (including `/v1`), project ID, Function ID, inspection bucket ID, and the platform identifier matching the Android/iOS project. For GIS, set the Appwrite origin (without `/v1`), project ID, Function ID, and legacy bucket ID in `GIS/gis-runtime-config.js`. These client-side values identify public resources; no server API key belongs in either configuration.

Register the Android package (`in.gov.csmrda.encroachment`), iOS bundle ID (`in.gov.csmrda.encroachment`), and the exact GIS website hostname as Appwrite platforms. Configure the GIS host's CORS and embedding policy for the app's origin. Build the application only after setting the demo environment. Rebuild whenever the public endpoint or project ID changes. Share the APK through an access-controlled channel with test accounts; do not use administrator credentials as client test credentials.

## 6. API contract

All mobile and GIS requests execute `csmrda-api` with an Appwrite-authenticated user session and a JSON request body containing `action`:

| Action | Role | Purpose |
|---|---|---|
| `cases.list`, `legacy.list`, `inspection.list`, `gis.notices.list` | Any assigned role | Read shared records |
| `cases.create`, `cases.save`, `inspection.reserve`, `inspection.complete`, `inspection.fail` | `officer` | Write field cases and inspection documents |
| `legacy.import`, `staff.list`, `staff.setRole`, `gis.notice-document.reserve`, `gis.notice-document.complete`, `gis.notice-document.fail` | `admin` | Admin/import/GIS notice PDF operations |
| `push.register`, `push.unregister` | Any assigned role | Manage the signed-in user's push token |
| `dashboard.summary` | Any assigned role | Aggregated app and legacy notice counts |
| `alerts.process` | Appwrite schedule, or `admin` | Deliver due-date push alerts |

Case payloads store GPS-tagged site-photo metadata and the private First Notice file ID. The dashboard's `first_notice_count` is derived from saved Notice 1 entries, so a pending case does not count until its PDF upload succeeds and the issued notice is saved to the case record.

After a notice expires, the officer must record a site compliance review before issuing the next notice or starting a panchnama. A compliant result closes the case; a non-compliant result unlocks the next manual action. The API checks the saved review and its timestamp as well as the deadline, so a client cannot advance the notice stage without that review. A pending Town Planning regularisation request does not pause Notice 2's seven-day period; the officer records the review after expiry and may proceed to Notice 3 if the violation remains.

For a separate dashboard, call the Function using a dedicated read-only `viewer` account from the dashboard's trusted server. Never store its credentials in browser JavaScript or the APK. The `dashboard.summary` response has this shape:

```json
{
  "generatedAt": "ISO timestamp",
  "first_notice_count": 0,
  "cases": {
    "total": 0,
    "byStatus": { "open": 0, "panchnama": 0, "closed": 0, "no_notice": 0 },
    "byOrigin": { "departmentInspection": 0, "complaint": 0 }
  },
  "legacyRecords": { "total": 0 },
  "notices": {
    "byNoticeNumber": { "1": 0, "2": 0, "3": 0 },
    "legacyByStage": { "none": 0, "notice1": 0, "notice2": 0, "notice3": 0, "unknown": 0 },
    "totalIssuedNotices": 0,
    "caseNoticeStatus": {
      "1": { "issued": 0, "active": 0, "expired": 0, "resolved": 0 },
      "2": { "issued": 0, "active": 0, "expired": 0, "resolved": 0 },
      "3": { "issued": 0, "active": 0, "expired": 0, "resolved": 0 }
    },
    "byVillage": [
      {
        "village": "Example village",
        "taluka": "Example taluka",
        "cases": 0,
        "legacyRecords": 0,
        "notices": { "1": 0, "2": 0, "3": 0 },
        "totalIssuedNotices": 0
      }
    ]
  }
}
```

Notice totals combine app cases and historical legacy records. A migration/merge policy is needed if a legacy record and a current case refer to the same property; the API does not deduplicate across those sources.

## 7. Data and security checks before demo

1. Run the Appwrite Function tests and mobile typecheck.
2. Verify an unassigned user cannot read cases, legacy records, or either bucket, and cannot execute the Function.
3. Verify `viewer` can read but cannot write; `officer` can write cases but cannot administer users/import legacy records; only `admin` can import, manage roles, or attach historical notice PDFs.
4. Test valid and rejected imports, including a non-approved village, a mismatched taluka, conflicting notice count/stage, and the real CSV.
5. Test inspection PDF upload, failure cleanup, cross-device download, and the GIS notice-PDF flow.
6. Exercise dashboard counts against a known small dataset and confirm notice numbers match manually calculated results.
7. Test a backup restore in a non-production project before importing real records.
8. Verify notice escalation and panchnama are rejected without a saved post-expiry site review; verify a compliant review closes the case and a non-compliant review permits only the next manual action.

The client currently keeps general photo/video evidence files on the capturing device; only evidence metadata is synchronized. First Notice site photos are embedded in the private A4 PDF uploaded to `inspection-documents`; the case record stores its Appwrite file ID and GPS metadata. Shared standalone evidence storage and retention policy require a separately approved implementation. Official parcel geometry is also separate from Appwrite records: Mauje + Gat/Gut search can highlight only verified polygons already imported into the GIS.
