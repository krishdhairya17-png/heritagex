/**
 * DHR Carriage & Wagon Operating and Maintenance Manual — preventive maintenance schedules.
 * Source: Chapter 2 (§205), Annexure 2 (§2005–2010) and Annexure 3 (check sheets, overdue limits).
 * Each section lists the shops that normally carry out that part of the work, so a shop can show only its own items.
 */
const CW = "carriage-wagon", MS = "machine-shop", WH = "wheel-shop", WE = "welding", BW = "boiler-welding", CA = "carpenter", EL = "electrical", TC = "tin-copper", BS = "blacksmith", ER = "erecting";

const drawGear = ["Check for flaws in the draw gear — spring, pin, all bolted connections and split pins; integrity of safety chains and hooks", "Ensure differences of buffer height are within the permissible limit"];
const reports = (since) => [`Report made by SSE/C&W and Guard ${since} — reports understandable and specific; take action as necessary`];

const runA = [
  "Tyres — check all wheel sets for flats, cracks and looseness",
  "Tyres — use gauges to determine safe tyre and flange thickness; profile maintained (Annexure 5 dimensions)",
  "Axleboxes — check they have not overheated during previous use",
  "Axleboxes — check key plate and guide bolt",
  "Axleboxes (plain brass bearings) — check oiler pad condition and apply oil as necessary",
  "Axleboxes — DO NOT OPEN ROLLER BEARINGS",
  "Springs — no displaced or broken leaves or coils",
  "Springs — degree of compression on camber of laminated springs",
  "Springs — washers and cotters",
  "Oil centre pivot of bogies and grease sliding surfaces",
  "Bogies — sitting level on the track",
];
const runB = [...runA.slice(0, 4), "Axleboxes — check clearances with wheels and horn guides", ...runA.slice(4)];
const runC = runB.map((t) => (t.startsWith("Axleboxes (plain") ? "Axleboxes (plain brass bearings) — check oiler pad, change back roll pad and apply oil as necessary" : t.startsWith("Bogies —") ? "Bogies — check squareness and level on the track using trammel gauges (allowance ±3 mm)" : t));

const brakeGear = [
  "Check all pivot points for missing or loose bolts, nuts and integrity of split pins",
  "Oil all pivot points and grease sliding surfaces",
  "Check presence and tightness of safety loops",
  "Test working of slack adjuster; repair or replace if defective",
  "Check brake block wear; replace if unlikely to last a further 3 days in service (change in bogie sets only)",
  "Test hand / foot brake; adjust if excessive travel, leaving enough slack to prevent binding on curves",
];
const airAB = [
  "Check and clean all air brake equipment including mounting brackets and hoses",
  "Drain the dirt collectors, clean with kerosene and refit",
  "Check air brake operation and piston travel on cylinder; adjust if excessive",
  "Check condition of air brake hoses",
  "Listen for air leaks; use soap-bubble test if suspected",
  "Perform Air Brake Rake Testing (Annexure 4: 4005–4008)",
  "Carry out manual brake release test on every coach",
  "Ensure 100% brake power",
];
const airC = [
  ...airAB.slice(0, 3), "Check brake cylinder for loose rocker arm plate — replace cylinder if defective", airAB[3], airAB[4],
  "Test brake-pipe pressure gauge against master gauge; replace if defective",
  "Test guard's compartment valve (Annexure 4: 4013 Test 7)",
  "Carry out manual brake release test to ensure release lever functions",
  "Perform Single Car Air Brake Testing (Annexure 4: 4009–4013)",
  "Ensure 100% brake power",
];
const bodyA = [
  "Operation of windows, doors, handles, locks and bolts (including toilets); no broken window glass",
  "Security of and damage to seats and luggage racks",
  "Replace any missing passenger amenity fittings",
  "Integrity of floor covering — especially vestibule and toilet areas",
  "Toilet water and waste system functioning",
  "Train lighting — bulbs present and coach-to-coach wiring intact",
];
const bodyB = [bodyA[0], bodyA[1], bodyA[2], "Integrity of floor covering (cracks or worn portions) — especially vestibule and toilets", bodyA[4], "Flush water tanks and repaint commode chutes", bodyA[5]];
const bodyC = [bodyB[0], bodyB[1], bodyB[2], "Wash curtains (if fitted)", ...bodyB.slice(3)];


export const SCHEDULES = [
  {
    id: "daily", short: "Daily", label: "Daily Examination & Running Repairs", clause: "2005", frequency: "Before use or at least every 24 hours", intervalDays: 1, tolerance: "overdue limit 1 day", overdueDays: 1, location: "Primary / Secondary Maintenance Base",
    manpower: "2 multiskilled C&W technicians × 5 min per coach", note: "Zero defects on completion. Certificate of Fitness issued by SSE/C&W to Guard / ASM. Rake must be on the platform with locomotive attached 20 minutes before departure. A coach involved in a mechanical incident the previous day needs Schedule A, not Daily.",
    sections: [
      { title: "Previous-day reports", shops: [CW], items: reports("on the previous day of use") },
      { title: "Draw gear", shops: [CW], items: drawGear },
      { title: "Running gear", shops: [CW, MS, WH], items: ["Tyres — strike with a hammer; should give a ringing sound", "Axleboxes — not overheated during previous use", "Axleboxes — key plate and guide bolt", "Springs — no displaced or broken leaves or coils", "Springs — degree of compression on camber of laminated springs", "Springs — washers and cotters"] },
      { title: "Brake gear", shops: [CW, MS], items: ["Check for missing or loose bolts, nuts or cotters", "Brake blocks — enough wear remaining for a day in service (change in bogie sets only)"] },
      { title: "Air brakes", shops: [CW], items: ["Check all air brake equipment including brackets and anti-pilferage devices for damage"] },
      { title: "Bodywork", shops: [CW, CA], items: ["Windows, doors, handles, locks (including toilets) operate correctly", "No broken window glass", "Seats and luggage racks secure", "Missing passenger amenity fittings replaced"] },
      { title: "DCP fire extinguisher", shops: [CW], items: ["Presence checked in brake compartment (LR, SLR, SR, FR)"] },
      { title: "Tests", shops: [CW, EL], items: ["Hand or foot brake test", "Air brake rake test — 100% brake power (if fitted)", "Train lighting test", "Daily clean schedule carried out"] },
    ],
  },
  {
    id: "A", short: "Schedule A", label: "Schedule 'A' Examination", clause: "2006", frequency: "Every 2 weeks (±1 day)", intervalDays: 14, tolerance: "±1 day", overdueDays: 1, location: "Primary Maintenance Base running shed",
    manpower: "3 multiskilled C&W technicians × 30 min per coach", note: "Zero defects on completion. Certificate of Fitness signed by technicians and SSE/C&W. Weekly Cleaning Schedule is done separately.",
    sections: [
      { title: "Reports", shops: [CW], items: reports("on each day since previous Schedule A") },
      { title: "Draw gear", shops: [CW], items: drawGear },
      { title: "Running gear", shops: [CW, MS, WH], items: runA },
      { title: "Brake gear", shops: [CW, MS], items: brakeGear },
      { title: "Air brake equipment (if fitted)", shops: [CW], items: airAB },
      { title: "Bodywork", shops: [CW, CA, TC, EL], items: bodyA },
      { title: "DCP fire extinguisher", shops: [CW], items: ["Presence checked (Annexure 8)"] },
      { title: "Cleaning", shops: [CW], items: ["Weekly Cleaning Schedule carried out separately"] },
    ],
  },
  {
    id: "B", short: "Schedule B", label: "Schedule 'B' Examination", clause: "2007", frequency: "Every 3 months (±7 days)", intervalDays: 91, tolerance: "±7 days", overdueDays: 7, location: "Primary Maintenance Base running shed",
    manpower: "3 multiskilled C&W technicians × 4 hours per coach", note: "Zero defects on completion. Certificate of Fitness signed by technicians and SSE/C&W.",
    sections: [
      { title: "Reports", shops: [CW], items: reports("on each day since previous Schedule A") },
      { title: "Draw gear", shops: [CW], items: drawGear },
      { title: "Running gear", shops: [CW, MS, WH], items: runB },
      { title: "Brake gear", shops: [CW, MS], items: brakeGear },
      { title: "Air brake equipment (if fitted)", shops: [CW], items: airAB },
      { title: "Bodywork", shops: [CW, CA, TC, EL], items: bodyB },
      { title: "DCP fire extinguisher", shops: [CW], items: ["Presence checked", "Expiry date checked (Annexure 8)"] },
      { title: "Cleaning", shops: [CW], items: ["Weekly Cleaning Schedule carried out separately"] },
    ],
  },
  {
    id: "C", short: "Schedule C", label: "Schedule 'C' Examination — vital safety examination", clause: "2008", frequency: "Every 6 months (±7 days)", intervalDays: 182, tolerance: "±7 days", overdueDays: 7, location: "Primary Maintenance Base running shed",
    manpower: "6 multiskilled C&W technicians × 4 hours per coach", note: "A vital safety examination of each and every component. Coach is lifted and bogies run out. Zero defects on completion; Certificate of Fitness signed by technicians and SSE/C&W.",
    sections: [
      { title: "Reports", shops: [CW], items: reports("on each day since previous Schedule A") },
      { title: "Underframe", shops: [CW, WE, BW], items: ["Coach lifted and bogies run out for inspection", "Clean (compressed air + wire brush) and check under-frame, bogie pivot (frame side), sole bars and underside of trough flooring for corrosion/cracks; repaint with red-oxide zinc-chromate primer and bituminous solution — no paint on bearing surfaces", ...drawGear] },
      { title: "Running gear", shops: [CW, MS, WH], items: runC },
      { title: "Brake gear", shops: [CW, MS], items: brakeGear },
      { title: "Air brake equipment (if fitted)", shops: [CW], items: airC },
      { title: "Bodywork", shops: [CW, CA, TC, EL], items: bodyC },
      { title: "DCP fire extinguisher", shops: [CW], items: ["Presence checked", "Expiry date checked (Annexure 8)"] },
      { title: "Cleaning", shops: [CW], items: ["Weekly Cleaning Schedule carried out separately"] },
    ],
  },
  {
    id: "MOH", short: "MOH / Special", label: "MOH or Special Overhaul", clause: "2009", frequency: "Every 12 months (±14 days)", intervalDays: 365, tolerance: "±14 days", overdueDays: 14, location: "Tindharia Workshops", workingDays: 12,
    manpower: "Time allowance 12 working days", note: "Date can be extended once by 3 months with the ADME's written permission and an extra Schedule C. Where significant rebuilding is needed without affecting safety, note it and wait for the next POH.",
    sections: [
      { title: "Verification of deficiencies & pre-inspection", shops: [CW, CA, EL, TC], items: ["List of known deficiencies accompanies the vehicle from its maintenance base", "Exterior — all panels incl. roof checked for rot, looseness, water ingress", "Underframe — loose dirt and rust removed; check for rot, especially around toilet discharge", "Air brakes — Single Car Air Brake Test performed (if fitted)", "Interior — seats, panelling and ceiling inspected; only damaged items marked", "Doors and windows — corrosion, fit, latches, locks, cracks, rubbers/felts", "Electrical — all fittings tested and marked for exchange if needed", "Toilet, water tank and plumbing — leaks, floor water-tightness, waste chute"] },
      { title: "Lifting and stripping", shops: [CW, ER], items: ["Vehicle lifted off bogies and supported safely (body separated from under-frame if welding/riveting on chassis is needed)", "Sub-standard parts stripped carefully without damaging sound components", "Good chairs removed carefully, stored clean and dry under plastic sheeting"] },
      { title: "Underframe components (Shop 8A) — bogies", shops: [CW, MS, WH, BS], items: ["Bogies dissembled; each part checked against drawings and tolerance tables", "Roller bearing axleboxes not opened unless defects are known; roller bearings removed before any welding", "Worn parts sent for refurbishment or scrapping", "Parts cleaned and painted — 2 coats red-oxide zinc-chromate primer + 2 coats Black Japan Type B (IS:341), no paint on bearing surfaces", "Reassembly checked with trammel gauges (±3 mm) — verified by SSE", "All split pins inserted; moving parts greased"] },
      { title: "Underframe components (Shop 8A) — air brake & underframe", shops: [CW, WE, BW], items: ["Faulty air brake components (from pre-inspection test) removed and sent to NBQ on exchange basis", "Complete air brake system tested per Single Car Air Brake Testing after reassembly", "Underframe scraped and inspected for cracks, corrosion, loose rivets/bolts, bogie pivot wear", "Welding repairs use IRS Class B2 electrodes; corrosion-resistant steel sheet to IRS M.41-97", "Centre pivot (both parts) examined by dye-penetrant test for wear, cracks, distortion; mounting bolts and split pins checked", "Underframe painted — 2 coats primer + 2 coats Black Japan Type B"] },
      { title: "Bodywork (Shop 8B)", shops: [CA, CW], items: ["Roof watertight and gutters functioning", "Side and end framing — rotten wood replaced; steel frames treated for corrosion and painted", "External panelling — corroded/dented panels attended; sharp edges filed; capping strips ≥25 mm bedded on flexible mastic", "Floor and floor covering sound; plywood not rotten", "Internal panelling checked and cleaned", "Doors fit easily; handles and locks operate smoothly", "Windows — no broken glass, catches work, sliding glass moves freely, rubbers/felts renewed"] },
      { title: "Toilets, plumbing & electrical", shops: [TC, EL], items: ["Water system works and does not leak (Chapter 12)", "Lavatory pan outlet chute directs waste away from bogie/underframe", "Train lighting functions (Chapter 13); wiring neat in conduit — no bare wires or flex"] },
      { title: "Seats and painting", shops: [CA, CW], items: ["All internal carpentry and painting completed before seats are refitted; seats firmly fixed", "Seat frames rigid, no cracks; coverings repaired or recovered; seats cleaned", "Painting per Chapter 11 — Procedure C on exterior; filler areas flat; colour dividing lines sharp"] },
      { title: "Quality checks & passes (SSE/WS, SSE/WS/C&W, SSE/WS/PCO)", shops: [CW], items: ["Under-frame and bogie components overhauled and reassembled to specification", "Hand / foot and air brakes tested to specification", "No panelling fitted over decayed or uneven framing", "Panel joints neat, capped and bedded in mastic; capping strips horizontal/vertical", "Dents and holes filled and sanded flush", "Floor smooth and even", "Doors and windows operate smoothly and fill their apertures", "Interior fittings, electrical and seats function and are firmly fixed", "Toilet fittings and plumbing work; floor completely sealed", "Painting started only when surfaces were flat, clean and dust-free", "Cloth seat covers, carpets and curtains washed and cleaned", "Hosepipe water-tightness test completed before test run and release to traffic"] },
    ],
  },
  {
    id: "POH", short: "POH", label: "POH Examination — Periodic Overhaul", clause: "2010", frequency: "Every 18–24 months (±28 days)", intervalDays: 640, tolerance: "±28 days", overdueDays: 28, location: "Tindharia Workshops", workingDays: 18,
    manpower: "Time allowance 18 working days", note: "Restores the coach to as-new condition. Date can be extended by 3 months twice (extra Schedule C each time, ADME's written permission). Wooden-bodied coaches need a more intensive POH every 4 years including body-frame repair and a fuller painting schedule.",
    sections: [
      { title: "Pre-inspection & planning", shops: [CW, CA, EL, TC], items: ["POH plan written for the coach — timescales, materials ordered, labour allocated, tasks not overlapping; deviations agreed and recorded", "List of known deficiencies accompanies the vehicle", "Exterior panels incl. roof inspected for rot, looseness, water ingress — suspect panels and defective windows marked", "Underframe cleaned and checked, especially around toilet discharge", "Single Car Air Brake Test performed (if fitted)", "Interior seats and panelling inspected and marked", "Doors and windows checked for corrosion, fit, operation, rubbers/felts", "Electrical fittings tested; toilet, water tank and plumbing checked for leaks"] },
      { title: "Lifting and stripping", shops: [CW, ER], items: ["Vehicle lifted off bogies and supported safely", "Sub-standard parts stripped without damaging sound components", "Good chairs stored clean and covered"] },
      { title: "Underframe components (Shop 8A)", shops: [CW, MS, WH, WE, BS], items: ["Bogies dissembled and every part checked against drawings and tolerance tables", "Roller bearings removed before any welding", "Primer and Black Japan Type B painting without paint on bearing surfaces", "Reassembled bogies verified with trammel gauges (±3 mm) by SSE", "Air brake components exchanged/refurbished and system tested", "Underframe, centre pivot (dye-penetrant) and welding repairs per IRS specifications"] },
      { title: "Bodywork (Shop 8B)", shops: [CA, CW], items: ["Roof — steel sheet / rubberoid felt renewed as needed; felt patches overlap ≥50 mm; mastic beads and ≥50 mm sheet overlaps; mouldings bedded on mastic", "Body framing — rotten wood replaced; verticals checked; 6 mm condensation drain holes in horizontal beams; framing flat before panelling", "External and internal panelling, floor, doors and windows overhauled", "Seats refitted after all carpentry and painting; reclining mechanisms, tables and pockets checked"] },
      { title: "Toilets, plumbing & electrical", shops: [TC, EL], items: ["Water system functions without leaks", "Outlet chute fitted to lavatory pan", "Train lighting works; wiring in conduit; standard plug and jumper connectors fitted (non-heritage coaches)"] },
      { title: "Painting", shops: [CW, CA], items: ["Chapter 11 followed; Procedure C on exterior", "Filler areas flat; excess mastic removed", "Colour dividing lines straight and sharp; interior repainted only where cleaning is insufficient"] },
      { title: "Quality checks & passes", shops: [CW], items: ["Underframe and bogies to specification", "Hand / foot and air brakes tested", "Panelling, joints, floor, doors, windows, interior fittings and toilet fittings pass inspection", "Hosepipe water-tightness test completed before test run", "Fitness certificate issued and Carriage Repair Book updated"] },
    ],
  },
];

export const SCHEDULE_BY_ID = Object.fromEntries(SCHEDULES.map((s) => [s.id, s]));

/** Rules from Annexure 3 §3001 — maximum overdue before a coach may not be used in service. */
export const OVERDUE_RULES = [
  ["Daily / Schedule A", "1 day"], ["Schedule B / C", "7 days"], ["MOH / Special Overhaul*", "14 days"], ["POH*", "28 days"],
];
