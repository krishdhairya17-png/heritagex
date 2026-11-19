import { useState, useEffect, useMemo } from "react";
import {
  Palette,
  ShieldCheck,
  Clock,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Printer,
  ChevronRight,
  Droplets,
  Layers,
  Wrench,
  Boxes,
  Lock,
  ArrowRight,
  RefreshCw,
  Send,
  Eye,
  Info,
  ClipboardList,
  Users,
  ArrowLeftRight,
  BarChart3,
  CalendarDays as CalendarCheck
} from "lucide-react";
import apiClient from "@/services/apiClient";
import { currentRole, currentUser } from "@/lib/identity";
import { printForm } from "@/lib/printForm";
import DailyWorkModule from "@/components/shopmodules/DailyWorkModule";
import WorkingDaysBanner from "@/components/shopmodules/WorkingDaysBanner";

const PROCEDURES_INFO = {
  A: {
    name: "Procedure A (Heavy POH / Bare Metal)",
    ref: "Manual §1108",
    stages: 9,
    description: "Intensive 9-stage procedure for extensive corrosion, wooden-bodied stock, or 48–54 month heavy POH cycle.",
    badge: "bg-purple-100 text-purple-800 border-purple-300"
  },
  C: {
    name: "Procedure C (Standard MOH / Light POH)",
    ref: "Manual §1109",
    stages: 5,
    description: "5-stage maintenance painting for MOH and intermediate POH overhauls with sound base paint.",
    badge: "bg-blue-100 text-blue-800 border-blue-300"
  },
  TOUCHUP: {
    name: "Touch-up & Lettering Only",
    ref: "Manual §1101",
    stages: 2,
    description: "Localised touch-up, lettering refresh, and marking.",
    badge: "bg-amber-100 text-amber-800 border-amber-300"
  }
};

const PNT_ENTRY_LABELS = [
  "Body repairs complete and approved by Erecting / Carpentry",
  "Flooring complete and cured",
  "Coach swept clean of shavings, sawdust, and foreign debris",
  "No dust-producing work active in immediate area (§2009/§2010 check #10)",
  "Surfaces flat; filler re-checked for flatness and excess mastic removed",
  "Panel joints capped and bedded in mastic (overlaps >= 25 mm)",
  "Seats removed if interior walls are to be painted, otherwise protected",
  "Aluminium window frames, polished brass/chrome handrails masked (not painted)",
  "PPE confirmed available and worn (goggles, helmet, gum boots, respirators — §1102(e))"
];

const PNT_OUT_LABELS = [
  "Surface clean and smooth before painting to a gloss mirror finish (§2009/§2010)",
  "Painting, lettering and lining straight and sharp with depth of colour",
  "Dividing lines between colours straight, even, and sharp",
  "Spilled paint removed completely from other colours, formica, and glass",
  "Window glass cleaned thoroughly and all paint splashes removed",
  "Touch-ups and defect rectifications done to uniform gloss",
  "Exterior hose-pipe water-tightness test passed before release to traffic (check #13)",
  "Interior seats fitted only after interior paint and varnish are completely dry (check #11)"
];

export default function PaintShop({ initialTab = "coaches" }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [coaches, setCoaches] = useState([]);
  const [selectedCoachId, setSelectedCoachId] = useState(null);
  const [jobDetails, setJobDetails] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [colours, setColours] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Modal / Action states
  const [passwordModal, setPasswordModal] = useState({ open: false, action: null, title: "", data: {} });
  const [passwordInput, setPasswordInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Form states
  const [entryChecklist, setEntryChecklist] = useState({});
  const [outChecklist, setOutChecklist] = useState({});
  const [waterTestResult, setWaterTestResult] = useState("PASSED");
  const [waterTester, setWaterTester] = useState("");
  const [seatNumberType, setSeatNumberType] = useState("metal_disk");
  const [noticesType, setNoticesType] = useState("vinyl");

  // DFT Form
  const [dftInputs, setDftInputs] = useState([
    { location_name: "Left Side Panel", dft_um: "" },
    { location_name: "Right Side Panel", dft_um: "" },
    { location_name: "End Panel / Roof", dft_um: "" }
  ]);

  // Stage sign modal
  const [signStageModal, setSignStageModal] = useState(false);
  const [stageSignData, setStageSignData] = useState({
    stageNo: 1,
    remarks: "",
    abrasive_grade_used: "None",
    coats_applied: 1,
    petroleum_solvent_swab: false,
    paint_remover_used: "Standard Solvent Paint Stripper"
  });

  // Markings Form
  const [markingsData, setMarkingsData] = useState({
    coach_number: "",
    class_code: "I",
    compartment_words: "Passenger",
    mechanical_code: "FCZ",
    seating_capacity: 18,
    tare_weight_t: 7.5,
    carrying_capacity_t: 1.5,
    return_date: "",
    drawing_ref: "CSC-970"
  });

  // Scope Override Form
  const [scopeOverride, setScopeOverride] = useState({
    procedure_type: "C",
    decision_reason: "",
    corrosion_extensive: false
  });

  // Material Indent Modal
  const [indentModal, setIndentModal] = useState(false);
  const [indentForm, setIndentForm] = useState({ material_id: "", qty: "", remarks: "" });

  const role = currentRole();
  const user = currentUser();
  const isSse = role === "SSE_PAINT" || (role === "SSE" && (user?.shop_slug === "paint-shop" || user?.shop_slug === "painting"));

  // Fetch coach list & initial data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [coachesRes, matRes, colRes, statsRes] = await Promise.all([
        apiClient.get("/api/paint-shop/coaches").catch(() => ({ data: [] })),
        apiClient.get("/api/paint-shop/materials").catch(() => ({ data: [] })),
        apiClient.get("/api/paint-shop/colours").catch(() => ({ data: [] })),
        apiClient.get("/api/paint-shop/stats").catch(() => ({ data: null }))
      ]);

      const cList = coachesRes.data || [];
      setCoaches(cList);
      setMaterials(matRes.data || []);
      setColours(colRes.data || []);
      setStats(statsRes.data || null);

      if (cList.length > 0 && !selectedCoachId) {
        setSelectedCoachId(cList[0].coach_id);
      }
    } catch (err) {
      console.error("loadData err:", err);
      setError("Failed to load Paint Shop data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Fetch specific job details when coach changes
  const activeCoach = useMemo(() => {
    return coaches.find((c) => c.coach_id === selectedCoachId) || coaches[0] || null;
  }, [coaches, selectedCoachId]);

  const loadJobDetails = async (jobId) => {
    if (!jobId) {
      setJobDetails(null);
      return;
    }
    try {
      const res = await apiClient.get(`/api/paint-shop/jobs/${jobId}`);
      setJobDetails(res.data);
      if (res.data?.markings) {
        setMarkingsData(res.data.markings);
      } else if (res.data?.job) {
        setMarkingsData((prev) => ({
          ...prev,
          coach_number: res.data.job.coach_number,
          return_date: res.data.job.return_date_marking || "11/2027"
        }));
      }
    } catch (err) {
      console.error("loadJobDetails err:", err);
    }
  };

  useEffect(() => {
    if (activeCoach?.job_id) {
      loadJobDetails(activeCoach.job_id);
    } else {
      setJobDetails(null);
    }
  }, [activeCoach]);

  // Create or Configure Paint Job
  const handleConfigureJob = async (procType) => {
    if (!activeCoach) return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await apiClient.post("/api/paint-shop/jobs", {
        visit_id: activeCoach.visit_id,
        coach_id: activeCoach.coach_id,
        procedure_type: procType || scopeOverride.procedure_type,
        decision_reason: scopeOverride.decision_reason,
        corrosion_extensive: scopeOverride.corrosion_extensive
      });
      setSuccessMsg(`Paint Job configured with Procedure ${res.data.procedure_type}.`);
      await loadData();
      if (res.data?.id) await loadJobDetails(res.data.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to configure paint job.");
    } finally {
      setActionLoading(false);
    }
  };

  // Sign PNT-ENTRY check sheet
  const handleSignEntryCheck = async () => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/entry-check`, {
        password: passwordInput,
        sheet: entryChecklist
      });
      setPasswordModal({ open: false, action: null, title: "", data: {} });
      setPasswordInput("");
      setSuccessMsg("PNT-ENTRY check sheet signed. Coach admitted into Paint Shop.");
      await loadData();
      await loadJobDetails(jobDetails.job.id);
      setActiveTab("stages");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to sign entry gate check.");
    } finally {
      setActionLoading(false);
    }
  };

  // Start Stage
  const handleStartStage = async (stageNo, overrideReason = "") => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/stages/${stageNo}/start`, {
        override_reason: overrideReason,
        cure_override_reason: overrideReason
      });
      setSuccessMsg(`Stage ${stageNo} started successfully.`);
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      const errMsg = err.response?.data?.error || "Failed to start stage.";
      if (err.response?.status === 409) {
        // Conflict detected - prompt override
        const reason = window.prompt(`${errMsg}\n\nEnter documented override reason to proceed:`);
        if (reason) {
          handleStartStage(stageNo, reason);
          return;
        }
      }
      setError(errMsg);
    } finally {
      setActionLoading(false);
    }
  };

  // Submit DFT readings
  const handleRecordDft = async (stageNo) => {
    if (!jobDetails?.job?.id) return;
    const validReadings = dftInputs.filter((r) => r.dft_um !== "");
    if (validReadings.length < 3) {
      setError("Please provide all 3 DFT readings.");
      return;
    }
    setActionLoading(true);
    setError(null);
    try {
      const res = await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/stages/${stageNo}/readings`, {
        readings: validReadings.map((r) => ({ location_name: r.location_name, dft_um: Number(r.dft_um) }))
      });
      setSuccessMsg(`3 DFT readings recorded.${res.data.has_fail ? " Warning: One or more points below minimum spec!" : " All points compliant."}`);
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to record DFT readings.");
    } finally {
      setActionLoading(false);
    }
  };

  // Sign Stage completion
  const handleSignStage = async () => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/stages/${stageSignData.stageNo}/sign`, {
        password: passwordInput,
        remarks: stageSignData.remarks,
        abrasive_grade_used: stageSignData.abrasive_grade_used,
        coats_applied: stageSignData.coats_applied,
        petroleum_solvent_swab: stageSignData.petroleum_solvent_swab,
        paint_remover_used: stageSignData.paint_remover_used
      });
      setSignStageModal(false);
      setPasswordInput("");
      setSuccessMsg(`Stage ${stageSignData.stageNo} signed and verified.`);
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to sign stage.");
    } finally {
      setActionLoading(false);
    }
  };

  // Save Markings
  const handleSaveMarkings = async () => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/markings`, markingsData);
      setSuccessMsg("Coach lettering, tare weight and return date markings saved.");
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save coach markings.");
    } finally {
      setActionLoading(false);
    }
  };

  // Sign PNT-OUT & Water Test
  const handleSignOutgoing = async () => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/outgoing-check`, {
        password: passwordInput,
        sheet: outChecklist,
        water_tightness_test_result: waterTestResult,
        water_test_tester: waterTester || user?.name || "Paint Shop SSE",
        seat_numbers_type: seatNumberType,
        notices_type: noticesType
      });
      setPasswordModal({ open: false, action: null, title: "", data: {} });
      setPasswordInput("");
      setSuccessMsg("PNT-OUT quality check and water-tightness test passed and signed!");
      await loadData();
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to sign final outgoing check.");
    } finally {
      setActionLoading(false);
    }
  };

  // Hand-back to Erecting
  const handleHandBack = async () => {
    if (!jobDetails?.job?.id) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post(`/api/paint-shop/jobs/${jobDetails.job.id}/hand-back`);
      setSuccessMsg("Coach handed back to Erecting Shop for seat installation and final assembly.");
      await loadData();
      await loadJobDetails(jobDetails.job.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to hand back coach.");
    } finally {
      setActionLoading(false);
    }
  };

  // Indent Material
  const handleIndentMaterial = async () => {
    if (!indentForm.material_id || !indentForm.qty) {
      setError("Select a material and enter quantity.");
      return;
    }
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.post("/api/paint-shop/materials/indent", indentForm);
      setIndentModal(false);
      setIndentForm({ material_id: "", qty: "", remarks: "" });
      setSuccessMsg("Material indent requisition submitted to General Administration & Stores.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit indent.");
    } finally {
      setActionLoading(false);
    }
  };

  // Print Paint Job Card
  const handlePrintJobCard = () => {
    if (!jobDetails?.job) return;
    const j = jobDetails.job;
    const stagesHtml = (jobDetails.stageRecords || [])
      .map(
        (s) => `
        <tr>
          <td><b>Stage ${s.stage_no}</b></td>
          <td>${s.stage_name}</td>
          <td>${s.status}</td>
          <td>${s.coats_applied || 1} coat(s)</td>
          <td>${s.signed_by_name || "—"}</td>
          <td>${s.signed_at ? s.signed_at.slice(0, 16) : "Pending"}</td>
        </tr>
      `
      )
      .join("");

    printForm({
      title: `Paint Shop Job Card — Coach ${j.coach_number}`,
      clause: `Procedure ${j.procedure_type} (${PROCEDURES_INFO[j.procedure_type]?.ref || "Manual Ch. 11"})`,
      body: `
        <table>
          <tbody>
            <tr><th>Coach Number</th><td>${j.coach_number}</td><th>Visit / Schedule</th><td>${j.visit_type || "MOH"} (${j.visit_no || "—"})</td></tr>
            <tr><th>Procedure</th><td>Procedure ${j.procedure_type}</td><th>Status</th><td>${j.status}</td></tr>
            <tr><th>Return Date Marking</th><td><b>${j.return_date_marking || "—"}</b></td><th>Water Tightness Test</th><td>${j.water_tightness_test_result || "Pending"}</td></tr>
          </tbody>
        </table>
        <h4 style="margin-top:16px; margin-bottom:8px;">Sequential Stage Log & Sign-Offs</h4>
        <table>
          <thead>
            <tr><th>Stage</th><th>Description</th><th>Status</th><th>Coats</th><th>Signed By</th><th>Timestamp</th></tr>
          </thead>
          <tbody>
            ${stagesHtml}
          </tbody>
        </table>
        <p class="nb" style="margin-top:16px;">This record constitutes the statutory Paint Shop Job Card pursuant to DHR Carriage & Wagon Operating and Maintenance Manual Chapter 11.</p>
      `
    });
  };

  return (
    <div className="space-y-6" data-testid="paint-shop-module">
      {/* Top Banner / Header */}
      <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F2747] text-white shadow">
              <Palette className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#0F2747]">Paint Shop</h1>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 border border-amber-300">
                  Shop Code: PNT (Ch. 11)
                </span>
                {isSse && (
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    SSE Authorized
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748B]">
                Darjeeling Himalayan Railway · Tindharia Workshop · Mechanical Dept · C&W Manual Compliance
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handlePrintJobCard()}
              disabled={!jobDetails?.job}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F2747] hover:bg-slate-50 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" /> Print Job Card
            </button>
            <button
              onClick={() => setIndentModal(true)}
              disabled={!isSse}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2747] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              <Boxes className="h-4 w-4 text-amber-400" /> Indent Stores
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-1 border-b border-[#E2E8F0] pt-2 text-xs font-medium">
          {[
            { id: "coaches", label: "Coaches & Pipeline", icon: Layers },
            { id: "entry", label: "Entry Gate (PNT-ENTRY)", icon: ShieldCheck },
            { id: "stages", label: "Sequential Stage Tracker", icon: Clock },
            { id: "colours", label: "Colour Scheme Master", icon: Palette },
            { id: "markings", label: "Lettering & Markings (CSC-970)", icon: FileText },
            { id: "outgoing", label: "Final Quality & Water Test", icon: Droplets },
            { id: "materials", label: "Materials & Stores", icon: Boxes },
            { id: "stats", label: "Shop Statistics", icon: Wrench },
            { id: "dwr", label: "Daily Work Report", icon: ClipboardList },
            { id: "technicians", label: "Technicians", icon: Users },
            { id: "loans", label: "Loans (Dropbox)", icon: ArrowLeftRight },
            { id: "attendance", label: "Attendance", icon: CalendarCheck },
            { id: "shopstats", label: "Labour Statistics", icon: BarChart3 }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 transition-colors ${
                  active
                    ? "border-[#0F2747] text-[#0F2747] font-bold"
                    : "border-transparent text-[#64748B] hover:text-[#0F2747]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#0F2747]" : "text-[#94A3B8]"}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <WorkingDaysBanner />

      {/* Alert Notices */}
      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Operation Restricted / Check Failed</p>
            <p className="mt-0.5">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-800 text-xs font-bold">
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Action Verified</p>
            <p className="mt-0.5">{successMsg}</p>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-800 text-xs font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Coach Selector Bar */}
      <div className="flex items-center gap-2 overflow-x-auto rounded-lg border border-[#CBD5E1] bg-slate-50 p-2 text-xs">
        <span className="font-bold text-[#0F2747] px-2 whitespace-nowrap">Active Coach:</span>
        {coaches.map((c) => {
          const selected = c.coach_id === selectedCoachId;
          return (
            <button
              key={c.coach_id}
              onClick={() => setSelectedCoachId(c.coach_id)}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 transition-all whitespace-nowrap ${
                selected
                  ? "bg-[#0F2747] text-white font-bold shadow-sm"
                  : "bg-white text-[#475569] hover:bg-slate-200 border border-[#E2E8F0]"
              }`}
            >
              <span>Coach #{c.coach_number}</span>
              <span
                className={`rounded px-1.5 py-0.2 text-[10px] ${
                  selected ? "bg-amber-400 text-[#0F2747]" : "bg-slate-100 text-[#64748B]"
                }`}
              >
                {c.paint_status || "Awaiting"}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT 1: Coaches & Pipeline */}
      {activeTab === "coaches" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Active Coach Info Card */}
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-bold text-[#0F2747]">Coach #{activeCoach?.coach_number || "—"}</h3>
                <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                  {activeCoach?.coach_type || "FCZ"}
                </span>
              </div>
              <div className="text-xs space-y-2 text-[#475569]">
                <p><b>Built Year:</b> {activeCoach?.built_year || "—"} {activeCoach?.heritage_listed ? "(UNESCO Heritage)" : ""}</p>
                <p><b>Workshop Visit:</b> {activeCoach?.visit_no || "—"} ({activeCoach?.visit_type || "MOH"})</p>
                <p><b>Current Stage:</b> Stage {jobDetails?.job?.current_stage || 0} of {jobDetails?.job?.procedure_type === "A" ? 9 : 5}</p>
                <p><b>Paint Status:</b> <span className="font-bold text-[#0F2747]">{jobDetails?.job?.status || activeCoach?.paint_status || "Awaiting Setup"}</span></p>
              </div>

              {/* Recommendation Box */}
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs space-y-1.5">
                <p className="font-bold text-amber-900 flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-amber-700" /> Scope Recommendation Engine (§1101)
                </p>
                <p className="text-amber-800">
                  Recommended: <b>Procedure {jobDetails?.job?.recommended_procedure || "C"}</b>
                </p>
                <p className="text-[11px] text-amber-700">
                  Reason: {jobDetails?.job?.recommendation_reason || "Standard intermediate MOH/POH schedule."}
                </p>
              </div>
            </div>

            {/* Scope Decision & Overrides */}
            <div className="md:col-span-2 rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-4">
              <h3 className="font-bold text-[#0F2747] flex items-center gap-2">
                <Wrench className="h-4 w-4 text-amber-500" /> Overhaul Painting Schedule Decision
              </h3>
              <p className="text-xs text-[#64748B]">
                MOH and alternate POH overhauls require <b>Procedure C</b> (5 stages). Wooden-bodied coaches, coaches with extensive corrosion, or heavy POH cycles (48–54 months) mandate <b>Procedure A</b> (9 stages, stripped back to bare metal) (§1101, §1108, §1109).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {Object.entries(PROCEDURES_INFO).map(([code, p]) => {
                  const isCurrent = (jobDetails?.job?.procedure_type || "C") === code;
                  return (
                    <div
                      key={code}
                      className={`rounded-lg border p-3.5 space-y-2 cursor-pointer transition-all ${
                        isCurrent
                          ? "border-[#0F2747] bg-slate-50 ring-1 ring-[#0F2747]"
                          : "border-[#E2E8F0] hover:border-slate-300"
                      }`}
                      onClick={() => setScopeOverride((prev) => ({ ...prev, procedure_type: code }))}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-[#0F2747]">{p.name}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${p.badge}`}>
                          {p.stages} Stages
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">{p.description}</p>
                      <div className="text-[10px] font-medium text-slate-500">{p.ref}</div>
                    </div>
                  );
                })}
              </div>

              {/* Scope Override Form */}
              <div className="rounded-lg border border-[#E2E8F0] bg-slate-50 p-3 text-xs space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="corrosion_flag"
                    checked={scopeOverride.corrosion_extensive}
                    onChange={(e) => setScopeOverride((prev) => ({ ...prev, corrosion_extensive: e.target.checked }))}
                    className="rounded text-[#0F2747]"
                  />
                  <label htmlFor="corrosion_flag" className="font-semibold text-[#0F2747]">
                    Extensive corrosion detected on shell (forces Procedure A strip to bare metal)
                  </label>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                    Override Reason (Mandatory if diverging from recommendation):
                  </label>
                  <input
                    type="text"
                    value={scopeOverride.decision_reason}
                    onChange={(e) => setScopeOverride((prev) => ({ ...prev, decision_reason: e.target.value }))}
                    placeholder="e.g. Extensive localized rust requiring bare metal strip approved by ADME"
                    className="w-full rounded border border-[#CBD5E1] bg-white p-2 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => handleConfigureJob(scopeOverride.procedure_type)}
                    disabled={!isSse || actionLoading}
                    className="rounded bg-[#0F2747] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
                  >
                    Confirm Scope Decision
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 2: Entry Gate Check (PNT-ENTRY) */}
      {activeTab === "entry" && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F2747]">PNT-ENTRY Gate Check Sheet</h2>
              <p className="text-xs text-[#64748B]">
                Manual §1101(3), §1102(e), §2009/§2010 check #10. All check points must be satisfied prior to admittance into Paint Shop.
              </p>
            </div>
            <span
              className={`rounded px-2.5 py-1 text-xs font-bold ${
                jobDetails?.job?.status !== "AWAITING_ENTRY"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {jobDetails?.job?.status !== "AWAITING_ENTRY" ? "Admitted & Signed" : "Awaiting Entry Sign-off"}
            </span>
          </div>

          <div className="space-y-3">
            {PNT_ENTRY_LABELS.map((label, idx) => {
              const checked = !!entryChecklist[`item_${idx}`];
              return (
                <label
                  key={idx}
                  className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] p-3 text-xs hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={jobDetails?.job?.status !== "AWAITING_ENTRY" || !isSse}
                    onChange={(e) =>
                      setEntryChecklist((prev) => ({ ...prev, [`item_${idx}`]: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F2747]"
                  />
                  <div className="flex-1">
                    <p className={`font-medium ${checked ? "text-[#0F2747]" : "text-[#475569]"}`}>
                      {idx + 1}. {label}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          {jobDetails?.job?.status === "AWAITING_ENTRY" && (
            <div className="rounded-lg bg-slate-50 border border-[#CBD5E1] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-[#64748B]">
                Electronic signature with password verification will commit this admission record to the audit trail.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  placeholder="Password confirmation"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                />
                <button
                  onClick={handleSignEntryCheck}
                  disabled={!isSse || actionLoading || !passwordInput}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2747] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5 text-amber-400" /> Sign & Admit Coach
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT 3: Sequential Stage Tracker */}
      {activeTab === "stages" && (
        <div className="space-y-6">
          {/* Conflict Guard Warning if detected */}
          {jobDetails?.conflict?.has_conflict && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Planning Conflict Guard: Open Mechanical / Dust-Producing Lines
              </div>
              <p>
                Open work lines detected for Coach #{jobDetails.job?.coach_number} in other workshops. Under §2009/§2010 planning rules, paint application must not overlap with active sanding, grinding, carpentry, or electrical work.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-amber-800">
                {jobDetails.conflict.conflicting_lines.map((l, i) => (
                  <li key={i}>
                    <b>{l.shop}:</b> {l.work_name} ({l.status})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sequential Stage Cards */}
          <div className="space-y-4">
            {(jobDetails?.stageRecords || []).map((stage) => {
              const isCurrent = jobDetails.job?.current_stage === stage.stage_no;
              const isDone = stage.status === "COMPLETED";
              const inProgress = stage.status === "IN_PROGRESS";
              const template = (jobDetails.templateStages || []).find((t) => t.stage_no === stage.stage_no) || {};

              return (
                <div
                  key={stage.id}
                  className={`rounded-xl border p-5 shadow-sm transition-all ${
                    isDone
                      ? "border-emerald-200 bg-emerald-50/20"
                      : inProgress
                      ? "border-[#0F2747] bg-white ring-1 ring-[#0F2747]"
                      : "border-[#E2E8F0] bg-white opacity-70"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                          isDone
                            ? "bg-emerald-600 text-white"
                            : inProgress
                            ? "bg-[#0F2747] text-amber-400"
                            : "bg-slate-200 text-[#64748B]"
                        }`}
                      >
                        {stage.stage_no}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-[#0F2747]">
                          Stage {stage.stage_no}: {stage.stage_name}
                        </h4>
                        <p className="text-xs text-[#64748B]">
                          Products: {template.products || "—"} · Standard: {template.is_standard || "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {stage.cured_until && (
                        <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-mono text-slate-700 border">
                          Min Cure: {stage.cured_until}
                        </span>
                      )}
                      <span
                        className={`rounded px-2.5 py-1 text-xs font-bold ${
                          isDone
                            ? "bg-emerald-100 text-emerald-800"
                            : inProgress
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-[#64748B]"
                        }`}
                      >
                        {stage.status}
                      </span>
                    </div>
                  </div>

                  {/* Stage Body Details */}
                  <div className="pt-3 text-xs space-y-3">
                    <p className="text-[#475569]">{template.activity || ""}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#64748B]">
                      <div><b>Abrasive Grade:</b> {template.abrasive_grade || "None"}</div>
                      <div><b>Min DFT:</b> {template.min_dft_um ? `${template.min_dft_um} µm` : "N/A"}</div>
                      <div><b>Min Cure Drying:</b> {template.min_cure_hours} hrs</div>
                      <div><b>Coats Applied:</b> {stage.coats_applied || 1}</div>
                    </div>

                    {/* DFT Readings Table if applicable */}
                    {template.min_dft_um > 0 && (
                      <div className="rounded-lg bg-slate-50 border p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0F2747]">Measured Dry Film Thickness (DFT)</span>
                          <span className="text-[11px] text-[#64748B]">
                            Min Required: <b>{template.min_dft_um} µm</b> (Min 3 readings)
                          </span>
                        </div>

                        {/* Existing Readings */}
                        <div className="grid grid-cols-3 gap-2">
                          {(jobDetails.dftReadings || [])
                            .filter((r) => r.stage_no === stage.stage_no)
                            .map((r, i) => (
                              <div
                                key={i}
                                className={`rounded p-2 border text-[11px] ${
                                  r.is_pass ? "bg-white border-emerald-300 text-emerald-900" : "bg-rose-50 border-rose-300 text-rose-900 font-bold"
                                }`}
                              >
                                <p>{r.location_name}</p>
                                <p className="font-mono text-xs">{r.dft_um} µm {r.is_pass ? "✓" : "✗ BELOW SPEC"}</p>
                              </div>
                            ))}
                        </div>

                        {/* Record Readings form for in-progress stage */}
                        {inProgress && isSse && (
                          <div className="pt-2 border-t space-y-2">
                            <p className="font-semibold text-[11px] text-[#0F2747]">Enter New DFT Readings:</p>
                            <div className="grid grid-cols-3 gap-2">
                              {dftInputs.map((inp, idx) => (
                                <div key={idx} className="space-y-1">
                                  <label className="text-[10px] text-[#64748B]">{inp.location_name}</label>
                                  <input
                                    type="number"
                                    placeholder="µm reading"
                                    value={inp.dft_um}
                                    onChange={(e) => {
                                      const next = [...dftInputs];
                                      next[idx].dft_um = e.target.value;
                                      setDftInputs(next);
                                    }}
                                    className="w-full rounded border p-1.5 text-xs bg-white"
                                  />
                                </div>
                              ))}
                            </div>
                            <button
                              onClick={() => handleRecordDft(stage.stage_no)}
                              disabled={actionLoading}
                              className="rounded bg-slate-200 hover:bg-slate-300 px-3 py-1 text-xs font-bold text-[#0F2747]"
                            >
                              Save DFT Readings
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Stage Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                      <div className="text-[11px] text-[#64748B]">
                        {isDone ? (
                          <span>Signed by <b>{stage.signed_by_name}</b> ({stage.signed_by_emp}) at {stage.signed_at?.slice(0, 16)}</span>
                        ) : inProgress ? (
                          <span className="text-blue-700 font-medium">Work actively ongoing on this stage</span>
                        ) : (
                          <span>Awaiting previous stage completion & cure interval</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {stage.status === "PENDING" && isCurrent && isSse && (
                          <button
                            onClick={() => handleStartStage(stage.stage_no)}
                            disabled={actionLoading}
                            className="rounded bg-[#0F2747] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A]"
                          >
                            Start Stage {stage.stage_no}
                          </button>
                        )}

                        {inProgress && isSse && (
                          <button
                            onClick={() => {
                              setStageSignData((prev) => ({
                                ...prev,
                                stageNo: stage.stage_no,
                                coats_applied: stage.coats_applied || 1
                              }));
                              setSignStageModal(true);
                            }}
                            className="rounded bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            Verify & Sign Stage
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB CONTENT 4: Colour Schemes & Master */}
      {activeTab === "colours" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-[#0F2747] flex items-center gap-2">
              <Palette className="h-4 w-4 text-blue-600" />
              DHR Carriage & Wagon Colour Scheme Master (§1105)
            </h3>
            <p className="text-xs text-[#64748B]">
              Standard paint liveries, finishes and PL numbers mandated by the Atkins Manual for the Darjeeling Himalayan Railway.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {colours.map((col) => (
                <div key={col.id} className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-9 w-9 rounded-lg border shadow-xs shrink-0"
                      style={{ backgroundColor: col.hex_color }}
                    />
                    <div>
                      <h4 className="font-bold text-xs text-[#0F2747]">{col.colour_name}</h4>
                      <p className="text-[11px] text-[#64748B]">{col.area}</p>
                    </div>
                  </div>
                  <div className="border-t pt-2 text-[11px] space-y-1 text-[#475569]">
                    <p><b>PL Number:</b> {col.pl_number}</p>
                    <p><b>Finish:</b> {col.finish} finish</p>
                    <p><b>Standard:</b> {col.is_standard}</p>
                  </div>
                  {col.notes && <p className="text-[10px] text-slate-500 italic">{col.notes}</p>}
                </div>
              ))}
            </div>

            {/* Special Instructions Box */}
            <div className="rounded-lg bg-slate-50 border p-4 text-xs space-y-2">
              <p className="font-bold text-[#0F2747]">Mandatory Preservation & Interior Scheme Rules (§1103–§1106):</p>
              <ul className="list-disc pl-5 space-y-1 text-[#475569]">
                <li><b>First-Class Coaches:</b> Individual schemes must be replicated unless authorised in writing by Director/DHR.</li>
                <li><b>Do NOT Paint:</b> Polished brass/chrome handrails, aluminium or PVC window frames, laminated plastic/moulded seats, and glass-fibre seat backs/frames (§1103).</li>
                <li><b>Underframe & Bogies:</b> 2 coats red-oxide primer + 2 coats Black Japan Type B IS:341. <b>Strictly NO paint on bearing surfaces!</b></li>
                <li><b>Signage & Numbering:</b> Seat numbers must be metal disks (Window/Aisle) and notices must be pre-printed vinyl. Hand-painted lettering fails compliance (§1106).</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 5: Lettering, Lining & Markings (CSC-970) */}
      {activeTab === "markings" && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-[#0F2747]">Coach Lettering, Lining & Markings</h3>
              <p className="text-xs text-[#64748B]">
                RDSO Drawing CSC-970 specifications (§1107). White lettering on royal blue background.
              </p>
            </div>
            <button
              onClick={() => handleSaveMarkings()}
              disabled={!isSse || actionLoading}
              className="rounded bg-[#0F2747] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              Save Markings
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Coach Number</label>
              <input
                type="text"
                value={markingsData.coach_number}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, coach_number: e.target.value }))}
                placeholder="e.g. 26 (no leading 0, no trailing A)"
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
              <p className="text-[10px] text-slate-500 mt-1">No '0' prefix, no 'A' suffix (§1107)</p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Owning Railway</label>
              <input
                type="text"
                value={markingsData.owning_railway || "NFR / DHR"}
                disabled
                className="w-full rounded border border-[#CBD5E1] p-2 bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Class Code</label>
              <select
                value={markingsData.class_code}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, class_code: e.target.value }))}
                className="w-full rounded border border-[#CBD5E1] p-2 bg-white"
              >
                <option value="I">Class I (First Class)</option>
                <option value="II">Class II (Second Class)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Mechanical Code</label>
              <input
                type="text"
                value={markingsData.mechanical_code}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, mechanical_code: e.target.value }))}
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Seating Capacity</label>
              <input
                type="number"
                value={markingsData.seating_capacity}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, seating_capacity: Number(e.target.value) }))}
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Tare Weight (Tonnes)</label>
              <input
                type="number"
                step="0.1"
                value={markingsData.tare_weight_t}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, tare_weight_t: parseFloat(e.target.value) }))}
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Luggage Carrying Capacity (Tonnes)</label>
              <input
                type="number"
                step="0.1"
                value={markingsData.carrying_capacity_t}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, carrying_capacity_t: parseFloat(e.target.value) }))}
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                Return Date (Next MOH/POH at TDH)
              </label>
              <input
                type="text"
                value={markingsData.return_date}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, return_date: e.target.value }))}
                placeholder="MM/YYYY"
                className="w-full rounded border border-[#CBD5E1] p-2 font-bold text-[#0F2747]"
              />
              <p className="text-[10px] text-slate-500 mt-1">Auto-computed from maintenance schedule engine</p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#64748B] mb-1">Drawing Reference</label>
              <input
                type="text"
                value={markingsData.drawing_ref || "CSC-970"}
                onChange={(e) => setMarkingsData((prev) => ({ ...prev, drawing_ref: e.target.value }))}
                className="w-full rounded border border-[#CBD5E1] p-2"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 6: Final Outgoing Quality & Water Test (PNT-OUT) */}
      {activeTab === "outgoing" && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-[#0F2747]">PNT-OUT Final Quality & Release Check</h3>
              <p className="text-xs text-[#64748B]">
                Manual Annexure 3 s3012 items 6–7 and Quality Check #13. Mandatory exterior hose water-tightness test.
              </p>
            </div>
            <span
              className={`rounded px-2.5 py-1 text-xs font-bold ${
                jobDetails?.job?.status === "PAINTING_COMPLETE" || jobDetails?.job?.status === "HANDED_BACK"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {jobDetails?.job?.status}
            </span>
          </div>

          {/* Water Test Section */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
            <h4 className="font-bold text-xs text-[#0F2747] flex items-center gap-2">
              <Droplets className="h-4 w-4 text-blue-600" />
              Exterior Hose-Pipe Water-Tightness Test (Mandatory Check #13)
            </h4>
            <p className="text-xs text-[#475569]">
              After painting and curing, the exterior must be subjected to a continuous hose-pipe water spray test on roof, windows, and panel seams before clearance to traffic.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Test Result</label>
                <select
                  value={waterTestResult}
                  onChange={(e) => setWaterTestResult(e.target.value)}
                  className="w-full rounded border p-2 bg-white font-bold"
                >
                  <option value="PASSED">PASSED (Zero Water Ingress)</option>
                  <option value="FAILED">FAILED (Leaks Observed)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Tester Name</label>
                <input
                  type="text"
                  value={waterTester}
                  onChange={(e) => setWaterTester(e.target.value)}
                  placeholder="Inspector / SSE Name"
                  className="w-full rounded border p-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Seat Numbering Standard</label>
                <select
                  value={seatNumberType}
                  onChange={(e) => setSeatNumberType(e.target.value)}
                  className="w-full rounded border p-2 bg-white"
                >
                  <option value="metal_disk">Metal Disks (Window/Aisle) — Compliant (§1106)</option>
                  <option value="hand_painted">Hand-painted (NON-COMPLIANT)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-2">
            {PNT_OUT_LABELS.map((label, idx) => {
              const checked = !!outChecklist[`item_${idx}`];
              return (
                <label
                  key={idx}
                  className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] p-3 text-xs hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setOutChecklist((prev) => ({ ...prev, [`item_${idx}`]: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F2747]"
                  />
                  <span className={`font-medium ${checked ? "text-[#0F2747]" : "text-[#475569]"}`}>
                    {idx + 1}. {label}
                  </span>
                </label>
              );
            })}
          </div>

          {/* Outgoing Signing Box */}
          <div className="rounded-lg bg-slate-50 border p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-[#64748B]">
              Final sign-off by SSE/Paint Shop locks the painting record and notifies Erecting Shop to fit seats.
            </div>

            <div className="flex items-center gap-2">
              {jobDetails?.job?.status === "QUALITY_CHECK" && (
                <>
                  <input
                    type="password"
                    placeholder="Password confirmation"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={handleSignOutgoing}
                    disabled={!isSse || actionLoading || !passwordInput}
                    className="rounded bg-[#0F2747] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
                  >
                    Sign Final Quality Sheet
                  </button>
                </>
              )}

              {jobDetails?.job?.status === "PAINTING_COMPLETE" && isSse && (
                <button
                  onClick={handleHandBack}
                  disabled={actionLoading}
                  className="rounded bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  Hand Back to Erecting
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 7: Materials & Stores */}
      {activeTab === "materials" && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h3 className="font-bold text-base text-[#0F2747]">Paint Materials & Chemical Stores</h3>
              <p className="text-xs text-[#64748B]">
                Inventory tracked per PL number pursuant to Manual §1102.
              </p>
            </div>
            <button
              onClick={() => setIndentModal(true)}
              disabled={!isSse}
              className="rounded bg-[#0F2747] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              + Raise Store Indent
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 text-[11px] font-bold text-[#64748B]">
                <tr>
                  <th className="p-2.5">PL Number</th>
                  <th className="p-2.5">Material Description</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Standard</th>
                  <th className="p-2.5 text-right">Current Stock</th>
                  <th className="p-2.5 text-right">Reorder Level</th>
                  <th className="p-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y text-[#334155]">
                {materials.map((m) => {
                  const isLow = Number(m.current_stock) <= Number(m.reorder_level);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-mono font-bold text-[#0F2747]">{m.pl_number}</td>
                      <td className="p-2.5 font-medium">{m.material_name}</td>
                      <td className="p-2.5">{m.category}</td>
                      <td className="p-2.5 text-slate-500">{m.is_standard}</td>
                      <td className="p-2.5 text-right font-bold">
                        {m.current_stock} {m.unit}
                      </td>
                      <td className="p-2.5 text-right text-slate-500">
                        {m.reorder_level} {m.unit}
                      </td>
                      <td className="p-2.5 text-center">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            isLow ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isLow ? "LOW STOCK" : "NORMAL"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT 8: Shop Statistics */}
      {activeTab === "stats" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-[#0F2747]">{stats?.coaches_painted_total || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">Coaches Painted Total</p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-blue-700">{stats?.coaches_in_progress || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">Coaches In Paint Shop</p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-amber-600">{stats?.dft_out_of_spec_count || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">DFT Out-of-Spec Readings</p>
            </div>
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-emerald-700">{stats?.total_labour_hours || 0} hrs</p>
              <p className="text-xs text-[#64748B] mt-1">Total Painter Hours Booked</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 9-13: DWR, Technicians, Loans, Attendance, Labour Stats */}
      {["dwr", "technicians", "loans", "attendance", "shopstats"].includes(activeTab) && (
        <div className="rounded-xl border border-[#CBD5E1] bg-white shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F0] bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2747] text-white">
                {activeTab === "dwr" && <ClipboardList className="h-4 w-4" />}
                {activeTab === "technicians" && <Users className="h-4 w-4" />}
                {activeTab === "loans" && <ArrowLeftRight className="h-4 w-4" />}
                {activeTab === "attendance" && <CalendarCheck className="h-4 w-4" />}
                {activeTab === "shopstats" && <BarChart3 className="h-4 w-4" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2747]">
                  {activeTab === "dwr" && "Daily Work Report"}
                  {activeTab === "technicians" && "Technician Register"}
                  {activeTab === "loans" && "Technician Loans (Dropbox)"}
                  {activeTab === "attendance" && "Daily Attendance"}
                  {activeTab === "shopstats" && "Labour & Work Statistics"}
                </h3>
                <p className="text-xs text-[#64748B]">Paint Shop · shop-ops module · shop_slug: paint-shop</p>
              </div>
            </div>
          </div>
          <div className="p-1">
            <DailyWorkModule
              shopSlug="paint-shop"
              initialTab={
                activeTab === "dwr" ? "day"
                : activeTab === "technicians" ? "techs"
                : activeTab === "loans" ? "loans"
                : activeTab === "attendance" ? "day"
                : "stats"
              }
            />
          </div>
        </div>
      )}

      {/* MODAL: Verify & Sign Stage */}
      {signStageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-[#0F2747] text-base border-b pb-2">
              Sign Stage {stageSignData.stageNo} Completion
            </h3>
            <div className="space-y-3 text-xs">
              {stageSignData.stageNo === 1 && jobDetails?.job?.procedure_type === "A" && (
                <label className="flex items-start gap-2 rounded bg-amber-50 p-2.5 border border-amber-200">
                  <input
                    type="checkbox"
                    checked={stageSignData.petroleum_solvent_swab}
                    onChange={(e) =>
                      setStageSignData((prev) => ({ ...prev, petroleum_solvent_swab: e.target.checked }))
                    }
                    className="mt-0.5 rounded text-[#0F2747]"
                  />
                  <span className="font-semibold text-amber-900">
                    Confirmed: Swabbed with petroleum-hydrocarbon solvent to IS:1745 to remove all wax and grease (§1108).
                  </span>
                </label>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Abrasive Grade Used</label>
                <select
                  value={stageSignData.abrasive_grade_used}
                  onChange={(e) =>
                    setStageSignData((prev) => ({ ...prev, abrasive_grade_used: e.target.value }))
                  }
                  className="w-full rounded border p-2 bg-white"
                >
                  <option value="None">None (Coat stage)</option>
                  <option value="120">120 Grit (Coarse wet flattening)</option>
                  <option value="220">220 Grit (Medium wet flattening)</option>
                  <option value="320">320 Grit (Fine smoothing)</option>
                  <option value="400">400 Grit (Ultra-fine de-nibbing)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Coats Applied</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={stageSignData.coats_applied}
                  onChange={(e) =>
                    setStageSignData((prev) => ({ ...prev, coats_applied: Number(e.target.value) }))
                  }
                  className="w-full rounded border p-2"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Remarks / Inspection Notes</label>
                <textarea
                  value={stageSignData.remarks}
                  onChange={(e) => setStageSignData((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder="Surface condition, drying notes, ambient temperature..."
                  className="w-full rounded border p-2 text-xs"
                  rows="2"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                  SSE Password (Electronic Signature)
                </label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full rounded border p-2 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  setSignStageModal(false);
                  setPasswordInput("");
                }}
                className="rounded border px-3 py-1.5 text-xs text-[#64748B]"
              >
                Cancel
              </button>
              <button
                onClick={handleSignStage}
                disabled={actionLoading || !passwordInput}
                className="rounded bg-[#0F2747] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
              >
                Confirm Signature
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Indent Material */}
      {indentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-[#0F2747] text-base border-b pb-2">
              Raise Stores Indent (Admin & Stores)
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Select Paint Material</label>
                <select
                  value={indentForm.material_id}
                  onChange={(e) => setIndentForm((prev) => ({ ...prev, material_id: e.target.value }))}
                  className="w-full rounded border p-2 bg-white"
                >
                  <option value="">-- Choose Material --</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.material_name} ({m.pl_number}) — Stock: {m.current_stock} {m.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Requisition Quantity</label>
                <input
                  type="number"
                  step="0.5"
                  value={indentForm.qty}
                  onChange={(e) => setIndentForm((prev) => ({ ...prev, qty: e.target.value }))}
                  placeholder="Quantity in units"
                  className="w-full rounded border p-2"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1">Requisition Notes</label>
                <input
                  type="text"
                  value={indentForm.remarks}
                  onChange={(e) => setIndentForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder="e.g. For Coach 26 Procedure A overhaul"
                  className="w-full rounded border p-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setIndentModal(false)}
                className="rounded border px-3 py-1.5 text-xs text-[#64748B]"
              >
                Cancel
              </button>
              <button
                onClick={handleIndentMaterial}
                disabled={actionLoading || !indentForm.material_id || !indentForm.qty}
                className="rounded bg-[#0F2747] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
              >
                Submit Indent
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

