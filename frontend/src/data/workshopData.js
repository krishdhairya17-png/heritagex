import { USER_ROLES, ALL_SHOPS } from "@/lib/rbac";
import { ALL_LOCOS } from "@/data/mockData";

export { ALL_LOCOS };
export const WORKSHOP_SHOPS = ALL_SHOPS;

/**
 * Look up real fleet metadata for a loco referenced by its workshop label
 * (e.g. "DHR 778", "B-Class 797", "NDM6 604").
 */
export function getLocoByLabel(label) {
  if (!label) return null;
  // Try exact number match first (e.g. "778" in "DHR 778" or "B-Class 797")
  const num = label.replace(/[^0-9]/g, "");
  return ALL_LOCOS.find(l => l.number === num) || null;
}

/** Flat list for dropdowns: { label, id, type, health, status, shed } */
export const LOCO_OPTIONS = ALL_LOCOS.map(l => ({
  id: l.id,
  label: `${l.type === "Steam" ? "DHR" : "NDM6"} ${l.number} — ${l.name}`,
  number: l.number,
  name: l.name,
  type: l.type,
  health: l.health,
  status: l.status,
  shed: l.shed,
  image: l.image,
}));

export const INITIAL_WORK_ORDERS = [
  {
    id: "WO-2026-104",
    asset: "DHR 778",
    component: "Steam Regulator Valve",
    task: "Valve seating grinding and spindle alignment test",
    shop: "Machine Shop",
    technician: "Worker A (Technician)",
    supervisor: "SSE Shashank",
    priority: "High",
    status: "IN PROGRESS",
    date: "2026-10-05",
    due: "10 Oct",
    progress: 65,
    materials: "Gland packing ring kit (Allocated)",
    hoursWorked: 14.5
  },
  {
    id: "WO-2026-0012",
    asset: "B-Class 797",
    component: "Boiler tube bank",
    task: "Tube replacement and hydraulic-test preparation",
    shop: "Boiler & Welding",
    technician: "M. Gurung",
    supervisor: "SSE T. Lama",
    priority: "Critical",
    status: "WAITING FOR INSPECTION",
    date: "2026-10-06",
    due: "14 Oct",
    progress: 78,
    materials: "14 tubes reserved",
    hoursWorked: 32.0
  },
  {
    id: "WO-2026-0013",
    asset: "B-Class 797",
    component: "Cab lighting circuit",
    task: "Renew damaged harness and terminal blocks",
    shop: "Electrical / Electronics & Communications",
    technician: "P. Lama",
    supervisor: "SSE Shashank",
    priority: "High",
    status: "IN PROGRESS",
    date: "2026-10-06",
    due: "13 Oct",
    progress: 52,
    materials: "2 terminal blocks shortage",
    hoursWorked: 12.0
  },
  {
    id: "WO-2026-0014",
    asset: "Coach DHR-14",
    component: "Brake rigging",
    task: "Measure wear and replace bushes",
    shop: "Carriage & Wagon Section",
    technician: "S. Tamang",
    supervisor: "JE K. Rai",
    priority: "High",
    status: "WAITING FOR MATERIAL",
    date: "2026-10-04",
    due: "12 Oct",
    progress: 35,
    materials: "Bush kit awaiting stores dispatch",
    hoursWorked: 8.0
  },
  {
    id: "WO-2026-0015",
    asset: "B-Class 791",
    component: "Axle box bearing",
    task: "Bearing overhaul and clearance measurement",
    shop: "Wheel Shop",
    technician: "N. Chettri",
    supervisor: "SSE B. Rai",
    priority: "Normal",
    status: "ASSIGNED",
    date: "2026-10-07",
    due: "18 Oct",
    progress: 10,
    materials: "White metal alloy available",
    hoursWorked: 4.0
  },
  {
    id: "WO-2026-0016",
    asset: "B-Class 804",
    component: "Brake blocks",
    task: "Replace and set brake clearance",
    shop: "Erecting",
    technician: "R. Thapa",
    supervisor: "JE D. Gurung",
    priority: "Normal",
    status: "COMPLETED",
    date: "2026-10-05",
    due: "10 Oct",
    progress: 100,
    materials: "Consumed: 4 cast iron blocks",
    hoursWorked: 6.0
  }
];

export const INITIAL_DAILY_RECORDS = [
  {
    id: "DWR-2026-1001",
    date: "2026-10-05",
    shop: "Machine Shop",
    asset: "DHR 778",
    workOrder: "WO-2026-104",
    component: "Regulator Valve Assembly",
    workPerformed: "Valve seating lap grinding and spindle concentricity check on lathe",
    workersInvolved: "Worker A (Technician), Worker B (Fitter)",
    workerDesignation: "Technician / Fitter",
    hoursWorked: 7.5,
    supervisor: "SSE Shashank",
    status: "IN PROGRESS",
    remarks: "Seating face tolerance verified within 0.05mm",
    evidence: "dhr778_regulator_lathe.jpg",
    createdAt: "2026-10-05 09:30",
    updatedAt: "2026-10-05 16:45"
  },
  {
    id: "DWR-2026-1002",
    date: "2026-10-05",
    shop: "Carriage & Wagon Section",
    asset: "Coach DHR-14",
    workOrder: "WO-2026-0014",
    component: "Brake rigging assembly",
    workPerformed: "Dismantled brake pull rods & checked pin wear",
    workersInvolved: "S. Tamang (Fitter), K. Rai (Helper)",
    workerDesignation: "Fitter / Helper",
    hoursWorked: 6.0,
    supervisor: "JE K. Rai",
    status: "WAITING FOR MATERIAL",
    remarks: "Bush wear exceeds limit; material requisition raised",
    evidence: "dhr14_rigging_inspect.png",
    createdAt: "2026-10-05 10:15",
    updatedAt: "2026-10-05 15:30"
  },
  {
    id: "DWR-2026-1003",
    date: "2026-10-06",
    shop: "Machine Shop",
    asset: "DHR 778",
    workOrder: "WO-2026-104",
    component: "Gland Packing Nut",
    workPerformed: "Machined new bronze gland nut on turret lathe",
    workersInvolved: "Worker A (Technician)",
    workerDesignation: "Technician",
    hoursWorked: 6.0,
    supervisor: "SSE Shashank",
    status: "COMPLETED",
    remarks: "Thread pitch verified against master gauge",
    evidence: "gland_nut_finish.jpg",
    createdAt: "2026-10-06 08:30",
    updatedAt: "2026-10-06 14:00"
  },
  {
    id: "DWR-2026-1004",
    date: "2026-10-06",
    shop: "Boiler & Welding",
    asset: "B-Class 797",
    workOrder: "WO-2026-0012",
    component: "Firebox tube plate",
    workPerformed: "Expanded 14 new fire tubes into tube sheet",
    workersInvolved: "M. Gurung (Boilermaker), P. Thapa (Welder)",
    workerDesignation: "Boilermaker / Welder",
    hoursWorked: 8.0,
    supervisor: "SSE T. Lama",
    status: "WAITING FOR INSPECTION",
    remarks: "Hydraulic test manifold connected for 200 psi test",
    evidence: "boiler_tubes_expanded.jpg",
    createdAt: "2026-10-06 09:00",
    updatedAt: "2026-10-06 17:00"
  }
];

export const INITIAL_WORKER_ASSIGNMENTS = [
  {
    id: "WA-2026-001",
    worker: "Worker A",
    designation: "Technician",
    category: "Skilled",
    type: "Regular",
    work: "Valve servicing & lap grinding",
    asset: "DHR 778",
    component: "Steam Regulator Valve",
    shop: "Machine Shop",
    date: "2026-10-05",
    hours: 7.5,
    supervisor: "SSE Shashank",
    workOrder: "WO-2026-104"
  },
  {
    id: "WA-2026-002",
    worker: "Worker B",
    designation: "Fitter",
    category: "Skilled",
    type: "Regular",
    work: "Component removal & dismantling",
    asset: "DHR 778",
    component: "Regulator Housing",
    shop: "Machine Shop",
    date: "2026-10-05",
    hours: 7.5,
    supervisor: "SSE Shashank",
    workOrder: "WO-2026-104"
  },
  {
    id: "WA-2026-003",
    worker: "Worker C",
    designation: "Helper",
    category: "Helper",
    type: "Contract",
    work: "Cleaning parts & shop floor assistance",
    asset: "DHR 778",
    component: "Valve & Piping",
    shop: "Machine Shop",
    date: "2026-10-05",
    hours: 6.0,
    supervisor: "JE A. Rai",
    workOrder: "WO-2026-104"
  },
  {
    id: "WA-2026-004",
    worker: "P. Lama",
    designation: "Technician",
    category: "Skilled",
    type: "Regular",
    work: "Harness rewiring & junction box check",
    asset: "B-Class 797",
    component: "Cab lighting circuit",
    shop: "Electrical / Electronics & Communications",
    date: "2026-10-06",
    hours: 6.0,
    supervisor: "SSE Shashank",
    workOrder: "WO-2026-0013"
  },
  {
    id: "WA-2026-005",
    worker: "S. Tamang",
    designation: "Fitter",
    category: "Skilled",
    type: "Contract",
    work: "Brake bush wear measurement",
    asset: "Coach DHR-14",
    component: "Brake Rigging",
    shop: "Carriage & Wagon Section",
    date: "2026-10-05",
    hours: 6.0,
    supervisor: "JE K. Rai",
    workOrder: "WO-2026-0014"
  }
];

export const INITIAL_MANPOWER_RECORDS = [
  {
    shop: "Machine Shop",
    date: "2026-10-05",
    totalPresent: 18,
    totalDeployed: 16,
    totalWorked: 16,
    absent: 2,
    regularCount: 12,
    contractCount: 6,
    skilled: 9,
    semiSkilled: 5,
    helper: 4,
    shift: "General Shift (08:00 - 16:30)"
  },
  {
    shop: "Carriage & Wagon Section",
    date: "2026-10-05",
    totalPresent: 14,
    totalDeployed: 12,
    totalWorked: 12,
    absent: 2,
    regularCount: 9,
    contractCount: 5,
    skilled: 6,
    semiSkilled: 4,
    helper: 4,
    shift: "General Shift (08:00 - 16:30)"
  },
  {
    shop: "Electrical / Electronics & Communications",
    date: "2026-10-05",
    totalPresent: 10,
    totalDeployed: 9,
    totalWorked: 9,
    absent: 1,
    regularCount: 7,
    contractCount: 3,
    skilled: 5,
    semiSkilled: 3,
    helper: 2,
    shift: "General Shift (08:00 - 16:30)"
  },
  {
    shop: "Boiler & Welding",
    date: "2026-10-05",
    totalPresent: 16,
    totalDeployed: 15,
    totalWorked: 15,
    absent: 1,
    regularCount: 11,
    contractCount: 5,
    skilled: 8,
    semiSkilled: 5,
    helper: 3,
    shift: "General Shift (08:00 - 16:30)"
  },
  {
    shop: "Wheel Shop",
    date: "2026-10-05",
    totalPresent: 12,
    totalDeployed: 11,
    totalWorked: 11,
    absent: 1,
    regularCount: 8,
    contractCount: 4,
    skilled: 6,
    semiSkilled: 4,
    helper: 2,
    shift: "General Shift (08:00 - 16:30)"
  },
  {
    shop: "General Administration & Stores",
    date: "2026-10-05",
    totalPresent: 8,
    totalDeployed: 8,
    totalWorked: 8,
    absent: 0,
    regularCount: 8,
    contractCount: 0,
    skilled: 5,
    semiSkilled: 2,
    helper: 1,
    shift: "General Shift (08:00 - 16:30)"
  }
];

export const INITIAL_LOCO_ARRIVALS = [
  {
    id: "ARR-2026-001",
    locoId: "DHR 778",
    arrivalDateTime: "2026-10-05 09:00",
    receivingShop: "Machine Shop",
    receivedBy: "SSE Shashank",
    maintenanceType: "POH",
    reportedDefect: "Steam leakage at regulator gland & sluggish throttle response",
    initialRemarks: "Arrived under steam from Kurseong shed. Water level glass clear.",
    evidence: "dhr778_arrival_photo.jpg",
    fitnessStatus: "NOT RELEASED",
    fitnessRelease: {
      certifiedBy: null,
      certifiedRole: null,
      certifiedDate: null,
      certificateNo: null,
      remarks: null
    },
    checklist: [
      {
        id: 1,
        system: "Steam & Boiler",
        component: "Regulator Valve",
        check: "Visual seat condition and spindle concentricity",
        result: "REPAIR",
        remarks: "Seating surface pitted, lap grinding required",
        evidence: "regulator_pitted_face.jpg",
        linkedAction: "WO-2026-104 (Repair Work Order created)"
      },
      {
        id: 2,
        system: "Steam & Boiler",
        component: "Gland Packing",
        check: "Gland nut thread & packing ring elasticity",
        result: "REPLACE",
        remarks: "Packing hardened; bronze nut worn beyond limit",
        evidence: "gland_worn.jpg",
        linkedAction: "MAT-2026-088 (Material Requirement created)"
      },
      {
        id: 3,
        system: "Running Gear",
        component: "Coupling Rod Bush",
        check: "Lateral play & lubrication groove examination",
        result: "OK",
        remarks: "Clearance 0.4mm within allowable limit",
        evidence: "rod_bush_ok.jpg",
        linkedAction: "Satisfactory"
      },
      {
        id: 4,
        system: "Brake System",
        component: "Handbrake Screw",
        check: "Thread pitch wear & gear engagement",
        result: "ATTENTION",
        remarks: "Dry threads; needs degreasing & heavy grease packing",
        evidence: "handbrake_dry.jpg",
        linkedAction: "DEF-2026-012 (Defect Task created)"
      },
      {
        id: 5,
        system: "Specialist Review",
        component: "Boiler Plate Thickness",
        check: "Ultrasonic thickness measurement at backhead",
        result: "REFER TO SPECIALIST",
        remarks: "Thinning detected near mud-ring corner",
        evidence: "ut_scan_backhead.pdf",
        linkedAction: "Escalated to Metallurgical Officer / DME"
      }
    ]
  },
  {
    id: "ARR-2026-002",
    locoId: "B-Class 797",
    arrivalDateTime: "2026-10-02 11:30",
    receivingShop: "Boiler & Welding",
    receivedBy: "SSE T. Lama",
    maintenanceType: "Heavy Overhaul",
    reportedDefect: "Boiler tube leakage & cab harness burn mark",
    initialRemarks: "Delivered on low-loader flatcar to Tindharia erect shop.",
    evidence: "b797_arrival.jpg",
    fitnessStatus: "NOT RELEASED",
    fitnessRelease: {
      certifiedBy: null,
      certifiedRole: null,
      certifiedDate: null,
      certificateNo: null,
      remarks: null
    },
    checklist: [
      {
        id: 1,
        system: "Boiler",
        component: "Tube Bank",
        check: "Hydro-test pressure drop & tube sheet crack check",
        result: "REPAIR",
        remarks: "Re-tubing required for 14 tubes",
        evidence: "tubes_leak.jpg",
        linkedAction: "WO-2026-0012 (Work Order linked)"
      },
      {
        id: 2,
        system: "Electrical",
        component: "Cab Lighting",
        check: "Terminal box insulation test",
        result: "REPLACE",
        remarks: "Harness insulation degraded",
        evidence: "cab_harness.jpg",
        linkedAction: "WO-2026-0013 (Work Order linked)"
      }
    ]
  }
];

export const INITIAL_AUDIT_EVENTS = [
  {
    time: "07 Oct 2026, 14:32",
    user: "Shashank",
    role: "SSE",
    action: "Updated work status",
    record: "WO-2026-0013",
    change: "ASSIGNED to IN PROGRESS",
    shop: "Electrical / Electronics & Communications",
    reason: "Work commenced by P. Lama"
  },
  {
    time: "07 Oct 2026, 13:18",
    user: "M. Gurung",
    role: "INSPECTOR",
    action: "Recorded inspection result",
    record: "INS-2026-0071",
    change: "Bearing marked REPLACE",
    shop: "Wheel Shop",
    reason: "Pitting beyond visual acceptance limit"
  },
  {
    time: "07 Oct 2026, 11:06",
    user: "R. Chettri",
    role: "DME",
    action: "Approved POH stage",
    record: "TDH-POH-2026-001",
    change: "Dismantling verified",
    shop: "Erecting",
    reason: "Stage evidence and clearance report reviewed"
  },
  {
    time: "05 Oct 2026, 16:45",
    user: "Shashank",
    role: "SSE",
    action: "Edited Daily Work Record",
    record: "DWR-2026-1001",
    change: "Hours worked changed from 6.0 to 7.5",
    shop: "Machine Shop",
    reason: "Adjusted for post-shift lathe cleanup and tool reset"
  }
];

export const INITIAL_POH_RECORDS = [
  {
    id: "TDH-POH-2026-001",
    asset: "B-Class 797",
    startDate: "2026-10-06",
    status: "IN PROGRESS",
    stages: [
      { name: "Pre-inspection", status: "verified", date: "06 Oct", owner: "Inspector M. Gurung" },
      { name: "Dismantling", status: "verified", date: "07 Oct", owner: "Erecting Shop" },
      { name: "Shop work", status: "active", date: "In progress", owner: "Machine, Boiler, Wheel" },
      { name: "Erecting", status: "pending", date: "", owner: "Erecting Shop" },
      { name: "Final assembly", status: "pending", date: "", owner: "Erecting Shop" },
      { name: "Painting", status: "pending", date: "", owner: "Tin & Copper Shop" },
      { name: "Post-inspection", status: "blocked", date: "", owner: "Inspector" },
      { name: "Light-up & first test", status: "blocked", date: "", owner: "Authorized Officer" },
      { name: "Final inspection", status: "blocked", date: "", owner: "DME" },
      { name: "Dispatch", status: "blocked", date: "", owner: "DME / Workshop Head" }
    ]
  }
];

export const WORKSHOP_NAV = [
  { id: "dashboard", label: "Dashboard", to: "/workshop", permissions: ["read"] },
  { id: "operations", label: "Operations", to: "/dashboard", permissions: ["read"] },
  { id: "my-shop", label: "My Shop", to: "/workshop/my-shop", permissions: ["read"] },
  { id: "work-orders", label: "Work Orders", to: "/workshop/work-orders", permissions: ["read"] },
  { id: "workers", label: "Workers", to: "/workshop/workers", permissions: ["read"] },
  { id: "manpower", label: "Manpower Utilization", to: "/workshop/manpower", permissions: ["read"] },
  { id: "reports", label: "Reports", to: "/workshop/reports", permissions: ["read"] },
  { id: "audit", label: "Audit Trail", to: "/workshop/audit", permissions: ["approve", "configure", "read"] },
];
