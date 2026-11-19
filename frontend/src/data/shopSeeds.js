// Starting data shared by the Carriage workflow view and the Coaches / Materials sidebar modules.
export const WORKFLOW_STEPS = [
  { id: 1, label: "Prepare for inspection", icon: "⊙", description: "Set up area and prepare documentation before the coach arrives." },
  { id: 2, label: "PCO inspection", icon: "🔍", description: "Pre-Clearance Order: Inspect coach for all defects, log observations in PCO report." },
  { id: 3, label: "Estimation of materials", icon: "📋", description: "Estimate material quantities required for the maintenance cycle." },
  { id: 4, label: "Shop allocation and work order", icon: "📝", description: "Allocate coach to responsible shop, raise a work order, assign supervisor." },
  { id: 5, label: "Dismantling and sub-component removal", icon: "🔧", description: "Dismantle the coach and separate components for shop-specific work." },
  { id: 6, label: "Shop work", icon: "⚙", description: "Each sub-shop completes their assigned repairs, replacements, and refurbishments." },
  { id: 7, label: "Assembly and fitting", icon: "🔩", description: "Reassemble the coach, fit all sub-components, perform checks at each stage." },
  { id: 8, label: "Final examination and testing", icon: "✅", description: "Final quality checks — brake test, lighting, seating, structural, rolling test." },
  { id: 9, label: "Painting and finishing", icon: "🎨", description: "Apply paint, markings, and finishing touches per DHR livery standards." },
  { id: 10, label: "Fitness certification and dispatch", icon: "🏁", description: "Inspector certifies fitness. DME issues dispatch clearance." },
];

export const INITIAL_COACHES = [
  { id: "C-01", coach: "DHR Coach 14", type: "Passenger", category: "POH", arrival: "2026-10-05", steps: WORKFLOW_STEPS.map((s) => ({ ...s, status: s.id <= 4 ? "Completed" : s.id === 5 ? "In progress" : "Pending", remarks: "" })) },
  { id: "C-02", coach: "DHR Coach 18", type: "Observation", category: "MOH", arrival: "2026-10-08", steps: WORKFLOW_STEPS.map((s) => ({ ...s, status: s.id <= 2 ? "Completed" : s.id === 3 ? "In progress" : "Pending", remarks: "" })) },
];

export const INITIAL_MATERIALS = [
  { id: "M-1", item: "Rubber buffer pad", qty: 8, unit: "pcs", coach: "DHR Coach 14", status: "Allocated" },
  { id: "M-2", item: "Brake bush kit", qty: 2, unit: "sets", coach: "DHR Coach 14", status: "Awaiting stores" },
  { id: "M-3", item: "Teak plank (seat)", qty: 12, unit: "pcs", coach: "DHR Coach 18", status: "Allocated" },
];

export const coachSeed = (slug) => (slug === "carriage-wagon" ? INITIAL_COACHES : []);
export const materialSeed = (slug) => (slug === "carriage-wagon" ? INITIAL_MATERIALS : []);
export const coachKey = (slug) => `shop-coaches:${slug}`;
export const materialKey = (slug) => `shop-materials:${slug}`;
