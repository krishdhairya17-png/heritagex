# User provisioning (IC/TDH creates SSE logins) - what changed

## Use it
1. Sign in as the In-Charge (`IC-TDH-001`). Sidebar -> **User Management** (`/users`; IC/TDH and Master only).
2. Fill name, (optional) Employee ID / e-mail / phone, choose **Job / position** (SSE, SSE/PCO, RPF) and the **Workshop**. Create.
3. A card shows the **Login ID and a one-time temporary password** (copy / print slip). Give it to the person.
4. They sign in on /login with that ID and password and land in their workshop. Edit workshop, reset password, deactivate from the same page.

## Files
Frontend (full copy of your uploaded frontend with these changes): `src/pages/UserManagement.jsx` (rewritten), `src/services/userAdminService.js` (new), `src/App.jsx` (/users route, IC/TDH + Master only), `src/components/Layout.jsx` (sidebar link), `src/services/authService.js` (new users map to their shop's workspace via `shop_slug`), `src/lib/rbac.js` (SSE roles for Boiler & Welding, Erecting, Admin & Stores). The OTP / Forgot-password files are untouched.
Backend (copy over your backend): `routes/userAdminRoutes.js` (new, `/api/users`), `middleware/authMiddleware.js` (a deactivated user is cut off immediately), `routes/authRoutes.js` (public `/register` closed; login refuses deactivated users), `server.js` (mounts `/api/users` - if you changed server.js, add only the 2 lines), `schema.sql` + `config/testDb.js` (employees: designation, is_active, created_by_id), `test-workflow.js` (+11 checks).
Existing MySQL database: run `database/migrations/004_user_provisioning.sql` once (add 3 columns). Fresh DB: `npm run init-db`.

## Security notes
- `POST /api/auth/register` was open to anyone and could create an ADMIN. It now needs an ADMIN/IC-TDH token.
- Only SSE, SSE/PCO and RPF can be created here. ADMIN, DME, AME and IC/TDH accounts are protected (cannot be created, edited or deactivated here).
- Temporary passwords are random, hashed in the database and shown only once. There is no forced password change yet; users can set their own through Forgot password if the account has a real e-mail.

## Not run
`npm install`, `npm run build`, `npm test`, `node test-workflow.js` and the browser were NOT run (no npm registry in the build sandbox). Run: from backend `NODE_ENV=test npm test`, then start the server and run `node test-workflow.js`; from frontend `npm install && npm run build`.

## Fix 2 (after first test)
- **"Could not verify the session" / empty workshops and roles:** the MySQL `employees` table had no `is_active` column yet. The server now adds the missing columns and tables itself on start (`backend/lib/ensureSchema.js`, reads `backend/migrations/*.sql`), and `verifyToken` no longer fails if the column is missing. **Restart the backend** and look for "Database schema is up to date." in its console. The User Management form also has built-in workshop/position lists as a fallback.
- **Memo notification did not open the memo:** backend memo ids are numbers, the URL carries text; the Memos page now compares them as text (opens the right tab and memo). The bell also reads conversation/message ids from `metadata` and sends memo, defect-memo and message notifications to the Memos or Coordination page.
- **Credentials go straight to the database:** `POST /api/users` inserts the row into `employees` (hashed password) the moment you press Create.

## Fix 3 - memo does not open for reading
- New `GET /api/office-memos/:id` (backend/routes/officeMemoRoutes.js). A memo link or notification now fetches the memo directly if the list has not loaded it, switches to its Sent/Received tab and opens it.
- Memos page (`MemosModule.jsx`): ids compared as text (backend ids are numbers); a failing list shows the error with "Try again" instead of staying empty; a rendering problem inside one memo shows a message instead of blanking the page.
- If a memo STILL does not open: open the browser console (F12) and send me the red error, and the response of the request `office-memos` in the Network tab.

## Fix 4 - coach signed by PCO did not reach the Carriage & Wagon Shop
- Cause: the coach was added to the C&W Shop's Coaches list only when IC/TDH accepted it (after the s3011 incoming sheet), so after the PCO signature the shop's list stayed empty and its SSE had nothing to open.
- Now (backend/routes/visitRoutes.js): signing "Incoming register entry" (PCO) puts the coach on the C&W Shop's Coaches list (status Pending), and rings the shop's bell ("Coach 26 (POH) sent to your shop by PCO"). The SSE then fills and signs the incoming check sheet on Incoming / Outgoing; IC/TDH acceptance moves it to In progress and starts the working-day target.
- Coaches already past the PCO step (e.g. Coach 26 VIS-POH-2026-0001) are picked up automatically the next time the Coaches page is opened (backend/routes/holdingRoutes.js backfill) - restart the backend, refresh the page.
- The bell opens Incoming / Outgoing for this notification.

## Release 5 - POH/MOH lock, My Account (OTP), technicians + Daily Work Report + loans + passport work log
Backend (copy the whole `backend` folder from this zip over yours; restart; `ensureSchema` creates the new tables/columns on start):
- `config/sheetTemplates.js`, `routes/visitRoutes.js`: the overhaul type is confirmed by PCO when signing the incoming register entry (sign now needs `visit_type`) and is then locked (IC/TDH can change it with a reason until the incoming sheet is signed). The s3011 incoming sheet is the checklist of THAT type only; the server rejects any other sheet (400). New visit numbers no longer contain the type (`VIS-2026-0001`).
- `routes/accountRoutes.js`, `lib/passwordPolicy.js`, `migrations/005`: My Account - e-mailed 6-digit OTP (hashed, 10 min, 5 tries then 15 min lock, 3 sends/hour, 60 s resend), strong-password policy, last-5 history, other sessions signed out after a change (`pwd_changed_at` checked in verifyToken), forced change for administrator-issued temporary passwords. Needs EMAIL_USER / EMAIL_PASS in backend/.env to send real mail (otherwise the OTP is printed in the server console in development, and the API answers 503 in production).
- `routes/shopOpsRoutes.js`, `config/subWorks.js`, `migrations/006`: technician register (lifetime IDs TDH-XXX-0001), attendance, Daily Work Report lines recorded by selecting coach + manual work item + technicians (work list filtered to MOH or POH; 102 default items from the manual), submit with password, reopen, withdraw, loans between shops (send / import / decline / recall), technician history, shop statistics, and `/api/work-log/:coachId` for the passport.
Frontend: `pages/MyAccount.jsx` (+ sidebar "My Account", forced redirect while on a temporary password), `components/shopmodules/DailyWorkModule.jsx` (sidebar "Daily Work Report" in every shop), `components/passport/WorkLog.jsx` (new section at the bottom of Coach Passport), `pages/SigningDesk.jsx` (type badge, PCO type confirmation, template-driven sheet).
NOT done in this release: the Operations / Workshop / Shed switcher with locked areas, the reset-to-zero script, production hardening (removing demo credentials etc.), statistics for PCO/IC across all shops, measurement fields on work lines, per-type outgoing sheet. The existing "Daily Progress" module is untouched next to the new "Daily Work Report".
Checked: 91 handler-level checks passed (backend/offline-tests). NOT run: npm install, npm run build, npm test, node test-workflow.js, the browser.
