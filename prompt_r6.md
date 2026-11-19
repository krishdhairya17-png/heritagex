<USER_REQUEST>
# HERITAGEX — RELEASE 6 MASTER PROMPT
## Make HeritageX fully compliant with the "DHR Carriage & Wagon Operating and Maintenance Draft Manual" and add the PAINT SHOP

> Source of truth: *Darjeeling Himalayan Railway – Carriage & Wagon Operating and Maintenance Draft Manual* (Mr. Paul Atkins, 164 pp). Section numbers below (e.g. "§1108", "§2009", "Annexure 3 / 3011") refer to that manual. Wherever this prompt and the manual disagree, the manual wins. Wherever the manual contradicts itself, follow "Open questions" at the end — build it **configurable**, do not guess silently.

---

## 0. YOUR ROLE AND WORKING RULES

You are a senior full-stack engineer continuing an existing project called **HeritageX** (React + Vite frontend, Node/Express backend, MySQL; demo/test DB in `config/testDb.js`). You have the whole repository. I (the owner) could not paste the code, so **start by reading it** before writing anything.

Rules:

1. **Audit first, build second.** Phase 0 is mandatory. Produce `docs/MANUAL_COVERAGE.md` — a table of every manual feature in this prompt marked `DONE / PARTIAL / MISSING` with the file(s) that implement it. Do not rebuild what is DONE; extend what is PARTIAL; build what is MISSING.
2. **Additive only.** Never break Releases 1–5 (User provisioning, OTP / My Account, POH/MOH type lock, Daily Work Report, loans, technician register, passport Work Log, memos, notifications). All DB changes go in new numbered files in `backend/migrations/` (next free number after `006`) and are applied by `lib/ensureSchema.js` on start. Never edit an old migration.
3. **Everything numeric from the manual lives in configuration/seed tables, not in code** (limits, intervals, colours, stage lists, check-sheet templates). The Director/ADME must be able to correct a figure without a deploy. Seed them from Appendix A.
4. **Keep the existing conventions**: `rbac.js` roles, `shop_slug` workspaces, `verifyToken` (is_active + `pwd_changed_at`), password-confirmed signatures, `notifications` bell with `metadata`, `sheetTemplates.js` for check sheets, `subWorks.js` for Daily Work Report items, `ensureSchema`, handler-level tests in `backend/offline-tests` and `test-workflow.js`.
5. **Every signature = existing "sign with password" pattern**, stored with user id, role, timestamp, and immutable after submission (re-open only by IC/TDH with a reason, audited).
6. **Heritage protection is a hard rule** (Introduction): all coaches/wagons built before 2000 are on the UNESCO Heritage List; *no change to basic design or materials without written UNESCO permission*. Model a `heritage_listed` flag and block/flag any work line, material change or "modification" on such stock unless an uploaded written permission reference is attached.
7. **Honesty in delivery.** End with a CHANGELOG in the same style as Release 5: what changed, files touched, migrations, and a plain **"NOT run"** list for anything you could not execute (npm install, build, tests, browser). Do not claim tests passed that you did not run. Add tests for every new rule (≥ 60 new handler-level checks).
8. **No placeholder data in production paths.** Seeded manual data is fine; fake coaches/users are only in the dev seed and must be removable by the reset script (see §12).

---

## 1. CURRENT STATE (from the Release 1–5 notes — verify in Phase 0)

Already built (per notes): IC/TDH creates SSE logins (SSE, SSE/PCO, RPF) per **Workshop**; User Management; strong-password + OTP My Account; incoming register entry signed by PCO with **MOH/POH type confirmation and lock**; s3011 incoming sheet = checklist of that type only; coach reaches C&W Shop list after PCO signature; IC/TDH acceptance starts working-day target; technician register (`TDH-XXX-0001`), attendance, **Daily Work Report** (coach + manual work item + technicians; 102 default items filtered MOH/POH), submit/reopen/withdraw, **loans between shops**, technician history, shop statistics, passport **Work Log**; memos & notifications; workshops include Boiler & Welding, Erecting, Admin & Stores, Carriage & Wagon Shop.

Declared **NOT done** in Release 5 (must be finished here): Operations / Workshop / Shed switcher with locked areas; reset-to-zero script; production hardening (remove demo credentials etc.); statistics for PCO/IC across all shops; measurement fields on work lines; per-type outgoing sheet.

**Not in the notes and therefore assumed MISSING until Phase 0 proves otherwise:** the **Paint Shop**; the running-shed preventive-maintenance engine (Daily / A / B / C); overdue "unfit for service" lock; air-brake certificates; cleaning schedules; wheel-pressing record; the Individual Carriage Repair / Schedule Maintenance Book; condemning-limit validation; Shop 8A / 8B split; the 12-quality-check sign-off; UST record; hot-axle-box handling.

---

## 2. PHASE 0 — AUDIT (deliverable: `docs/MANUAL_COVERAGE.md`)

For each numbered feature in §3–§12, record status, files, and gaps. Also list: existing workshop slugs, role names, sheet templates, sub-work categories, notification types, and tables, so later phases reuse them. Fix anything that is broken before adding features (run `NODE_ENV=test npm test`, `node test-workflow.js`, `npm run build` if your sandbox allows; otherwise say so).

---

## 3. PHASE 1 — PAINT SHOP (the headline gap; manual Chapter 11, §2009/§2010 "Painting", Annexure 3 / 3012 items 6–7)

### 3.1 Why it exists in the flow
Manual §1101(3): *after body repair and flooring are complete, the coach is swept and cleaned of shavings and dust and **then placed in the paint shop** for painting and polishing.* Quality check #10 (§2009/§2010): painting must not start until all surfaces are flat and clean and all dust or dust-producing work in the area is complete. Check #11: seats are fitted only after interior painting is finished. Check #13: after painting the exterior is hose-tested for water-tightness before test run and release. §2009/2010 planning rule: tasks must not overlap (e.g. no exterior painting while the interior is being sanded, no ceiling painting while the electrician works).

### 3.2 Workshop, roles, users
- New workshop **Paint Shop** (`shop_slug = paint-shop`, code `PNT`). Add to the Workshop list, the sidebar switcher, `rbac.js` (SSE role "SSE/Paint Shop"), User Management dropdowns (position list + built-in fallback list), `authService.js` workspace mapping, and the technician-ID generator (`TDH-PNT-0001`).
- Visibility: Paint Shop SSE sees only paint-shop coaches/jobs/technicians; IC/TDH, PCO, DME/AME and Master see all (read; IC/TDH may sign hand-offs).
- Add the Paint Shop to loans (technicians can be lent to/from Shop 8A for bogie/underframe painting — see 3.9) and to shop statistics.

### 3.3 Coach list, statuses and hand-offs
Paint Shop "Coaches" list with statuses: `Awaiting entry check → In paint shop → Curing / drying → Quality check → Painting complete → Handed back`.
- **Entry gate (new sheet `PNT-ENTRY`)** — SSE/Paint signs; all must be ticked: body repairs complete; flooring complete; coach swept clean of shavings/dust/debris; no dust-producing work in the area; surfaces flat, filler re-checked for flatness and excess mastic removed; panel joints capped and bedded in mastic; seats removed if interior walls are to be painted, otherwise seats protected (covered); aluminium window frames / polished brass & chrome handrails masked (not painted); PPE confirmed (goggles, helmet, gum boots — §1102(e)).
- Hand-in comes from Erecting / body shop (Shop 8B) with a notification "Coach N ready for paint" (bell + Coaches list); hand-back to Erecting (seat fitting, final assembly) with notification "Painting complete – fit seats".
- **Conflict guard:** when a paint stage starts for a coach, query open Daily Work Report lines for the same coach in *sanding / carpentry / electrical / plumbing* sub-work categories in other shops. If found → block with message naming the shop and item (SSE/Paint may override with reason; IC/TDH is notified). Implements the §2009/2010 no-overlap rule.

### 3.4 Scope decision — which painting schedule (Procedure A or C)
Create `paint_jobs` (one per visit): `id, coach_id, visit_id, procedure ('A'|'C'|'TOUCHUP'|'NONE'), recommended_procedure, recommendation_reason, decided_by, decision_reason, exterior_scope, interior_scope ('CLEAN_ONLY'|'REPAINT'), corrosion_extensive (bool), status, started_at, completed_at, return_date_marking`.
**Recommendation engine** (§1101, §2010):
1. Read the incoming sheet s3011 answers: **item 6** "Is exterior painting and/or lettering required?" and **item 9** "Is interior painting required or just cleaning?" — these create the paint job automatically (no item-6 "yes" → job is `NONE`, Paint Shop only lettering/touch-up if flagged).
2. Default: **MOH and alternate POHs → Procedure C**; **Procedure A after the POH every 48–54 months** (the "heavy" POH; wooden-bodied coaches have the intensive 4-yearly POH).
3. After MOH/POH inspection, if the examiner marks **extensive corrosion needing removal of all old paint back to bare metal → Procedure A** regardless of schedule.
4. Show "Last Procedure A on <date> — next A due window <date+48m> to <date+54m>" using `paint_history` on the Coach Passport.
5. SSE/Paint accepts or overrides (override needs a reason); IC/TDH can change before stage 1 is signed.

### 3.5 Stage tracker — Procedure A (§1108, 9 stages) and Procedure C (§1109, 5 stages)
Seed both as data (`paint_procedures`, `paint_procedure_stages`; full tables in Appendix A.1). Each stage record holds: stage no., "manual day" label, activity text, products + IS standard, abrasive grade, minimum DFT (µm), min-cure hours before the next stage, required sign-off.
Behaviour:
- Stages are strictly sequential. The next stage cannot start until the previous is signed **and** the minimum cure interval elapsed (configurable per stage; the manual says BG timings are "much less" for DHR but *sufficient drying must be allowed*, and *rubbing down and painting must never happen at the same time or while paint is wet*). Show a live "can start at <time>" countdown; block early start with an explanation; override only by SSE/Paint with a reason (audited).
- Each stage captures: date/time start & end, technicians who worked (from Daily Work Report lines — link `work_line.paint_stage_id`), materials used (product, batch/PL no., quantity), **measured DFT readings** (min 3 readings per coat; stored; flagged red if below the minimum), abrasive grade actually used, weather/humidity (optional free fields), photos (optional, ≤ 5 per stage, stored as files not base64).
- Stage sign-off = SSE/Paint password signature. Final sign-off of the job = SSE/Paint, then PCO notified.
- Procedure A stage 1 (strip) must record: paint remover used, **petroleum-hydrocarbon solvent to IS:1745** swab done (tick).
- Wooden-body note: wood primer on exposed framing; steel-frame bodies: anti-corrosive primer then gloss black (record under bodywork, not exterior finish).
- Pale colours over dark need more coats — each colour area has a "coats applied" counter and a warning if a pale colour (white lining/lettering) has < 2 coats.

### 3.6 Colour scheme master (§1105) and per-coach scheme
Seed `paint_colours` + `paint_scheme_rules` from Appendix A.2 (exterior; interior First Class; interior Second Class; Guards'/Luggage compartments), each with area, colour name, **PL number**, finish (gloss/matt) and IS standard. UI shows a colour card for the coach's class and lets SSE/Paint tick each area as done with coats and DFT.
- **First-Class coaches have individual interior schemes** to be replicated after MOH/POH unless Director/DHR authorises otherwise → per-coach `interior_scheme` record (colour per area, photo/notes) captured at incoming and shown at painting; changing it requires Director/DHR authorisation reference.
- Do not paint: polished brass/chrome handrails, aluminium or PVC window frames, laminated plastic/moulded seats, glass-fibre seat backs/frames, unpainted aluminium beading (§1103–§1105).
- Flag the manual's typo in Open question Q4 (brake-handle PL number).

### 3.7 Interior painting module (§1103–§1104)
Checklist-driven record: clean with soap solution/detergent and wet-wipe; laminated panels polished with silicone paste; painted steel mouldings re-painted every POH with one coat synthetic enamel IS:133-93; painted walls/ceilings one (or two) brush coat(s) of finishing paint IS:133-93 (**seats removed first if walls painted**); deteriorated/thick/cracked paint → strip with paint remover, clean, dry, one coat wood primer or red-oxide zinc chromate primer, then **two** finishing coats IS:133-93; aluminium window frames cleaned in position (oxalic acid if very dirty) — **not painted**; FRP windows polyurethane to RDSO M&C/PCN/100/96; wooden-batten seats: replaced battens sanded + filler, whole seat sanded and repainted with finishing paint IS:133-93; seat numbering as **metal disks** (Window/Aisle) and notices as **pre-printed vinyl** — hand-painted numbers/notices are non-compliant (§1106) and the check fails if "hand painted" is ticked.

### 3.8 Lettering, lining and marking record (§1107, RDSO drawing CSC-970)
`coach_markings` per coach: coach number (no "0" prefix, no "A" suffix), owning railway (NFR **and** DHR), class (I/II; Tourist Class not marked as such), compartment words (Guard, Luggage…), mechanical code, seating capacity, tare weight (as built or as last modified), luggage carrying capacity (tonnes, **one decimal**), and **Return date (month/year) for MOH/POH at TDH Workshop**. 
- Return date is **auto-computed from the maintenance engine (§5)** — the next MOH or POH due date — and printed on the marking sheet; the stage-9/5 sign-off requires it to be confirmed.
- Validate formats (e.g. carrying capacity regex, coach number rules). Print a "Marking sheet" PDF for the painter with each value, drawing reference and colour (white lettering/lining, black ends/underframe, etc.).

### 3.9 Bogie, underframe and small-parts painting (Shop 8A items, §2009/§2010)
Not in the Paint Shop's coach flow but must be recorded and may use Paint Shop technicians via **loans**:
- Dismantled bogie parts: scrape, clean, **2 coats anti-corrosive red-oxide zinc-chromate primer where necessary, then 2 coats Black Japan Type B to IS:341 — no paint on bearing surfaces.** Same for underframe (after crack/corrosion check). Record coats per component set.
- Commode chutes: clean & repaint at Schedule B/C (§2007, §2008).
- Door handles (not brass/chrome) golden-yellow; footsteps black; roof silver-grey if not canvas-covered.
Add these as Paint-sub-works under both shops so the Daily Work Report can book them to whichever shop does them.

### 3.10 Final paint quality check & water-tightness test
New sheet `PNT-OUT` (feeds items 6(c)–(e) and 7(c)–(e) of the outgoing sheet 3012): surface clean and smooth before painting to a **gloss mirror finish**; painting/lettering/lining **straight and sharp with depth of colour**; dividing lines between colours straight and sharp; spilled paint removed from other colours/formica/glass (razor blade if dry); window glass cleaned, paint marks removed; touch-ups done; **exterior hose-pipe water-tightness test** (result, tester, time) — required before "release to traffic" (check #13); interior seats fitted only after interior paint dry (check #11). SSE/Paint + SSE/WS/PCO sign.

### 3.11 Materials, tools and stores
`paint_materials` master from §1102 (round brushes 1/0–4/0; flat brushes 25/38/50/63/75/100 mm [Pl. 7101-0336, 7101-0350, 7101-0373, IS:384-2002]; lettering brushes flat & round 1–12; stencil brushes; cleaning brushes for LP sheets with soda ash; putty/pallet/falling/hacking knives; scrapers shave-hook/triangular/semi-circular/diagonal; silicon-carbide waterproof abrasive 120/220/320/400; oil of turpentine [Pl. 7719-0300, IS:533-1973]; synthetic knifing stopper [Pl. 7790-0157, IS:5083-1988]; red-oxide zinc-chromate primer [Pl. 7707-0409, IS:8662-2004]; paint remover; petroleum hydrocarbon solvent IS:1745; filler IS:110-83; undercoat/finishing IS:8662-93; synthetic enamel IS:133-93; wood primer; Black Japan Type B IS:341; PPE).
- Link to **Admin & Stores**: indent request from Paint Shop, issue note, stock-on-hand, re-order level; consumption per paint job (litres/kg per coach) and per stage; low-stock bell to Stores SSE.
- Tools register with condition/issued-to (simple).

### 3.12 Daily Work Report integration
- Add **Paint Shop sub-works** to `config/subWorks.js` (≈ 35 items, Appendix A.3), each tagged `MOH`, `POH` or `BOTH`, and `paint_stage_id`-aware. Technicians are booked exactly like other shops; submitting a paint line updates the stage's labour.
- Add **measurement fields on work lines** (this closes the Release 5 gap for all shops): optional typed fields per sub-work (e.g. `dft_um`, `coats`, `abrasive_grade`, `area_m2`, `measured_value + unit + limit_status`), defined in `subWorks.js`.

### 3.13 Passport, statistics, notifications, print
- Coach Passport: new **Paint History** section (each job: procedure, dates, colours, DFT summary, marking record, signatures, A-due window) and its work lines appear in **Work Log** as today.
- Shop statistics for Paint: coaches painted/month, mean days per procedure vs manual plan, rework count, DFT out-of-spec count, material per coach, technician-days.
- Notifications: ready-for-paint, cure-complete ("stage N can start"), DFT below spec, conflict-override, painting complete, water-test failed, low stock.
- Printable PDFs: Paint Job Card (stage list with sign boxes), Marking Sheet, Colour Card, Paint Entry/Outgoing sheets.

### 3.14 Paint Shop acceptance tests
Auto-creates job from s3011 items 6/9; engine recommends C at MOH, A on 48-month POH or extensive corrosion; override needs reason; stage 3 cannot start before stage 2 cure elapsed; DFT below minimum flagged; overlap guard blocks with open sanding/electrical line; hand-painted seat number fails §1106 check; return date auto-fills from schedule engine; outgoing blocked until water test passed; only Paint SSE can sign paint sheets; Paint SSE cannot see other shops; unauthorised heritage colour change blocked; deactivated Paint SSE locked out immediately.
</USER_REQUEST>
<ADDITIONAL_METADATA>
The current local time is: 2026-11-09T19:34:42+05:30.

The user's current state is as follows:
Active Document: c:\Users\DELL\Downloads\HeritageX\README-USER-PROVISIONING.md (LANGUAGE_UNSPECIFIED)
Cursor is on line: 1
Other open documents:
- c:\Users\DELL\Downloads\HeritageX\docs\OPEN-QUESTIONS.md (LANGUAGE_UNSPECIFIED)
- c:\Users\DELL\Downloads\HeritageX\frontend\src\lib\identity.js (LANGUAGE_UNSPECIFIED)
- c:\Users\DELL\Downloads\HeritageX\frontend\src\lib\printMemo.js (LANGUAGE_UNSPECIFIED)
- c:\Users\DELL\Downloads\HeritageX\frontend\src\components\account\SignatureCard.jsx (LANGUAGE_UNSPECIFIED)
- c:\Users\DELL\Downloads\HeritageX\backend\run-tests.js (LANGUAGE_UNSPECIFIED)
</ADDITIONAL_METADATA>