import { Link } from "react-router-dom";
import { Lock, Building2 } from "lucide-react";
import DhrLogo from "@/components/DhrLogo";

export default function OperationsLocked() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center" data-testid="operations-locked">
      <div className="mx-auto max-w-md rounded-2xl border border-[#dfe6ee] bg-white p-8 shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-700">
          <Lock className="h-7 w-7" />
        </div>
        <div className="mb-2 flex items-center justify-center gap-2">
          <DhrLogo className="h-6 w-auto" color="#0F2747" />
          <span className="text-xs font-bold tracking-widest uppercase text-[#66788a]">Under Progress</span>
        </div>
        <h2 className="text-xl font-bold text-[#0F2747] mb-2">Operations is currently locked</h2>
        <p className="text-[13px] text-[#495057] leading-relaxed mb-6">
          The Operations section is under active progress and locked for all users.
          All carriage overhaul, workshop control, and shop workflows remain fully active.
        </p>
        <Link
          to="/workshop"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F2747] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1b3d6b] transition-colors"
        >
          <Building2 className="h-4 w-4" /> Go to Workshop Control
        </Link>
      </div>
    </div>
  );
}

