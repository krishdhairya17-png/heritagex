/**
 * HeritageX Railway Workshop RBAC & Security Access Control Enforcer
 * Core Model: USER -> ROLE -> SHOP ACCESS -> PERMISSIONS -> DATA / WORK ORDER / INSPECTION
 */

export const ALL_SHOPS = [
  "Machine Shop",
  "Carriage & Wagon Section",
  "Electrical / Electronics & Communications",
  "Wheel Shop",
  "Boiler & Welding",
  "Blacksmith Shop",
  "Tin & Copper Shop",
  "Erecting",
  "General Administration & Stores",
  "Paint Shop",
];

export const USER_ROLES = {
  MASTER: {
    key: "MASTER",
    name: "R. Chettri (Master Admin)",
    label: "Admin / Master",
    designation: "Master Administrator",
    department: "Workshop Administration",
    scope: "all",
    shops: ALL_SHOPS,
    permissions: ["read", "create", "edit", "assign", "inspect", "approve", "configure", "release"],
    badgeColor: "bg-purple-100 text-purple-800 border-purple-300",
    description: "Full control of entire workshop, all departments/shops, users, permissions, records, reports"
  },
  DME: {
    key: "DME",
    name: "R. Chettri",
    label: "DME / Workshop Head",
    designation: "Divisional Mechanical Engineer",
    department: "Mechanical Engineering",
    scope: "all",
    shops: ALL_SHOPS,
    permissions: ["read", "create", "edit", "assign", "inspect", "approve", "release"],
    badgeColor: "bg-blue-100 text-blue-800 border-blue-300",
    description: "Full workshop visibility + approvals/monitoring and final locomotive fitness release"
  },
  AME: {
    key: "AME",
    name: "S. K. Mukherjee",
    label: "AME",
    designation: "Assistant Mechanical Engineer",
    department: "Mechanical Engineering",
    scope: "all",
    shops: ALL_SHOPS,
    permissions: ["read", "create", "edit", "assign", "inspect", "approve"],
    badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-300",
    description: "Full visibility of the entire workshop — can see data from every shop/department, inspections, work orders, manpower, reports"
  },
  SSE: {
    key: "SSE",
    name: "Shashank",
    label: "SSE",
    designation: "Senior Section Engineer",
    department: "Machine Shop",
    scope: "assigned",
    shops: ["Machine Shop"],
    homeShopSlug: "machine-shop",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Workshop Dashboard + only their assigned shop(s). Cannot access other shops' operational data"
  },
  SSE_MACHINE: {
    key: "SSE_MACHINE",
    name: "Shashank",
    label: "SSE — Machine Shop",
    designation: "Senior Section Engineer",
    department: "Machine Shop",
    scope: "assigned",
    shops: ["Machine Shop"],
    homeShopSlug: "machine-shop",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Machine Shop supervisor with access to Machine Shop operational records."
  },
  IC_TDH: {
    key: "IC_TDH", name: "IC/TDH", label: "Incharge TDH (IC/TDH)", designation: "In-Charge, Tindharia Workshop", department: "Workshop Administration",
    scope: "all", shops: ALL_SHOPS, homeShopSlug: null, permissions: ["read", "create", "edit", "assign", "inspect", "approve", "release"],
    schedules: [], badgeColor: "bg-blue-100 text-blue-800 border-blue-300",
    description: "Only role that edits the working calendar and holidays; signs MOH/POH incoming acceptance and release."
  },
  DIRECTOR: {
    key: "DIRECTOR",
    name: "Rishav Chaudhary",
    label: "Director / DHR",
    designation: "Director, Darjeeling Himalayan Railway",
    department: "DHR Administration",
    scope: "all",
    shops: ALL_SHOPS,
    homeShopSlug: "administration",
    permissions: ["read", "create", "edit", "assign", "inspect", "approve", "configure", "release"],
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
    description: "Executive oversight of Darjeeling Himalayan Railway, full memo visibility, countersigning & approval authority."
  },
  SSE_CW_SHED: {
    key: "SSE_CW_SHED", name: "SSE C&W/TDH", label: "SSE — C&W/TDH (Running Shed)", designation: "Senior Section Engineer, C&W/TDH", department: "C&W / TDH Running Shed",
    scope: "assigned", shops: ["C&W / TDH (Running Shed)"], homeShopSlug: "cw-tdh-shed", permissions: ["read", "create", "edit", "assign", "inspect"],
    schedules: ["daily", "A", "B", "C"], badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Performs Daily examination and Schedules A, B and C."
  },
  PCO: {
    key: "PCO", name: "SSE/PCO", label: "SSE/PCO/WS/TDH", designation: "SSE, Planning & Control Office", department: "PCO",
    scope: "assigned", shops: ["PCO (Planning & Control Office)"], homeShopSlug: "pco", permissions: ["read"], schedules: [],
    badgeColor: "bg-cyan-100 text-cyan-800 border-cyan-300", description: "Digitally signs the incoming / outgoing register of MOH and POH coaches."
  },
  RPF: {
    key: "RPF", name: "RPF Gate Duty", label: "RPF (Gate)", designation: "Railway Protection Force", department: "RPF",
    scope: "assigned", shops: ["RPF (Gate)"], homeShopSlug: "rpf", permissions: ["read"], schedules: [],
    badgeColor: "bg-rose-100 text-rose-800 border-rose-300", description: "Digitally signs gate-in and gate-out of coaches."
  },
  SSE_CARRIAGE: {
    key: "SSE_CARRIAGE",
    name: "K. Rai",
    label: "SSE — C&W Shop/TDH (MOH & POH)",
    designation: "Senior Section Engineer, C&W Shop/TDH",
    department: "Carriage & Wagon Section",
    schedules: ["MOH", "POH"],
    scope: "assigned",
    shops: ["Carriage & Wagon Section"],
    homeShopSlug: "carriage-wagon",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Carriage & Wagon supervisor with access to their shop operational records."
  },
  SSE_CARPENTER: {
    key: "SSE_CARPENTER",
    name: "P. Das",
    label: "SSE — Carpenter Shop",
    designation: "Senior Section Engineer",
    department: "Carpenter Shop",
    scope: "assigned",
    shops: ["Carpenter Shop"],
    homeShopSlug: "carpenter",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Carpenter Shop supervisor with access to their shop operational records."
  },
  SSE_WELDING: {
    key: "SSE_WELDING",
    name: "T. Lama",
    label: "SSE — Welding Shop",
    designation: "Senior Section Engineer",
    department: "Welding Shop",
    scope: "assigned",
    shops: ["Boiler & Welding"],
    homeShopSlug: "welding",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Welding Shop supervisor with access to their shop operational records."
  },
  SSE_PAINT: {
    key: "SSE_PAINT",
    name: "Sunil Thapa",
    label: "SSE — Paint Shop",
    designation: "Senior Section Engineer, Paint Shop",
    department: "Paint Shop",
    scope: "assigned",
    shops: ["Paint Shop", "Painting Shop"],
    homeShopSlug: "paint-shop",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
    description: "Paint Shop supervisor with access to Paint Shop operational records, procedure tracking, and quality inspections."
  },
  JE: {
    key: "JE",
    name: "A. Rai",
    label: "JE",
    designation: "Junior Engineer",
    department: "Machine Shop",
    scope: "assigned",
    shops: ["Machine Shop"],
    homeShopSlug: "machine-shop",
    permissions: ["read", "create", "edit", "assign", "inspect"],
    badgeColor: "bg-teal-100 text-teal-800 border-teal-300",
    description: "Workshop Dashboard + assigned shop(s); can create/edit work records, assign workers, record inspections/tasks"
  },
  INSPECTOR: {
    key: "INSPECTOR",
    name: "M. Gurung",
    label: "Inspector / Supervisor",
    designation: "Quality & Safety Inspector",
    department: "Mechanical Inspection",
    scope: "assigned",
    shops: ["Boiler & Welding", "Wheel Shop", "Machine Shop"],
    permissions: ["read", "inspect"],
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
    description: "Assigned inspection/work areas and relevant safety records"
  },
  TECHNICIAN: {
    key: "TECHNICIAN",
    name: "P. Lama",
    label: "Technician / Worker",
    designation: "Senior Fitter / Artisan",
    department: "Machine Shop",
    scope: "assigned",
    shops: ["Machine Shop"],
    homeShopSlug: "machine-shop",
    permissions: ["read", "edit"],
    badgeColor: "bg-slate-100 text-slate-800 border-slate-300",
    description: "Only assigned work/tasks where applicable"
  }
};

export function getProfile(roleKey) {
  return USER_ROLES[roleKey] || USER_ROLES.MASTER;
}

/**
 * Backend Authorization Guard Rule Enforcement
 * Verifies: User -> Role -> Assigned Shop -> Permission -> Requested Record
 */
export function verifyAccess(profile, action, targetShop = null, record = null) {
  if (!profile) {
    return {
      allowed: false,
      reason: "Unauthenticated request.",
      code: "UNAUTHENTICATED"
    };
  }

  // 1. Permission action check
  if (action && !profile.permissions.includes(action)) {
    return {
      allowed: false,
      reason: `Role '${profile.label}' lacks permission '${action}'. Required level not met.`,
      code: "PERMISSION_DENIED"
    };
  }

  // 2. Shop Access scoping check
  if (profile.scope === "assigned" && targetShop) {
    const isAssigned = profile.shops.some(
      (shop) => shop.toLowerCase() === targetShop.toLowerCase()
    );
    if (!isAssigned) {
      return {
        allowed: false,
        reason: `ACCESS DENIED: Role '${profile.label}' (${profile.name}) is assigned only to [${profile.shops.join(", ")}]. Manual access attempt to '${targetShop}' operational data was blocked by backend RBAC guard.`,
        code: "SHOP_RESTRICTION_VIOLATION"
      };
    }
  }

  return { allowed: true };
}


/** Shop SSE accounts for the remaining repair shops, so every shop that can receive a defect memo can also complete it. */
[
  ["blacksmith", "Black Smith Shop", "SSE Black Smith Shop"], ["tin-copper", "Tin & Copper Shop", "SSE Tin & Copper Shop"],
  ["paint-shop", "Paint Shop", "SSE Paint Shop"], ["painting", "Painting Shop", "SSE Painting Shop"], ["trimming", "Trimming & Upholstering", "SSE Trimming & Upholstering"],
  ["motor", "Motor Shop", "SSE Motor Shop"], ["electrical", "Electrical / Electronics & Communications", "SSE Electrical"],
  ["wheel-shop", "Wheel Shop", "SSE Wheel & Bogie Shop"],
  ["boiler-welding", "Boiler & Welding", "SSE Boiler & Welding"], ["erecting", "Erecting", "SSE Erecting"],
  ["admin-stores", "General Administration & Stores", "SSE Administration & Stores"],
].forEach(([slug, shop, name]) => {
  const key = `SSE_${slug.toUpperCase().replace(/-/g, "_")}`;
  USER_ROLES[key] = {
    key, name, label: `SSE — ${shop}`, designation: "Senior Section Engineer", department: shop, scope: "assigned", shops: [shop], homeShopSlug: slug,
    permissions: ["read", "create", "edit", "assign", "inspect"], schedules: [], badgeColor: "bg-amber-100 text-amber-800 border-amber-300", description: `${shop} supervisor.`
  };
});
