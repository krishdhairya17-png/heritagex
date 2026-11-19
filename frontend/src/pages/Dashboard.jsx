import { Link } from "react-router-dom";
import { Card, CardHeader, CardBody, KpiCard } from "@/components/Card";
import HealthBadge, { statusColor } from "@/components/HealthBadge";
import {
  Train, Flame, Truck, HeartPulse, ClipboardCheck, Wrench, AlertTriangle,
  Cloud, ChevronRight, Calendar as CalendarIcon
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend
} from "recharts";
import {
  FLEET_HEALTH_TREND, HEALTH_DISTRIBUTION, RECENT_INSPECTIONS,
  AI_ALERTS, WEATHER, MAINTENANCE_CALENDAR
} from "@/data/mockData";

const KPIS = [
  { label: "Total Locomotives", value: 21, icon: Train, testId: "kpi-total", accent: "#0F2747", delta: "+0 vs last week" },
  { label: "Steam Fleet", value: 12, icon: Flame, testId: "kpi-steam", accent: "#C89B3C", delta: "10 in service" },
  { label: "Diesel Fleet", value: 9, icon: Truck, testId: "kpi-diesel", accent: "#0F2747", delta: "8 in service" },
  { label: "Fleet Health", value: "84%", icon: HeartPulse, testId: "kpi-health", accent: "#28A745", delta: "+2% MoM", deltaTone: "up" },
  { label: "Today's Inspections", value: 6, icon: ClipboardCheck, testId: "kpi-inspections", accent: "#0F2747", delta: "4 completed" },
  { label: "Maintenance Due", value: 5, icon: Wrench, testId: "kpi-maintenance", accent: "#F4A100", delta: "2 overdue", deltaTone: "down" },
  { label: "Active Alerts", value: 5, icon: AlertTriangle, testId: "kpi-alerts", accent: "#DC3545", delta: "2 critical", deltaTone: "down" },
];

const resultColor = (r) => ({ PASS: "#28A745", OBSERVE: "#F4A100", FAIL: "#DC3545" }[r] || "#495057");
const severityColor = (s) => ({ critical: "#DC3545", warning: "#F4A100", info: "#0F2747" }[s]);

export default function Dashboard() {
  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
        {KPIS.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2" testId="fleet-health-trend-card">
          <CardHeader title="Fleet Health Trend" subtitle="6-month rolling" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={FLEET_HEALTH_TREND} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" stroke="#495057" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#495057" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
                <Tooltip
                  contentStyle={{ background: "white", border: "1px solid #E9ECEF", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "#0F2747", fontWeight: 600 }}
                />
                <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="steam" name="Steam Fleet" stroke="#C89B3C" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="diesel" name="Diesel Fleet" stroke="#0F2747" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card testId="health-distribution-card">
          <CardHeader title="Health Distribution" subtitle="Fleet-wide" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={HEALTH_DISTRIBUTION}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={2}
                  stroke="white"
                  strokeWidth={2}
                >
                  {HEALTH_DISTRIBUTION.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "white", border: "1px solid #E9ECEF", borderRadius: 8, fontSize: 12 }} />
                <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Inspections */}
        <Card className="xl:col-span-2" testId="recent-inspections-card">
          <CardHeader
            title="Recent Inspections"
            subtitle="Last 24 hours"
            action={
              <Link to="/inspection" className="text-xs font-semibold text-[#0F2747] hover:text-[#C89B3C] flex items-center gap-1" data-testid="view-all-inspections">
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[#495057] bg-[#F8F9FA] border-b border-[#E9ECEF]">
                  <th className="text-left font-semibold py-3 px-6">Loco No.</th>
                  <th className="text-left font-semibold py-3 px-6">Inspector</th>
                  <th className="text-left font-semibold py-3 px-6">Type</th>
                  <th className="text-left font-semibold py-3 px-6">Date</th>
                  <th className="text-left font-semibold py-3 px-6">Result</th>
                </tr>
              </thead>
              <tbody>
                {RECENT_INSPECTIONS.map((r) => (
                  <tr key={r.locoNo + r.date + r.inspector} className="border-b border-[#E9ECEF] hover:bg-[#F8F9FA]/60 transition-colors">
                    <td className="py-3 px-6 font-semibold text-[#0F2747]">{r.locoNo}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.inspector}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.type}</td>
                    <td className="py-3 px-6 text-[#495057]">{r.date}</td>
                    <td className="py-3 px-6">
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider"
                        style={{ backgroundColor: resultColor(r.result) + "15", color: resultColor(r.result) }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: resultColor(r.result) }} />
                        {r.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* AI Alerts */}
        <Card testId="ai-alerts-card">
          <CardHeader title="AI Alerts" subtitle="Predictive engine" />
          <div className="divide-y divide-[#E9ECEF]">
            {AI_ALERTS.map((a, i) => (
              <div key={i} className="px-6 py-4 flex items-start gap-3">
                <div className="w-1 self-stretch rounded-full" style={{ backgroundColor: severityColor(a.severity) }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-[#0F2747] bg-[#F8F9FA] border border-[#E9ECEF] rounded px-1.5 py-0.5">
                      #{a.loco}
                    </span>
                    <span className="text-[10px] uppercase font-semibold tracking-wider" style={{ color: severityColor(a.severity) }}>
                      {a.severity}
                    </span>
                    <span className="text-[10px] text-[#495057] ml-auto">{a.time}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F2747] mt-1">{a.title}</div>
                  <div className="text-xs text-[#495057] mt-0.5 leading-relaxed">{a.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom row 2: Calendar + Weather */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2" testId="maintenance-calendar-card">
          <CardHeader
            title="Maintenance Calendar"
            subtitle="Next 5 days"
            action={<CalendarIcon className="w-4 h-4 text-[#495057]" />}
          />
          <div className="grid grid-cols-5 divide-x divide-[#E9ECEF]">
            {MAINTENANCE_CALENDAR.map((m) => {
              const d = new Date(m.date);
              return (
                <div key={m.date + m.loco} className="p-4">
                  <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">
                    {d.toLocaleDateString("en-IN", { weekday: "short" })}
                  </div>
                  <div className="text-2xl font-bold text-[#0F2747] leading-tight">{d.getDate()}</div>
                  <div className="text-[10px] text-[#495057] uppercase">{d.toLocaleDateString("en-IN", { month: "short" })}</div>
                  <div className="mt-3 text-xs font-semibold text-[#0F2747]">#{m.loco}</div>
                  <div className="text-[11px] text-[#495057] mt-0.5 leading-tight">{m.task}</div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card testId="weather-widget">
          <CardHeader title="Weather" subtitle={WEATHER.location} action={<Cloud className="w-5 h-5 text-[#0F2747]" />} />
          <CardBody>
            <div className="flex items-end gap-3">
              <div className="text-5xl font-bold text-[#0F2747] tracking-tight leading-none">{WEATHER.temp}°</div>
              <div className="text-sm text-[#495057] pb-1">{WEATHER.condition}</div>
            </div>
            <div className="grid grid-cols-3 gap-3 mt-4 text-center">
              <div className="p-2 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057]">Humidity</div>
                <div className="text-sm font-bold text-[#0F2747] mt-0.5">{WEATHER.humidity}%</div>
              </div>
              <div className="p-2 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057]">Wind</div>
                <div className="text-sm font-bold text-[#0F2747] mt-0.5">{WEATHER.wind} km/h</div>
              </div>
              <div className="p-2 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057]">Visibility</div>
                <div className="text-sm font-bold text-[#0F2747] mt-0.5">{WEATHER.visibility}</div>
              </div>
            </div>
            <div className="mt-4 p-3 border border-[#F4A100]/30 bg-[#F4A100]/5 rounded-lg text-xs text-[#0F2747] leading-relaxed">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#F4A100] mb-0.5">Operational Advisory</div>
              {WEATHER.advisory}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* footer note */}
      <div className="text-[11px] text-[#495057] text-center pt-2">
        Data refreshed at {new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} · Mock demo · <span className="font-semibold" style={{ color: statusColor("Operational") }}>Live sync online</span>
      </div>
    </div>
  );
}
