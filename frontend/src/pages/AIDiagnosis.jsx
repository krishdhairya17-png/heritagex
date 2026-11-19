import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import HealthGauge from "@/components/HealthGauge";
import { AI_DIAGNOSIS, AI_COMPONENT_HEALTH, ALL_LOCOS } from "@/data/mockData";
import { healthColor } from "@/components/HealthBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Brain, TrendingDown, TrendingUp, Minus, HelpCircle, X, Clock, Zap } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog";

const trendIcon = (t) => t === "declining" ? TrendingDown : t === "stable" ? Minus : TrendingUp;
const trendColor = (t) => t === "declining" ? "#DC3545" : t === "stable" ? "#28A745" : "#F4A100";

export default function AIDiagnosis() {
  const [locoId, setLocoId] = useState(ALL_LOCOS[3].id);
  const [explainOpen, setExplainOpen] = useState(false);
  const loco = ALL_LOCOS.find((l) => l.id === locoId);
  const d = AI_DIAGNOSIS;

  return (
    <div className="space-y-6" data-testid="ai-diagnosis-page">
      <Card>
        <div className="p-6 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#C89B3C]/10 flex items-center justify-center">
              <Brain className="w-6 h-6 text-[#C89B3C]" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">AI Diagnostic Engine</div>
              <div className="text-xl font-bold text-[#0F2747] tracking-tight">Predictive Health Analysis</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">Locomotive</span>
            <Select value={locoId} onValueChange={setLocoId}>
              <SelectTrigger className="w-64 h-10 rounded-lg" data-testid="ai-loco-select"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {ALL_LOCOS.map((l) => <SelectItem key={l.id} value={l.id}>#{l.number} — {l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Main split: Gauge + Summary + Faults */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card>
          <CardHeader title="Overall Health Score" subtitle="AI-computed" />
          <CardBody className="flex flex-col items-center">
            <HealthGauge score={d.overallHealth} testId="ai-gauge" />
            <div className="mt-6 w-full grid grid-cols-2 gap-3 text-center">
              <div className="p-3 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">Confidence</div>
                <div className="text-lg font-bold text-[#0F2747] mt-0.5">{d.confidence}%</div>
              </div>
              <div className="p-3 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">RUL</div>
                <div className="text-lg font-bold text-[#0F2747] mt-0.5">42d</div>
              </div>
            </div>
            <Button variant="outline" className="mt-4 rounded-lg w-full border-[#C89B3C] text-[#C89B3C] hover:bg-[#C89B3C]/10 hover:text-[#C89B3C]" onClick={() => setExplainOpen(true)} data-testid="explain-why-btn">
              <HelpCircle className="w-4 h-4 mr-2" /> Explain Why
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Probable Faults" subtitle="Ranked by confidence" />
          <div className="divide-y divide-[#E9ECEF]">
            {d.probableFaults.map((f, i) => (
              <div key={i} className="px-6 py-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-semibold text-[#0F2747]">{f.fault}</div>
                  <div className="text-xs font-bold text-[#0F2747]">{f.confidence}%</div>
                </div>
                <div className="w-full h-2 bg-[#E9ECEF] rounded-full overflow-hidden">
                  <div className="h-full" style={{ width: `${f.confidence}%`, backgroundColor: f.confidence > 80 ? "#DC3545" : f.confidence > 65 ? "#F4A100" : "#C89B3C" }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Root Cause & RUL" subtitle="AI insight" />
          <CardBody>
            <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">Root Cause</div>
            <p className="text-sm text-[#0F2747] mt-1 leading-relaxed">{d.rootCause}</p>
            <div className="mt-4 p-3 rounded-lg border border-[#F4A100]/30 bg-[#F4A100]/5 flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#F4A100] flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] uppercase tracking-widest font-semibold text-[#F4A100]">Remaining Useful Life</div>
                <div className="text-sm font-semibold text-[#0F2747] mt-0.5">{d.remainingUsefulLife}</div>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Component grid */}
      <Card>
        <CardHeader title="Component Health" subtitle="Sub-system diagnostics" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 p-6">
          {AI_COMPONENT_HEALTH.map((c) => {
            const hc = healthColor(c.score);
            const T = trendIcon(c.trend);
            return (
              <div key={c.name} className="rounded-xl border border-[#E9ECEF] p-4" data-testid={`component-${c.name.toLowerCase().replace(/\s/g, "-")}`}>
                <div className="flex items-start justify-between">
                  <div className="text-sm font-semibold text-[#0F2747]">{c.name}</div>
                  <T className="w-4 h-4" style={{ color: trendColor(c.trend) }} />
                </div>
                <div className="text-3xl font-bold mt-1 tracking-tight" style={{ color: hc.text }}>{c.score}%</div>
                <div className="w-full h-1.5 bg-[#E9ECEF] rounded-full overflow-hidden mt-1">
                  <div className="h-full" style={{ width: `${c.score}%`, backgroundColor: hc.text }} />
                </div>
                <p className="text-xs text-[#495057] mt-2 leading-relaxed">{c.note}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Recommended actions */}
      <Card>
        <CardHeader title="Recommended Actions" subtitle="Prioritized" action={<Zap className="w-4 h-4 text-[#C89B3C]" />} />
        <div className="divide-y divide-[#E9ECEF]">
          {d.recommendedActions.map((a, i) => (
            <div key={i} className="px-6 py-3 flex items-start gap-3">
              <div className="w-6 h-6 rounded-md bg-[#0F2747] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</div>
              <div className="text-sm text-[#0F2747] pt-0.5">{a}</div>
            </div>
          ))}
        </div>
      </Card>

      <Dialog open={explainOpen} onOpenChange={setExplainOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-[#0F2747]">Why this diagnosis?</DialogTitle>
            <DialogDescription className="text-[#495057]">
              Model transparency for locomotive #{loco?.number} — {loco?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-[#0F2747] leading-relaxed">{d.explanation}</div>
          <div className="grid grid-cols-3 gap-3 mt-2">
            {[
              { k: "Vibration", v: "6mo trend" },
              { k: "Temperature", v: "812 °C peak" },
              { k: "Audio signature", v: "3 anomalies" },
            ].map((x) => (
              <div key={x.k} className="p-3 bg-[#F8F9FA] rounded-lg">
                <div className="text-[10px] uppercase tracking-wider text-[#495057] font-semibold">{x.k}</div>
                <div className="text-sm font-semibold text-[#0F2747] mt-0.5">{x.v}</div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExplainOpen(false)} className="rounded-lg"><X className="w-4 h-4 mr-2" />Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
