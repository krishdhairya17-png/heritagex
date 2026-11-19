import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import CSVImporter from "@/components/coaches/CSVImporter";

export default function CoachesImportPage() {
  const role = window.sessionStorage.getItem("heritagex-auth-role");
  const canImport = role === "MASTER" || role === "DME";
  if (!canImport) return <section className="rounded-xl border border-amber-200 bg-amber-50 p-8 text-center"><ShieldCheck className="mx-auto h-8 w-8 text-amber-700"/><h2 className="mt-3 text-xl font-bold text-[#0F2747]">Administrator access required</h2><p className="mt-2 text-sm text-[#6C757D]">Only Master or DME demo roles may import the central coach register.</p><Link to="/workshop/coaches" className="mt-5 inline-block text-sm font-bold text-[#0F2747] hover:underline">Back to coach holding</Link></section>;
  return <section className="mx-auto max-w-5xl space-y-6"><div><Link to="/workshop/coaches" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F2747] hover:underline"><ArrowLeft className="h-4 w-4"/> Coach holding</Link><h2 className="mt-3 text-2xl font-bold text-[#0F2747]">Import coach holding register</h2><p className="mt-1 text-sm text-[#6C757D]">Preview and validate the supplied CSV before it is added to the shared register. Existing coach numbers are updated.</p></div><CSVImporter onImported={() => {}} /></section>;
}
