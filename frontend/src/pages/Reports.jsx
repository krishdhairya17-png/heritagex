import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_LOCOS } from "@/data/mockData";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { FileText, Printer, Download, ClipboardCheck, Brain, Truck, Wrench, BarChart3, Layers } from "lucide-react";

const REPORTS = [
  { id: "daily", title: "Daily Inspection Report", icon: ClipboardCheck, desc: "Per-locomotive daily field checks summary" },
  { id: "ai", title: "AI Health Report", icon: Brain, desc: "Predictive diagnosis, RUL and recommended actions" },
  { id: "fleet", title: "Fleet Report", icon: Truck, desc: "Fleet-wide status, availability and health" },
  { id: "workshop", title: "Workshop Report", icon: Wrench, desc: "Workshop throughput, backlog, parts consumption" },
  { id: "maintenance", title: "Maintenance Summary", icon: BarChart3, desc: "Costs, MTBF and maintenance frequency" },
  { id: "component", title: "Component Life Report", icon: Layers, desc: "Component-wise remaining life and reliability" },
];

const PreviewContent = ({ report, loco }) => (
  <div className="bg-white text-[#0F2747]">
    <div className="text-center border-b-2 border-[#0F2747] pb-4 mb-6">
      <div className="text-[11px] uppercase tracking-widest text-[#C89B3C] font-bold">Darjeeling Himalayan Railway · HeritageX</div>
      <div className="text-2xl font-bold tracking-tight mt-1">{report.title}</div>
      <div className="text-xs text-[#495057] mt-1">Generated on {new Date().toLocaleString("en-IN")}</div>
    </div>
    {loco && (
      <div className="grid grid-cols-4 gap-4 mb-6 border border-[#E9ECEF] rounded-lg p-4">
        <div><div className="text-[10px] uppercase tracking-wider text-[#495057]">Loco</div><div className="font-semibold">#{loco.number}</div></div>
        <div><div className="text-[10px] uppercase tracking-wider text-[#495057]">Name</div><div className="font-semibold">{loco.name}</div></div>
        <div><div className="text-[10px] uppercase tracking-wider text-[#495057]">Type</div><div className="font-semibold">{loco.type}</div></div>
        <div><div className="text-[10px] uppercase tracking-wider text-[#495057]">Health</div><div className="font-semibold">{loco.health}%</div></div>
      </div>
    )}
    <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F2747] border-b border-[#E9ECEF] pb-1 mb-2">Executive Summary</h3>
    <p className="text-sm leading-relaxed text-[#495057] mb-4">
      This is an automatically generated {report.title.toLowerCase()} based on data available in HeritageX up to today. All figures are computed from live telemetry, inspection records, and predictive AI diagnostics.
    </p>
    <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F2747] border-b border-[#E9ECEF] pb-1 mb-2">Findings</h3>
    <ul className="text-sm text-[#0F2747] list-disc pl-5 space-y-1 mb-4">
      <li>Fleet availability: 84% (18 of 21 locomotives operational)</li>
      <li>Two critical alerts open — #797 (boiler) and #609 (alternator)</li>
      <li>Predicted 12 workshop-days of unplanned maintenance avoided in last 30 days</li>
      <li>Coal consumption trending -3.1% MoM</li>
    </ul>
    <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F2747] border-b border-[#E9ECEF] pb-1 mb-2">Recommendations</h3>
    <ol className="text-sm text-[#0F2747] list-decimal pl-5 space-y-1 mb-6">
      <li>Prioritize boiler tube replacement for #797 (P1)</li>
      <li>Schedule alternator winding replacement for #609 (P1)</li>
      <li>Increase vibration sampling to daily on #791 and #782</li>
      <li>Review workshop capacity — projected demand exceeds capacity in W3</li>
    </ol>
    <div className="border-t border-[#E9ECEF] pt-4 grid grid-cols-2 gap-6 text-xs text-[#495057]">
      <div>
        <div className="uppercase tracking-wider font-semibold">Prepared by</div>
        <div className="mt-2 h-10 border-b border-[#E9ECEF]" />
        <div className="mt-1">Chief Engineer · Tindharia</div>
      </div>
      <div>
        <div className="uppercase tracking-wider font-semibold">Approved by</div>
        <div className="mt-2 h-10 border-b border-[#E9ECEF]" />
        <div className="mt-1">Divisional Mechanical Engineer</div>
      </div>
    </div>
  </div>
);

export default function Reports() {
  const [open, setOpen] = useState(null);
  const [locoId, setLocoId] = useState(ALL_LOCOS[0].id);
  const loco = ALL_LOCOS.find((l) => l.id === locoId);

  return (
    <div className="space-y-6" data-testid="reports-page">
      <Card>
        <div className="p-6 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0F2747]/5 flex items-center justify-center"><FileText className="w-5 h-5 text-[#0F2747]" /></div>
            <div>
              <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">Printable Reports</div>
              <div className="text-lg font-bold text-[#0F2747] tracking-tight">Generate official DHR documentation</div>
            </div>
          </div>
          <Select value={locoId} onValueChange={setLocoId}>
            <SelectTrigger className="w-64 h-10 rounded-lg" data-testid="reports-loco-select"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {ALL_LOCOS.map((l) => <SelectItem key={l.id} value={l.id}>#{l.number} — {l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {REPORTS.map((r) => (
          <Card key={r.id} testId={`report-card-${r.id}`}>
            <CardBody>
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-lg bg-[#C89B3C]/10 flex items-center justify-center"><r.icon className="w-6 h-6 text-[#C89B3C]" /></div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#495057]">PDF · Printable</span>
              </div>
              <div className="mt-4 text-base font-bold text-[#0F2747] tracking-tight">{r.title}</div>
              <p className="text-xs text-[#495057] mt-1 leading-relaxed">{r.desc}</p>
              <div className="mt-5 flex items-center gap-2">
                <Button className="flex-1 rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" onClick={() => setOpen(r.id)} data-testid={`generate-${r.id}`}>
                  Generate
                </Button>
                <Button variant="outline" className="rounded-lg" onClick={() => setOpen(r.id)} data-testid={`preview-${r.id}`}>
                  Preview
                </Button>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#0F2747]">Report Preview</DialogTitle>
          </DialogHeader>
          {open && <PreviewContent report={REPORTS.find((r) => r.id === open)} loco={loco} />}
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setOpen(null)} className="rounded-lg">Close</Button>
            <Button variant="outline" onClick={() => window.print()} className="rounded-lg" data-testid="report-print"><Printer className="w-4 h-4 mr-2" />Print</Button>
            <Button className="rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" onClick={() => window.print()} data-testid="report-download"><Download className="w-4 h-4 mr-2" />Download PDF</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
