# HeritageX — DHR C&W Operating & Maintenance Manual Coverage Audit
_Source of truth: Darjeeling Himalayan Railway – Carriage & Wagon Operating and Maintenance Draft Manual (Mr. Paul Atkins, 164 pp)_
_Audit Date: November 2026 | Milestone: Release 6 Phase 0_

---

## 1. Executive Summary & Coverage Matrix

| Manual Section / Feature Area | Prompt § | Status | Implementing Files | Gaps / Work Needed |
| :--- | :--- | :--- | :--- | :--- |
| **Paint Shop (Ch. 11, §2009/§2010, s3012 #6–7)** | §3 | **IN PROGRESS** | `backend/config/shops.js`<br>`backend/config/subWorks.js`<br>`frontend/src/services/shopService.js` | Full Paint Shop module (`paint-shop`, code `PNT`, tech code `TDH-PNT-0001`), `paint_jobs`, recommendation engine (s3011 #6/9), sequential 9/5-stage tracker with min-cure timer and DFT measurements, `PNT-ENTRY` / `PNT-OUT` check sheets, water hose test, conflict guard, colour scheme master & First Class schemes, `coach_markings`, stores & materials, Passport Paint History card, shop stats, printable PDFs. |
| **Workshop Shop 8A / 8B Split (§2009/§2010)** | §4 | **PARTIAL** | `backend/config/shops.js`<br>`frontend/src/lib/rbac.js`<br>`backend/config/subWorks.js` | Shop 8A (bogie & underframe: wheel-shop, welding) and Shop 8B (body & shell: carpenter, tin-copper, erecting) operate under separate slugs; need formal 8A/8B stage-wise coordination and hand-off records. |
| **Running Shed Maintenance Engine (Daily / A / B / C, §1005, §2001–§2008)** | §5 | **PARTIAL** | `backend/routes/examinationRoutes.js`<br>`backend/routes/extensionRoutes.js`<br>`backend/config/schedules.js`<br>`frontend/src/pages/DailyInspection.jsx` | Examinations recorded in `coach_examinations` and 3-month ADME extension recorded in `coach_extensions`. Automated interval calculation, overdue unfit-for-service locking, and automatic scheduling based on run dates needed. |
| **Air-Brake Certification & Exchange (Ch. 9, Annexure 4, §4009)** | §6 | **PARTIAL** | `backend/config/subWorks.js`<br>`backend/config/sheetTemplates.js`<br>`frontend/src/components/shops/CarriageShop.jsx` | Single Car Air Brake test covered in s3011 and sub-works. Dedicated Air-Brake certificate generator, component exchange serial tracking with NBQ (New Bongaigaon) workshop needed. |
| **Wheel Pressing & USFD Ultrasonic Testing (Ch. 5 §513, Annexure 6)** | §7 | **PARTIAL** | `backend/routes/formRoutes.js`<br>`backend/config/sheetTemplates.js`<br>`backend/migrations/003_backend_modules.sql` | `annexure3_records` handles s3016 (pressing) and s3017 data JSON. Ultrasonic axle test requested on s3011. Direct interactive form with tonnage curve/gauge validation (400–600 kg/mm) and USFD certificate upload needed. |
| **Individual Carriage Repair / Maintenance Book (§208, §3001)** | §8 | **PARTIAL** | `backend/routes/passportRoutes.js`<br>`backend/routes/shopOpsRoutes.js`<br>`frontend/src/pages/CoachPassport.jsx` | Passport Work Log compiles all DPR lines per visit and shop. Need formal Carriage Repair Book export/view matching physical DHR register format. |
| **Cleaning Schedules & Commode Chutes (Annexure 1 §1005, s3002, §2007/2008)** | §9 | **PARTIAL** | `backend/routes/formRoutes.js`<br>`backend/config/subWorks.js`<br>`frontend/src/components/shopmodules/Annexure3Module.jsx` | Form s3002 weekly clean exists in Annexure 3 records. Need automated weekly cleaning schedule trigger and chute maintenance validation. |
| **Condemning Limits & 12/13 Quality Checks (Ch. 4, 5, 8, §2009/§2010)** | §10 | **PARTIAL** | `backend/config/subWorks.js`<br>`frontend/src/components/shops/CarriageShop.jsx` | Quality check items exist in sub-works. Server-side validation of hard condemning limits (wheel dia, flange, trammel ±3 mm) and sequential 12/13 quality check sign-offs needed. |
| **Outgoing Check Sheet per Overhaul Type (Annexure 3 s3012)** | §11 | **PARTIAL** | `backend/routes/visitRoutes.js`<br>`backend/config/visitFlow.js`<br>`frontend/src/pages/SigningDesk.jsx` | s3012 is signed during visit workflow (`out_sheet`). Need distinct templating for MOH vs POH (paralleling s3011 incoming distinction). |
| **Reset-to-Zero Script & Production Hardening** | §12 | **PARTIAL** | `backend/lib/ensureSchema.js`<br>`backend/config/testDb.js` | Need standalone script `reset-to-zero.js` that purges mock coaches/visits/DPR/memos while preserving system users, configuration, and manual seed catalogs. |
| **Heritage Protection Rule (UNESCO Pre-2000 Stock)** | §0 Rule 6 | **MISSING** | `backend/schema.sql` (has `is_heritage`) | Need `heritage_listed` flag and automated guard blocking structural modifications or material changes unless accompanied by written UNESCO permission reference. |
| **Measurement Fields on DPR Work Lines** | §3.12 | **MISSING** | `backend/routes/shopOpsRoutes.js`<br>`backend/config/subWorks.js` | Need typed measurement fields on `dpr_lines` (`dft_um`, `coats`, `abrasive_grade`, `area_m2`, `measured_value`, `unit`, `limit_status`). |

---

## 2. System Inventory

### 2.1 Workshop Slugs & Codes
| Slug | Code | Name | Type | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `paint-shop` / `painting` | `PNT` / `0516030` | Paint Shop | repair | Ch. 11, §2009/§2010. Tech code prefix: `TDH-PNT-` |
| `cw-tdh-shed` | `0516040` | C&W / TDH (Running Shed) | shed | Daily, A, B, C examinations |
| `carriage-wagon` | `0516041` | Carriage & Wagon Shop / TDH | repair | Parent shop; MOH & POH overhauls |
| `machine-shop` | `0516023` | Machine Shop | repair | Lathe, boring, journal turning |
| `blacksmith` | `0516022` | Black Smith Shop | repair | Forging, spring setting, draw gear |
| `tin-copper` | `0516033` | Tin & Copper Smith Shop | repair | Water tanks, plumbing, chutes |
| `welding` | `0516035` | Welding Shop | repair | Arc welding, underframe repairs |
| `boiler-welding` | `0516036` | Boiler & Welding | repair | Boiler & heavy structural welding |
| `trimming` | `0516018` | Trimming & Upholstering | repair | Seats, upholstery, curtains |
| `motor` | `0516039` | Motor Shop | repair | Motors & rotating machines |
| `electrical` | `0516010` | Electrical / Electronics & Communications | repair | Wiring, lighting, PA |
| `wheel-shop` | `0516050` | Wheel & Bogie Shop | repair | Pressing, axles, roller bearings |
| `carpenter` | `0516026` | Carpenter Shop | repair | Body woodwork, flooring, panels |
| `erecting` | `0516045` | Erecting Shop | repair | Lifting, body/bogie reassembly |
| `admin-stores` | `0516001` | General Administration & Stores | office | Procurement, paint materials, stores |
| `administration` | `0516000` | Workshop Administration (IC/TDH) | office | Calendar, executive approvals |
| `pco` | `0516060` | PCO (Planning & Control Office) | office | Register entries, targets, dispatch |
| `rpf` | `0516070` | RPF (Gate) | gate | Gate-in / gate-out security verification |

### 2.2 System Roles & Permissions
- `MASTER`: Full system access across Operations and Workshop.
- `DME`: Divisional Mechanical Engineer (oversight, approvals, release).
- `AME`: Assistant Mechanical Engineer (monitoring, approvals).
- `IC_TDH`: Workshop In-Charge (calendar, incoming acceptance, release approvals).
- `DIRECTOR`: Executive Director, DHR (`DHR-Director` / `Rishav Chaudhary`). Confidential executive oversight and countersigning.
- `SSE_CW_SHED`: Running shed supervisor (Daily, A, B, C examinations).
- `SSE_CW_WS` / `SSE_CARRIAGE`: Carriage & Wagon workshop supervisor (MOH, POH).
- `SSE_PAINT`: Senior Section Engineer, Paint Shop (procedures, stages, DFT, quality sign-off).
- `SSE` (per shop): Machine, Blacksmith, Tin & Copper, Welding, Wheel, Carpenter, Trimming, Electrical, Motor, Erecting, Admin & Stores.
- `PCO`: Planning & Control Office (registers, target dates).
- `RPF`: Railway Protection Force (gate duty).
- `JE`, `INSPECTOR`, `TECHNICIAN`: Operational shop floor staff.

### 2.3 Check Sheet Templates
- `s3011` Incoming Check Sheet: Distinct MOH (10 sections) vs POH (10 sections).
- `s3012` Outgoing Check Sheet: Dispatch checks (12 sections).
- `s3002` Weekly Cleaning Sheet (9 inspection areas, Annexure 1).
- `s3016` Wheel Pressing Record Sheet (mounting & dismounting, tonnage).
- `s3017` Roller Bearing Record Sheet.
- `s3018` Plain Bearing Inspection Sheet.
- `PNT-ENTRY` Paint Shop Entry Gate Check Sheet.
- `PNT-OUT` Paint Shop Outgoing Quality & Water-Tightness Sheet.

### 2.4 Notification Types
- `dpr`: Daily Work Report submission / reopening.
- `loan`: Technician loan requests, acceptances, rejections, returns.
- `memo` / `office_memo`: Inter-shop and administrative memos with signatures.
- `ready_for_paint`: Body and flooring complete in Erecting/Carpentry, ready for Paint Shop.
- `cure_complete`: Stage cure countdown elapsed; subsequent paint stage can proceed.
- `dft_out_of_spec`: Dry film thickness reading below minimum specification.
- `paint_conflict`: Dust-producing or sanding work opened concurrently on coach in painting.
- `painting_complete`: Paint and varnish finished; notification to Erecting to refit seats.
- `water_test_failed`: Exterior hosepipe water-tightness test failed.
- `low_stock`: Paint material or chemical stock at or below reorder level.

---

## 3. Pre-Build Environment & Test Audit

1. **Section Access & Signature Blending Tests**:
   - `backend/offline-tests/prompt-v5-comprehensive-test.js`: **16/16 PASSING**.
   - `backend/offline-tests/signature-processor-test.js`: **8/8 PASSING**.
2. **Operations Section Status**:
   - Server middleware `requireSection('operations')` returns 404 when `OPERATIONS_ENABLED=false`.
   - Frontend renders `<OperationsLocked />` ("Operations is not available in this phase · Under Progress").
3. **Director Account Security**:
   - Seeded `DHR-Director` / `Rishav Chaudhary` / `Dhr@1889` in database, `ensureSchema.js`, `testDb.js`.
   - Hidden from User Management registration dropdowns.
4. **Signature Rendering**:
   - Image requests pass `?token=` query param to satisfy authentication in `<img>` tags.
   - SVG/PNG stamps blend seamlessly with `mix-blend-mode: multiply`.

