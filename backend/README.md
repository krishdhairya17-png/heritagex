# HeritageX Backend API

Backend REST API for HeritageX managing fleet coaches and maintenance operations.

## Tech Stack
- **Node.js** & **Express**
- **MySQL** via `mysql2/promise`
- **CORS** & **dotenv**

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and configure your MySQL database credentials:
```bash
cp .env.example .env
```
Ensure your `.env` contains:
```env
PORT=3001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=heritagex
DB_PORT=3306
```

### 3. Initialize Database
You can automatically create the database, tables, and views with:
```bash
npm run init-db
```
*Or manually via MySQL CLI:*
```bash
/usr/local/mysql/bin/mysql -u root -p < schema.sql
```

### 4. Test Database Connection
```bash
npm run test-db
```

### 5. Run the Server
- **Development (with hot-reload):**
  ```bash
  npm run dev
  ```
- **Production:**
  ```bash
  npm start
  ```

### 6. Run Automated API Tests
The suite starts its own isolated server on port `3100` with an in-memory test database, so it does not alter a developer's running server or MySQL data:
```bash
npm test
```

---

## API Endpoints

### Coaches (`/api/coaches`)
- `GET /api/coaches` — Fetch all coaches with rich multi-filter support (ideal for UI checkboxes and dropdowns):
  - `?is_heritage=1` / `?is_heritage=0` (or `true`/`false`) — Filter heritage vs standard coaches (checkbox)
  - `?status=ACTIVE` (or comma-separated e.g. `ACTIVE,STATIC_RESTAURANT_DJ`)
  - `?coach_type=FCZ,SR` — Filter by coach type(s)
  - `?brake_type=SCREW,AIR+SCREW` — Filter by brake system
  - `?bearing_type=BRASS,ROLLER` — Filter by bearing type
  - `?built_at=GKP,KWV` — Filter by manufacturing workshop
  - `?built_year=1968` — Filter by built year
  - `?q=...` — Search across coach number, coach type, workshop, or notes
- `GET /api/coaches/availability` — Fetch fleet availability status with heritage metadata
- `GET /api/coaches/:id` — Fetch single coach details
- `GET /api/coaches/:id/maintenance` — Fetch coach details with full maintenance history
- `POST /api/coaches` — Add a new coach (`{ coach_number, coach_type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, notes }`)
- `PUT /api/coaches/:id` — Update coach information
- `DELETE /api/coaches/:id` — Delete a coach

### Maintenance Logs (`/api/maintenance`)
- `GET /api/maintenance` — Fetch all maintenance logs (supports `?coach_id=...` and `?status=...`)
- `GET /api/maintenance/:id` — Fetch a single maintenance log
- `POST /api/maintenance` — Add a maintenance record (`{ coach_id, description, status, cost }`)
- `PUT /api/maintenance/:id` — Update a maintenance record (`{ description, status, cost }`)
- `DELETE /api/maintenance/:id` — Delete a maintenance record

### Employee Authentication (`/api/auth`)
- `POST /api/auth/login` — Login with `identifier` (`employee_id` or `email`) and `password`. Returns JWT token and section redirect information.
- `POST /api/auth/register` — Register a new employee (`{ employee_id, name, email, password, role, section }`).
- `GET /api/auth/me` — (Protected) Get current logged-in employee profile.

### SSE Section Dashboard & Staff Management (`/api/employee`) *(Protected by JWT)*
- `GET /api/employee/dashboard` — Returns full section dashboard data:
  - Section KPIs (coaches count, under maintenance, critical alerts, pending work orders, staff count & availability)
  - Coaches stationed in this section
  - Maintenance work orders prioritized by Critical / High / Medium / Low
  - Staff roster working across the section shops with live assignments
- `GET /api/employee/staff` — List all shop workers & technicians in the SSE's section (supports `?shop_code=...`, `?status=...`, `?assigned=true/false`, `?q=...`)
- `POST /api/employee/staff` — SSE adds a new worker to their shop (`{ name, designation, shop_code, shop_name, ticket_no, sub_section, employee_id }`)
- `POST /api/employee/assign-work` — SSE assigns work to a worker (`{ worker_id, assigned_task, coach_id, work_order_id }`)
- `PATCH /api/employee/staff/:id/assign` — SSE assigns/updates work directly by worker ID
- `POST /api/employee/staff/:id/unassign` — SSE clears assigned task / marks work completed
- `DELETE /api/employee/staff/:id` — SSE removes a worker from their shop
- `POST /api/employee/work-orders` — SSE creates a new maintenance work order for their section (`{ coach_id, description, priority, cost, remarks }`).
- `PATCH /api/employee/work-orders/:id` — SSE updates status, remarks, or priority for a work order in their section.

### POH Inspection Module (`/api/poh`)
- `GET /api/poh/templates` — Returns all standard coach components and inspection points grouped by subsystem (Window frames, Body panels, Suspension springs, Brakes, Couplers, Electrical).
- `POST /api/poh/inspections` — Inspector logs a full POH inspection with coach selection, checklist choices (`Pass` / `Fail` / `N/A`), and defects with severity and photos.
- `GET /api/poh/inspections` — Lists all POH inspections (supports filters `?coach_id=`, `?verdict=`, `?status=`).
- `GET /api/poh/inspections/:id` — View full inspection report, item-wise checklist results, defect logs, and fitness summary.
- `GET /api/poh/coaches/:coach_id/history` — Chronological POH audit history for a specific coach.

### Inter-Shop Memos & Internal Chaining Transfer System (`/api/memos`) *(Protected by JWT)*
- `GET /api/memos/shops` — Directory of all connected workshop shops eligible to send/receive memos.
- `POST /api/memos` — Dispatch a new primary memo or sub-memo between any shops.
- `POST /api/memos/:id/forward` — **Internal Forwarding / Sub-Memo**: When the receiving shop discovers a defect/issue (e.g., Painting Shop finds a crack needing Welding), this creates an internal sub-memo referencing `:id` as `parent_memo_id`, inherits coach details, sets sender as current shop, and logs the forwarding reason.
- `GET /api/memos/:id/chain` — **Chain of Custody & Traceability**: Traces the entire genealogical journey (e.g., C&W $\rightarrow$ Painting $\rightarrow$ Welding), showing each hop's sender/receiver, status, assigned technician, timestamps, and audit trail logs.
- `GET /api/memos/incoming` — View memos awaiting or currently undergoing work in a specific shop (`?shop_code=...&status=...&priority=...`).
- `GET /api/memos/outgoing` — Sending shop tracks all components they dispatched to other shops (`?shop_code=...&status=...&coach_id=...`).
- `GET /api/memos/coach/:coachId` — Full hierarchical breakdown of all primary memos and sub-transfers for a specific coach.
- `GET /api/memos/:id` — Single memo details with parent memo info, child sub-memos, and assigned staff.
- `PATCH /api/memos/:id/receive` — Receiving shop acknowledges physical receipt of parts.
- `PATCH /api/memos/:id/assign` — Receiving shop assigns a technician/worker from their shop to repair the component (`{ worker_id, remarks }`).
- `PATCH /api/memos/:id/complete` — Receiving shop marks repair work finished.
- `PATCH /api/memos/:id/return` — Dispatches component back to sender shop (or parent shop in the chain).
- `DELETE /api/memos/:id` — Delete a memo if still in `Dispatched` state.

---

## 🔑 Pre-seeded Test Accounts (for development)

| Role | Employee ID | Section | Password |
| :--- | :--- | :--- | :--- |
| **SSE** | `SSE-CW-101` | Carriage & Wagon | `password123` |
| **SSE** | `SSE-ELEC-102` | Electrical | `password123` |
| **SSE** | `SSE-MECH-103` | Mechanical | `password123` |

