# HeritageX – OPEN QUESTIONS
_Last updated: 2026-10-30_

Items below are either (a) missing from the DHR C&W Operating & Maintenance Manual
or (b) marked **[ASSUMPTION]** (inferred from owner's brief or general railway practice).
All **[ASSUMPTION]** items are implemented as editable settings so the workshop can correct them.
**Do not deploy to production until these are resolved.**

---

## Section 1 – Schedule Intervals & Bars

| # | Question | Manual ref | Current default |
|---|---|---|---|
| 1.1 | "Working days" definition for the 12/18-day allowance: does a Saturday count as a working day when the IC/TDH calendar marks it working? | s2009/s2010 silent on weekends | **[ASSUMPTION]** Yes — follows the IC/TDH calendar |
| 1.2 | Bar to service: what happens to a coach barred at A/B/C while already inside the workshop? Is it automatically escalated to the next schedule? | s3001 says "barred" but no re-classification procedure | **[ASSUMPTION]** SSE raises a defect memo; escalation is manual |
| 1.3 | Extension: who issues the "written permission" ADME letter electronically in HeritageX? Does ADME sign inside the system or is a paper scan uploaded? | s3001 silent | **[ASSUMPTION]** PDF upload by IC/TDH; ADME's digital signature pending Phase 2 |

---

## Section 2 – Weekly Cleaning Form

| # | Question | Manual ref | Current behaviour |
|---|---|---|---|
| 2.1 | Form s3002 has **9 rows** but Annexure 1 s1005 lists **11 items** (adds ceiling/vertical panels, luggage stacks, light shades, seat backs). Which is authoritative? | s3002 vs s1005 | Built with 9-row form; 11 items shown as help text |
| 2.2 | Are seat backs a separate row or part of "Seats"? | s1005 lists both | **[ASSUMPTION]** "Seat backs" is a sub-item of "Seats" |

---

## Section 3 – Trammel Tolerance

| # | Question | Manual ref | Current default |
|---|---|---|---|
| 3.1 | Trammel/diagonal difference: Annexure 5 says **±5 mm**; Annexure 2 says **±3 mm**. | Annexure 2 s2001 vs Annexure 5 | **Default ±3 mm** (conservative); flag in UI when reading > 3 but < 5 as "within extended limit" |

---

## Section 4 – Shops

| # | Question | Current status |
|---|---|---|
| 4.1 | Real shop codes for `carriage-wagon`, `boiler-welding`, `carpenter`, `erecting`, `admin-stores`, `administration`, `pco`, `rpf` — all marked `// placeholder code` in `backend/config/shops.js`. | Block production start if placeholder codes remain |
| 4.2 | Machine Shop, Black Smith, Motor, Erecting Shop sub-work templates — manual does not name them. All marked **[ASSUMPTION / to be confirmed by workshop]** in the catalog seed. | Editable by each shop's SSE |
| 4.3 | Tin & Copper Smith: "Roof sheet fitting" — is this a distinct job or part of Carpenter's scope? | **[ASSUMPTION]** Tin & Copper; flagged for confirmation |

---

## Section 5 – Wheel Pressing Record (s3016/3017)

| # | Question | Manual ref |
|---|---|---|
| 5.1 | Pages only partially legible. Columns built from Ch. 5 s513: serial, type, coach no., wheel no., old/new, flange/tyre thickness, press-gauge readings per wheel, disc size, shop no. **Workshop must confirm columns against their physical register.** | Ch. 5 s513 |

---

## Section 6 – Heritage Coaches & UNESCO

| # | Question | Manual ref |
|---|---|---|
| 6.1 | "Written UNESCO permission" for changes to coaches built before 2000 — is there a UNESCO reference number or contact authority within DHR? Who signs the permission in HeritageX? | Introduction (manual) |
| 6.2 | Heritage list: which coach numbers are designated Heritage (built before 2000)? Seed file contains a placeholder list; workshop must confirm. | – |

---

## Section 7 – Air Brakes & Heritage Coaches

| # | Question | Manual ref |
|---|---|---|
| 7.1 | s101 states air brakes must not be fitted to heritage coaches or wagons. System enforces this as a hard warning. Confirm whether any existing heritage coaches have been retrofitted (grandfathering needed). | s101 |

---

## Section 8 – Outgoing Form s3012 State Fields

| # | Question | Manual ref |
|---|---|---|
| 8.1 | s3012 lists 12 sections with "STATE" fields (wheel dia, flange profile, spring camber depression, wheel/horn-guide clearance, buffer height). Are these filled from the actual measurements recorded during the overhaul, or re-measured at dispatch? | s3012 |

---

## Section 9 – PCO Role & Incoming Coach Register

| # | Question | Manual ref |
|---|---|---|
| 9.1 | Manual says PCO keeps Incoming and Outgoing Coach Registers but does not explicitly say "PCO only". Is RPF also allowed to make an entry, or is the gate-in entry purely RPF and the register entry purely PCO? | s208, p.5 — **[ASSUMPTION]** RPF = gate record; PCO = register |
| 9.2 | Can PCO receive a coach without a prior RPF gate-in record in the system? | **[ASSUMPTION]** No — PCO receive button disabled until RPF gate-in is confirmed |

---

## Section 10 – NBQ Air-Brake Exchange

| # | Question | Manual ref |
|---|---|---|
| 10.1 | "Faulty air-brake components sent to NBQ (New Bongaigaon Workshop) on exchange" — is this tracked as a material transfer in HeritageX, or is it handled purely outside the system? | s2009 Shop 8A |
| 10.2 | Who authorises the dispatch to NBQ? Does IC/TDH sign, or the shop SSE? | Silent in manual — **[ASSUMPTION]** Shop SSE raises a memo; IC/TDH countersigns |

---

## Section 11 – USFD (Ultrasonic) Axle Test

| # | Question | Manual ref |
|---|---|---|
| 11.1 | Annexure 6 describes the USFD axle test procedure. Is the test result entered directly into HeritageX by the test operator, or is it a scanned certificate uploaded by the SSE? | Annexure 6 |
| 11.2 | Which role has write access to USFD results? | **[ASSUMPTION]** SSE/Wheel Shop; IC/TDH countersigns |

---

## Section 12 – Calendar & Working Days

| # | Question | Manual ref |
|---|---|---|
| 12.1 | Who sets DHR-specific public holidays in the IC/TDH calendar? Is there a central HR system to import from, or is it manually entered? | s2009 — manual sets "working calendar" but no import source given |
| 12.2 | When a coach arrives mid-day: does day-1 count as the arrival day or the next full working day? | Silent — **[ASSUMPTION]** Arrival day counts as Day 1 |

---

## Section 13 – Prompt v5: Section Splitting (Operations vs Workshop) & Signature Blending

| # | Question | Manual ref | Current implementation / status |
|---|---|---|---|
| 13.1 | **Running Shed (Daily / A / B / C examinations):** Are the running-shed screens under Workshop's "Shed" area (`cw-tdh-shed`) active immediately in production, or do they remain disabled until physical shed validation? | Annexure 3, s1005 | **[ASSUMPTION - CONFIRM WITH OWNER]** Default `SHED_ENABLED=true` in `config/sections.js` (frontend & backend). Running-shed examinations (Daily, A, B, C) are available to `SSE_CW_SHED` and `SSE_CARRIAGE` under the Shed area. |
| 13.2 | **Operations Section Role Permissions:** Is the split of roles for Operations vs Workshop final? Master, DME, AME, IC/TDH and DIRECTOR have dual-section access (`both`), while all SSEs (all shops), PCO and RPF have `workshop` only. When `OPERATIONS_ENABLED=false`, Operations is locked across all roles. | Section A2 | **[ASSUMPTION - CONFIRM WITH OWNER]** Implemented as default in `backend/config/sections.js` and `frontend/src/config/sections.js`. Server enforces `requireSection('operations')` (404 when disabled, 403 when forbidden). |
| 13.3 | **Digital Signature Legal Standing & Physical Paper Retention:** The uploaded signatures are visual ink marks blended over memo paper via multiply composite and backed by password-confirmed SHA-256 hash chains. Does Indian Railway policy require physical paper dual-archiving alongside the digital memo records? | Section B3 | **[ASSUMPTION]** UI and README clearly state the image is a visual mark; legal integrity rests on the logged, password-confirmed cryptographic hash chain (`memo_signatures`). Dual physical paper retention is recommended for statutory compliance. |

---

_Add new questions here as implementation proceeds. Each item is linked to a configurable setting in the system and will be resolved by the workshop before production go-live._
