/**
 * Incoming check sheet (Annexure 3 s3011) - one template per overhaul type, so a POH coach can only be checked against the POH
 * list and a MOH coach against the MOH list (s2009 for MOH, s2010 for POH). Titles and item texts are the contract between the
 * server and the frontend: a saved sheet must match the template of the visit's type exactly.
 */
const BOTH_TOP = [
  { title: 'Accompanying documents', items: ['Accompanying Coach Repair / History Book', 'Accident Report Form (if applicable)', 'Other works to be undertaken'] },
  { title: 'Underframe', items: ['Clean then check for rot'] },
  { title: 'Bogies', items: ['Wheel diameter', 'Wheel flange profile', 'Safety chains & hooks', 'Ultrasonic axle test requested (Annexure 6)'] },
];
const BEARINGS = {
  MOH: { title: 'Axleboxes & bearings', items: ['Plain axlebox: packing rolls, brasses (ring test, thickness)', 'Roller bearings: not dismantled unless a defect is known or wheels are to be re-profiled (s2009)'] },
  POH: { title: 'Axleboxes & bearings', items: ['Plain axlebox: packing rolls, brasses (ring test, thickness)', 'Roller bearings: dismount, protect from dirt, send for refurbishment (s2010, Ch. 7)'] },
};
const AIR_BRAKE = {
  MOH: { title: 'Air brakes (if applicable)', items: ['Single Car Air Brake Test — all components working', 'Faulty air-brake components to be exchanged (NBQ)'] },
  POH: { title: 'Air brakes (if applicable)', items: ['Single Car Air Brake Test — all components working', 'POH overhaul due: brake cylinder, dirt collector, auxiliary reservoir, check valve with choke, isolating cocks', 'Distributor valve overhaul (every alternate POH)'] },
};
const EXTERIOR = {
  MOH: { title: 'Exterior bodywork', items: ['All panels (including roof) secure, undamaged, without corrosion', 'Rot in the body frame', 'Water-ingress check with hosepipe', 'Dents / rust patches to be repaired (filling, patching)'] },
  POH: { title: 'Exterior bodywork', items: ['All panels (including roof) secure, undamaged, without corrosion', 'Rot in the body frame', 'Water-ingress check with hosepipe', 'Roof: lifting steel sheets / rubberoid felt / battens', 'Corroded or badly dented panels to be REPLACED'] },
};
const PAINT = {
  MOH: { title: 'Painting & lettering', items: ['Exterior painting / lettering needed (Procedure C)', 'Interior painting needed, or cleaning only'] },
  POH: { title: 'Painting & lettering', items: ['Exterior painting: Procedure C (light POH) or Procedure A (heavy POH, wooden-bodied coach, 48-54 months)', 'Interior painting needed, or cleaning only'] },
};
const INTERIOR = {
  MOH: { title: 'Interior bodywork (incl. toilet)', items: ['Panels (including ceiling) secure', 'Linoleum floor covering integrity', 'Floor rot under linoleum', 'Seat frames and covers undamaged and secured', 'Luggage racks secured'] },
  POH: { title: 'Interior bodywork (incl. toilet)', items: ['Panels (including ceiling) secure', 'Linoleum floor covering integrity', 'Floor rot under linoleum', 'Floor plywood thickness (19 mm; 25 mm over 0.5 m spans) and PVC flooring', 'Seat frames and covers undamaged and secured', 'Luggage racks secured'] },
};
const BOTTOM = [
  { title: 'Doors & windows (incl. toilet)', items: ['Doors — corrosion, fit, handles, latches, locks', 'Windows — cracks, operation, latches, felts and rubbers'] },
  { title: 'Electrical', items: ['Test all components'] },
  { title: 'Toilet system', items: ['Components function and do not leak', 'Taps drip into basin / pan', 'Condition of commode chute'] },
];

function incomingTemplate(type) {
  if (!['MOH', 'POH'].includes(type)) throw new Error(`Unknown overhaul type ${type}`);
  return [...BOTH_TOP, BEARINGS[type], AIR_BRAKE[type], EXTERIOR[type], PAINT[type], INTERIOR[type], ...BOTTOM];
}

/** Does a submitted sheet carry exactly the template of its type (same sections, same items, same order)? */
function matchesTemplate(sections, type) {
  const t = incomingTemplate(type);
  if (!Array.isArray(sections) || sections.length !== t.length) return false;
  return t.every((sec, i) => sections[i].title === sec.title && Array.isArray(sections[i].items)
    && sections[i].items.length === sec.items.length && sec.items.every((text, j) => sections[i].items[j].text === text));
}

const PNT_ENTRY_ITEMS = [
  'Body repairs complete and approved by Erecting / Carpentry',
  'Flooring complete and cured',
  'Coach swept clean of shavings, sawdust, and foreign debris',
  'No dust-producing work (sanding/grinding/woodwork) active in the immediate paint shop area (§2009/§2010 check #10)',
  'Surfaces flat; filler re-checked for flatness and excess mastic removed',
  'Panel joints capped and bedded in mastic (overlaps >= 25 mm)',
  'Seats removed if interior walls are to be painted, otherwise seats completely protected and covered',
  'Aluminium window frames, polished brass/chrome handrails masked (not painted)',
  'PPE confirmed available and worn (goggles, helmet, gum boots, respirators — §1102(e))',
];

const PNT_OUT_ITEMS = [
  'Surface clean and smooth before painting to a gloss mirror finish (§2009/§2010)',
  'Painting, lettering and lining straight and sharp with depth of colour',
  'Dividing lines between colours straight, even, and sharp',
  'Spilled paint removed completely from other colours, formica, and glass (razor blade used if dry)',
  'Window glass cleaned thoroughly and all paint splashes removed',
  'Touch-ups and defect rectifications done to uniform gloss',
  'Exterior hose-pipe water-tightness test passed before release to traffic (check #13)',
  'Interior seats fitted only after interior paint and varnish are completely dry (check #11)',
];

module.exports = { incomingTemplate, matchesTemplate, PNT_ENTRY_ITEMS, PNT_OUT_ITEMS };
