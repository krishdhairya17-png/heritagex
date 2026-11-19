import { useState } from "react";
import { Card, CardHeader, CardBody } from "@/components/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PlusCircle, Save } from "lucide-react";

const Field = ({ label, children, required }) => (
  <div>
    <Label className="text-[11px] uppercase tracking-wider font-semibold text-[#495057]">
      {label} {required && <span className="text-[#DC3545]">*</span>}
    </Label>
    <div className="mt-1.5">{children}</div>
  </div>
);

export default function RegisterLocomotive() {
  const [form, setForm] = useState({
    number: "", name: "", type: "Steam", builder: "", year: "",
    wheelArrangement: "", fuel: "Coal", shed: "Tindharia", notes: ""
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.number || !form.name || !form.builder) {
      toast.error("Please fill all required fields.");
      return;
    }
    toast.success(`Locomotive #${form.number} — ${form.name} registered successfully.`);
    setForm({ number: "", name: "", type: "Steam", builder: "", year: "", wheelArrangement: "", fuel: "Coal", shed: "Tindharia", notes: "" });
  };

  return (
    <form onSubmit={submit} className="max-w-5xl space-y-6" data-testid="register-loco-page">
      <Card>
        <CardHeader
          title="Register New Locomotive"
          subtitle="Fleet onboarding"
          action={<div className="w-10 h-10 rounded-lg bg-[#C89B3C]/10 flex items-center justify-center"><PlusCircle className="w-5 h-5 text-[#C89B3C]" /></div>}
        />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Loco Number" required>
            <Input data-testid="reg-number" value={form.number} onChange={set("number")} placeholder="e.g. 810" className="rounded-lg" />
          </Field>
          <Field label="Loco Name" required>
            <Input data-testid="reg-name" value={form.name} onChange={set("name")} placeholder="e.g. Everest" className="rounded-lg" />
          </Field>
          <Field label="Type" required>
            <Select value={form.type} onValueChange={set("type")}>
              <SelectTrigger data-testid="reg-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Steam">Steam</SelectItem>
                <SelectItem value="Diesel">Diesel</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Fuel">
            <Select value={form.fuel} onValueChange={set("fuel")}>
              <SelectTrigger data-testid="reg-fuel"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Coal">Coal</SelectItem>
                <SelectItem value="HSD">HSD (Diesel)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Builder / Manufacturer" required>
            <Input data-testid="reg-builder" value={form.builder} onChange={set("builder")} placeholder="e.g. North British Loco. Co." className="rounded-lg" />
          </Field>
          <Field label="Year of Manufacture">
            <Input data-testid="reg-year" type="number" value={form.year} onChange={set("year")} placeholder="e.g. 1925" className="rounded-lg" />
          </Field>
          <Field label="Wheel Arrangement">
            <Input data-testid="reg-wheel" value={form.wheelArrangement} onChange={set("wheelArrangement")} placeholder="e.g. 0-4-0T / Bo-Bo" className="rounded-lg" />
          </Field>
          <Field label="Home Shed">
            <Select value={form.shed} onValueChange={set("shed")}>
              <SelectTrigger data-testid="reg-shed"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Tindharia">Tindharia</SelectItem>
                <SelectItem value="Kurseong">Kurseong</SelectItem>
                <SelectItem value="Siliguri Jn.">Siliguri Junction</SelectItem>
                <SelectItem value="Workshop">Workshop</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Registration Notes">
              <Textarea data-testid="reg-notes" value={form.notes} onChange={set("notes")} rows={4} placeholder="Historical notes, provenance, prior service history…" className="rounded-lg" />
            </Field>
          </div>
        </CardBody>
        <div className="px-6 py-4 border-t border-[#E9ECEF] flex items-center justify-end gap-3">
          <Button type="button" variant="outline" className="rounded-lg" data-testid="reg-cancel">Cancel</Button>
          <Button type="submit" className="rounded-lg bg-[#0F2747] hover:bg-[#0a1b32] text-white" data-testid="reg-submit">
            <Save className="w-4 h-4 mr-2" />Register Locomotive
          </Button>
        </div>
      </Card>
    </form>
  );
}
