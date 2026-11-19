import { NavLink, useNavigate } from "react-router-dom";
import DhrLogo from "@/components/DhrLogo";
import { clearApiToken } from "@/services/apiClient";
import {
  LayoutDashboard, Database, Flame, Truck, PlusCircle, ClipboardCheck,
  Brain, Activity, ShieldCheck, Wrench, FileText, BarChart3,
  Settings as SettingsIcon, Train, LogOut
} from "lucide-react";

const AUTH_KEY = "heritagex-auth-role";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testId: "nav-dashboard" },
  { to: "/fleet", label: "Fleet Directory", icon: Database, testId: "nav-fleet" },
  { to: "/fleet/steam", label: "Steam Fleet", icon: Flame, testId: "nav-steam" },
  { to: "/fleet/diesel", label: "Diesel Fleet", icon: Truck, testId: "nav-diesel" },
  { to: "/fleet/register", label: "Register Locomotive", icon: PlusCircle, testId: "nav-register" },
  { to: "/inspection", label: "Daily Inspection", icon: ClipboardCheck, testId: "nav-inspection" },
  { to: "/ai-diagnosis", label: "AI Diagnosis", icon: Brain, testId: "nav-ai" },
  { to: "/live", label: "Live Monitoring", icon: Activity, testId: "nav-live" },
  { to: "/passport", label: "Digital Health Passport", icon: ShieldCheck, testId: "nav-passport" },
  { to: "/maintenance", label: "Maintenance History", icon: Wrench, testId: "nav-maintenance" },
  { to: "/reports", label: "Reports", icon: FileText, testId: "nav-reports" },
  { to: "/analytics", label: "Fleet Analytics", icon: BarChart3, testId: "nav-analytics" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testId: "nav-settings" },
];

export default function Sidebar() {
  const navigate = useNavigate();

  function handleLogout() {
    sessionStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem("heritagex-user");
    clearApiToken(); // the backend session must end with the login, or the next user would inherit this token
    navigate("/login");
  }

  return (
    <aside className="w-64 h-full flex-shrink-0 bg-[#0F2747] text-white flex flex-col" data-testid="sidebar">
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center p-1">
          <DhrLogo className="h-8 w-auto" color="#0F2747" />
        </div>
        <div>
          <div className="text-[15px] font-bold tracking-tight leading-tight">HeritageX</div>
          <div className="text-[10px] uppercase tracking-widest text-white/60">DHR • Digital Twin</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-3 hide-scrollbar">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/dashboard"}
            data-testid={n.testId}
            className={({ isActive }) =>
              `flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium border-l-2 transition-colors ${
                isActive
                  ? "bg-white/5 border-[#C89B3C] text-white"
                  : "border-transparent text-white/70 hover:text-white hover:bg-white/5"
              }`
            }
          >
            <n.icon className="w-4 h-4" strokeWidth={2} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="px-5 py-4 border-t border-white/10">
        <div className="text-[11px] text-white/50">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#28A745]" />
            System nominal
          </div>
          <div className="mt-1">v1.0.0 · {new Date().getFullYear()}</div>
        </div>
        <button
          onClick={handleLogout}
          data-testid="logout-btn"
          className="mt-3 flex items-center gap-2 text-[12px] text-white/50 hover:text-white/80 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
