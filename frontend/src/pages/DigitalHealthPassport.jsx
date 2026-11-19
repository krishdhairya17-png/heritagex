import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { ALL_LOCOS, TIMELINE_EVENTS, FLEET_HEALTH_TREND } from "@/data/mockData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldCheck, Award } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

const TYPE_COLOR = {
  "Registration": "#0F2747",
  "Major Overhaul": "#C89B3C",
  "Boiler Repairs": "#F4A100",
  "Tube Replacement": "#C89B3C",
  "Bearing Replacement": "#0F2747",
  "Failure": "#DC3545",
  "AI Report": "#28A745",
  "Inspection": "#28A745",
};

export default function DigitalHealthPassport() {
  const [locoId, setLocoId] = useState(ALL_LOCOS[0].id);
  const loco = ALL_LOCOS.find((l) => l.id === locoId);

  return (
    <div className="space-y-6" data-testid="passport-page">
      <Card>
        <div className="p-6 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#0F2747]/5 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#0F2747]" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">Digital Health Passport</div>
              <div className="text-xl font-bold text-[#0F2747] tracking-tight">#{loco.number} · {loco.name}</div>
              <div className="text-xs text-[#495057]">{loco.builder} · {loco.year} · {loco.runningKm.toLocaleString("en-IN")} km lifetime</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select value={locoId} onValueChange={setLocoId}>
              <SelectTrigger className="w-64 h-10 rounded-lg" data-testid="passport-loco-select"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {ALL_LOCOS.map((l) => <SelectItem key={l.id} value={l.id}>#{l.number} — {l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#C89B3C]/10 text-[#C89B3C] text-xs font-semibold uppercase tracking-wider">
              <Award className="w-3.5 h-3.5" /> UNESCO WHS Asset
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Timeline */}
        <Card className="xl:col-span-2">
          <CardHeader title="Lifetime Timeline" subtitle="Registration → Present" />
          <div className="p-6">
            <div className="relative pl-6">
              <div className="absolute left-2 top-2 bottom-2 w-px bg-[#E9ECEF]" />
              {TIMELINE_EVENTS.map((ev, i) => (
                <div key={i} className="relative pb-6 last:pb-0" data-testid={`timeline-${i}`}>
                  <div className="absolute -left-[18px] top-1 w-3 h-3 rounded-full ring-4 ring-white" style={{ backgroundColor: TYPE_COLOR[ev.type] || "#495057" }} />
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full" style={{ color: TYPE_COLOR[ev.type], backgroundColor: (TYPE_COLOR[ev.type] || "#495057") + "15" }}>{ev.type}</span>
                    <span className="text-xs text-[#495057] font-mono">{ev.date}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F2747] mt-1">{ev.title}</div>
                  <div className="text-xs text-[#495057] mt-0.5 leading-relaxed">{ev.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Lifetime Performance" subtitle="Health index" />
            <CardBody>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={FLEET_HEALTH_TREND}>
                  <CartesianGrid stroke="#E9ECEF" vertical={false} />
                  <XAxis dataKey="month" stroke="#495057" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#495057" fontSize={11} tickLine={false} axisLine={false} domain={[60, 100]} />
                  <Tooltip contentStyle={{ background: "white", border: "1px solid #E9ECEF", borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="steam" stroke="#C89B3C" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Key Statistics" subtitle="Lifetime" />
            <CardBody className="grid grid-cols-2 gap-3">
              {[
                { k: "Overhauls", v: "6" },
                { k: "Boiler re-tubes", v: "3" },
                { k: "Total inspections", v: "1,842" },
                { k: "Failures", v: "9" },
                { k: "Runtime", v: `${(loco.runningKm / 1000).toFixed(0)}k km` },
                { k: "Uptime", v: "94.2%" },
              ].map((s) => (
                <div key={s.k} className="p-3 bg-[#F8F9FA] rounded-lg">
                  <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">{s.k}</div>
                  <div className="text-lg font-bold text-[#0F2747] mt-0.5">{s.v}</div>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
