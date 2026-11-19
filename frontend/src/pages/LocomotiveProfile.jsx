import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getLoco, AI_DIAGNOSIS, AI_COMPONENT_HEALTH, TIMELINE_EVENTS, LIVE_PARAMS } from "@/data/mockData";
import { Card, CardHeader, CardBody } from "@/components/Card";
import HealthBadge, { healthColor, statusColor } from "@/components/HealthBadge";
import HealthGauge from "@/components/HealthGauge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Printer, Flame, Truck, Calendar, Award, Brain, ClipboardCheck, Activity, ShieldCheck, Wrench, FileText, Info } from "lucide-react";

const TABS = [
  { id: "overview", label: "Overview", icon: Info },
  { id: "specs", label: "Technical Specifications", icon: Wrench },
  { id: "inspection", label: "Daily Inspection", icon: ClipboardCheck },
  { id: "live", label: "Live Parameters", icon: Activity },
  { id: "ai", label: "AI Diagnosis", icon: Brain },
  { id: "history", label: "Maintenance History", icon: Wrench },
  { id: "reports", label: "Reports", icon: FileText },
  { id: "passport", label: "Digital Health Passport", icon: ShieldCheck },
];

const Row = ({ k, v }) => (
  <div className="flex justify-between py-2 border-b border-[#E9ECEF] last:border-b-0">
    <span className="text-xs uppercase tracking-wider text-[#495057] font-semibold">{k}</span>
    <span className="text-sm text-[#0F2747] font-semibold">{v}</span>
  </div>
);

export default function LocomotiveProfile() {
  const { id } = useParams();
  const loco = getLoco(id);
  const [tab, setTab] = useState("overview");

  if (!loco) {
    return (
      <div className="p-8 text-center">
        <div className="text-lg font-semibold text-[#0F2747]">Locomotive not found</div>
        <Link to="/operations/fleet" className="text-sm text-[#C89B3C] mt-2 inline-block">← Back to Fleet Directory</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="locomotive-profile">
      {/* Back link */}
      <Link to="/operations/fleet" className="inline-flex items-center gap-1 text-xs font-semibold text-[#495057] hover:text-[#0F2747]" data-testid="back-to-fleet">
        <ChevronLeft className="w-4 h-4" /> Back to Fleet Directory
      </Link>

      {/* Hero */}
      <Card>
        <div className="grid grid-cols-1 lg:grid-cols-5">
          <div className="lg:col-span-2 h-72 lg:h-auto overflow-hidden rounded-l-xl">
            <img src={loco.image} alt={loco.name} className="w-full h-full object-cover" />
          </div>
          <div className="lg:col-span-3 p-6 lg:p-8">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C89B3C]/10 text-[#C89B3C] text-[11px] font-semibold uppercase tracking-wider">
                {loco.type === "Steam" ? <Flame className="w-3.5 h-3.5" /> : <Truck className="w-3.5 h-3.5" />} {loco.type}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: statusColor(loco.status) }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor(loco.status) }} /> {loco.status}
              </span>
              {loco.type === "Steam" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F2747]/5 text-[#0F2747] text-[10px] font-semibold uppercase tracking-wider">
                  <Award className="w-3 h-3" /> UNESCO WHS
                </span>
              )}
            </div>
            <div className="mt-3 flex items-baseline gap-3 flex-wrap">
              <div className="text-3xl font-bold text-[#0F2747] tracking-tight">#{loco.number}</div>
              <div className="text-2xl font-bold text-[#0F2747] tracking-tight">{loco.name}</div>
            </div>
            <div className="text-sm text-[#495057] mt-1">{loco.builder} · Manufactured {loco.year} · Home shed: {loco.shed}</div>

            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="p-4 bg-[#F8F9FA] rounded-lg text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">Health Score</div>
                <div className="text-3xl font-bold mt-1" style={{ color: healthColor(loco.health).text }}>{loco.health}%</div>
                <HealthBadge score={loco.health} />
              </div>
              <div className="p-4 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">Last Inspection</div>
                <div className="text-lg font-bold text-[#0F2747] mt-1">{loco.lastInspection}</div>
                <div className="text-xs text-[#495057] mt-0.5">Pass · Daily</div>
              </div>
              <div className="p-4 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">Lifetime</div>
                <div className="text-lg font-bold text-[#0F2747] mt-1">{(loco.runningKm / 1000).toFixed(0)}k km</div>
                <div className="text-xs text-[#495057] mt-0.5">{new Date().getFullYear() - loco.year} years in service</div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <Button className="rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" data-testid="run-ai-diagnosis"><Brain className="w-4 h-4 mr-2" /> Run AI Diagnosis</Button>
              <Button variant="outline" className="rounded-lg" onClick={() => window.print()} data-testid="print-profile"><Printer className="w-4 h-4 mr-2" /> Print</Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="border-b border-[#E9ECEF] flex space-x-6 overflow-x-auto hide-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            data-testid={`tab-${t.id}`}
            className={`pb-3 text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-colors ${
              tab === t.id ? "text-[#0F2747] border-b-2 border-[#0F2747]" : "text-[#495057] hover:text-[#0F2747]"
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* Tab contents */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2">
            <CardHeader title="Overview" subtitle="Locomotive summary" />
            <CardBody className="text-sm text-[#495057] leading-relaxed">
              <p>
                <strong className="text-[#0F2747]">#{loco.number} — {loco.name}</strong> is a {loco.type.toLowerCase()} locomotive of the DHR fleet, manufactured by {loco.builder} in {loco.year}. It is homed at {loco.shed} and currently rated as <span className="font-semibold" style={{ color: statusColor(loco.status) }}>{loco.status}</span>.
                Latest AI diagnostics indicate {loco.aiRec.toLowerCase()}. Overall fleet health score across the last inspection cycle stands at {loco.health}%.
              </p>
              <p className="mt-3">
                The locomotive continues to serve the historic 88 km narrow-gauge Darjeeling Himalayan Railway line — a UNESCO World Heritage Site — carrying an average of 12,000 passengers monthly through Ghum (2,258 m) and the iconic Batasia loop.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="AI Recommendation" subtitle="Next 30 days" />
            <CardBody>
              <div className="p-4 rounded-lg border border-[#C89B3C]/30 bg-[#C89B3C]/5">
                <div className="text-[10px] uppercase tracking-widest text-[#C89B3C] font-semibold">Predictive Alert</div>
                <div className="text-sm font-semibold text-[#0F2747] mt-1">{loco.aiRec}</div>
              </div>
              <div className="mt-4">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">Key Metrics</div>
                <Row k="Confidence" v="87%" />
                <Row k="RUL" v="42 days" />
                <Row k="Availability" v="94%" />
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === "specs" && (
        <Card>
          <CardHeader title="Technical Specifications" subtitle="Engineering data" />
          <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
            <div>
              <Row k="Loco Number" v={`#${loco.number}`} />
              <Row k="Name" v={loco.name} />
              <Row k="Type" v={loco.type} />
              <Row k="Builder" v={loco.builder} />
              <Row k="Year" v={loco.year} />
              <Row k="Home Shed" v={loco.shed} />
              <Row k="Wheel Arrangement" v={loco.wheelArrangement} />
              <Row k="Fuel" v={loco.fuel} />
            </div>
            <div>
              {loco.type === "Steam" ? (
                <>
                  <Row k="Boiler Pressure" v="180 psi" />
                  <Row k="Cylinder Bore × Stroke" v="279 × 356 mm" />
                  <Row k="Driving Wheel" v="660 mm" />
                  <Row k="Grate Area" v="0.72 m²" />
                  <Row k="Heating Surface" v="41.3 m²" />
                  <Row k="Tractive Effort" v="35.6 kN" />
                  <Row k="Water Capacity" v="1,140 L" />
                  <Row k="Coal Capacity" v="700 kg" />
                </>
              ) : (
                <>
                  <Row k="Engine" v="Cummins NT-855-R5" />
                  <Row k="Power" v="440 hp" />
                  <Row k="Transmission" v="Hydraulic" />
                  <Row k="Tractive Effort" v="98 kN starting" />
                  <Row k="Max Speed" v="40 km/h" />
                  <Row k="Fuel Capacity" v="1,000 L HSD" />
                  <Row k="Weight" v="42 t" />
                  <Row k="Length" v="8.83 m" />
                </>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {tab === "inspection" && (
        <Card>
          <CardHeader title="Latest Daily Inspection" subtitle={loco.lastInspection} />
          <CardBody className="text-sm text-[#495057]">
            <p>Inspection recorded by <strong className="text-[#0F2747]">R. Chettri</strong>. All boiler and steam-system checks passed. Observation flag on cylinder gasket — recommended follow-up during next Class-B service.</p>
            <div className="mt-4">
              <Link to="/inspection" className="text-sm font-semibold text-[#C89B3C] hover:underline" data-testid="open-inspection-link">Open full inspection form →</Link>
            </div>
          </CardBody>
        </Card>
      )}

      {tab === "live" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(LIVE_PARAMS).slice(0, 8).map(([k, v]) => (
            <div key={k} className="bg-white rounded-xl border border-[#E9ECEF] p-4">
              <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">{k.replace(/([A-Z])/g, " $1").trim()}</div>
              <div className="text-2xl font-bold text-[#0F2747] mt-1 tracking-tight">{v}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "ai" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card>
            <CardHeader title="Overall Health" subtitle="AI-computed" />
            <CardBody className="flex justify-center"><HealthGauge score={loco.health} /></CardBody>
          </Card>
          <Card className="xl:col-span-2">
            <CardHeader title="Component Health" subtitle="Sub-systems" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-6">
              {AI_COMPONENT_HEALTH.map((c) => (
                <div key={c.name} className="p-3 rounded-lg border border-[#E9ECEF]">
                  <div className="flex justify-between items-center">
                    <div className="text-sm font-semibold text-[#0F2747]">{c.name}</div>
                    <div className="text-sm font-bold" style={{ color: healthColor(c.score).text }}>{c.score}%</div>
                  </div>
                  <div className="w-full h-1.5 bg-[#E9ECEF] rounded-full mt-2 overflow-hidden">
                    <div className="h-full" style={{ width: `${c.score}%`, backgroundColor: healthColor(c.score).text }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "history" && (
        <Card>
          <CardHeader title="Maintenance History" subtitle="Last 12 months" />
          <div className="p-6 text-sm text-[#495057]">
            <p>Refer to the full <Link to="/maintenance" className="text-[#C89B3C] font-semibold hover:underline">Maintenance History</Link> module for detailed records and workshop notes.</p>
          </div>
        </Card>
      )}

      {tab === "reports" && (
        <Card>
          <CardHeader title="Reports" subtitle="Downloadable" />
          <div className="p-6 text-sm text-[#495057]">
            <p>Generate printable reports for this locomotive from the <Link to="/reports" className="text-[#C89B3C] font-semibold hover:underline">Reports</Link> module.</p>
          </div>
        </Card>
      )}

      {tab === "passport" && (
        <Card>
          <CardHeader title="Digital Health Passport" subtitle="Timeline" />
          <div className="p-6">
            <div className="relative pl-6">
              <div className="absolute left-2 top-2 bottom-2 w-px bg-[#E9ECEF]" />
              {TIMELINE_EVENTS.slice(0, 6).map((ev, i) => (
                <div key={i} className="relative pb-5 last:pb-0">
                  <div className="absolute -left-[18px] top-1 w-3 h-3 rounded-full ring-4 ring-white bg-[#0F2747]" />
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#0F2747]/5 text-[#0F2747]">{ev.type}</span>
                    <span className="text-xs text-[#495057] font-mono">{ev.date}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F2747] mt-1">{ev.title}</div>
                  <div className="text-xs text-[#495057] mt-0.5">{ev.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
