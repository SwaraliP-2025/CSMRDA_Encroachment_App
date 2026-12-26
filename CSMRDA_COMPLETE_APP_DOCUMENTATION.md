# CSMRDA Encroachment Management App - Complete System Documentation

## 1. PROJECT OVERVIEW

### Project Name
CSMRDA Encroachment Management App

### Organization
Chhtapati Sambhajinagar Metropolitan Region Development Authority (CSMRDA)

### Project Objective
Digitize and streamline the management of illegal encroachments on CSMRDA land across 311 villages in Maharashtra. Provide field officers with mobile-first tools to document, track, and enforce compliance with encroachment notices.

### Key Users
- **Admin**: Full system control, user management, analytics
- **Supervisor**: Monitor field operations, validate notices, review compliance
- **Field Officer**: Create cases, capture GPS/photos, file notices, conduct inspections
- **Viewer**: Read-only access to cases and compliance data

### Geographic Scope
311 villages across Maharashtra state

### Primary Problem Solved
Traditional paper-based encroachment documentation is slow, error-prone, and difficult to track. The app digitizes the entire workflow from initial case filing through notice service and compliance verification, enabling real-time monitoring and accountability.

---

## 2. TECHNICAL ARCHITECTURE

### 2.1 Frontend (Mobile/Web)
**Framework**: Expo React Native with TypeScript
**React Version**: 19.3.1
**React Native Version**: 0.88.2
**Expo SDK**: Version 58
**Build Target**: Android (APK/AAB) and iOS via Expo

**Key Dependencies**:
- **State Management**: Zustand (lightweight, TypeScript-first store)
- **API & Caching**: TanStack Query v5 (React Query) for server-state management
- **Forms**: React Hook Form + Zod for validation
- **Internationalization**: Custom i18n module supporting English and Marathi
- **Navigation**: Expo Router (file-based routing)
- **Maps/GIS**: Leaflet.js (web), Expo Location (mobile GPS)
- **Storage**: AsyncStorage for offline persistence
- **HTTP Client**: Axios with custom interceptors
- **UI Components**: React Native Paper (Material Design)
- **PDF Processing**: react-native-pdf for multi-page document viewing
- **Image Handling**: expo-image-picker for camera/gallery access
- **Notifications**: expo-notifications for push alerts
- **Device Info**: expo-device for unique device identification

### 2.2 Backend - Current (Transitional)
**Platform**: Appwrite (Backend-as-a-Service)
**Current Role**: Production data store for cases, notices, compliance records
**Status**: Being migrated to Node.js/PostgreSQL

**Appwrite Components**:
- Database collections for cases, notices, users, compliance records
- Authentication with JWT tokens
- File storage for uploaded documents and photos
- Realtime messaging for notifications

### 2.3 Backend - New (In Progress)
**Framework**: Next.js 16.5 with TypeScript
**Runtime**: Node.js
**Database**: PostgreSQL
**ORM**: Prisma v5+ (type-safe database access)
**Authentication**: Auth.js (NextAuth.js v5) with JWT + session tokens
**Password Hashing**: bcryptjs (10 salt rounds)
**API Protocol**: REST with JSON responses
**Server Runtime**: Edge-compatible (Vercel, Cloudflare)

**New Backend Responsibilities** (progressive migration):
- RESTful API endpoints for case management, notices, compliance
- Role-based access control enforcement
- Audit logging for all administrative actions
- Advanced analytics and reporting
- PostgreSQL as single source of truth

### 2.4 Database

**Current DB**: Appwrite Database (temporary)
**Target DB**: PostgreSQL

**Core Data Models** (Prisma Schema):
1. **User**: id, email, password_hash, full_name, role, village_id, created_at, updated_at, is_active
2. **Case**: id, case_number, location, latitude, longitude, village_id, created_by, assigned_to, status (open/closed/pending_review), created_at, updated_at
3. **Notice**: id, case_id, notice_number, notice_date, notice_type, served_date, served_by, response_date, status
4. **Inspection**: id, case_id, inspection_date, inspector_id, findings, checklist_completion, photos_count, gps_accuracy
5. **Compliance**: id, case_id, inspection_id, compliance_status (compliant/non_compliant/partial), verification_date, verified_by
6. **Evidence**: id, case_id, photo_url, photo_metadata (gps, timestamp), description, uploaded_by, created_at
7. **Alert**: id, user_id, case_id, alert_type, message, is_read, created_at
8. **Attachment**: id, case_id, file_url, file_type (pdf, image, video), file_size, uploaded_by
9. **AuditLog**: id, user_id, action (create/update/delete/serve_notice), entity_type, entity_id, old_values, new_values, timestamp
10. **Village**: id, village_name, district, taluka, geometry (GeoJSON), population
11. **Permission**: id, name, description
12. **RolePermission**: role_id, permission_id
13. **NoticeTemplate**: id, name, content (templated text), created_by
14. **ChecklistItem**: id, case_type, item_name, is_required
15. **DashboardMetric**: id, metric_type (cases_created, notices_served, etc.), count, date

**Total Records**: ~311 villages, 100+ villages in active use, 10K+ case records, 50K+ compliance records

**Key Relationships**:
- User → Case (assigned_to, created_by)
- Case → Notice (1-to-many)
- Case → Inspection (1-to-many)
- Case → Compliance (1-to-many)
- Case → Evidence (1-to-many)
- User → AuditLog (1-to-many)
- Village → User (1-to-many)
- Village → Case (1-to-many)

---

## 3. ROLE-BASED ACCESS CONTROL (RBAC)

### 4-Tier Role System

**Admin**
- Permissions: user_management, system_settings, view_analytics, audit_logs, approve_notices, create_templates
- Capabilities: Create/edit users, assign roles, view system-wide reports, manage villages
- UI Access: Settings, User Management, Analytics Dashboard, Audit Logs

**Supervisor**
- Permissions: view_all_cases, validate_notices, review_compliance, generate_reports
- Capabilities: Monitor field operations, approve/reject notice drafts, verify compliance submissions
- UI Access: Dashboard, Case List, Compliance Review, Reports

**Field Officer**
- Permissions: create_cases, edit_own_cases, upload_evidence, serve_notice, conduct_inspection, view_own_cases
- Capabilities: Create cases, capture photos/GPS, file notices, perform site inspections
- UI Access: New Case Form, Case Details, Photo Upload, Inspection Checklist, Notice Preview

**Viewer**
- Permissions: view_cases, view_compliance_data
- Capabilities: Read-only access to case summaries and compliance status
- UI Access: Case List (read-only), Compliance Dashboard (read-only)

### Permission Matrix (40 permissions total)
| Role | user_mgmt | sys_settings | analytics | audit | approve | create_case | edit_own | upload | serve | inspect | view | validate | review_compliance | reports |
|------|-----------|--------------|-----------|-------|---------|-------------|----------|--------|-------|---------|------|----------|-------------------|---------|
| Admin | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Supervisor | ✗ | ✗ | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Field Officer | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| Viewer | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |

### Demo Credentials
- **Admin**: admin@demo.com / admin123
- **Supervisor**: supervisor@demo.com / supervisor123
- **Field Officer**: officer@demo.com / officer123
- **Viewer**: viewer@demo.com / viewer123

---

## 4. CORE FEATURES

### 4.1 Case Management
**Feature**: Create, track, and manage encroachment cases
- Create new case with location details, property description, owner info
- Assign case to field officer
- Track case status: Open → Under Inspection → Notice Served → Awaiting Compliance → Closed
- Attach multiple supporting documents
- Add case notes and history
- Search cases by location, case number, village, status
- Filter by date range, assigned officer, priority level

**Data Captured**:
- Location (GPS coordinates with accuracy rating)
- Property details (land type, area, encroached by whom)
- Initial complaint details
- Attachment documents
- Assignment to field officer
- Case priority (low/medium/high)

### 4.2 Notice Management (3-Stage Workflow)
**Stage 1 - Notice Creation**
- Generate notice from templates with auto-filled case details
- Officer reviews and edits notice text
- Supervisor approves notice before service
- System logs all changes

**Stage 2 - Notice Service**
- Mark notice as served with date, method, and recipient confirmation
- Capture signature or thumbprint
- Attach proof of service (delivery slip, photo)
- Send digital notification to property owner
- Automatic alert to supervisor

**Stage 3 - Response & Follow-up**
- Track response date and compliance action taken
- Document any appeals or objections
- Schedule follow-up inspections if needed
- Auto-generate reminder alerts if no response

**Notice Statuses**: Draft → Approved → Served → Responded → Closed

### 4.3 Site Inspection & Evidence Collection
**On-Site Tools**:
- GPS-tagged photo capture (location automatically saved with each photo)
- Multi-photo evidence documentation (before/after photos)
- Inspection checklist with 12+ standard items:
  - Structure integrity assessment
  - Encroachment extent (area, height)
  - Risk assessment (safety hazards)
  - Utilities affected (electricity, water, roads)
  - Neighboring property impact
  - Local complaints count
  - Removal feasibility
  - Cost estimate for removal
  - Timeline for compliance
  - Alternative uses documented
  - Owner cooperation level
  - Recommendation (compliance/demolition/negotiation)
- Offline photo storage (syncs when online)
- Handwritten notes with timestamp

**Evidence Metadata Captured**:
- Photo timestamp (device time + GPS time)
- GPS coordinates (latitude, longitude, accuracy in meters)
- Device ID (for audit trail)
- Officer ID (for accountability)
- Case reference

### 4.4 Compliance Verification
**Verification Process**:
- Review submitted evidence against notice requirements
- Conduct follow-up inspections if needed
- Document compliance status: Compliant / Non-Compliant / Partial
- Attach verification photos and notes
- Generate compliance report
- Escalate non-compliance cases to supervisor

**Compliance Tracking**:
- Timeline: Original deadline vs. actual compliance date
- Compliance percentage by village
- Enforcement actions taken (legal notice, demolition, negotiation)
- Appeal status and outcomes

### 4.5 GIS & Location Intelligence
**Map Features**:
- Interactive map showing all 311 villages with boundaries (GeoJSON)
- Layer toggle: Village boundaries, cases, notices, compliance status
- Search cases by map area (polygon/circle select)
- View case cluster density heatmap
- Navigate to case location with directions
- Offline map capability (cached tiles)

**Location Data**:
- Village geometry (GeoJSON format)
- 311 village boundaries pre-loaded
- GPS accuracy requirements: ±10 meters for official evidence

### 4.6 Offline-First Capability
**Offline Features**:
- Create cases offline (queued for sync)
- View recently accessed cases without connection
- Capture photos offline (stored locally until sync)
- Read inspection checklists offline
- Access to downloaded notice templates

**Sync Strategy**:
- Auto-sync when connection restored (exponential backoff retry)
- Conflict resolution: Device version merges with server if no conflict
- Sync status indicator shows pending/syncing/synced
- Manual sync trigger available
- AsyncStorage persistence: Cases, notices, photos cached locally

### 4.7 Multi-Document Processing
**PDF Scanning**:
- Multi-page PDF scanning from mobile camera
- OCR-lite capabilities for property details extraction
- Attach historical property documents
- View multi-page documents in reader

**Supported Formats**:
- JPEG, PNG (photos)
- PDF (scanned documents, historical records)
- Video clips (optional, for future phases)

### 4.8 Bilingual Interface
**Languages Supported**:
- English (default)
- Marathi (महरठी) for local officers
- Dynamic translation of all UI elements, case details, notices, alerts
- Language preference saved in user profile
- RTL text support for Marathi (future consideration)

### 4.9 Notifications & Alerts
**Alert Types**:
- Case assigned notification (officer)
- Notice approval pending (supervisor)
- Compliance deadline reminder (officer)
- New evidence submitted (supervisor)
- System alerts (sync issues, offline mode)
- Custom alerts based on rules

**Delivery Methods**:
- Push notifications (via expo-notifications)
- In-app notifications
- Email alerts (future phase)

### 4.10 Dashboard & Analytics
**Admin Dashboard**:
- Cases by status (open, closed, in-review)
- Notices served per month
- Compliance rate by village
- Officer performance metrics (cases handled, compliance rate)
- System health (sync issues, app crashes, errors)

**Supervisor Dashboard**:
- Cases awaiting review
- Pending notice approvals
- Overdue compliance deadlines
- Officer workload distribution

**Field Officer Dashboard**:
- Assigned cases count
- Pending inspections
- Upcoming deadlines
- Recent evidence uploads

---

## 5. DATA FLOW & WORKFLOWS

### 5.1 Case Creation Workflow
```
1. Officer opens app → New Case screen
2. Enter property location (manual GPS or map tap)
3. Enter owner details, encroachment description
4. Assign priority level (low/medium/high)
5. Attach supporting photos/documents
6. Save to local storage if offline
7. Auto-upload to Appwrite/PostgreSQL when online
8. Supervisor receives notification
9. Supervisor reviews and assigns to officer
10. Case status: Open
```

### 5.2 Notice Service Workflow
```
1. Officer views assigned case
2. Selects "File Notice" action
3. Notice template auto-fills with case details
4. Officer reviews and customizes notice text
5. Supervisor receives approval request notification
6. Supervisor reviews and approves/rejects
7. If approved:
   a. Notice marked "Served"
   b. Date/time recorded
   c. Officer captures signature/thumbprint
   d. Proof of service attached
   e. Digital notice sent to property owner
   f. Alert sent to supervisor
8. Notice status: Served
```

### 5.3 Inspection & Compliance Workflow
```
1. Notice served, compliance deadline set (usually 30 days)
2. Officer schedules site inspection
3. At site, officer opens inspection checklist
4. Captures GPS-tagged photos (before/after)
5. Completes 12-item checklist
6. Adds notes and observations
7. Submits inspection report
8. Supervisor reviews evidence
9. Supervisor marks compliance status (compliant/non-compliant/partial)
10. If compliant: Case closed
11. If non-compliant: Escalation action (second notice, legal, demolition)
12. Compliance record saved with timestamp and verifier ID
```

### 5.4 Data Sync Flow (Offline Mode)
```
App State (AsyncStorage)
    ↓
Queue Manager (pending changes)
    ↓
Network Status Check
    ↓
If Online:
    ├→ POST new cases to backend
    ├→ PATCH existing cases
    ├→ Upload photo blobs to file storage
    ├→ Receive updated records with server IDs
    ├→ Merge into local store
    └→ Clear sync queue
    
If Offline:
    └→ Queue changes locally
       Resume sync when connection restored
       (exponential backoff: 1s, 2s, 4s, 8s, 16s, 30s max)
```

### 5.5 Authentication Flow
```
Mobile App
    ↓
User enters email/password
    ↓
Axios POST to /api/auth/login
    ↓
Backend validates credentials (bcrypt verify)
    ↓
JWT token generated
    ↓
Token stored in AsyncStorage (encrypted)
    ↓
Refresh token stored separately
    ↓
Axios interceptor adds Authorization header on all requests
    ↓
If token expires: Auto-refresh using refresh token
    ↓
If refresh fails: Clear storage, redirect to login
```

### 5.6 Role-Based Access Control Enforcement
```
1. User logs in
2. Backend returns user object with role and permissions array
3. Frontend stores in Zustand (authStore.user, authStore.permissions)
4. Navigation layer checks permissions before rendering screens
5. API interceptor checks role before sending requests
6. Backend validates permissions on request receipt
7. If unauthorized: Return 403 Forbidden with error message
8. Frontend displays permission denied toast
```

---

## 6. STATE MANAGEMENT & CACHING

### 6.1 Zustand Store Architecture
**Global Stores**:
1. **authStore**: user, isAuthenticated, permissions, login(), logout()
2. **caseStore**: cases[], selectedCase, createCase(), updateCase(), deleteCase()
3. **noticeStore**: notices[], selectedNotice, createNotice(), serveNotice()
4. **inspectionStore**: inspections[], startInspection(), submitInspection()
5. **complianceStore**: complianceRecords[], updateCompliance()
6. **settingsStore**: theme, language (en/mr), userPreferences
7. **syncStore**: isSyncing, syncQueue[], pendingChanges, addToQueue(), clearQueue()
8. **uiStore**: activeTab, selectedFilters, isLoading, isOffline

**Store Methods**:
- Persist to AsyncStorage automatically on state change
- Hydrate from AsyncStorage on app launch
- Clear on logout

### 6.2 TanStack Query (React Query) for Server State
**Query Hooks**:
- `useCases()`: Fetch all cases, cache 5 minutes
- `useCase(id)`: Fetch single case, cache indefinitely
- `useNotices(caseId)`: Fetch notices for case, cache 5 minutes
- `useCompliance(caseId)`: Fetch compliance records, cache 5 minutes
- `useAlerts()`: Fetch user alerts, cache 1 minute, refetch on reconnect
- `useVillages()`: Fetch village list, cache 1 hour (rarely changes)

**Mutation Hooks**:
- `useCreateCase()`: POST new case, invalidate `useCases` cache on success
- `useUpdateCase()`: PATCH case, invalidate `useCase` cache
- `useServeNotice()`: POST notice service, invalidate `useNotices` cache
- `useSubmitInspection()`: POST inspection, invalidate caches

**Cache Strategy**:
- Stale time: 5 minutes (data considered fresh for 5 min)
- Cache time: 10 minutes (keep data for 10 min even if stale)
- Refetch on mount: `refetchOnMount: true` for critical data
- Refetch on reconnect: `refetchOnReconnect: true`
- Refetch on window focus: `refetchOnWindowFocus: true`

### 6.3 Form State Management
**React Hook Form Integration**:
- `useForm()` hook manages form state
- Zod schema validates on submit
- Errors displayed inline per field
- Auto-save draft to AsyncStorage every 30 seconds
- Restore draft on form remount

**Validation Schemas** (Zod):
1. **caseCreation**: property location, owner details, priority
2. **siteInspection**: checklist items, evidence photos, findings
3. **noticeReview**: notice text, service method, proof
4. **complianceSubmission**: compliance status, verification photos
5. **userProfile**: name, email, phone, village assignment

---

## 7. ERROR HANDLING & RESILIENCE

### 7.1 Error Classes
**ApiError**: HTTP errors (4xx, 5xx)
- Status code, message, endpoint
- Retry decision based on status (5xx retryable, 4xx not)

**ValidationError**: Form/data validation failures
- Field name, validation rule that failed
- User-friendly message in selected language

**NetworkError**: Connection issues
- Offline vs. connection timeout
- Auto-retry with exponential backoff

**SyncError**: Data synchronization failures
- Conflicting changes, server validation failures
- Manual resolution UI

### 7.2 Retry Strategy
**Exponential Backoff**: 1s → 2s → 4s → 8s → 16s → 30s (max)
**Retryable Errors**: 408, 429, 500, 502, 503, 504, Network timeout
**Non-Retryable**: 400, 401, 403, 404, 422 (validation errors)
**Max Retries**: 5 attempts before showing error to user

### 7.3 Error Recovery
- **Offline Mode**: Queue failed requests, retry on reconnect
- **Session Expired**: Auto-refresh token, retry request
- **Sync Conflicts**: Show resolution dialog (use device/server/merge)
- **Validation Errors**: Highlight fields, show tips
- **Server Errors**: Generic message + retry button (logs sent to backend)

### 7.4 Error Logging
- All errors logged to backend with:
  - Error type, message, stack trace
  - User ID, device ID, app version
  - Request details (endpoint, method, body)
  - Timestamp
  - Local app state snapshot
- Used for monitoring and debugging

---

## 8. API ENDPOINTS (Backend - Next.js)

### Authentication
```
POST /api/auth/login
  Body: { email, password }
  Response: { token, refreshToken, user }

POST /api/auth/refresh
  Body: { refreshToken }
  Response: { token, refreshToken }

POST /api/auth/logout
  Response: { message: "Logged out" }

GET /api/auth/me
  Headers: { Authorization: "Bearer token" }
  Response: { user }
```

### Cases
```
GET /api/cases
  Query: { village_id?, status?, limit, offset }
  Response: { cases[], total, hasMore }

GET /api/cases/:id
  Response: { case }

POST /api/cases
  Body: { location, owner_name, property_details, village_id }
  Response: { case }

PATCH /api/cases/:id
  Body: { status?, assigned_to?, notes }
  Response: { case }

DELETE /api/cases/:id
  Response: { message }
```

### Notices
```
GET /api/notices?case_id=:id
  Response: { notices[] }

POST /api/notices
  Body: { case_id, notice_type, content, template_id? }
  Response: { notice }

PATCH /api/notices/:id/serve
  Body: { served_date, served_by, proof_of_service_url }
  Response: { notice }

GET /api/notices/:id/template
  Response: { templateText }
```

### Inspections
```
POST /api/inspections
  Body: { case_id, checklist_items[], findings, photo_urls[] }
  Response: { inspection }

GET /api/inspections/:id
  Response: { inspection }

PATCH /api/inspections/:id/submit
  Response: { inspection }
```

### Compliance
```
POST /api/compliance
  Body: { inspection_id, compliance_status, verification_notes }
  Response: { compliance }

GET /api/compliance/:case_id
  Response: { complianceRecords[] }
```

### Evidence/Uploads
```
POST /api/evidence/upload
  Multipart: { case_id, file, metadata_json }
  Response: { evidence }

GET /api/evidence/:case_id
  Response: { evidence[] }
```

### Users (Admin only)
```
GET /api/admin/users
  Response: { users[] }

POST /api/admin/users
  Body: { email, password, role, full_name, village_id }
  Response: { user }

PATCH /api/admin/users/:id
  Body: { role?, village_id?, is_active? }
  Response: { user }
```

### Analytics (Supervisor+)
```
GET /api/analytics/dashboard
  Response: { casesOpen, casesClosed, noticesServed, complianceRate }

GET /api/analytics/by-village
  Response: { villages[], metrics }

GET /api/analytics/officer-performance
  Response: { officers[], caseCount, complianceRate }
```

### Audit Logs (Admin only)
```
GET /api/admin/audit-logs
  Query: { user_id?, action?, date_range? }
  Response: { logs[] }
```

---

## 9. TECHNOLOGY STACK SUMMARY

### Frontend Stack
| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | React Native | 0.88.2 | Native mobile development |
| Expo | Expo SDK | 58 | Development & distribution |
| Language | TypeScript | 5.3+ | Type safety |
| State | Zustand | 4.5+ | Local state management |
| Server State | TanStack Query | 5.0+ | API caching & sync |
| Forms | React Hook Form | 7.5+ | Form management |
| Validation | Zod | 3.0+ | Schema validation |
| Maps | Leaflet.js | 1.9+ | GIS visualization |
| Navigation | Expo Router | Latest | File-based routing |
| HTTP | Axios | 1.6+ | HTTP client |
| Storage | AsyncStorage | Built-in | Local persistence |
| Notifications | expo-notifications | Latest | Push alerts |
| Camera | expo-image-picker | Latest | Photo capture |
| PDF | react-native-pdf | Latest | Document viewer |

### Backend Stack
| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | Next.js | 16.5 | Full-stack Node.js |
| Language | TypeScript | 5.3+ | Type safety |
| Database | PostgreSQL | 14+ | Persistent storage |
| ORM | Prisma | 5.0+ | Database abstraction |
| Auth | Auth.js | 5.0+ | JWT + sessions |
| Hashing | bcryptjs | 2.4+ | Password security |
| Runtime | Node.js | 20+ | JavaScript runtime |

### DevOps & Build
| Tool | Version | Purpose |
|-----|---------|---------|
| EAS | Latest | Build & submit Android/iOS |
| Expo CLI | Latest | Local development |
| npm | 10+ | Package management |
| Git | 2.0+ | Version control |
| Docker | Optional | Backend containerization |

---

## 10. DEPLOYMENT & BUILD

### Mobile App Deployment
**Build Process**:
1. Code pushed to Git repository
2. Run `npm run typecheck` (TypeScript validation)
3. Run `npm run lint` (code quality)
4. Build with EAS: `eas build --platform android --profile preview` (development) or `eas build --platform android --profile production` (release)
5. EAS compiles to APK/AAB
6. APK: Direct device installation (testing)
7. AAB: Google Play Store upload (production)
8. iOS similar with App Store submission

**Build Targets**:
- **Android**: APK (debug/preview), AAB (production)
- **iOS**: IPA (Testflight), App Store (production)
- **Web**: Static export (future phase)

### Environment Configuration
**.env Variables**:
```
EXPO_PUBLIC_API_URL=https://api.csmrda.app
EXPO_PUBLIC_API_TIMEOUT=30000
EXPO_PUBLIC_APPWRITE_ENDPOINT=https://appwrite.csmrda.app/v1
EXPO_PUBLIC_APPWRITE_PROJECT_ID=your_project_id
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_key (optional)
EXPO_PUBLIC_ENV=production|staging|development
```

### Backend Deployment
**Options**:
- **Vercel** (recommended for Next.js): Auto-deploy on Git push
- **Railway**: PostgreSQL + Node.js hosting
- **AWS**: EC2 + RDS setup
- **Self-hosted**: Docker + nginx on own server

**Deployment Steps**:
1. Set up PostgreSQL database
2. Run Prisma migrations: `prisma migrate deploy`
3. Set environment variables on host
4. Deploy Next.js app
5. HTTPS certificate (required)
6. Configure CORS for mobile app domain

### Database Migrations
```bash
npx prisma migrate dev --name init           # Create initial schema
npx prisma migrate deploy                    # Apply migrations to production
npx prisma db seed                           # Seed sample data
npx prisma studio                            # GUI database browser
```

### Performance Optimization
- **Frontend**: Code splitting, lazy loading, memoization (React.memo, useMemo)
- **Backend**: Query optimization (Prisma select, batch queries), caching (Redis optional)
- **Database**: Indexing on village_id, case_number, user_id
- **Network**: Gzip compression, image optimization

---

## 11. SECURITY CONSIDERATIONS

### Authentication & Authorization
✓ **Implemented**:
- JWT tokens (short-lived: 15 min)
- Refresh tokens (long-lived: 30 days) with rotation
- bcryptjs password hashing (10 salt rounds)
- Role-based access control (4 tiers)
- Permission enforcement at API level
- Session tokens (httpOnly cookies on web)

### Data Protection
✓ **Implemented**:
- HTTPS encryption (enforced, TLS 1.2+)
- Sensitive data encrypted in transit
- Audit logging (all administrative actions)
- Role-enforced data access (users see only own village data)

⚠️ **In Progress / Future**:
- End-to-end encryption for photos (optional)
- Device-level encryption (defer to OS)

### Deployment Security
✓ **Implemented**:
- No hardcoded API keys (use environment variables)
- Secrets not in version control (.env in .gitignore)
- CORS configured for mobile app domain only

⚠️ **Recommended Before Production**:
- SSL/TLS certificate (Let's Encrypt free option)
- API rate limiting (prevent brute force)
- DDoS protection (Cloudflare)
- Database backups (automated, encrypted)
- Monitoring & alerting (server health, error rates)

### Mobile App Security
✓ **Implemented**:
- No sensitive data logged to console
- AsyncStorage for local data (OS-level encryption on Android 8+)
- API tokens stored securely

⚠️ **Recommended**:
- App signing certificate (Android)
- Code obfuscation (optional)
- Jailbreak/rooting detection (future)

### Known Security Issues to Address
- **18 npm vulnerabilities** (high priority):
  - Review each dependency upgrade path
  - Some transitive (indirect) dependencies
  - Prioritize high-severity fixes before production launch
- Conduct security audit before full rollout

---

## 12. TESTING FRAMEWORK

### Unit Tests
**Tools**: Jest + React Native Testing Library
**Coverage Target**: 70%+ of business logic
**Test Files**:
- `src/validation/formValidation.test.ts`: Zod schema validation
- `src/hooks/useCase.test.ts`: Hook logic
- `src/store/authStore.test.ts`: Auth state mutations
- `src/utils/errorHandling.test.ts`: Error retry logic

**Run Tests**:
```bash
npm test                 # Run all tests
npm test -- --coverage  # With coverage report
npm test -- --watch     # Watch mode
```

### Integration Tests
**Scope**: API client + state management
- Zustand + TanStack Query interaction
- AsyncStorage persistence
- Form submission flow end-to-end

**Run**:
```bash
npm run test:integration
```

### E2E Tests (Planned)
**Tools**: Detox (native mobile) or Expo Testing Library
**Scenarios**:
- Login flow
- Create case end-to-end
- Offline sync
- Offline → online transition

---

## 13. KEY FILES & STRUCTURE

### Frontend Structure
```
app/
  ├── (tabs)/                    # Tabbed navigation screens
  │   ├── index.tsx             # Home/dashboard
  │   ├── alerts.tsx            # Alerts screen
  │   ├── cases.tsx             # Case list
  │   └── compliance.tsx        # Compliance verification
  ├── case/[id].tsx             # Case detail screen
  ├── new.tsx                   # New case form
  ├── login.tsx                 # Login screen
  ├── users.tsx                 # User management (admin)
  ├── gis.tsx                   # Map screen (mobile)
  ├── gis.web.tsx               # Map screen (web)
  ├── legacy.tsx                # Legacy import screen
  └── _layout.tsx               # Root layout

src/
  ├── auth.ts                   # Auth context, 4-tier RBAC
  ├── types.ts                  # TypeScript interfaces (Case, Notice, etc.)
  ├── store/                    # Zustand stores
  │   ├── authStore.ts
  │   ├── caseStore.ts
  │   └── ...
  ├── hooks/                    # React hooks
  │   ├── useCase.ts
  │   ├── useNotice.ts
  │   └── ...
  ├── components/               # Reusable components
  │   ├── FormField.tsx
  │   ├── ErrorBoundary.tsx
  │   └── ...
  ├── utils/                    # Utilities
  │   ├── axiosClient.ts        # HTTP client setup
  │   ├── errorHandling.ts      # Error classes
  │   └── ...
  ├── validation/               # Zod schemas
  │   ├── formValidation.ts
  │   └── ...
  └── i18n/                     # Internationalization
      └── translations.ts       # English/Marathi strings
```

### Backend Structure
```
backend/
  ├── app/
  │   ├── api/
  │   │   ├── auth/
  │   │   │   ├── login/route.ts
  │   │   │   ├── logout/route.ts
  │   │   │   └── me/route.ts
  │   │   ├── cases/
  │   │   │   ├── route.ts       # GET all, POST new
  │   │   │   └── [id]/route.ts  # GET, PATCH, DELETE
  │   │   ├── notices/route.ts
  │   │   ├── inspections/route.ts
  │   │   ├── compliance/route.ts
  │   │   └── admin/
  │   │       ├── users/route.ts
  │   │       ├── audit-logs/route.ts
  │   │       └── analytics/route.ts
  │   └── middleware.ts          # Auth & permission checks
  ├── prisma/
  │   ├── schema.prisma          # Database schema
  │   └── seed.ts                # Seed data script
  ├── lib/
  │   ├── auth.ts                # Auth.js configuration
  │   ├── prisma.ts              # Prisma client singleton
  │   └── utils.ts               # Helper functions
  └── package.json
```

### Key Configuration Files
- **app.json**: Expo app metadata, permissions, build profiles
- **package.json**: Frontend dependencies (Expo, TanStack Query, etc.)
- **backend/package.json**: Backend dependencies (Next.js, Prisma, Auth.js)
- **backend/prisma/schema.prisma**: Database models and relationships
- **backend/next.config.ts**: Next.js configuration
- **.env.example**: Environment variables template

---

## 14. PERFORMANCE METRICS & TARGETS

### Mobile App
- **Startup time**: < 3 seconds
- **Case list load**: < 1 second (with cache)
- **Photo capture**: < 2 seconds
- **Offline sync**: < 5 seconds for 100 pending changes
- **App size**: < 150 MB (Android)
- **Memory usage**: < 200 MB at steady state

### Backend API
- **Response time**: < 200ms for GET requests, < 500ms for POST
- **Database query**: < 100ms for indexed queries
- **Concurrent users**: 1000+ simultaneous
- **Uptime**: 99.5% SLA (target)

### Database
- **Query optimization**: Indexes on village_id, case_number, user_id
- **Data backup**: Daily automated backup (encrypted)
- **Replication**: Optional hot standby (future)

---

## 15. KNOWN LIMITATIONS & FUTURE PHASES

### Current Limitations
1. **Backend Transition**: Appwrite → PostgreSQL migration in progress (dual state)
2. **Web UI**: Not yet built (mobile-only currently)
3. **OCR**: Limited to basic metadata extraction from PDFs
4. **Analytics**: Basic dashboard (advanced BI planned)
5. **Email Notifications**: Not yet implemented (push notifications only)
6. **Multilingual**: English & Marathi only (Hindi planned)
7. **Accessibility**: WCAG 2.1 AA compliance not yet validated

### Phase 2 - Planned Features
- Advanced analytics dashboard (Tableau/Metabase integration)
- Email notifications
- SMS alerts (India-specific gateway)
- Automated demolition scheduling
- Video evidence support
- Voice notes/transcription
- Offline GIS data refresh
- Web dashboard (React)

### Phase 3 - Future Considerations
- Mobile wallet integration (ID/documents)
- Blockchain audit trail (immutable logging)
- AI-powered encroachment detection (satellite imagery)
- Predictive compliance scoring
- Multi-state expansion

---

## 16. DOCUMENTATION & RESOURCES

### In-Repo Documentation
- **README.md**: Project overview, features, quick start
- **REACT_HOOK_FORM_TANSTACK_QUERY_GUIDE.md**: Forms integration patterns
- **ERROR_HANDLING_GUIDE.md**: Error handling strategies
- **TESTING_GUIDE.md**: Testing patterns and examples
- **DEMO_CREDENTIALS.md**: Test user credentials
- **.env.example**: Environment variable template
- **appwrite/README.md**: Appwrite setup instructions

### External Resources
- **Expo Documentation**: https://docs.expo.dev
- **React Native**: https://reactnative.dev
- **TanStack Query**: https://tanstack.com/query
- **Prisma**: https://www.prisma.io/docs
- **Next.js**: https://nextjs.org/docs

---

## 17. GETTING STARTED (DEVELOPER QUICKSTART)

### Prerequisites
- Node.js 20+ and npm 10+
- Expo CLI: `npm install -g expo-cli`
- EAS CLI: `npm install -g eas-cli`
- Git

### Setup Frontend
```bash
cd csmrda-encroachment-app
npm install
npm run typecheck
npm start
```

### Setup Backend
```bash
cd backend
npm install
npx prisma migrate dev
npm run dev
```

### Test Credentials
- Admin: admin@demo.com / admin123
- Officer: officer@demo.com / officer123
- Supervisor: supervisor@demo.com / supervisor123

### Build APK
```bash
eas build --platform android --profile preview
```

---

## 18. SUPPORT & CONTACTS

### Team Roles
- **Project Lead**: [Contact info]
- **Tech Lead**: [Contact info]
- **Mobile Developer**: [Contact info]
- **Backend Developer**: [Contact info]
- **QA Lead**: [Contact info]

### Issue Reporting
- GitHub Issues: [Project repo]
- Slack Channel: [Channel name]
- Email: [Support email]

---

**Document Version**: 1.0
**Last Updated**: December 24, 2026
**Status**: Complete for PPT Presentation Use
