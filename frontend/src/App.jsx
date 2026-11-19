import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useParams } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Layout from "@/components/Layout";

// Operations Pages
import Dashboard from "@/pages/Dashboard";
import FleetDirectory from "@/pages/FleetDirectory";
import SteamFleet from "@/pages/SteamFleet";
import DieselFleet from "@/pages/DieselFleet";
import RegisterLocomotive from "@/pages/RegisterLocomotive";
import DailyInspection from "@/pages/DailyInspection";
import AIDiagnosis from "@/pages/AIDiagnosis";
import LiveMonitoring from "@/pages/LiveMonitoring";
import DigitalHealthPassport from "@/pages/DigitalHealthPassport";
import MaintenanceHistory from "@/pages/MaintenanceHistory";
import Reports from "@/pages/Reports";
import FleetAnalytics from "@/pages/FleetAnalytics";
import Settings from "@/pages/Settings";
import LocomotiveProfile from "@/pages/LocomotiveProfile";

// Workshop Pages
import WorkshopPage from "@/pages/WorkshopPage";
import ShopsPage from "@/pages/ShopsPage";
import ShopDetail from "@/pages/ShopDetail";
import GlobalModulePage from "@/pages/GlobalModulePage";
import CoachesPage from "@/pages/CoachesPage";
import CoachesImportPage from "@/pages/CoachesImportPage";
import SigningDesk from "@/pages/SigningDesk";
import CoachPassport from "@/pages/CoachPassport";
import UserManagement from "@/pages/UserManagement";

// Shared Pages
import MyAccount from "@/pages/MyAccount";
import OperationsLocked from "@/pages/OperationsLocked";
import SignatureSamples from "@/pages/SignatureSamples";
import LoginPage from "@/pages/LoginPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";

import { getProfile } from "@/lib/rbac";
import { OPERATIONS_ENABLED, isSectionAllowed } from "@/config/sections";

const AUTH_KEY = "heritagex-auth-role";

function isAuthenticated() {
  return Boolean(window.sessionStorage.getItem(AUTH_KEY));
}

/** Determines coach home for a given role */
function getCoachHome(role) {
  const profile = getProfile(role);
  if (["pco", "rpf"].includes(profile?.homeShopSlug)) return "/workshop/signing";
  if (profile?.homeShopSlug) return `/workshop/shops/${profile.homeShopSlug}`;
  return "/workshop";
}

function ProtectedLayoutRoute() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <Layout />;
}

/**
 * OperationsRoute – guards all /operations/* pages.
 * - When OPERATIONS_ENABLED is false: renders the OperationsLocked landing page.
 * - When true: checks role permission; unauthorized roles are redirected to workshop.
 */
function OperationsRoute() {
  const role = window.sessionStorage.getItem(AUTH_KEY);
  if (!OPERATIONS_ENABLED) {
    return <OperationsLocked />;
  }
  if (!isSectionAllowed(role, "operations")) {
    return <Navigate to={getCoachHome(role)} replace />;
  }
  return <Outlet />;
}

function WorkshopRoute() {
  const role = window.sessionStorage.getItem(AUTH_KEY);
  const profile = getProfile(role);
  return profile ? <Outlet /> : <Navigate to="/login" replace />;
}

/** User Management: only IC/TDH and MASTER / ADMIN */
function UserAdminRoute() {
  const role = window.sessionStorage.getItem(AUTH_KEY);
  return ["IC_TDH", "MASTER", "ADMIN"].includes(role) ? <Outlet /> : <Navigate to={getCoachHome(role)} replace />;
}

function RootRedirect() {
  const role = window.sessionStorage.getItem(AUTH_KEY);
  if (!role) return <Navigate to="/login" replace />;

  const savedSection = localStorage.getItem("heritagex-active-section");
  if (savedSection === "operations" && OPERATIONS_ENABLED && isSectionAllowed(role, "operations")) {
    return <Navigate to="/operations/dashboard" replace />;
  }
  return <Navigate to={getCoachHome(role)} replace />;
}

// Dynamic redirect helpers for legacy URLs with parameters
function RedirectLocomotive() {
  const { id } = useParams();
  return <Navigate to={`/operations/locomotive/${id}`} replace />;
}

function RedirectShop() {
  const { shopId } = useParams();
  return <Navigate to={`/workshop/shops/${shopId}`} replace />;
}

function RedirectShopModule() {
  const { shopId, module } = useParams();
  return <Navigate to={`/workshop/shops/${shopId}/${module}`} replace />;
}

function RedirectCoachPassport() {
  const { id } = useParams();
  return <Navigate to={`/workshop/coach-passport/${id}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Authenticated application shell */}
        <Route element={<ProtectedLayoutRoute />}>
          {/* ── OPERATIONS SECTION ────────────────────────────────────────── */}
          <Route path="/operations" element={<OperationsRoute />}>
            <Route index element={<Navigate to="/operations/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="fleet" element={<FleetDirectory />} />
            <Route path="fleet/steam" element={<SteamFleet />} />
            <Route path="fleet/diesel" element={<DieselFleet />} />
            <Route path="fleet/register" element={<RegisterLocomotive />} />
            <Route path="locomotive/:id" element={<LocomotiveProfile />} />
            <Route path="inspection" element={<DailyInspection />} />
            <Route path="ai-diagnosis" element={<AIDiagnosis />} />
            <Route path="live" element={<LiveMonitoring />} />
            <Route path="passport" element={<DigitalHealthPassport />} />
            <Route path="maintenance" element={<MaintenanceHistory />} />
            <Route path="reports" element={<Reports />} />
            <Route path="analytics" element={<FleetAnalytics />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          {/* ── WORKSHOP SECTION ─────────────────────────────────────────── */}
          <Route path="/workshop" element={<WorkshopRoute />}>
            <Route index element={<WorkshopPage />} />
            <Route path="shops" element={<ShopsPage />} />
            <Route path="shops/:shopId" element={<ShopDetail />} />
            <Route path="shops/:shopId/:module" element={<ShopDetail />} />
            <Route path="messages" element={<GlobalModulePage module="coordination" />} />
            <Route path="memos" element={<GlobalModulePage module="memos" />} />
            <Route path="calendar" element={<GlobalModulePage module="calendar" />} />
            <Route path="signing" element={<SigningDesk />} />
            <Route path="coach-passport/:id" element={<CoachPassport />} />
            <Route path="coaches" element={<CoachesPage />} />
            <Route path="coaches/import" element={<CoachesImportPage />} />
            <Route element={<UserAdminRoute />}>
              <Route path="users" element={<UserManagement />} />
            </Route>
            {/* Workshop tabs fallback */}
            <Route path=":section" element={<WorkshopPage />} />
          </Route>

          {/* ── SHARED DESK ──────────────────────────────────────────────── */}
          <Route path="/account" element={<MyAccount />} />
          <Route path="/docs/signature-samples" element={<SignatureSamples />} />

          {/* ── LEGACY URL REDIRECTS (Zero broken bookmarks or 404s) ──────── */}
          {/* Operations legacy redirects */}
          <Route path="/dashboard" element={<Navigate to="/operations/dashboard" replace />} />
          <Route path="/fleet" element={<Navigate to="/operations/fleet" replace />} />
          <Route path="/fleet/steam" element={<Navigate to="/operations/fleet/steam" replace />} />
          <Route path="/fleet/diesel" element={<Navigate to="/operations/fleet/diesel" replace />} />
          <Route path="/fleet/register" element={<Navigate to="/operations/fleet/register" replace />} />
          <Route path="/locomotive/:id" element={<RedirectLocomotive />} />
          <Route path="/inspection" element={<Navigate to="/operations/inspection" replace />} />
          <Route path="/ai-diagnosis" element={<Navigate to="/operations/ai-diagnosis" replace />} />
          <Route path="/live" element={<Navigate to="/operations/live" replace />} />
          <Route path="/passport" element={<Navigate to="/operations/passport" replace />} />
          <Route path="/maintenance" element={<Navigate to="/operations/maintenance" replace />} />
          <Route path="/reports" element={<Navigate to="/operations/reports" replace />} />
          <Route path="/analytics" element={<Navigate to="/operations/analytics" replace />} />
          <Route path="/settings" element={<Navigate to="/operations/settings" replace />} />

          {/* Workshop legacy redirects */}
          <Route path="/shops" element={<Navigate to="/workshop/shops" replace />} />
          <Route path="/shops/:shopId" element={<RedirectShop />} />
          <Route path="/shops/:shopId/:module" element={<RedirectShopModule />} />
          <Route path="/messages" element={<Navigate to="/workshop/messages" replace />} />
          <Route path="/memos" element={<Navigate to="/workshop/memos" replace />} />
          <Route path="/calendar" element={<Navigate to="/workshop/calendar" replace />} />
          <Route path="/signing" element={<Navigate to="/workshop/signing" replace />} />
          <Route path="/coaches" element={<Navigate to="/workshop/coaches" replace />} />
          <Route path="/coaches/import" element={<Navigate to="/workshop/coaches/import" replace />} />
          <Route path="/coach-passport/:id" element={<RedirectCoachPassport />} />
          <Route path="/users" element={<Navigate to="/workshop/users" replace />} />
        </Route>

        {/* Global Catch-all */}
        <Route path="*" element={<RootRedirect />} />
      </Routes>
      <Toaster position="top-right" />
    </BrowserRouter>
  );
}
