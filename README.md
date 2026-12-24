# CSMRDA Encroachment Tracker

Expo / React Native mobile application for staff-only encroachment inspections, notices, evidence, historical records, and GIS notice lookup. The selected backend target is a **self-hosted PostgreSQL API using Next.js and Prisma**. The Expo app still uses its existing Appwrite integration while the replacement API is built out; do not remove its Appwrite configuration until the remaining mobile workflows have been migrated.

## Current app features

- Android and iOS app built with Expo SDK 58 and React Native.
- Marathi/English interface, staff roles, shared case records, and dashboard metrics.
- Official app headers center the CSMRDA mark, place Satyamev Jayate beside the left navigation control, and place the Maharashtra Government mark on the right. Detail screens retain a Back control; the two official image assets are sourced from the Maharashtra Government website.
- Case origin can be recorded as a department inspection or a complaint/Takrar; complaint reference and received date are optional and appear in case details and complaint-case counts.
- Android/iOS camera document scanning supports multiple pages: review each capture, confirm it with the checkmark, then scan another page or finish. The generated PDF attaches to the site inspection and, without Appwrite, is saved in the app's private device storage when the inspection is saved; browser camera scanning is unsupported. GPS-tagged site photos, PDF selection/upload, and site photo/video evidence capture are also available.
- Three-stage notice workflow; First Notice uses the approved two-page form plus a factual A4 photo/GPS annex, stores a soft copy, and opens the native print dialog. Expiry alerts require an officer to record a site compliance review before manually issuing the next notice or starting panchnama; a verified compliant result closes the case.
- Admin import of legacy CSV records; only the 299 approved villages in `src/villages.ts` are accepted.
- GIS search by Mauje + Gat/Gut number, notice counts, imported parcel highlighting, and legacy notice-PDF linking.

The print dialog uses the phone's installed print services; direct Bluetooth pairing is not performed by the app. Printer availability and margin/scaling controls depend on the OS driver. Other photo/video evidence remains on the capturing device; First Notice site photos are embedded in its PDF soft copy.

The [Shreyans PSF-8200 product page](https://www.shreyanspos.com/products/a4-size-mini-printer-for-durable-long-lasting-prints) advertises A4 Bluetooth printing on Android and iOS, but does not confirm AirPrint or Android system-print-service support. The app opens the native print dialog with an A4 PDF; confirm the printer appears in that dialog on the target phones. iOS may require an AirPrint-compatible service or the manufacturer's app.

## Existing mobile backend (migration transition)

The current Expo app's shared-data and authentication flows still use Appwrite. This is transitional only: the new PostgreSQL API is not yet a full replacement for mobile data, file storage, notifications, or workflow actions. Follow [appwrite/README.md](./appwrite/README.md) only if you need to run the existing app before the migration is complete. Never put an Appwrite server API key or database credential in `.env`, the GIS configuration, or the APK.

The independent PostgreSQL backend foundation and setup are documented in [backend/README.md](./backend/README.md). It contains a Prisma schema/migration, account authentication, mobile access/refresh tokens, role-guarded case and user routes, and an admin notice-count endpoint. The mobile app has not been switched to this API yet, and no PostgreSQL database is provisioned by the repository.

Create local client configuration from `.env.example`:

```powershell
Copy-Item .env.example .env
npm install
npm run typecheck
npm run export:web
```

Set `EXPO_PUBLIC_APPWRITE_ENDPOINT` to the Appwrite base endpoint including `/v1`, such as `https://appwrite.example.org/v1`. The GIS setting in `GIS/gis-runtime-config.js` uses the origin without `/v1`; that page adds `/v1` itself. Appwrite mobile project IDs, function IDs, bucket IDs, and platform IDs are public identifiers, not secrets.

The existing app's staff login is the Appwrite Account service. Disable public account creation and provision each staff user through a trusted administrator. Every user must have exactly one legacy role label: `admin`, `supervisor`, `officer`, or `viewer`. The Appwrite Function enforces roles on the server; direct database access is not granted to client users. The replacement API uses only `SITE_VISITOR` and `ADMIN`.

### Security status and production prerequisites

- The Appwrite endpoint is required to use HTTPS, Android cleartext traffic is disabled, client builds contain no server API keys, and privileged actions are role-checked by the server Function.
- With all Appwrite client variables absent, the app enables local demo writes without sign-in; those records stay on-device and are not shared. This mode is for demonstrations only, not production access control.
- Camera/microphone permissions are declared for the app's capture features; broad photo-library access is not requested.
- Zustand currently persists case data through AsyncStorage in the app's private sandbox. It is not separately encrypted by the app. Before storing official/sensitive records, decide on encrypted local storage and enforce device encryption, screen lock, and managed-device policies.
- The current production dependency audit reports 18 advisories (14 high, 4 moderate) in the Expo / React Native SVG dependency tree. Resolve these through a reviewed, Expo-compatible dependency update before production; `npm audit fix --force` proposes breaking framework downgrades and was not applied.
- Server hardening, backup/restore, account lifecycle, monitoring, and live authorization testing remain the host operator's responsibility. The project is not a security certification or production approval.

## Native Android and iOS builds

The app is already a native-capable Expo / React Native project, not a web page wrapped as an app. Camera and microphone permission prompts are configured, Android cleartext HTTP traffic is disabled, and the client rejects non-HTTPS Appwrite endpoints.

Link the project to an EAS account once, then set the existing Appwrite public endpoint/project/function/bucket values as build-time environment variables until the mobile API migration is complete:

```powershell
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
```

The Android `preview` profile produces an installable APK. iOS internal builds require Apple signing credentials and device registration/provisioning as requested by EAS. The `production` profile produces an Android app bundle; iOS production builds require the matching Apple Developer signing setup. See [eas.json](./eas.json). Never place server API keys in `EXPO_PUBLIC_*` variables or app builds.

## API for dashboard integrations

The existing Appwrite Function exposes the authenticated `dashboard.summary` action for current mobile data, including `first_notice_count`. Separately, the PostgreSQL API exposes `GET /api/admin/dashboard/summary`, which reports case totals/statuses and issued-or-served Notice 1/2/3 counts. It requires an `ADMIN`-authenticated session or bearer access token; it is not public. An external dashboard should call it from its server and keep credentials there, never in a browser or mobile app. The new endpoint reports only records in PostgreSQL, so it will be useful after case data and workflows are migrated.

## Dashboard metric definitions

- **Properties identified:** distinct village + taluka + Gat/Survey/CTS combinations among current operational app cases. A repeat visit or complaint for the same parcel does not add another property.
- **Notices issued:** count of the Notice 1, 2, and 3 entries stored on current app cases. One case can contribute more than one notice.
- **First / second / third notice issued:** number of app cases with an issued notice at that specific number. These stage counts add up to Notices issued.
- **Compliant cases:** closed app cases whose closure reason is `complied`.
- **Pending cases:** open cases (including active and expired notice deadlines) plus cases at the panchnama stage. Closed and no-notice cases are excluded.
- **Regularisation cases:** cases with a `regularized` closure or a recorded regularisation request. A case meeting both conditions is counted once.
- **Charts:** case-status counts use the same current app cases; notice-stage bars count issued notices; village bars count cases by village + taluka and show the top six.

These in-app tiles currently exclude imported historical records. The authenticated dashboard API separately reports live app cases and imported legacy notice counts, so an external report can distinguish the sources.

The Function also supports the case, staff, legacy import, inspection document, GIS document, push-token, and scheduled alert actions used by the app. Its request/response contract and table schema are documented in [appwrite/README.md](./appwrite/README.md).

## GIS data limitation

When `EXPO_PUBLIC_GIS_PORTAL_URL` is unset, the mobile app opens a bundled local GIS view with the 311 village boundary features. Search uses Mauje + Gat/Gut and shows matching notice details when parcel geometry is available. The unauthorised-notice overlay uses cyan (`#00c8ff`), distinct from the village and search-match colors in this local map.

The local GIS view can import a legacy notice CSV (up to 500 records) and an authoritative parcel GeoJSON file. Parcel features must have matching Mauje and Gat/Gut attributes (and taluka where needed); the app does not infer or fabricate plot geometry from text. OpenStreetMap provides basemaps, not cadastral boundaries. Leaflet is bundled in the app; only OpenStreetMap tiles require a network connection. Public tile hosts receive requests for the viewed map area and the device's network address; use an approved tile service for confidential deployments.

Local CSV notices are saved in app storage and parcel GeoJSON is saved in the app's private document directory. These GIS imports are device-local, are not synced to other users, and are not independently encrypted by the app. A configured HTTPS GIS portal continues to use the existing hosted portal instead of the local fallback.

## Validation

```powershell
npm run typecheck
Push-Location appwrite\functions\csmrda-api
npm test
node --check src\index.js
Pop-Location
node GIS\import-layer\tests\run-tests.js
```

Live Appwrite authentication, storage permissions, scheduled push delivery, GIS file access, and APK installation must still be tested against the actual partner-hosted Appwrite project and Android devices.
