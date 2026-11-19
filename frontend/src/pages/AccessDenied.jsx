import { Link, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/rbac";

export default function AccessDenied() {
  const { user } = useAuth();
  const location = useLocation();
  return <div className="max-w-2xl mx-auto mt-16 rounded-2xl border border-[#DC3545]/30 bg-white p-8 text-center shadow-sm">
    <ShieldAlert className="mx-auto h-11 w-11 text-[#DC3545]" />
    <h2 className="mt-4 text-xl font-bold text-[#0F2747]">Access restricted</h2>
    <p className="mt-2 text-sm text-[#495057]">Your current role does not have permission to open <code>{location.pathname}</code>.</p>
    <p className="mt-3 text-xs text-[#495057]">Role: {user?.label} · Unit: {user?.unit}</p>
    <Link to={user?.home || "/dashboard"} className="mt-6 inline-flex rounded-lg bg-[#0F2747] px-4 py-2 text-sm font-semibold text-white">Return to my dashboard</Link>
  </div>;
}
