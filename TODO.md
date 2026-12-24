# Follow-up work

## Appwrite hosting and Android APK

- [ ] Confirm the partner permits Docker-based Appwrite hosting, HTTPS, persistent database/storage volumes, automated backups with restore tests, security updates, monitoring, and a named operator.
- [ ] Provision the Appwrite project, database tables/indexes, private PDF buckets, Function scopes, and scheduled trigger as specified in [appwrite/README.md](./appwrite/README.md).
- [ ] Before loading official/sensitive records, choose and implement encrypted local case storage; also require device encryption, screen lock, and an approved lost-device/MDM process.
- [ ] Provision administrator/staff accounts with exactly one approved role label; disable public signup. Keep server API credentials out of mobile/GIS client configuration.
- [ ] Configure the real Appwrite endpoint, project, Function, bucket and Android/iOS platform identifiers for the demo, then test viewer/officer/admin authorization boundaries against an unassigned account.
- [ ] Import and verify the actual legacy CSV; the backend accepts only the 299 approved village names and validates taluka and known notice count/stage combinations.
- [ ] Test the `dashboard.summary` response against known counts. Create a dedicated read-only viewer account for any external dashboard and keep its credentials server-side.
- [ ] Decide whether photo/video evidence must be available across devices. Currently the files stay on the capturing device while metadata syncs; shared evidence needs private object storage, authenticated upload/download, limits, retention, and approval.
- [ ] Configure an Android preview APK and test install, sign-in, offline behavior, camera/document permissions, PDF upload/download, push alerts, GIS access, and dashboard counts on the client's devices.
- [ ] Share the APK through an access-controlled channel with role-appropriate test accounts, a build identifier, and demo-data reset instructions.
- [ ] Obtain the authoritative cadastral parcel polygons and matching Mauje/Gat/Gut attributes for GIS highlighting. Do not derive parcel boundaries from OSM or text fields.

## Thermal-printer connection and on-site notice printing

- [ ] Select and obtain the exact printer make/model; confirm Android compatibility, Bluetooth Classic support, command language (for example ESC/POS), supported paper width (for example 58 mm or 80 mm), and Devanagari/font handling.
- [ ] Confirm with CSMRDA which approved notice content, fields, page layout, outward-number process, and signature/stamp requirements may be printed in the field. The app must not imply that a generated print is officially issued or signed unless the authorized process supports it.
- [ ] Design a native Android printer workflow: request required Bluetooth permissions, discover/select and pair a printer, show connection status, handle disconnects/errors, and allow a controlled reconnect.
- [ ] Convert the approved notice template to the printer's supported format and paper width. Validate Marathi text, pagination, alignment, legibility, and printer cut/feed behavior against the approved paper copy.
- [ ] Add print preview and explicit confirmation before printing; retain the existing PDF save/share/system-print options as fallback.
- [ ] Test with the chosen physical printer and representative notices, including long owner/address values, missing optional fields, low battery, out-of-paper, and interrupted connections.
- [ ] Document supported printer models, setup steps, limitations, and support/maintenance ownership.
