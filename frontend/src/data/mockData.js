// HeritageX mock dataset — Darjeeling Himalayan Railway (DHR)
// 12 Steam locomotives (B-class) + 9 Diesel locomotives (NDM6 / YDM4)

const STEAM_IMG = "https://images.pexels.com/photos/30093085/pexels-photo-30093085.jpeg";
const STEAM_IMG_2 = "https://images.pexels.com/photos/36981843/pexels-photo-36981843.jpeg";
const STEAM_IMG_3 = "https://images.unsplash.com/photo-1671020899331-1762bee0dfd1";
const STEAM_IMG_4 = "https://images.unsplash.com/photo-1527756213610-33bbfc59ee5c?q=80&w=1600&auto=format&fit=crop";
const DIESEL_IMG = "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/NDM6_602_at_Kurseong.jpg/1280px-NDM6_602_at_Kurseong.jpg";
const DIESEL_IMG_2 = "https://images.unsplash.com/photo-1600320254374-ce2d293c324e?q=80&w=1600&auto=format&fit=crop";

const statusFromHealth = (h) => {
  if (h >= 85) return "Operational";
  if (h >= 70) return "Monitoring";
  if (h >= 50) return "Attention";
  return "Grounded";
};

export const STEAM_LOCOS = [
  { number: "778", name: "Mountaineer", builder: "Sharp, Stewart & Co.", year: 1889, health: 92, aiRec: "Routine inspection due in 5 days", lastInspection: "2026-02-08", shed: "Tindharia", image: STEAM_IMG },
  { number: "779", name: "Himalayan Bird", builder: "Sharp, Stewart & Co.", year: 1892, health: 87, aiRec: "Boiler pressure trending nominal", lastInspection: "2026-02-09", shed: "Tindharia", image: STEAM_IMG_2 },
  { number: "782", name: "Mountaineer II", builder: "North British Loco.", year: 1899, health: 76, aiRec: "Firebox tube leakage predicted (12 days)", lastInspection: "2026-02-06", shed: "Tindharia", image: STEAM_IMG_3 },
  { number: "787", name: "Tusker", builder: "North British Loco.", year: 1904, health: 68, aiRec: "Cylinder gasket replacement recommended", lastInspection: "2026-02-05", shed: "Kurseong", image: STEAM_IMG_4 },
  { number: "788", name: "Tindharia Queen", builder: "North British Loco.", year: 1913, health: 81, aiRec: "Water gauge glass wear detected", lastInspection: "2026-02-07", shed: "Tindharia", image: STEAM_IMG },
  { number: "791", name: "Sherpa", builder: "North British Loco.", year: 1914, health: 55, aiRec: "Bearing overhaul overdue by 8 days", lastInspection: "2026-01-31", shed: "Kurseong", image: STEAM_IMG_2 },
  { number: "795", name: "Kanchanjunga", builder: "North British Loco.", year: 1925, health: 89, aiRec: "All parameters within limits", lastInspection: "2026-02-10", shed: "Tindharia", image: STEAM_IMG_3 },
  { number: "797", name: "Iron Sherpa", builder: "North British Loco.", year: 1927, health: 42, aiRec: "GROUNDED — Boiler tube replacement", lastInspection: "2026-01-20", shed: "Workshop", image: STEAM_IMG_4 },
  { number: "798", name: "Darjeeling Belle", builder: "North British Loco.", year: 1927, health: 78, aiRec: "Lubrication cycle overdue", lastInspection: "2026-02-04", shed: "Kurseong", image: STEAM_IMG },
  { number: "802", name: "Queen of the Hills", builder: "North British Loco.", year: 1927, health: 85, aiRec: "Nominal operating condition", lastInspection: "2026-02-09", shed: "Tindharia", image: STEAM_IMG_2 },
  { number: "804", name: "Chota Ranee", builder: "Baldwin Loco. Works", year: 1948, health: 71, aiRec: "Brake block wear at 62%", lastInspection: "2026-02-03", shed: "Kurseong", image: STEAM_IMG_3 },
  { number: "805", name: "Himalayan Star", builder: "Baldwin Loco. Works", year: 1948, health: 63, aiRec: "Valve gear alignment drift detected", lastInspection: "2026-02-01", shed: "Kurseong", image: STEAM_IMG_4 },
].map((l, i) => ({
  id: `steam-${l.number}`,
  type: "Steam",
  status: statusFromHealth(l.health),
  wheelArrangement: "0-4-0T",
  fuel: "Coal",
  ...l,
  runningKm: 145000 + i * 2300,
}));

export const DIESEL_LOCOS = [
  { number: "601", name: "NDM6 Alpha", builder: "San Engineering (Bengaluru)", year: 2000, health: 91, aiRec: "All systems nominal", lastInspection: "2026-02-10", shed: "Siliguri Jn." },
  { number: "602", name: "NDM6 Bravo", builder: "San Engineering (Bengaluru)", year: 2001, health: 88, aiRec: "Coolant top-up scheduled", lastInspection: "2026-02-09", shed: "Siliguri Jn." },
  { number: "603", name: "NDM6 Charlie", builder: "San Engineering (Bengaluru)", year: 2001, health: 82, aiRec: "Turbocharger vibration slightly elevated", lastInspection: "2026-02-08", shed: "Siliguri Jn." },
  { number: "604", name: "NDM6 Delta", builder: "San Engineering (Bengaluru)", year: 2002, health: 74, aiRec: "Injector inspection recommended", lastInspection: "2026-02-05", shed: "Kurseong" },
  { number: "605", name: "NDM6 Echo", builder: "San Engineering (Bengaluru)", year: 2003, health: 66, aiRec: "Traction motor #2 current imbalance", lastInspection: "2026-02-02", shed: "Kurseong" },
  { number: "606", name: "NDM6 Foxtrot", builder: "San Engineering (Bengaluru)", year: 2003, health: 79, aiRec: "Fuel filter replacement in 200 km", lastInspection: "2026-02-06", shed: "Siliguri Jn." },
  { number: "607", name: "NDM6 Golf", builder: "San Engineering (Bengaluru)", year: 2004, health: 58, aiRec: "Compressor pressure drop trend", lastInspection: "2026-01-30", shed: "Kurseong" },
  { number: "608", name: "NDM6 Hotel", builder: "San Engineering (Bengaluru)", year: 2004, health: 84, aiRec: "Nominal operating condition", lastInspection: "2026-02-09", shed: "Siliguri Jn." },
  { number: "609", name: "NDM6 India", builder: "San Engineering (Bengaluru)", year: 2005, health: 47, aiRec: "GROUNDED — Traction alternator fault", lastInspection: "2026-01-18", shed: "Workshop" },
].map((l, i) => ({
  id: `diesel-${l.number}`,
  type: "Diesel",
  status: statusFromHealth(l.health),
  wheelArrangement: "Bo-Bo",
  fuel: "HSD",
  image: i % 2 === 0 ? DIESEL_IMG : DIESEL_IMG_2,
  ...l,
  runningKm: 320000 + i * 8500,
}));

export const ALL_LOCOS = [...STEAM_LOCOS, ...DIESEL_LOCOS];
export const getLoco = (id) => ALL_LOCOS.find((l) => l.id === id);

export const FLEET_HEALTH_TREND = [
  { month: "Sep", steam: 78, diesel: 82 },
  { month: "Oct", steam: 76, diesel: 84 },
  { month: "Nov", steam: 74, diesel: 81 },
  { month: "Dec", steam: 77, diesel: 83 },
  { month: "Jan", steam: 75, diesel: 80 },
  { month: "Feb", steam: 78, diesel: 84 },
];

export const HEALTH_DISTRIBUTION = [
  { name: "Operational", value: 12, color: "#28A745" },
  { name: "Monitoring", value: 5, color: "#F4A100" },
  { name: "Attention", value: 2, color: "#C89B3C" },
  { name: "Grounded", value: 2, color: "#DC3545" },
];

export const RECENT_INSPECTIONS = [
  { locoNo: "778", inspector: "R. Chettri", date: "2026-02-10", result: "PASS", type: "Daily" },
  { locoNo: "608", inspector: "A. Rai", date: "2026-02-10", result: "PASS", type: "Daily" },
  { locoNo: "795", inspector: "P. Lama", date: "2026-02-10", result: "PASS", type: "Daily" },
  { locoNo: "605", inspector: "S. Tamang", date: "2026-02-09", result: "OBSERVE", type: "Daily" },
  { locoNo: "782", inspector: "R. Chettri", date: "2026-02-09", result: "OBSERVE", type: "Daily" },
  { locoNo: "797", inspector: "M. Gurung", date: "2026-02-08", result: "FAIL", type: "Weekly" },
];

export const AI_ALERTS = [
  { severity: "critical", loco: "797", title: "Boiler tube integrity failing", detail: "Predictive model estimates rupture risk within 3 weeks.", time: "2h ago" },
  { severity: "critical", loco: "609", title: "Traction alternator fault", detail: "Winding insulation resistance below threshold.", time: "5h ago" },
  { severity: "warning", loco: "791", title: "Bearing wear accelerated", detail: "Vibration signature drifted 18% in 30 days.", time: "8h ago" },
  { severity: "warning", loco: "787", title: "Cylinder gasket end-of-life", detail: "Steam leak audio signature detected on 3 runs.", time: "1d ago" },
  { severity: "info", loco: "788", title: "Water gauge glass wear", detail: "Cross-check on next daily inspection.", time: "1d ago" },
];

export const WEATHER = {
  location: "Darjeeling, WB",
  temp: 11,
  condition: "Mist",
  humidity: 88,
  wind: 12,
  visibility: "1.2 km",
  advisory: "Reduced visibility on Batasia loop — proceed with caution",
};

export const MAINTENANCE_CALENDAR = [
  { date: "2026-02-11", loco: "788", task: "Water gauge inspection" },
  { date: "2026-02-12", loco: "605", task: "Traction motor test" },
  { date: "2026-02-13", loco: "782", task: "Firebox tube pressure test" },
  { date: "2026-02-14", loco: "797", task: "Boiler tube replacement (Day 3)" },
  { date: "2026-02-15", loco: "787", task: "Cylinder gasket swap" },
];

export const TIMELINE_EVENTS = [
  { date: "1889-05-12", type: "Registration", title: "Delivered to DHR", detail: "Sharp, Stewart & Co., Glasgow — Works No. 3517" },
  { date: "1912-08-04", type: "Major Overhaul", title: "First heavy overhaul", detail: "Tindharia workshop — boiler stayed rebuilt" },
  { date: "1948-11-22", type: "Boiler Repairs", title: "Boiler re-tubed", detail: "144 tubes replaced, hydraulic test @ 220 psi" },
  { date: "1972-03-18", type: "Tube Replacement", title: "Superheater flue re-tubed", detail: "24 flues + 96 small tubes" },
  { date: "1999-07-09", type: "Bearing Replacement", title: "Axle box overhaul", detail: "White-metal re-cast on all four axle boxes" },
  { date: "2014-02-14", type: "Major Overhaul", title: "125-year restoration", detail: "Full frame lift, complete strip and rebuild" },
  { date: "2023-06-30", type: "Failure", title: "Injector clog en route", detail: "Ghum → Darjeeling; recovered by 795" },
  { date: "2026-02-08", type: "AI Report", title: "Predictive health check", detail: "AI confidence 92% — nominal condition" },
];

export const LIVE_PARAMS = {
  boilerPressure: 118, // psi
  steamTemp: 178, // C
  waterLevel: 74, // %
  fireboxTemp: 812, // C
  cylinderPressure: 96, // psi
  regulator: 62, // %
  speed: 18, // km/h
  brakePressure: 72, // psi
  lubricationPressure: 34, // psi
  coalRate: 6.4, // kg/km
};

export const ANALYTICS = {
  boilerEfficiency: [
    { month: "Sep", eff: 68 }, { month: "Oct", eff: 71 }, { month: "Nov", eff: 69 },
    { month: "Dec", eff: 72 }, { month: "Jan", eff: 70 }, { month: "Feb", eff: 73 },
  ],
  coalConsumption: [
    { month: "Sep", kg: 6.9 }, { month: "Oct", kg: 6.6 }, { month: "Nov", kg: 6.8 },
    { month: "Dec", kg: 6.4 }, { month: "Jan", kg: 6.5 }, { month: "Feb", kg: 6.2 },
  ],
  waterConsumption: [
    { month: "Sep", L: 210 }, { month: "Oct", L: 205 }, { month: "Nov", L: 214 },
    { month: "Dec", L: 199 }, { month: "Jan", L: 202 }, { month: "Feb", L: 196 },
  ],
  failureFrequency: [
    { component: "Boiler", n: 4 }, { component: "Firebox", n: 3 },
    { component: "Cylinder", n: 6 }, { component: "Valve Gear", n: 2 },
    { component: "Running Gear", n: 5 }, { component: "Brake", n: 3 },
    { component: "Water Sys.", n: 4 },
  ],
  componentReliability: [
    { component: "Boiler", mtbf: 1240 }, { component: "Firebox", mtbf: 1560 },
    { component: "Cylinder", mtbf: 980 }, { component: "Valve Gear", mtbf: 2100 },
    { component: "Running Gear", mtbf: 1400 }, { component: "Brake", mtbf: 1720 },
  ],
  workshopProductivity: [
    { week: "W1", jobs: 12 }, { week: "W2", jobs: 15 }, { week: "W3", jobs: 11 },
    { week: "W4", jobs: 17 }, { week: "W5", jobs: 14 }, { week: "W6", jobs: 19 },
  ],
  maintenanceCost: [
    { month: "Sep", cost: 4.2 }, { month: "Oct", cost: 3.9 }, { month: "Nov", cost: 5.1 },
    { month: "Dec", cost: 4.6 }, { month: "Jan", cost: 5.3 }, { month: "Feb", cost: 4.8 },
  ],
};

export const AI_COMPONENT_HEALTH = [
  { name: "Boiler", score: 78, trend: "steady", note: "Pressure and stay-bolt integrity within limits" },
  { name: "Firebox", score: 64, trend: "declining", note: "Refractory brick wear >30%; predicted service in 12 days" },
  { name: "Cylinder", score: 71, trend: "steady", note: "Gasket wear signature at 68% life" },
  { name: "Valve Gear", score: 88, trend: "stable", note: "Timing drift < 0.3°" },
  { name: "Running Gear", score: 82, trend: "stable", note: "Wheel flange wear nominal" },
  { name: "Brake System", score: 74, trend: "declining", note: "Block wear 62% — schedule replacement" },
  { name: "Water System", score: 85, trend: "stable", note: "Injector performance nominal" },
];

export const AI_DIAGNOSIS = {
  overallHealth: 76,
  probableFaults: [
    { fault: "Firebox refractory brick degradation", confidence: 87 },
    { fault: "Cylinder head gasket wear", confidence: 74 },
    { fault: "Brake block end-of-life", confidence: 68 },
  ],
  rootCause: "Prolonged operation under high thermal cycling at Ghum gradient; combined with delayed brake block replacement due to workshop backlog.",
  confidence: 87,
  remainingUsefulLife: "42 days (till next mandatory workshop attention)",
  recommendedActions: [
    "Schedule firebox refractory relining within 12 days",
    "Replace cylinder head gasket during next Class-B service",
    "Immediate brake block replacement — Priority P1",
    "Increase vibration sampling to daily until root cause resolved",
  ],
  explanation: "Model correlates 6-month running data (vibration, temperature, pressure, audio) against a fleet-wide degradation baseline built from 21 locomotives. The firebox signal shows a signature identical to 3 historical failures on class-B locomotives at similar thermal load.",
};
