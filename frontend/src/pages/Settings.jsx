import { Card, CardHeader, CardBody } from "@/components/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Save, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Settings() {
  const navigate = useNavigate();

  const handleSignOut = () => {
    window.sessionStorage.removeItem("heritagex-auth-role");
    navigate("/", { replace: true });
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="settings-page">
      <Card>
        <CardHeader title="Organisation" subtitle="Railway details" />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Zone</Label>
            <Input defaultValue="Northeast Frontier Railway (NFR)" className="mt-1.5 h-10 rounded-lg" />
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Division</Label>
            <Input defaultValue="Katihar · DHR Section" className="mt-1.5 h-10 rounded-lg" />
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Primary Workshop</Label>
            <Select defaultValue="Tindharia">
              <SelectTrigger className="mt-1.5 h-10 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Tindharia">Tindharia</SelectItem>
                <SelectItem value="Kurseong">Kurseong</SelectItem>
                <SelectItem value="Siliguri">Siliguri Junction</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Timezone</Label>
            <Input defaultValue="Asia/Kolkata (IST · UTC+5:30)" className="mt-1.5 h-10 rounded-lg" />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="AI Engine" subtitle="Predictive settings" />
        <CardBody className="space-y-5">
          {[
            { k: "Enable predictive alerts", d: "Push high-severity AI alerts to the dashboard.", def: true },
            { k: "Vibration sampling · daily", d: "Increase sampling rate on locomotives flagged as declining.", def: true },
            { k: "Auto-generate AI reports", d: "Attach an AI health report to every submitted inspection.", def: false },
            { k: "Explainability panel", d: "Show model reasoning in the AI Diagnosis screen.", def: true },
          ].map((s, i) => (
            <div key={i} className="flex items-start justify-between gap-6 pb-4 border-b border-[#E9ECEF] last:border-b-0 last:pb-0">
              <div>
                <div className="text-sm font-semibold text-[#0F2747]">{s.k}</div>
                <div className="text-xs text-[#495057] mt-0.5">{s.d}</div>
              </div>
              <Switch defaultChecked={s.def} data-testid={`setting-toggle-${i}`} />
            </div>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Notifications" subtitle="Delivery preferences" />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Critical alert channel</Label>
            <Select defaultValue="email-sms">
              <SelectTrigger className="mt-1.5 h-10 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email only</SelectItem>
                <SelectItem value="sms">SMS only</SelectItem>
                <SelectItem value="email-sms">Email + SMS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">Digest frequency</Label>
            <Select defaultValue="daily">
              <SelectTrigger className="mt-1.5 h-10 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardBody>
      </Card>

      <div className="flex justify-between items-center pt-2">
        <Button variant="outline" className="rounded-lg text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700" onClick={handleSignOut} data-testid="settings-signout">
          <LogOut className="w-4 h-4 mr-2" /> Sign Out
        </Button>
        <Button className="rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" onClick={() => toast.success("Settings saved")} data-testid="settings-save">
          <Save className="w-4 h-4 mr-2" /> Save Changes
        </Button>
      </div>
    </div>
  );
}
