import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { Settings, Bell, Shield, Database, User, Save } from "lucide-react";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "data", label: "Data & Sync", icon: Database },
];

export default function SettingsPage() {
  const [active, setActive] = useState("profile");
  const [saved, setSaved] = useState(false);
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSMS, setNotifSMS] = useState(false);
  const [notifCritical, setNotifCritical] = useState(true);

  function handleSave() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="space-y-6 max-w-4xl" data-testid="settings-page">
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Nav */}
        <Card className="xl:col-span-1 h-fit">
          <CardBody className="p-2">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActive(s.id)}
                data-testid={`settings-nav-${s.id}`}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active === s.id
                    ? "bg-[#0F2747]/5 text-[#0F2747]"
                    : "text-[#495057] hover:bg-[#F8F9FA]"
                }`}
              >
                <s.icon className="w-4 h-4" />
                {s.label}
              </button>
            ))}
          </CardBody>
        </Card>

        {/* Content */}
        <div className="xl:col-span-3 space-y-4">
          {active === "profile" && (
            <Card testId="settings-profile-card">
              <CardHeader title="Profile" subtitle="Account details" />
              <CardBody className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-[#0F2747] flex items-center justify-center text-white text-xl font-bold">RC</div>
                  <div>
                    <div className="font-semibold text-[#0F2747]">R. Chettri</div>
                    <div className="text-sm text-[#495057]">Chief Engineer · Tindharia</div>
                    <div className="text-xs text-[#495057] mt-0.5">r.chettri@dhr.india.gov.in</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: "Full Name", value: "R. Chettri" },
                    { label: "Role", value: "Chief Engineer" },
                    { label: "Depot", value: "Tindharia" },
                    { label: "Employee ID", value: "DHR-2018-047" },
                  ].map((f) => (
                    <div key={f.label}>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">{f.label}</label>
                      <input
                        defaultValue={f.value}
                        className="w-full border border-[#E9ECEF] rounded-lg px-3 py-2 text-sm text-[#0F2747] bg-[#F8F9FA] focus:outline-none focus:border-[#0F2747]"
                      />
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          {active === "notifications" && (
            <Card testId="settings-notif-card">
              <CardHeader title="Notifications" subtitle="Alert preferences" />
              <CardBody className="space-y-4">
                {[
                  { label: "Email notifications", desc: "Receive alerts via email", value: notifEmail, set: setNotifEmail, id: "notif-email" },
                  { label: "SMS notifications", desc: "Receive critical alerts via SMS", value: notifSMS, set: setNotifSMS, id: "notif-sms" },
                  { label: "Critical-only mode", desc: "Only alert for P1 events", value: notifCritical, set: setNotifCritical, id: "notif-critical" },
                ].map((n) => (
                  <div key={n.id} className="flex items-center justify-between py-3 border-b border-[#E9ECEF] last:border-0">
                    <div>
                      <div className="text-sm font-semibold text-[#0F2747]">{n.label}</div>
                      <div className="text-xs text-[#495057] mt-0.5">{n.desc}</div>
                    </div>
                    <button
                      data-testid={n.id}
                      onClick={() => n.set(!n.value)}
                      className="relative w-11 h-6 rounded-full transition-colors focus:outline-none"
                      style={{ backgroundColor: n.value ? "#0F2747" : "#E9ECEF" }}
                    >
                      <span
                        className="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
                        style={{ transform: n.value ? "translateX(20px)" : "translateX(0)" }}
                      />
                    </button>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          {active === "security" && (
            <Card testId="settings-security-card">
              <CardHeader title="Security" subtitle="Access & authentication" />
              <CardBody className="space-y-4">
                <div className="p-4 bg-[#28A745]/5 border border-[#28A745]/20 rounded-lg">
                  <div className="text-sm font-semibold text-[#28A745]">✓ Two-factor authentication enabled</div>
                  <div className="text-xs text-[#495057] mt-1">Last login: Today, 09:14 · Tindharia depot terminal</div>
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">Current Password</label>
                  <input type="password" placeholder="••••••••" className="w-full border border-[#E9ECEF] rounded-lg px-3 py-2 text-sm bg-[#F8F9FA] focus:outline-none focus:border-[#0F2747]" />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057] block mb-1">New Password</label>
                  <input type="password" placeholder="••••••••" className="w-full border border-[#E9ECEF] rounded-lg px-3 py-2 text-sm bg-[#F8F9FA] focus:outline-none focus:border-[#0F2747]" />
                </div>
              </CardBody>
            </Card>
          )}

          {active === "data" && (
            <Card testId="settings-data-card">
              <CardHeader title="Data & Sync" subtitle="Integration settings" />
              <CardBody className="space-y-4">
                {[
                  { label: "Sync interval", value: "30 seconds" },
                  { label: "Data retention", value: "5 years" },
                  { label: "API endpoint", value: "https://api.dhr.heritagex.in" },
                  { label: "Last sync", value: "Today, 14:52" },
                ].map((f) => (
                  <div key={f.label} className="flex items-center justify-between py-2 border-b border-[#E9ECEF] last:border-0">
                    <div className="text-sm font-semibold text-[#0F2747]">{f.label}</div>
                    <div className="text-sm text-[#495057]">{f.value}</div>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          <div className="flex justify-end">
            <button
              onClick={handleSave}
              data-testid="save-settings"
              className="flex items-center gap-2 px-6 py-2.5 bg-[#0F2747] text-white text-sm font-semibold rounded-lg hover:bg-[#0F2747]/90 transition-colors"
            >
              <Save className="w-4 h-4" />
              {saved ? "Saved!" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
