import { useState, useEffect } from "react";
import DhrLogo from "@/components/DhrLogo";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Database, Flame, Truck, PlusCircle, ClipboardCheck,
  Brain, Activity, ShieldCheck, Wrench, FileText, BarChart3, Settings as SettingsIcon,
  Search, Train, Menu, KeyRound, LogOut, Building2, ClipboardList, Users,
  CalendarDays, Store, MessagesSquare, BusFront, Lock, CheckCircle2, History, Route
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { WORKSHOP_NAV } from "@/data/workshopData";
import { getProfile } from "@/lib/rbac";
import { getApiToken } from "@/services/apiClient";
import { fetchMyAccount, fetchPreferences, savePreferences } from "@/services/accountService";
import NotificationBell from "@/components/notifications/NotificationBell";
import { SHOP_MODULES } from "@/lib/shopModules";
import { actingShopSlug } from "@/lib/identity";
import { LOCAL_SHOPS } from "@/services/shopService";
import { OPERATIONS_ENABLED, getAllowedSections, isSectionAllowed } from "@/config/sections";

const OPERATIONS_NAV = [
  { to: "/operations/dashboard", label: "Dashboard", icon: LayoutDashboard, testId: "nav-dashboard", end: true },
  { to: "/operations/fleet", label: "Fleet Directory", icon: Database, testId: "nav-fleet", end: true },
  { to: "/operations/fleet/steam", label: "Steam Locomotives", icon: Flame, testId: "nav-fleet-steam" },
  { to: "/operations/fleet/diesel", label: "Diesel Locomotives", icon: Truck, testId: "nav-fleet-diesel" },
  { to: "/operations/fleet/register", label: "Register Locomotive", icon: PlusCircle, testId: "nav-register" },
  { to: "/operations/inspection", label: "Daily Inspection", icon: ClipboardCheck, testId: "nav-inspection" },
  { to: "/operations/ai-diagnosis", label: "AI Diagnosis", icon: Brain, testId: "nav-ai" },
  { to: "/operations/live", label: "Live Monitoring", icon: Activity, testId: "nav-live" },
  { to: "/operations/passport", label: "Digital Health Passport", icon: ShieldCheck, testId: "nav-passport" },
  { to: "/operations/maintenance", label: "Maintenance History", icon: Wrench, testId: "nav-maintenance" },
  { to: "/operations/reports", label: "Reports", icon: FileText, testId: "nav-reports" },
  { to: "/operations/analytics", label: "Fleet Analytics", icon: BarChart3, testId: "nav-analytics" },
  { to: "/operations/settings", label: "Settings", icon: SettingsIcon, testId: "nav-settings" },
];

const pageTitle = (pathname) => {
  if (pathname.startsWith("/operations")) {
    if (pathname.includes("/fleet/steam")) return "Steam Locomotive Fleet";
    if (pathname.includes("/fleet/diesel")) return "Diesel Locomotive Fleet";
    if (pathname.includes("/fleet/register")) return "Register Locomotive";
    if (pathname.includes("/fleet")) return "Fleet Directory";
    if (pathname.includes("/inspection")) return "Daily Inspection";
    if (pathname.includes("/ai-diagnosis")) return "AI Diagnosis";
    if (pathname.includes("/live")) return "Live Monitoring";
    if (pathname.includes("/passport")) return "Locomotive Digital Health Passport";
    if (pathname.includes("/maintenance")) return "Maintenance History";
    if (pathname.includes("/reports")) return "Operations Reports";
    if (pathname.includes("/analytics")) return "Fleet Analytics";
    if (pathname.includes("/settings")) return "Operations Settings";
    if (pathname.includes("/locomotive")) return "Locomotive Profile";
    return "Operations Dashboard";
  }
  if (pathname.startsWith("/workshop/shops/")) {
    const parts = pathname.split("/");
    const mod = parts[4] || "";
    return SHOP_MODULES.find((m) => m.id === mod)?.label || "Shop Workspace";
  }
  if (pathname.startsWith("/workshop/shops")) return "Shops";
  if (pathname.startsWith("/workshop/signing")) return "Incoming / Outgoing Register";
  if (pathname.startsWith("/workshop/coach-passport")) return "Coach Passport";
  if (pathname.startsWith("/workshop/memos")) return "Office Memos";
  if (pathname.startsWith("/workshop/calendar")) return "Working Calendar";
  if (pathname.startsWith("/workshop/messages")) return "Coordination";
  if (pathname.startsWith("/workshop/coaches/import")) return "Import Coach Holding";
  if (pathname.startsWith("/workshop/coaches")) return "Coach Holding";
  if (pathname.startsWith("/workshop/users")) return "User Management";
  if (pathname.startsWith("/workshop")) return "Workshop Control";
  if (pathname === "/account") return "My Account";
  if (pathname === "/docs/signature-samples") return "Signature Paper Blend Preview";
  return "HeritageX";
};

function LiveDateTime() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = now.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  const timeStr = now.toLocaleTimeString("en-GB", { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

  return (
    <div className="hidden lg:flex flex-col text-right mr-2 border-l border-[#E9ECEF] pl-4">
      <div className="text-[13px] font-bold text-[#0F2747] tracking-widest">{timeStr}</div>
      <div className="text-[10px] text-[#495057] uppercase tracking-widest font-semibold">{dateStr}</div>
    </div>
  );
}

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const role = window.sessionStorage.getItem("heritagex-auth-role") || "MASTER";
  const workshopProfile = getProfile(role);

  // Active section management
  const allowedSections = getAllowedSections(role);
  const canAccessOperations = allowedSections.includes("operations");

  const determineInitialSection = () => {
    if (location.pathname.startsWith("/operations")) return "operations";
    if (location.pathname.startsWith("/workshop") || location.pathname.startsWith("/shops")) return "workshop";
    const cached = localStorage.getItem("heritagex-active-section");
    if (cached && (cached === "workshop" || (cached === "operations" && canAccessOperations))) {
      return cached;
    }
    return canAccessOperations ? "operations" : "workshop";
  };

  const [activeSection, setActiveSection] = useState(determineInitialSection);

  // Keep section in sync when user navigates to prefixed URLs
  useEffect(() => {
    if (location.pathname.startsWith("/operations")) {
      setActiveSection("operations");
      localStorage.setItem("heritagex-active-section", "operations");
    } else if (location.pathname.startsWith("/workshop") || location.pathname.startsWith("/shops")) {
      setActiveSection("workshop");
      localStorage.setItem("heritagex-active-section", "workshop");
    }
  }, [location.pathname]);

  // Fetch server-persisted preference on mount
  useEffect(() => {
    if (!getApiToken()) return;
    fetchPreferences().then((pref) => {
      if (pref?.active_section) {
        localStorage.setItem("heritagex-active-section", pref.active_section);
        // Only override if we are on root or shared page like /account
        if (location.pathname === "/account" || location.pathname === "/") {
          setActiveSection(pref.active_section);
        }
      }
    }).catch(() => { });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // User on temporary password must set their own password first
  useEffect(() => {
    if (!getApiToken() || location.pathname === "/account") return;
    fetchMyAccount().then((a) => {
      if (a?.must_change_password) navigate("/account", { replace: true });
    }).catch(() => { });
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSectionSwitch = (newSection) => {
    if (newSection === activeSection) return;
    setActiveSection(newSection);
    localStorage.setItem("heritagex-active-section", newSection);
    savePreferences({ active_section: newSection }).catch(() => { });

    if (newSection === "operations") {
      navigate("/operations/dashboard");
    } else {
      navigate("/workshop");
    }
    setMobileMenu(false);
  };

  // Workshop Nav structure
  const workshopIcons = {
    dashboard: LayoutDashboard,
    operations: LayoutDashboard,
    "my-shop": Building2,
    poh: Route,
    "work-orders": ClipboardList,
    "daily-work": CalendarDays,
    workers: Users,
    manpower: Users,
    "arrival-inspection": ShieldCheck,
    reports: FileText,
    users: Users,
    audit: History
  };

  const workshopNav = WORKSHOP_NAV
    .filter((item) => item.id !== "operations")
    .filter((item) => item.permissions.some((p) => workshopProfile.permissions.includes(p)))
    .map((item) => ({ ...item, icon: workshopIcons[item.id] || Wrench, testId: `workshop-${item.id}` }));

  const officialExtras = [
    { to: "/workshop/shops", label: "Shops", icon: Store, testId: "nav-shops" },
    { to: "/workshop/messages", label: "Coordination", icon: MessagesSquare, testId: "nav-messages" },
    { to: "/workshop/memos", label: "Memos", icon: FileText, testId: "nav-memos" },
    { to: "/workshop/calendar", label: "Working Calendar", icon: CalendarDays, testId: "nav-calendar" },
    { to: "/workshop/signing", label: "Incoming / Outgoing", icon: ShieldCheck, testId: "nav-signing" },
    { to: "/workshop/coaches", label: "Coach Passports", icon: BusFront, testId: "nav-coaches" },
  ];

  const viewedSlug = location.pathname.match(/^\/workshop\/shops\/([^/]+)/)?.[1] || location.pathname.match(/^\/shops\/([^/]+)/)?.[1];
  const shopSlugForNav = workshopProfile.homeShopSlug || viewedSlug;
  const viewedShop = LOCAL_SHOPS.find((x) => x.slug === shopSlugForNav);

  const shopNav = viewedShop && !["pco", "rpf"].includes(viewedShop.slug)
    ? SHOP_MODULES.map((m) => ({
      to: `/workshop/shops/${viewedShop.slug}${m.id ? `/${m.id}` : ""}`,
      label: m.label,
      icon: m.icon,
      testId: `shop-nav-${m.id || "overview"}`,
      end: m.id === ""
    }))
    : [];

  const deskNav = ["pco", "rpf"].includes(workshopProfile.homeShopSlug)
    ? [officialExtras[4], officialExtras[5], officialExtras[3]]
    : [];

  const baseWorkshopNav = workshopProfile.homeShopSlug
    ? deskNav
    : [...workshopNav, ...officialExtras.slice(1).filter((x) => x.to !== "/workshop/messages" || true)];

  const userAdminNav = ["IC_TDH", "MASTER", "ADMIN"].includes(role)
    ? [{ to: "/workshop/users", label: "User Management", icon: Users, testId: "nav-users" }]
    : [];

  // Active navigation items depending on section
  const currentNav = activeSection === "operations"
    ? OPERATIONS_NAV
    : [...baseWorkshopNav, ...userAdminNav];

  const accountNav = [
    { to: "/account", label: "My Account", icon: KeyRound, testId: "nav-account" },
    { to: "/docs/signature-samples", label: "Signature Samples", icon: ShieldCheck, testId: "nav-samples" },
  ];

  const actor = actingShopSlug(role);
  const shopSectionTitle = viewedShop ? viewedShop.name : "";

  function logout() {
    window.sessionStorage.removeItem("heritagex-auth-role");
    window.sessionStorage.removeItem("heritagex-user");
    window.sessionStorage.removeItem("heritagex-api-token");
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-screen w-full bg-[#F8F9FA] overflow-hidden" data-testid="app-shell">
      {/* Mobile backdrop */}
      {mobileMenu && (
        <button
          className="fixed inset-0 z-30 bg-black/35 md:hidden"
          onClick={() => setMobileMenu(false)}
          aria-label="Close menu"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed z-40 h-full flex-shrink-0 bg-[#0F2747] text-white flex flex-col transition-all duration-300 md:static ${mobileMenu ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          } ${isCollapsed ? "w-20" : "w-64"}`}
        data-testid="sidebar"
      >
        {/* Brand Header */}
        <div className={`h-16 border-b border-white/10 flex items-center ${isCollapsed ? "justify-center px-0" : "px-5 gap-3"}`}>
          <div className="h-10 w-10 rounded-lg bg-white flex-shrink-0 flex items-center justify-center p-1 shadow-sm">
            <DhrLogo className="h-8 w-auto" color="#0F2747" />
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden whitespace-nowrap">
              <div className="text-[15px] font-bold tracking-tight leading-tight">HeritageX</div>
              <div className="text-[10px] uppercase tracking-widest text-white/60">
                {activeSection === "operations" ? "DHR • Locomotive Twin" : "DHR • Workshop Control"}
              </div>
            </div>
          )}
        </div>

        {/* Section Segmented Switcher (Sidebar Top) */}
        <div className={`p-2.5 border-b border-white/10 ${isCollapsed ? "px-1.5" : "px-3"}`} data-testid="section-switcher">
          <div className="flex items-center bg-[#071629] p-1 rounded-lg border border-white/10">
            <button
              type="button"
              data-testid="switcher-operations"
              onClick={() => handleSectionSwitch("operations")}
              title={
                !OPERATIONS_ENABLED
                  ? "Operations (Locked in this phase)"
                  : !canAccessOperations
                    ? "Workshop only role"
                    : "Switch to Operations"
              }
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${activeSection === "operations"
                  ? "bg-[#C89B3C] text-[#0F2747] shadow-sm"
                  : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
            >
              <Train className="w-3.5 h-3.5 flex-shrink-0" />
              {!isCollapsed && (
                <span className="truncate flex items-center gap-1">
                  Operations
                  {!OPERATIONS_ENABLED && <Lock className="w-3 h-3 text-amber-300" />}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="switcher-workshop"
              onClick={() => handleSectionSwitch("workshop")}
              title="Switch to Workshop"
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${activeSection === "workshop"
                  ? "bg-[#C89B3C] text-[#0F2747] shadow-sm"
                  : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
            >
              <Wrench className="w-3.5 h-3.5 flex-shrink-0" />
              {!isCollapsed && <span className="truncate">Workshop</span>}
            </button>
          </div>
        </div>

        {/* Main Nav Items */}
        <nav className="flex-1 overflow-y-auto py-3 hide-scrollbar overflow-x-hidden">
          {!isCollapsed && (
            <div className="px-5 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
              {activeSection === "operations" ? "Locomotive Fleet" : "Workshop Workspace"}
            </div>
          )}

          {currentNav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              onClick={() => setMobileMenu(false)}
              data-testid={n.testId}
              title={isCollapsed ? n.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 py-2.5 font-medium border-l-2 transition-colors ${isCollapsed ? "justify-center px-0 text-center" : "px-5 text-[13px]"
                } ${isActive
                  ? "bg-white/5 border-[#C89B3C] text-white"
                  : "border-transparent text-white/70 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <n.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2} />
              {!isCollapsed && <span className="whitespace-nowrap">{n.label}</span>}
            </NavLink>
          ))}

          {/* Shop Module Sub-navigation (when in a shop under Workshop) */}
          {activeSection === "workshop" && shopNav.length > 0 && (
            <>
              {!isCollapsed && (
                <div className="mt-3 border-t border-white/10 px-5 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#C89B3C]">
                  {shopSectionTitle}
                </div>
              )}
              {shopNav.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={() => setMobileMenu(false)}
                  data-testid={n.testId}
                  title={isCollapsed ? n.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 py-2.5 font-medium border-l-2 transition-colors ${isCollapsed ? "justify-center px-0 text-center" : "px-5 text-[13px]"
                    } ${isActive
                      ? "bg-white/5 border-[#C89B3C] text-white"
                      : "border-transparent text-white/70 hover:text-white hover:bg-white/5"
                    }`
                  }
                >
                  <n.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2} />
                  {!isCollapsed && <span className="whitespace-nowrap">{n.label}</span>}
                </NavLink>
              ))}
            </>
          )}

          {/* Shared Secondary Nav (My Account, Visual Samples) */}
          <div className="mt-4 border-t border-white/10 pt-2">
            {!isCollapsed && (
              <div className="px-5 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
                Shared Desk
              </div>
            )}
            {accountNav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                onClick={() => setMobileMenu(false)}
                data-testid={n.testId}
                title={isCollapsed ? n.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 py-2 font-medium border-l-2 transition-colors ${isCollapsed ? "justify-center px-0 text-center" : "px-5 text-[12px]"
                  } ${isActive
                    ? "bg-white/5 border-[#C89B3C] text-white"
                    : "border-transparent text-white/60 hover:text-white hover:bg-white/5"
                  }`
                }
              >
                <n.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2} />
                {!isCollapsed && <span className="whitespace-nowrap">{n.label}</span>}
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Footer Area */}
        <div className={`py-4 border-t border-white/10 text-[11px] text-white/50 ${isCollapsed ? "text-center px-0 flex justify-center" : "px-5"}`}>
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[#28A745] flex-shrink-0" />
                <span className="whitespace-nowrap">System nominal</span>
              </div>
              <div className="mt-1 whitespace-nowrap">
                {activeSection === "workshop" ? workshopProfile.designation : "DHR Operations Hub"} • {new Date().getFullYear()}
              </div>
              <button
                onClick={logout}
                className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-white/70 hover:text-white transition-colors"
                data-testid="sidebar-logout"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <button
              onClick={logout}
              className="text-white/60 hover:text-white"
              aria-label="Logout"
              data-testid="sidebar-logout-collapsed"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 h-full flex flex-col overflow-hidden">
        {/* Topbar */}
        <header
          className="h-16 border-b border-[#E9ECEF] bg-white flex items-center justify-between px-6 md:px-8 flex-shrink-0"
          data-testid="topbar"
        >
          <div className="flex items-center gap-4">
            <button
              onClick={() => (window.innerWidth < 768 ? setMobileMenu(!mobileMenu) : setIsCollapsed(!isCollapsed))}
              className="p-1.5 -ml-2 rounded-lg hover:bg-[#F8F9FA] text-[#0F2747] transition-colors"
              aria-label="Toggle Sidebar"
              data-testid="sidebar-toggle"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <div className="text-[11px] uppercase tracking-widest text-[#495057] font-semibold flex items-center gap-2">
                <span>{activeSection === "operations" ? "DHR Operations" : "DHR Workshop"}</span>
                {activeSection === "operations" && !OPERATIONS_ENABLED && (
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-bold">
                    Phase 1 Locked
                  </span>
                )}
              </div>
              <h1 className="text-lg font-bold text-[#0F2747] tracking-tight leading-tight" data-testid="page-title">
                {pageTitle(location.pathname)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            {/* Mobile Section Switcher */}
            <div className="flex md:hidden items-center bg-[#F1F3F5] p-0.5 rounded-lg border border-[#E9ECEF]" data-testid="mobile-switcher">
              <button
                type="button"
                onClick={() => handleSectionSwitch("operations")}
                className={`px-2 py-1 rounded text-[11px] font-bold ${activeSection === "operations" ? "bg-[#0F2747] text-white shadow-sm" : "text-[#495057]"
                  }`}
              >
                Ops
              </button>
              <button
                type="button"
                onClick={() => handleSectionSwitch("workshop")}
                className={`px-2 py-1 rounded text-[11px] font-bold ${activeSection === "workshop" ? "bg-[#0F2747] text-white shadow-sm" : "text-[#495057]"
                  }`}
              >
                Shop
              </button>
            </div>

            {/* Global Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#495057] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                data-testid="global-search"
                placeholder={activeSection === "operations" ? "Search loco no., inspection ID…" : "Search asset, WO, component…"}
                className="hidden sm:block w-64 md:w-72 pl-9 h-9 bg-[#F8F9FA] border-[#E9ECEF] rounded-lg text-sm"
              />
            </div>

            <LiveDateTime />

            {/* Notification Bell */}
            <NotificationBell shopId={actor} />

            {/* User Profile Pill */}
            <div
              onClick={() => navigate("/account")}
              className="flex items-center gap-3 pl-3 md:pl-4 border-l border-[#E9ECEF] cursor-pointer group"
              title="View My Account"
            >
              <div className="text-right leading-tight hidden sm:block">
                <div className="text-[13px] font-semibold text-[#0F2747] group-hover:text-[#C89B3C] transition-colors">
                  {workshopProfile.name}
                </div>
                <div className="text-[11px] text-[#495057]">
                  {workshopProfile.designation} • {workshopProfile.department}
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#0F2747] text-white flex items-center justify-center text-sm font-semibold group-hover:bg-[#C89B3C] group-hover:text-[#0F2747] transition-colors">
                {workshopProfile.initials || "RC"}
              </div>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8" data-testid="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
