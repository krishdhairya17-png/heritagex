/** My Account - every signed-in user. Profile plus password change confirmed by an e-mailed 6-digit code. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { changePassword, fetchMyAccount, requestPasswordOtp, saveMyPhone } from "@/services/accountService";
import { passwordChecks } from "@/lib/passwordPolicy";
import { getProfile } from "@/lib/rbac";
import { currentRole } from "@/lib/identity";
import SignatureCard from "@/components/account/SignatureCard";

const inputCls = "w-full rounded-lg border border-[#dfe6ee] bg-white px-3 py-2 text-[13px] text-[#203246] outline-none focus:border-[#168c8c]";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-bold disabled:cursor-not-allowed disabled:opacity-50";

function OtpBoxes({ value, onChange }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");
  const put = (i, v) => {
    const clean = v.replace(/\D/g, "");
    if (!clean) { onChange(digits.map((d, k) => (k === i ? "" : d)).join("")); return; }
    const next = digits.slice(); clean.split("").slice(0, 6 - i).forEach((c, k) => { next[i + k] = c; });
    onChange(next.join(""));
    refs.current[Math.min(i + clean.length, 5)]?.focus();
  };
  return (
    <div className="flex gap-2" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={6} value={d} aria-label={`Digit ${i + 1}`}
          onChange={(e) => put(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus(); }}
          className="h-12 w-11 rounded-lg border border-[#dfe6ee] text-center text-lg font-bold text-[#0F2747] outline-none focus:border-[#168c8c]" />
      ))}
    </div>
  );
}

export default function MyAccount() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false); const [cooldown, setCooldown] = useState(0);
  const [serverRules, setServerRules] = useState([]);
  const [phone, setPhone] = useState("");

  useEffect(() => { fetchMyAccount().then((m) => { setMe(m); setPhone(m.phone || ""); }).catch((e) => setError(e.message)); }, []);
  useEffect(() => { if (cooldown <= 0) return undefined; const t = setTimeout(() => setCooldown((c) => c - 1), 1000); return () => clearTimeout(t); }, [cooldown]);

  const checks = useMemo(() => passwordChecks(pw, me || {}), [pw, me]);
  const strong = checks.every((c) => c.ok) && pw === pw2 && pw.length > 0;
  const label = getProfile(currentRole())?.label;

  async function sendCode() {
    setBusy(true);
    try { const r = await requestPasswordOtp(); toast.success(r.message); setStep(2); setCooldown(60); setOtp(""); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true); setServerRules([]);
    try {
      await changePassword(otp, pw);
      toast.success("Password changed. Other devices were signed out.");
      setStep(1); setOtp(""); setPw(""); setPw2("");
      if (me?.must_change_password) navigate("/", { replace: true }); else setMe({ ...me, must_change_password: false });
    } catch (e) { toast.error(e.message); if (/code|tries|Locked/i.test(e.message)) setStep(2); } finally { setBusy(false); }
  }

  if (error) return <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>;
  if (!me) return <p className="p-6 text-sm text-[#66788a]">Loading…</p>;

  return (
    <section className="mx-auto max-w-3xl space-y-6" data-testid="my-account">
      {me.must_change_password && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
          <b>Set your own password to continue.</b> You are using a temporary password. Choose a strong one below; the rest of HeritageX opens afterwards.
        </div>)}

      <div className="rounded-xl border border-[#E9ECEF] bg-white p-5">
        <div className="mb-3 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#147f83]" /><h2 className="font-bold text-[#0F2747]">My account</h2></div>
        <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
          {[["Name", me.name], ["Employee ID", me.employee_id], ["Designation", me.designation || label], ["Workshop", me.shop_name], ["Role", me.role], ["E-mail", me.email_masked || "Not registered"]].map(([k, v]) => (
            <div key={k}><dt className="text-[11px] font-bold text-[#66788a]">{k}</dt><dd className="font-semibold text-[#203246]">{v}</dd></div>))}
        </dl>
        <div className="mt-4 flex max-w-sm items-end gap-2">
          <div className="flex-1"><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Phone</label><input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <button className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60]`} onClick={async () => { try { await saveMyPhone(phone); toast.success("Phone saved"); } catch (e) { toast.error(e.message); } }}>Save</button>
        </div>
      </div>

      <SignatureCard me={me} />

      <div className="rounded-xl border border-[#E9ECEF] bg-white p-5">
        <div className="mb-4 flex items-center gap-2"><KeyRound className="h-5 w-5 text-[#147f83]" /><h2 className="font-bold text-[#0F2747]">Change password</h2></div>
        <ol className="mb-5 flex gap-2 text-[11px] font-bold text-[#66788a]">{["1  Send code", "2  Enter code", "3  New password"].map((s, i) => <li key={s} className={`rounded-full px-3 py-1 ${step === i + 1 ? "bg-[#0F2747] text-white" : "bg-[#f1f4f6]"}`}>{s}</li>)}</ol>

        {!me.has_email ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">No e-mail address is registered for you. Ask the In-Charge (IC/TDH) to add it in User Management, then you can change your password here.</p>
        ) : step === 1 ? (
          <div className="space-y-3"><p className="text-[13px] text-[#495057]">We will e-mail a 6-digit code to <b>{me.email_masked}</b>. It is valid for 10 minutes.</p>
            <button className={`${btn} bg-[#147f83] text-white hover:bg-[#106d70]`} disabled={busy} onClick={sendCode}><Mail className="h-4 w-4" /> Send code</button></div>
        ) : step === 2 ? (
          <div className="space-y-3">
            <p className="text-[13px] text-[#495057]">Enter the 6-digit code sent to <b>{me.email_masked}</b>.</p>
            <OtpBoxes value={otp} onChange={setOtp} />
            <div className="flex flex-wrap items-center gap-3">
              <button className={`${btn} bg-[#147f83] text-white hover:bg-[#106d70]`} disabled={otp.length !== 6} onClick={() => setStep(3)}>Continue</button>
              <button className="text-[12px] font-bold text-[#147f83] disabled:text-[#9aa7b4]" disabled={busy || cooldown > 0} onClick={sendCode}>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">New password</label><input type={show ? "text" : "password"} autoComplete="new-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
              <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">Confirm new password</label><input type={show ? "text" : "password"} autoComplete="new-password" className={inputCls} value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
            </div>
            <label className="flex items-center gap-2 text-[12px] text-[#495057]"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password</label>
            <ul className="grid gap-1 sm:grid-cols-2" aria-label="Password rules">
              {checks.map((c) => <li key={c.id} className={`flex items-center gap-1.5 text-[12px] ${c.ok ? "text-emerald-700" : "text-[#66788a]"}`}>{c.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}{c.label}</li>)}
              <li className={`flex items-center gap-1.5 text-[12px] ${pw && pw === pw2 ? "text-emerald-700" : "text-[#66788a]"}`}>{pw && pw === pw2 ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}Both entries match</li>
            </ul>
            {serverRules.length > 0 && <p className="text-[12px] text-rose-700">{serverRules.join(" · ")}</p>}
            <div className="flex gap-2"><button className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60]`} onClick={() => setStep(2)}>Back</button><button className={`${btn} bg-[#147f83] text-white hover:bg-[#106d70]`} disabled={!strong || busy} onClick={save}>Change password</button></div>
            <p className="text-[11px] text-[#8795a5]">After the change every other device is signed out. Passwords you used in the last 5 changes are not allowed.</p>
          </div>)}
      </div>
    </section>
  );
}
