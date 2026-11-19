/**
 * Default work list per shop, taken from the DHR C&W Operating & Maintenance Manual:
 *   s2009 (MOH), s2010 (POH), Ch. 5 wheels/axles, Ch. 6 plain bearings, Ch. 9 air brakes, Ch. 11 painting, Annexure 4 air-brake tests.
 * applies = 'BOTH' | 'MOH' | 'POH'.  inferred = true: the manual does not name that shop's work - the SSE must confirm / edit it.
 */
const B = 'BOTH';
const SUB_WORKS = {
  'carriage-wagon': [
    ['Receive coach, check Repair Book and deficiency list', 's208, s3001', B], ['Pre-inspection: underframe clean and rot check', 's2009/s3011', B], ['Pre-inspection: exterior panels, roof and frame', 's3011', B],
    ['Water-ingress check with hosepipe', 's3011', B], ['Pre-inspection: interior, floor, seats, doors, windows', 's3011', B], ['Pre-inspection: electrical and toilet', 's3011', B],
    ['Single Car Air Brake Test - incoming (air-braked coaches)', 's4009', B], ['Write overhaul plan and material list', 's2009/s2010', B], ['Lift coach off bogies', 's2009', B],
    ['Separate body from underframe (wooden-frame coach, serious chassis work)', 's2009', B], ['Strip interior and remove seats', 's2009', B], ['Issue job orders to shops', 's2009', B],
    ['Reassemble body on underframe and bogies', 's2009', B], ['Trammel check of bogies (+/-3 mm) and level on track', 's2009', B], ['Brake rigging assembly, slack adjuster, hand/foot/screw brake test', 's3012', B],
    ['Single Car Air Brake Test - outgoing (manual release, guard\'s valve, BP vs master gauge, 100% brake power)', 's4009', B], ['Buffer height check', 's3012', B],
    ['Quality passes - 12 checks', 's2009', 'MOH'], ['Quality passes - 13 checks', 's2010', 'POH'], ['Exterior hosepipe water-tightness test', 's2009/s2010', B], ['Test run', 's2009', B],
    ['Outgoing check sheet, registers and Repair Book entry', 's3012', B], ['Weekly Clean before release', 'Annexure 1 s1006', B],
  ],
  'wheel-shop': [
    ['Dismantle bogie', 's2009 Shop 8A', B], ['Measure parts against tolerance tables', 's2009 Shop 8A', B], ['Clean and scrape bogie parts', 's2009 Shop 8A', B],
    ['Paint bogie parts: 2 coats red-oxide zinc chromate primer + 2 coats Black Japan Type B (no paint on bearing surfaces)', 's2009 Shop 8A', B],
    ['Coil / laminated spring check (free height, camber)', 'Ch. 4, Annexure 5', B], ['Plain axlebox overhaul: remove packing rolls, brass ring test, thickness, 30 deg contact, clearance 3-5 mm, repack', 'Ch. 6', B],
    ['Update PRO plate (last POH date / oiling date)', 'Ch. 6', B], ['Roller bearings: open only if defective or wheels re-profiled', 's2009, Ch. 7', 'MOH'],
    ['Roller bearings: dismount, protect, send for refurbishment', 's2010, Ch. 7', 'POH'], ['Request ultrasonic axle test (USFD)', 'Annexure 6', B],
    ['Wheel flange and diameter measurement (0.1 mm gauge)', 'Ch. 5 s509', B], ['Press wheel off / on (recording pressure gauge, 400-600 kg per mm)', 'Ch. 5 s513', B],
    ['Check wheel gauge 527 +2/-1 mm at three points', 'Ch. 5 s513', B], ['Stamp axle end (shop code, date, pressing pressure, axle no., cast no.)', 'Ch. 5 s513', B],
    ['Reassemble bogie with trammel gauge', 's2009 Shop 8A', B], ['Split pins and greasing', 's2009 Shop 8A', B], ['Air-brake components overhaul: brake cylinder, dirt collector, aux reservoir, check valve, isolating cocks', 'Ch. 9, s2010', 'POH'],
    ['Distributor valve overhaul (alternate POH)', 'Ch. 9, s2010', 'POH'], ['Faulty air-brake parts exchanged with NBQ', 's2009', 'MOH'],
  ],
  'machine-shop': [
    ['Turn wheel tread / profile (N11, IS:3073)', 'Ch. 5 s509', B, 1], ['Bore wheel disc (0.305-0.355 mm interference)', 'Ch. 5 s513', B, 1], ['Turn / grind axle journal and wheel seat', 'Ch. 5', B, 1],
    ['Machine journal cap, bushes and pins', 'Ch. 4-6', B, 1], ['Machine centre-pivot parts', 's2009', B, 1],
  ],
  blacksmith: [
    ['Laminated spring repair / setting', 'Ch. 4', B, 1], ['Brake rigging: pull rods, floating lever, brake-gear arm', 'Ch. 8', B, 1], ['Draw gear, draw bars, coupling pins', 'Ch. 3', B, 1],
    ['Safety chains and hooks', 'Ch. 3-4', B, 1], ['Hangers and brackets', 'Ch. 4', B, 1],
  ],
  welding: [
    ['Repair underframe cracks and corrosion (IRS Class B2 electrodes)', 's2009 Shop 8A', B], ['Renew corrosion-resistant steel sheet (IRS M.41-97)', 's2009 Shop 8A', B], ['Steel body-frame repair', 's2009 Shop 8B', B],
    ['Centre-pivot magnaflux / dye-penetrant test (replace if cracked or worn)', 's2009 Shop 8A', B], ['Confirm roller bearings removed before welding', 's2009', B],
  ],
  'boiler-welding': [
    ['Repair underframe cracks and corrosion (IRS Class B2 electrodes)', 's2009 Shop 8A', B], ['Steel panel / frame repair', 's2009 Shop 8B', B], ['Confirm roller bearings removed before welding', 's2009', B],
  ],
  carpenter: [
    ['Roof: battens and gutters', 's2009 Shop 8B', B], ['Roof: renew lifting sheets / rubberoid felt, mastic overlaps >= 50 mm', 's2010', 'POH'], ['Splice rotten framing, apply wood primer', 's2009 Shop 8B', B],
    ['Drill 6 mm drain holes in horizontal beams', 's2010', B], ['Plane framing flat before panelling', 's2010', B], ['External panels: repair dents and rust, capping strips >= 25 mm on mastic', 's2009', 'MOH'],
    ['External panels: replace corroded / badly dented panels (overlaps >= 20 mm)', 's2010', 'POH'], ['Floor: repair / plywood (19 mm, 25 mm over 0.5 m spans)', 's2010', 'POH'], ['Doors: fit, handles, latches, locks, rubber stops', 's2009 Shop 8B', B],
    ['Windows: fit, packing, mastic bead, capping', 's2009 Shop 8B', B], ['Internal panelling and aluminium capping', 's2010', B], ['Seat frames repair', 's2009', B], ['Seating-plan battens under plywood (before PVC flooring)', 's2010', 'POH'], ['Luggage racks', 's2009', B],
  ],
  'tin-copper': [
    ['Water tank: check, flush, refit', 's2009 Shop 8B', B], ['Pipes: seal projections, taps drip into pan', 's2010', B], ['Lavatory pan and outlet chute', 's2009', B], ['Clean and repaint commode chutes', 's2007', B],
    ['Water-system leak test', 's2009', B],
  ],
  electrical: [
    ['Test train lighting', 's2009', B], ['Wiring continuity test; re-wire in conduit where needed', 's2010', B], ['Proper connectors (no twisted joints)', 's2010', B], ['Plug-and-jumper connectors (non-heritage coaches)', 's2009', B],
    ['Light fittings and switches', 's2009', B], ['PA / music system wiring in boxing', 's2010', B],
  ],
  painting: [
    ['Procedure A Stage 1: Strip paint back to bare metal with chemical remover', '§1108', 'POH', 0, 1],
    ['Procedure A Stage 1: Petroleum-hydrocarbon solvent IS:1745 swab to remove wax & grease', '§1108', 'POH', 0, 1],
    ['Procedure A Stage 2: Red-oxide zinc chromate primer coat (min 30 µm DFT)', '§1108', 'POH', 0, 2],
    ['Procedure A Stage 2: Wood primer application to exposed wooden framing joints', '§1108', 'POH', 0, 2],
    ['Procedure A Stage 3: Synthetic knifing stopper & filler coat (min 50 µm DFT)', '§1108', 'POH', 0, 3],
    ['Procedure A Stage 4: Wet flattening filler with 120/220 silicon carbide paper', '§1108', 'POH', 0, 4],
    ['Procedure A Stage 5: Synthetic enamel undercoat coat (min 25 µm DFT)', '§1108', 'POH', 0, 5],
    ['Procedure A Stage 6: Wet flattening undercoat with 320 silicon carbide paper', '§1108', 'POH', 0, 6],
    ['Procedure A Stage 7: First finish coat synthetic enamel Royal Blue (min 25 µm DFT)', '§1108', 'POH', 0, 7],
    ['Procedure A Stage 8: Fine de-nibbing and flattening with 400 abrasive paper', '§1108', 'POH', 0, 8],
    ['Procedure A Stage 9: Second finish coat synthetic enamel gloss mirror finish', '§1108', 'POH', 0, 9],
    ['Procedure A Stage 9: White lining and DHR/NFR insignia lettering application', '§1107, CSC-970', 'POH', 0, 9],
    ['Procedure C Stage 1: Surface wash and spot rub-down bad patches', '§1109', B, 0, 1],
    ['Procedure C Stage 1: Spot primer touch-up with red-oxide zinc chromate (30 µm)', '§1109', B, 0, 1],
    ['Procedure C Stage 2: Spot knifing stopper/putty on dents and depressions', '§1109', B, 0, 2],
    ['Procedure C Stage 3: Wet rub-down 120/220 and full synthetic undercoat (25 µm)', '§1109', B, 0, 3],
    ['Procedure C Stage 4: Flatten 320 and first finish coat synthetic enamel (25 µm)', '§1109', B, 0, 4],
    ['Procedure C Stage 5: Flatten 400, second finish coat, lining and lettering', '§1109, CSC-970', B, 0, 5],
    ['Interior cleaning with soap solution/detergent and wet wipe', '§1103', B],
    ['Laminated plastic panels polishing with silicone paste', '§1103', B],
    ['Painted steel mouldings repaint with one coat synthetic enamel IS:133-93', '§1103', 'POH'],
    ['Interior wall panels synthetic enamel finish (seats removed)', '§1104', B],
    ['Interior ceiling white synthetic enamel finish IS:133-93', '§1104', B],
    ['Cracked/thick paint stripping and repainting with 2 finishing coats', '§1104', 'POH'],
    ['Aluminium window frame cleaning with oxalic acid (not painted)', '§1104', B],
    ['FRP window frames polyurethane coating RDSO M&C/PCN/100/96', '§1104', B],
    ['Wooden batten seats sanding, filler and repaint IS:133-93', '§1104', B],
    ['Seat numbering inspection (metal disks Window/Aisle compliant)', '§1106', B],
    ['Safety and informational pre-printed vinyl notices application', '§1106', B],
    ['Coach markings execution: coach number, class, tare weight (CSC-970)', '§1107', B],
    ['Return date marking TDH Workshop next MOH/POH due (auto-calculated)', '§1107', B],
    ['Bogie parts painting: 2 coats red-oxide primer + 2 coats Black Japan Type B IS:341', '§2009 Shop 8A', B],
    ['Underframe and sole bar painting: Black Japan Type B IS:341', '§2009 Shop 8A', B],
    ['Door handles golden yellow finish IS:5-1978 No. 356', '§1105', B],
    ['Footsteps and buffer beams black protective coating', '§1105', B],
    ['Roof silver grey / aluminium protective coating IS:2339', '§1105', B],
    ['Commode chutes cleaning and anti-corrosive repainting', '§2007/§2008', B],
    ['Exterior hosepipe water-tightness test check (§2009 check #13)', '§2009/§2010', B],
  ],
  trimming: [
    ['Repair / recover seat covers', 's2009', B], ['Clean seats (vacuum + upholstery cleaner, 1st class)', 's2009', B], ['Reclining mechanism, tables, bottle holders, newspaper pockets', 's2009', B],
    ['Wash cloth covers, carpets and curtains', 's2009', B], ['Refit seats (after carpentry and painting)', 's2010', B],
  ],
  motor: [], erecting: [['Lifting and lowering body on bogies', 'inferred', B, 1]], 'admin-stores': [['Issue material against shop request', 'inferred', B, 1]],
};

SUB_WORKS['paint-shop'] = SUB_WORKS.painting;

const MEASUREMENT_FIELDS = {
  dft_um: { type: 'number', unit: 'µm', label: 'Dry Film Thickness', min: 0, max: 500 },
  coats: { type: 'number', unit: 'coats', label: 'Coats Applied', min: 1, max: 10 },
  abrasive_grade: { type: 'string', label: 'Abrasive Paper Grade', options: ['120', '220', '320', '400', 'None'] },
  area_m2: { type: 'number', unit: 'm²', label: 'Surface Area Covered', min: 0 },
  measured_value: { type: 'number', label: 'Measured Reading' },
};

module.exports = { SUB_WORKS, MEASUREMENT_FIELDS };
