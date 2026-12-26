# RBAC Demo Credentials - Quick Reference

## Quick Start
```bash
npm start
# or
npm run web
```

The login screen will show demo account quick-login buttons. Click any to test that role.

---

## Demo Credentials 
### 1. Field Officer (Full Access)
```
Email:    officer@demo.com
Password: Officer@123
```
- Create cases, record site visits, upload documents, issue notices
- **Dashboard**: Operational with all action buttons

### 2. Supervisor (Read-Only Analytics)
```
Email:    supervisor@demo.com
Password: Supervisor@123
```
- View cases and analytics, see alerts
- **Dashboard**: Analytics-only, no write buttons

### 3. Administrator (User Management)
```
Email:    admin@demo.com
Password: Admin@123
```
- Manage users, view analytics
- **Dashboard**: Admin panel with user roles

### 4. Read-Only Viewer (Minimal Access)
```
Email:    viewer@demo.com
Password: Viewer@123
```
- View cases only, no write access
- **Dashboard**: Limited view, cases-only

---

## Role Permissions Summary

| Feature | Officer | Supervisor | Admin | Viewer |
|---------|---------|-----------|-------|--------|
| View Cases | ✓ | ✓ | ✓ | ✓ |
| Create Case | ✓ | ✗ | ✗ | ✗ |
| Issue Notice | ✓ | ✗ | ✗ | ✗ |
| Record Site Visit | ✓ | ✗ | ✗ | ✗ |
| Upload Documents | ✓ | ✗ | ✗ | ✗ |
| View Analytics | ✗ | ✓ | ✓ | ✗ |
| Manage Users | ✗ | ✗ | ✓ | ✗ |

---

## How the System Works

### Demo Mode (Default)
- No backend configuration needed
- Run `npm start` immediately
- Login with demo credentials above
- All data stored locally (no sync)

### Production Mode
- Requires Appwrite backend
- Create `.env` file with Appwrite config
- Create real user accounts in Appwrite console
- Assign role labels: `officer`, `supervisor`, `admin`, `viewer`

---

## Files Modified for Demo Support

- `src/auth.ts` - Added `demoCredentials` export and demo login logic
- `app/login.tsx` - Added demo account quick-login buttons and UI

---

## For More Information
See `RBAC_Login_Setup_Guide.md` or check the full testing guide in Kiro artifacts.