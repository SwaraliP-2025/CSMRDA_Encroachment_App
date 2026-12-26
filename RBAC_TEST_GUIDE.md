# Role-Based Access Control (RBAC) Testing Guide

## Overview
This document provides comprehensive testing procedures to verify the role-based access control system is working correctly for the CSMRDA Encroachment Management App.

---

## User Roles & Permissions Matrix

### 1. **Supervisor Role**
**Permissions:**
- ✅ View cases (read-only)
- ✅ View analytics dashboard with notice breakdown
- ✅ View alerts for compliance deadlines
- ✅ View case details
- ❌ Cannot create new cases
- ❌ Cannot issue notices
- ❌ Cannot record site visits
- ❌ Cannot record compliance/khulasa
- ❌ Cannot manage users

**Expected Dashboard View:**
- Supervision Dashboard with analytics-only layout
- Key metrics: Total notices, First/Second/Third notices, alerts, open cases
- Notice distribution charts (donut + bar charts)
- Compliance metrics
- Deadline tracking
- NO "Record site visit" button
- NO "Edit" or "Save" buttons on case details

---

### 2. **Officer Role**
**Permissions:**
- ✅ View cases (read/write)
- ✅ Create new cases via site inspection
- ✅ Record site visits with photos & documents
- ✅ Issue notices (1, 2, 3)
- ✅ Record khulasa (owner response to Notice 1)
- ✅ Record compliance (Notice 2/3 responses)
- ✅ View alerts
- ✅ Record panchnama and authority actions
- ❌ Cannot manage users
- ❌ Cannot view supervisor analytics

**Expected Dashboard View:**
- Officer Dashboard with operational layout
- Officer role badge with available actions
- Quick action cards: "Record new site visit", "Review alerts", "Case management"
- Pending actions summary (cases ready for notice, awaiting khulasa, expired)
- Key metrics: Properties, complaint cases, notices, compliance status
- "Record site inspection" button prominently displayed
- Charts: Case status, notice stage, village distribution

---

### 3. **Admin Role**
**Permissions:**
- ✅ All officer permissions
- ✅ User role management
- ✅ System administration
- ✅ View analytics

**Expected Dashboard View:**
- Officer operational dashboard
- Additional "Manage staff roles" button

---

### 4. **Viewer Role**
**Permissions:**
- ✅ View cases (read-only)
- ✅ View case details
- ✅ View case history/timeline
- ❌ Cannot create cases
- ❌ Cannot edit anything
- ❌ Cannot view sensitive data

**Expected Dashboard View:**
- Read-only dashboard
- NO write buttons
- NO officer actions

---

## Testing Procedures

### Test 1: Tab Navigation - Supervisor vs Officer

**Setup:** Have two devices/browsers with Supervisor and Officer logged in

**Test Steps:**

| Step | Supervisor | Officer |
|------|-----------|---------|
| 1. Check tabs | Dashboard, Alerts, Cases, Compliance | Dashboard, Alerts, Cases, Compliance |
| 2. Dashboard view | Analytics-focused | Operational-focused |
| 3. Click "Alerts" tab | Shows all alerts (read-only) | Shows all alerts with case links |
| 4. Click "Cases" tab | Shows all cases (read-only) | Shows all cases with edit capability |
| 5. Click case detail | Read-only view | Can see action buttons |

**Expected Result:** 
- ✅ Both roles see same tabs
- ✅ Dashboard layout differs by role
- ✅ All tabs are functional for both roles

---

### Test 2: Dashboard Display - Supervisor Analytics View

**Setup:** Login with Supervisor account

**Test Steps:**
1. Navigate to Dashboard (home tab)
2. Verify heading shows "Supervision Overview" (or analytics message)
3. Check metrics displayed:
   - Total notices (by type: 1st, 2nd, 3rd)
   - Open cases
   - Compliant cases
   - Regularization requests
   - Alerts active
   - Case status distribution (donut chart)
   - Notice stage distribution (bar chart)
   - Deadline tracking metrics

**Expected Result:**
- ✅ Dashboard clearly labeled as supervision view
- ✅ All analytics metrics visible
- ✅ Charts render correctly
- ✅ No write/action buttons
- ✅ Message indicates "read-only" access

---

### Test 3: Dashboard Display - Officer Operational View

**Setup:** Login with Officer account

**Test Steps:**
1. Navigate to Dashboard (home tab)
2. Verify role badge shows "Field officer"
3. Check Officer Dashboard Header present with:
   - Available actions list
   - Role permissions displayed
4. Check Quick Actions cards:
   - "Record new site visit"
   - "Review compliance alerts"
   - "Case management"
5. Check Pending Actions summary (if any pending)
6. Verify metrics shown:
   - Properties identified
   - Complaint-based cases
   - Total notices
   - Notices by stage
   - Compliant cases
   - Pending cases
   - Regularization cases

**Expected Result:**
- ✅ Officer dashboard loads
- ✅ Quick action cards visible and clickable
- ✅ Pending actions display correctly
- ✅ All action buttons enabled
- ✅ Different layout from supervisor

---

### Test 4: Record Site Visit - Permission Check

**Setup:** Login with Supervisor account

**Test Steps:**
1. Navigate to Dashboard
2. Look for "Record site inspection" button
3. Try clicking navigation route `/new` or `/site-visit`

**Expected Result:**
- ✅ Supervisor sees NO "Record site inspection" button
- ✅ If forced to navigate to `/new`, shows access denied
- ✅ If forced to navigate to `/site-visit`, shows access denied message

**Setup:** Login with Officer account

**Test Steps:**
1. Navigate to Dashboard
2. Locate "Record site inspection" button
3. Click button
4. Verify site visit guidance screen loads
5. Click "Record new site visit"
6. Verify form for case details loads

**Expected Result:**
- ✅ Officer sees "Record site inspection" button
- ✅ Site visit guidance screen appears
- ✅ Case creation form loads successfully
- ✅ Can proceed with recording site visit

---

### Test 5: Case Details - Write Capability

**Setup:** Create a test case first with Officer account

**Test Steps - Supervisor:**
1. Login as Supervisor
2. Navigate to Cases tab
3. Open a case detail
4. Try to look for edit buttons (issue notice, record compliance, etc.)
5. Try to click on action buttons

**Expected Result:**
- ✅ Supervisor sees case details (read-only)
- ✅ NO action buttons visible (Record Khulasa, Issue Notice, Record Compliance)
- ✅ All buttons disabled or hidden
- ✅ Timeline visible but no edit option

**Test Steps - Officer:**
1. Login as Officer
2. Navigate to Cases tab
3. Open same case detail
4. Verify action buttons present:
   - "Record site inspection"
   - "Issue Notice 1"
   - "Record Khulasa" (if Notice 1 issued)
   - "Record Compliance"
   - "Start Panchnama"
5. Try clicking an action button

**Expected Result:**
- ✅ Officer sees case details with write capability
- ✅ All action buttons visible and enabled
- ✅ Can click action buttons
- ✅ Forms open for recording actions

---

### Test 6: Alerts Tab - Filtering & Viewing

**Setup:** Both roles logged in

**Test Steps:**
1. Both navigate to Alerts tab
2. Verify alert list displays
3. For Officer: Check filter/sort controls present
4. For Officer: Try filtering by notice type
5. Try sorting by deadline
6. Click on an alert -> should navigate to case

**Expected Result:**
- ✅ Both roles see alert list
- ✅ Officer sees filter/sort controls
- ✅ Filters work correctly
- ✅ Sorting works correctly
- ✅ Alert click navigates to correct case

---

### Test 7: Alerts - Action Capability

**Setup:** Both roles viewing alerts

**Test Steps:**
1. Find an alert requiring action
2. Supervisor: Click "Open case" button
3. Officer: Click "Open case for review" button

**Expected Result:**
- ✅ Supervisor button shows "Open case"
- ✅ Officer button shows "Open case for review" (indicating can take action)
- ✅ Both navigate to case details
- ✅ Case details reflect write permissions correctly

---

### Test 8: Check Documents Feature - Access

**Setup:** Both roles logged in

**Test Steps - Supervisor:**
1. Navigate to a case
2. Look for "Check documents" link/button
3. If found, try clicking it
4. Verify read-only access

**Expected Result:**
- ✅ Can navigate to check-documents screen
- ✅ See document checklist (read-only)
- ✅ No save/edit buttons
- ✅ Back button to return to case

**Test Steps - Officer:**
1. Navigate to a case
2. Look for "Check documents" link/button
3. Click it
4. Verify document display with status

**Expected Result:**
- ✅ Check documents screen loads
- ✅ Document status visible
- ✅ Can navigate back to case

---

### Test 9: Tab Visibility Based on Role

**Setup:** Different roles logged in

**Test Steps - Supervisor:**
1. Count tabs visible in tab bar
2. Note which tabs are present/hidden

**Test Steps - Officer:**
1. Count tabs visible in tab bar
2. Note which tabs are present/hidden

**Expected Result:**
- ✅ Both should see: Dashboard, Alerts, Cases, Compliance
- ✅ All 4 tabs visible (no tabs should be hidden)
- ✅ But content/actions differ by role

---

### Test 10: Permission-Based Content

**Setup:** Create multiple test cases with different statuses

**Test Steps:**
1. Officer: Create a case
2. Officer: Issue Notice 1
3. Supervisor: Verify sees case with Notice 1
4. Supervisor: Verify CANNOT issue Notice 2
5. Officer: Verify CAN issue Notice 2

**Expected Result:**
- ✅ Supervisor sees all cases/notices
- ✅ Supervisor sees NO action buttons
- ✅ Officer sees action buttons appropriate to case status
- ✅ Officer can proceed with workflow

---

## Verification Checklist

### Dashboard
- [ ] Supervisor sees analytics-focused dashboard
- [ ] Officer sees operational dashboard
- [ ] Admin sees operational dashboard with user management
- [ ] Viewer sees read-only dashboard
- [ ] Role badge displays correctly
- [ ] Appropriate buttons visible per role

### Case Management
- [ ] Supervisor can VIEW all cases
- [ ] Officer can VIEW and CREATE cases
- [ ] Supervisor cannot create cases
- [ ] Supervisor cannot edit cases
- [ ] Officer can edit cases and record actions
- [ ] Admin can manage users

### Alerts
- [ ] All roles can VIEW alerts
- [ ] Officer can filter/sort alerts
- [ ] Officer can navigate from alerts to cases for action
- [ ] Supervisor can navigate from alerts to cases (read-only)
- [ ] Alert counts accurate

### Site Visit Recording
- [ ] Supervisor cannot access site visit screens
- [ ] Officer CAN access site visit screens
- [ ] Site visit form loads for officer
- [ ] Site visit guidance available to officer
- [ ] Access denied message shown to supervisor if forced

### Document Checking
- [ ] All roles can view documents
- [ ] Document status visible to all
- [ ] No edit capability for supervisor/viewer

### Compliance Recording
- [ ] Officer can record khulasa
- [ ] Officer can record compliance
- [ ] Officer can start panchnama
- [ ] Supervisor cannot see action buttons
- [ ] Supervisor cannot perform actions

### Navigation
- [ ] Tabs load correctly per role
- [ ] Tab navigation works
- [ ] Screen transitions smooth
- [ ] Back button works
- [ ] Deep linking respects permissions

### Error Handling
- [ ] Forced access denied message shown
- [ ] Error messages display correctly
- [ ] Graceful degradation if access denied
- [ ] No app crashes on permission denial

---

## Manual Testing Workflow

### Quick Verification (5 minutes)

1. **Login as Supervisor**
   - Check dashboard shows analytics
   - Check no "Record site inspection" button
   - Open a case
   - Verify no edit buttons

2. **Logout and Login as Officer**
   - Check dashboard shows operational view
   - Check "Record site inspection" button present
   - Open same case
   - Verify edit buttons present

3. **Check Alerts**
   - Both roles navigate to Alerts
   - Verify list shows
   - Officer can filter

### Comprehensive Testing (20 minutes)

1. Create a new case (Officer)
2. Record site inspection with documents
3. View as Supervisor (should see without edit buttons)
4. Issue Notice 1 (Officer)
5. Verify Supervisor sees notice but cannot modify
6. Record khulasa (Officer)
7. Record compliance (Officer)
8. Record notice review (Officer)
9. Throughout: Verify Supervisor has read-only access

---

## Common Issues & Solutions

### Issue: Supervisor can click edit buttons
**Solution:** Check that `hasPermission(role, 'canRecordCompliance')` is used in component
**Files to check:** `src/auth.ts`, component files using `hasPermission()`

### Issue: Officer buttons not appearing
**Solution:** Verify `getDashboardView(role)` returns correct view
**Files to check:** `src/dashboardUtils.ts`, `app/(tabs)/index.tsx`

### Issue: Tabs not filtering by role
**Solution:** Check `app/(tabs)/_layout.tsx` for conditional tab rendering
**Verify:** `canViewAlerts`, `canViewCases` permissions used

### Issue: Access denied not showing
**Solution:** Verify error boundary component shows access denied card
**Files to check:** Screen components like `app/check-documents.tsx`, `app/site-visit.tsx`

---

## Completion Criteria

✅ All tests pass for Supervisor role (read-only access, analytics view)
✅ All tests pass for Officer role (write access, operational view)
✅ All tests pass for Admin role (write + user management)
✅ All tests pass for Viewer role (read-only access)
✅ Tab navigation respects permissions
✅ Case details show/hide actions based on role
✅ Alerts filtering available to officers
✅ Site visit recording restricted to officers
✅ Document checking accessible to all, editable by none in check-documents view
✅ No unexpected errors or crashes
✅ Smooth user experience across role transitions

---

## Sign-Off

| Role | Tester | Date | Status |
|------|--------|------|--------|
| Supervisor | _____ | _____ | ✅ / ❌ |
| Officer | _____ | _____ | ✅ / ❌ |
| Admin | _____ | _____ | ✅ / ❌ |
| Viewer | _____ | _____ | ✅ / ❌ |

---
