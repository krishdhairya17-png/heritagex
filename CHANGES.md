# HeritageX – Changelog & Migration Record

## Prompt v5 – Operations + Workshop Split & Uploaded Electronic Signatures

### 1. Operations & Workshop Two-Section Architecture (Part A)
- **Section Switcher**: Added segmented switcher at the top of the sidebar and mobile header allowing seamless switching between **Operations** and **Workshop** sections.
- **Section Preference Persistence**: The user's active section preference is stored on the server (`employees.active_section` via `PUT /api/account/preferences` and `GET /api/account/preferences`) with local fallback to `localStorage.getItem('heritagex-active-section')`.
- **Route Prefixes & Zero Broken Bookmarks**:
  - Restored all operations locomotive pages under `/operations/*`:
    - `/operations/dashboard`
    - `/operations/fleet` (and `/operations/fleet/steam`, `/operations/fleet/diesel`, `/operations/fleet/register`)
    - `/operations/locomotive/:id`
    - `/operations/inspection`
    - `/operations/ai-diagnosis`
    - `/operations/live`
    - `/operations/passport`
    - `/operations/maintenance`
    - `/operations/reports`
    - `/operations/analytics`
    - `/operations/settings`
  - Grouped all workshop pages under `/workshop/*`:
    - `/workshop` (Workshop Control dashboard)
    - `/workshop/shops` and `/workshop/shops/:shopId/:module`
    - `/workshop/signing` (Incoming / Outgoing register)
    - `/workshop/coaches` (Coach holding) and `/workshop/coaches/import`
    - `/workshop/coach-passport/:id`
    - `/workshop/messages` (Coordination)
    - `/workshop/memos` (Office memos)
    - `/workshop/calendar` (Working calendar)
    - `/workshop/users` (User Management)
  - Added redirect routes for all legacy URLs (`/dashboard` → `/operations/dashboard`, `/fleet` → `/operations/fleet`, `/shops` → `/workshop/shops`, etc.) ensuring zero broken bookmarks and zero 404s.
- **Server-Side Section Enforcement**:
  - Configured `backend/config/sections.js` and `frontend/src/config/sections.js` as single sources of truth.
  - Implemented `requireSection('operations')` backend middleware.
  - Role-based permissions: Master, DME, AME, IC/TDH, DIRECTOR have access to both sections; SSEs, PCO, RPF are restricted to Workshop only.
  - Feature flag `OPERATIONS_ENABLED`: When `false`, the Operations tab remains visible in the switcher but locked with a lock badge; visiting `/operations/*` renders `<OperationsLocked />` ("Operations is not available in this phase") and API calls return 404.

### 2. Signature Upload, Image Processing & Blending (Part B)
- **Allowed Roles**: SSE (all shops), SSE/PCO, IC/TDH, and DIRECTOR. Card is hidden for all other roles. Added `DIRECTOR` role to RBAC and user administration.
- **Server-Side Image Processing (`backend/lib/signatureProcessor.js`)**:
  - Magic bytes file type sniffing (JPG, PNG, WebP, HEIC/HEIF) up to 8 MB.
  - Strips all EXIF metadata and applies auto-rotation.
  - Paper removal and lighting equalization: divides grayscale image by a heavily gaussian-blurred copy of itself, completely removing shadows and yellowed paper gradients.
  - Soft alpha curve preserving smooth anti-aliased pen strokes with zero white halo or jagged edges.
  - Recolors ink to user-selected pen color: `#1b2a4a` (blue-black default), `#111111` (black), or `#1d4ed8` (royal blue).
  - Removes specks and paper edges, auto-crops to stroke boundaries with margin, scales to standard 240px height transparent PNG.
  - Rejection validation: rejects blank, too faint, noisy, or oversized images.
- **Preview & Secure Storage**:
  - Interactive client-side preview with sliders for darkness/threshold, thickness, and ink color previewed on textured memo paper.
  - Save requires password confirmation; rate limited to 5 uploads per day; audit-logged in `user_signatures`.
  - Stored in private server directory `backend/uploads/signatures/` with unguessable UUID filenames (never statically served).
- **Realistic Memo Signing & Blending**:
  - Explicit signing with password re-entry on `POST /api/office-memos/:id/sign`.
  - Creates tamper-evident `memo_signatures` record capturing `sha256` of the exact memo text at moment of signing.
  - Editing memo text invalidates existing signatures.
  - Private authorized delivery via `GET /api/office-memos/:id/signatures/:signatureRecordId` with `Cache-Control: private, no-store`.
  - Realistic visual blending: rendered over memo letterhead with CSS `mix-blend-mode: multiply`, deterministic subtle rotation (-2° to +2°) seeded from memo id, slight offset, ink opacity 0.92, ink-bleed shadow, and `print-color-adjust: exact`.
  - Server composited PDF/PNG generation via `GET /api/office-memos/:id/render` using `sharp` composite `blend: 'multiply'`.
  - Multi-signer support (SSE sender, IC/TDH, Director countersigners) with page-break isolation.
  - Dedicated visual test page at `/docs/signature-samples` showing signatures on plain white, cream grain, and letterhead watermark.

## Release 6 – Paint Shop & Feature Parity Compliance

### 1. Paint Shop (`shop_slug: paint-shop`, Code: `PNT`)
- Fully compliant with *DHR Carriage & Wagon Operating and Maintenance Draft Manual* (Chapter 11, §2009/§2010, Annexure 3).
- Sequential Stage Tracking: Procedure A (9 stages, bare metal strip, 48–54 month heavy POH cycle) & Procedure C (5 stages, standard MOH/light POH) with dry film thickness (DFT) gauges.
- Paint Shop Entry Gate (`PNT-ENTRY`) and Final Quality & Water Tightness Outgoing Gate (`PNT-OUT`).
- Lettering & Markings according to standard railway stencil drawing CSC-970 with automatic next MOH/POH return date calculation.
- Colour Scheme Master seeded with DHR heritage standards (Royal Blue, Black Japan Type B, Golden Yellow, Aluminium/Silver Grey).
- Paint materials indent and stock requisition.

### 2. Feature Parity Across All Shops
- Integrated `DailyWorkModule` directly inside the Paint Shop overview across dedicated sub-tabs:
  - **Daily Work Report (DWR)**: Coach + manual work item selection + technician assignment.
  - **Technician Register**: Registration and skill tracking (`TDH-PNT-XXXX`).
  - **Technician Loans (Dropbox)**: Inter-shop loaning and receiving of painters and fitters.
  - **Daily Attendance**: Present/absent attendance tracking.
  - **Labour Statistics**: Workforce hours and job completion breakdown.
- Added `WorkingDaysBanner` to the Paint Shop matching `CarriageShop`, `MachineShop`, and `WeldingShop`.
- Enhanced `ShopDetail.jsx` route mapping: `DPR_TAB` maps `"paint-shop"` and `"painting"` directly to the `"dwr"` tab.
- Granted `SSE_PAINT` role write privileges for `paint-shop` and `painting` workspaces.
- Confirmed Director confidential account (`DHR-Director` / `Rishav Chaudhary`) securely seeded in DB only and excluded from User Management UI.
- Operations section locked as required (`OPERATIONS_ENABLED = false`).


