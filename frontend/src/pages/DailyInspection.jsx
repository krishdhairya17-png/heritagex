import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ALL_LOCOS } from "@/data/mockData";
import { toast } from "sonner";
import { ClipboardCheck, Save, Send, Brain } from "lucide-react";

const CHECK_OPTIONS = ["OK", "Observe", "Fail"];

const SECTIONS = [
  { key: "boiler", title: "Boiler", checks: ["Pressure gauge", "Safety valve", "Stay bolts", "Water gauge glass"] },
  { key: "firebox", title: "Firebox", checks: ["Refractory bricks", "Grate condition", "Ashpan", "Tube plate"] },
  { key: "steam", title: "Steam System", checks: ["Regulator", "Superheater", "Steam pipes", "Blower"] },
  { key: "wheels", title: "Wheels", checks: ["Flange wear", "Tyre wear", "Hub tightness"] },
  { key: "bearings", title: "Bearings", checks: ["Axle box", "Crank pin", "Motion bearings"] },
  { key: "brake", title: "Brake System", checks: ["Vacuum pressure", "Brake block", "Hose couplings"] },
  { key: "lube", title: "Lubrication", checks: ["Mechanical lubricator", "Displacement oiler", "Grease points"] },
  { key: "water", title: "Water System", checks: ["Injector #1", "Injector #2", "Feed pump", "Tank level"] },
];

const CheckRow = ({ label, name, value, onChange }) => (
  <div className="grid grid-cols-3 items-center gap-3 py-2 border-b border-[#E9ECEF] last:border-b-0">
    <div className="text-sm text-[#0F2747] font-medium">{label}</div>
    <RadioGroup className="flex gap-4 col-span-2" value={value || ""} onValueChange={(v) => onChange(name, v)} data-testid={`check-${name}`}>
      {CHECK_OPTIONS.map((opt) => {
        const c = opt === "OK" ? "#28A745" : opt === "Observe" ? "#F4A100" : "#DC3545";
        return (
          <label key={opt} className="flex items-center gap-2 cursor-pointer text-xs font-semibold uppercase tracking-wider" style={{ color: c }}>
            <RadioGroupItem value={opt} className="border-[#E9ECEF]" />
            {opt}
          </label>
        );
      })}
    </RadioGroup>
  </div>
);

export default function DailyInspection() {
  const [locoId, setLocoId] = useState(ALL_LOCOS[0].id);
  const [checks, setChecks] = useState({});
  const [driver, setDriver] = useState("");
  const [workshop, setWorkshop] = useState("");
  const set = (k, v) => setChecks((c) => ({ ...c, [k]: v }));

  const totalChecks = SECTIONS.reduce((n, s) => n + s.checks.length, 0);
  const doneChecks = Object.keys(checks).length;
  const progress = Math.round((doneChecks / totalChecks) * 100);

  return (
    <div className="space-y-6" data-testid="inspection-page">
      {/* Header */}
      <Card>
        <div className="p-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-end">
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Locomotive</Label>
            <Select value={locoId} onValueChange={setLocoId}>
              <SelectTrigger data-testid="inspection-loco-select" className="mt-1.5 h-10 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {ALL_LOCOS.map((l) => <SelectItem key={l.id} value={l.id}>#{l.number} — {l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Inspector</Label>
            <Input defaultValue="R. Chettri" className="mt-1.5 h-10 rounded-lg" data-testid="inspection-inspector" />
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Date</Label>
            <Input type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="mt-1.5 h-10 rounded-lg" data-testid="inspection-date" />
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Progress</div>
            <div className="text-3xl font-bold text-[#0F2747] tracking-tight" data-testid="inspection-progress">{progress}%</div>
            <div className="w-full h-1.5 rounded-full bg-[#E9ECEF] mt-1 overflow-hidden">
              <div className="h-full bg-[#28A745]" style={{ width: `${progress}%`, transition: "width 300ms" }} />
            </div>
          </div>
        </div>
      </Card>

      {/* Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SECTIONS.map((s) => (
          <Card key={s.key} testId={`section-${s.key}`}>
            <CardHeader title={s.title} subtitle="Inspection Section" />
            <CardBody>
              {s.checks.map((c) => (
                <CheckRow
                  key={c}
                  label={c}
                  name={`${s.key}-${c}`}
                  value={checks[`${s.key}-${c}`]}
                  onChange={set}
                />
              ))}
            </CardBody>
          </Card>
        ))}

        <Card testId="section-driver">
          <CardHeader title="Driver Remarks" subtitle="Field observations" />
          <CardBody>
            <Textarea rows={5} value={driver} onChange={(e) => setDriver(e.target.value)} placeholder="Any operational anomalies, unusual sounds, performance issues…" className="rounded-lg" data-testid="driver-remarks" />
          </CardBody>
        </Card>
        <Card testId="section-workshop">
          <CardHeader title="Workshop Remarks" subtitle="Engineering notes" />
          <CardBody>
            <Textarea rows={5} value={workshop} onChange={(e) => setWorkshop(e.target.value)} placeholder="Actions taken, parts inspected, follow-up recommended…" className="rounded-lg" data-testid="workshop-remarks" />
          </CardBody>
        </Card>
      </div>

      {/* Action bar */}
      <div className="sticky bottom-0 bg-white/95 backdrop-blur-sm border border-[#E9ECEF] rounded-xl p-4 flex items-center justify-between shadow-[0_-2px_8px_rgba(15,39,71,0.04)]">
        <div className="flex items-center gap-2 text-sm text-[#495057]">
          <ClipboardCheck className="w-4 h-4 text-[#0F2747]" />
          <span><span className="font-semibold text-[#0F2747]">{doneChecks}</span> / {totalChecks} checks completed</span>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="rounded-lg" data-testid="save-draft-btn" onClick={() => toast.success("Draft saved")}>
            <Save className="w-4 h-4 mr-2" /> Save Draft
          </Button>
          <Button variant="outline" className="rounded-lg border-[#C89B3C] text-[#C89B3C] hover:bg-[#C89B3C]/10 hover:text-[#C89B3C]" data-testid="generate-ai-btn" onClick={() => toast.success("AI report generated — review under AI Diagnosis")}>
            <Brain className="w-4 h-4 mr-2" /> Generate AI Report
          </Button>
          <Button className="rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" data-testid="submit-inspection-btn" onClick={() => toast.success("Inspection submitted to workshop")}>
            <Send className="w-4 h-4 mr-2" /> Submit Inspection
          </Button>
        </div>
      </div>
    </div>
  );
}
