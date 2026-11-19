/**
 * User Management - In-Charge (IC/TDH) / Master only.
 * Register an SSE (or PCO / RPF) with basic details, assign the job (position) and the workshop. The account is created
 * in the database straight away; the person signs in at /login with the Employee ID and temporary password shown here and
 * lands in the assigned shop.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, KeyRound, Pencil, Printer, ShieldCheck, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { createUser, fetchUserOptions, fetchUsers, resetUserPassword, updateUser } from "@/services/userAdminService";
import { printForm, esc } from "@/lib/printForm";
import { LOCAL_SHOPS } from "@/services/shopService";

const inputCls = "w-full rounded-lg border border-[#dfe6ee] bg-white px-3 py-2 text-[13px] text-[#203246] outline-none focus:border-[#168c8c]";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimary = `${btn} bg-[#147f83] text-white hover:bg-[#106d70]`;
const btnGhost = `${btn} border border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f5f8fa]`;
// Shown until the server answers (and if it cannot): the server re-checks every choice, so this only fills the dropdowns.
const NON_SSE = ["pco", "rpf", "administration"];
const FALLBACK = {
  positions: [
    { value: "SSE", label: "SSE (Senior Section Engineer)", designation: "Senior Section Engineer", shops: LOCAL_SHOPS.filter((s) => !NON_SSE.includes(s.slug)).map((s) => s.slug) },
    { value: "PCO", label: "SSE/PCO (Planning & Control Office)", designation: "SSE, Planning & Control Office", shops: ["pco"] },
    { value: "RPF", label: "RPF Gate Duty", designation: "Railway Protection Force", shops: ["rpf"] },
  ],
  shops: LOCAL_SHOPS.map((s) => ({ slug: s.slug, name: s.name })),
};
const EMPTY = { name: "", employee_id: "", email: "", phone: "", position: "SSE", shop_slug: "", designation: "" };

const Field = ({ label, hint, children }) => (
  <div><label className="mb-1 block text-[11px] font-bold text-[#66788a]">{label}</label>{children}{hint && <p className="mt-1 text-[11px] text-[#8795a5]">{hint}</p>}</div>
);

function printSlip(user, credentials) {
  printForm({
    title: "Login credentials", clause: "HeritageX",
    body: `<table><tbody>
      <tr><th style="width:34%">Name</th><td>${esc(user.name)}</td></tr>
      <tr><th>Position</th><td>${esc(user.designation || user.position)}</td></tr>
      <tr><th>Workshop</th><td>${esc(user.shop_name)}</td></tr>
      <tr><th>Login ID</th><td><b>${esc(credentials.login_id)}</b></td></tr>
      <tr><th>Temporary password</th><td><b>${esc(credentials.temp_password)}</b></td></tr>
      <tr><th>Sign in at</th><td>${esc(window.location.origin)}/login</td></tr></tbody></table>
      <p class="nb">Use the Login ID (or e-mail) with the temporary password. Change it on first use with "Forgot password". Keep this slip private and do not share it.</p>`,
  });
}

function CredentialsCard({ result, onClose }) {
  const { user, credentials, warnings = [] } = result;
  const copy = async () => {
    try { await navigator.clipboard.writeText(`Login ID: ${credentials.login_id}\nPassword: ${credentials.temp_password}`); toast.success("Copied"); } catch { toast.error("Could not copy - select and copy manually"); }
  };
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4" role="status" data-testid="credentials-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-bold text-emerald-900">{user.name} is registered and assigned to {user.shop_name}</p>
          <p className="mt-0.5 text-[12px] text-emerald-800">Give them these details now. The temporary password is shown only this once.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded p-1 text-emerald-800 hover:bg-emerald-100"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-white px-3 py-2"><p className="text-[11px] font-bold text-[#66788a]">Login ID</p><p className="font-mono text-[15px] font-bold text-[#0F2747]">{credentials.login_id}</p></div>
        <div className="rounded-lg bg-white px-3 py-2"><p className="text-[11px] font-bold text-[#66788a]">Temporary password</p><p className="font-mono text-[15px] font-bold text-[#0F2747]">{credentials.temp_password}</p></div>
      </div>
      {warnings.map((w) => <p key={w} className="mt-2 text-[12px] text-amber-800">{w}</p>)}
      <div className="mt-3 flex flex-wrap gap-2"><button onClick={copy} className={btnGhost}><Copy className="h-3.5 w-3.5" /> Copy</button><button onClick={() => printSlip(user, credentials)} className={btnGhost}><Printer className="h-3.5 w-3.5" /> Print slip</button></div>
    </div>
  );
}

export default function UserManagement() {
  const [options, setOptions] = useState(FALLBACK);
  const [optionsError, setOptionsError] = useState("");
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState("");
  const [result, setResult] = useState(null);
  const [filters, setFilters] = useState({ q: "", shop: "", status: "" });
  const [editing, setEditing] = useState(null);
  const [loadError, setLoadError] = useState("");

  const position = options.positions.find((p) => p.value === form.position);
  const shopName = useMemo(() => Object.fromEntries(options.shops.map((s) => [s.slug, s.name])), [options.shops]);
  const allowedShops = (position?.shops || []).map((slug) => ({ slug, name: shopName[slug] || slug }));

  const load = useCallback(async () => {
    try { setUsers(await fetchUsers(filters)); setLoadError(""); } catch (e) { setLoadError(e.message); }
  }, [filters]);
  useEffect(() => { fetchUserOptions().then((o) => { setOptions(o); setOptionsError(""); }).catch((e) => setOptionsError(e.message)); }, []);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  // Picking a position fixes the workshop when it only has one (PCO, RPF) and pre-fills the designation.
  const setPosition = (value) => {
    const p = options.positions.find((x) => x.value === value);
    setForm((f) => ({ ...f, position: value, shop_slug: p?.shops.length === 1 ? p.shops[0] : "", designation: "" }));
    setNeedsConfirm("");
  };

  async function submit(e, allowAdditional = false) {
    e?.preventDefault();
    setSaving(true); setNeedsConfirm("");
    try {
      const res = await createUser({ ...form, allow_additional: allowAdditional });
      setResult(res); setForm({ ...EMPTY, position: form.position, shop_slug: position?.shops.length === 1 ? position.shops[0] : "" });
      toast.success("User created"); load();
    } catch (err) {
      if (/already has an active SSE/i.test(err.message)) setNeedsConfirm(err.message); else toast.error(err.message);
    } finally { setSaving(false); }
  }

  async function toggleActive(u) {
    if (u.is_active && !window.confirm(`Deactivate ${u.name}? They will be signed out and cannot log in.`)) return;
    try { await updateUser(u.id, { is_active: !u.is_active }); toast.success(u.is_active ? "Deactivated" : "Activated"); load(); } catch (e) { toast.error(e.message); }
  }
  async function reset(u) {
    if (!window.confirm(`Create a new temporary password for ${u.name}? The old password stops working.`)) return;
    try { const r = await resetUserPassword(u.id); setResult({ user: u, credentials: r.credentials }); window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { toast.error(e.message); }
  }
  async function saveEdit(e) {
    e.preventDefault();
    try { await updateUser(editing.id, { name: editing.name, email: editing.email, phone: editing.phone, designation: editing.designation, position: editing.position, shop_slug: editing.shop_slug }); toast.success("Saved"); setEditing(null); load(); } catch (err) { toast.error(err.message); }
  }
  const editPos = options.positions.find((p) => p.value === editing?.position);

  return (
    <div className="space-y-6" data-testid="user-management">
      <div className="flex gap-3 rounded-xl border border-[#C89B3C]/30 bg-[#C89B3C]/10 p-4">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F2747]" />
        <div><h2 className="font-bold text-[#0F2747]">User Management (In-Charge only)</h2>
          <p className="text-sm text-[#495057]">Register an SSE, assign the job and the workshop. The login is created in the database immediately; the user signs in and lands in that workshop. Administrator, DME, AME and IC/TDH accounts cannot be created or changed here.</p></div>
      </div>

      {result && <CredentialsCard result={result} onClose={() => setResult(null)} />}

      <form onSubmit={submit} className="space-y-4 rounded-xl border border-[#E9ECEF] bg-white p-5">
        <div className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-[#147f83]" /><h3 className="font-bold text-[#0F2747]">Register a new user</h3></div>
        {optionsError && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900" role="alert">Could not load the live lists from the server ({optionsError}). The built-in lists are shown; creating a user will still be checked by the server.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Full name *"><input required minLength={2} className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Employee ID" hint="Leave blank to generate one (e.g. SSE-PAIN-001)"><input className={inputCls} value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} /></Field>
          <Field label="E-mail" hint="Needed for “Forgot password” (OTP)"><input type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Phone"><input inputMode="tel" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Job / position *"><select required className={inputCls} value={form.position} onChange={(e) => setPosition(e.target.value)}>{options.positions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></Field>
          <Field label="Workshop *" hint={position?.shops.length === 1 ? "Fixed for this position" : "The shop this SSE will work in"}>
            <select required disabled={position?.shops.length === 1} className={inputCls} value={form.shop_slug} onChange={(e) => { setForm({ ...form, shop_slug: e.target.value }); setNeedsConfirm(""); }}>
              <option value="">— select workshop —</option>{allowedShops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </select></Field>
          <Field label="Designation" hint={position ? `Default: ${position.designation}` : ""}><input className={inputCls} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder={position?.designation} /></Field>
        </div>
        {needsConfirm && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-900" role="alert">
            {needsConfirm} <button type="button" onClick={() => submit(null, true)} className="ml-1 font-bold underline">Add anyway</button>
          </div>
        )}
        <button disabled={saving || !form.shop_slug || form.name.trim().length < 2} className={btnPrimary}>{saving ? "Creating…" : "Create user"}</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-[#E9ECEF] bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E9ECEF] px-5 py-4">
          <h3 className="mr-auto font-bold text-[#0F2747]">Registered users ({users.length})</h3>
          <input className={`${inputCls} !w-52`} placeholder="Search name, ID, e-mail" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
          <select className={`${inputCls} !w-52`} value={filters.shop} onChange={(e) => setFilters({ ...filters, shop: e.target.value })}><option value="">All workshops</option>{options.shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
          <select className={`${inputCls} !w-32`} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        </div>
        {loadError && <p className="px-5 py-3 text-[13px] text-rose-700">{loadError}</p>}
        <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-[12px]">
          <thead className="bg-[#F8F9FA] text-[11px] uppercase tracking-wide text-[#495057]"><tr>{["Login ID", "Name", "Position", "Workshop", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-[#E9ECEF]">
            {users.length === 0 && !loadError && <tr><td colSpan={6} className="px-4 py-8 text-center text-[#66788a]">No users match.</td></tr>}
            {users.map((u) => (
              <tr key={u.id} className={u.is_active ? "" : "bg-[#fafafa] text-[#8795a5]"}>
                <td className="px-4 py-3 font-mono font-semibold text-[#0F2747]">{u.employee_id}</td>
                <td className="px-4 py-3"><p className="font-semibold">{u.name}</p><p className="text-[11px] text-[#8795a5]">{u.email}</p></td>
                <td className="px-4 py-3">{u.designation || u.role}</td>
                <td className="px-4 py-3">{u.shop_name}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${u.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{u.is_active ? "Active" : "Inactive"}</span></td>
                <td className="px-4 py-3">{u.managed ? (
                  <div className="flex flex-wrap gap-1.5">
                    <button className={btnGhost} onClick={() => setEditing({ ...u })}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                    <button className={btnGhost} onClick={() => reset(u)}><KeyRound className="h-3.5 w-3.5" /> Reset password</button>
                    <button className={btnGhost} onClick={() => toggleActive(u)}>{u.is_active ? "Deactivate" : "Activate"}</button>
                  </div>) : <span className="text-[11px] text-[#8795a5]">Protected account</span>}</td>
              </tr>))}
          </tbody></table></div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Edit user">
          <form onSubmit={saveEdit} className="w-full max-w-lg space-y-3 rounded-xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between"><h3 className="font-bold text-[#0F2747]">Edit {editing.employee_id}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Close"><X className="h-4 w-4" /></button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><input required className={inputCls} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="E-mail"><input required type="email" className={inputCls} value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
              <Field label="Phone"><input className={inputCls} value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
              <Field label="Designation"><input className={inputCls} value={editing.designation} onChange={(e) => setEditing({ ...editing, designation: e.target.value })} /></Field>
              <Field label="Job / position"><select className={inputCls} value={editing.position} onChange={(e) => { const p = options.positions.find((x) => x.value === e.target.value); setEditing({ ...editing, position: e.target.value, shop_slug: p.shops.length === 1 ? p.shops[0] : (p.shops.includes(editing.shop_slug) ? editing.shop_slug : "") }); }}>{options.positions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></Field>
              <Field label="Workshop"><select required disabled={editPos?.shops.length === 1} className={inputCls} value={editing.shop_slug || ""} onChange={(e) => setEditing({ ...editing, shop_slug: e.target.value })}><option value="">— select —</option>{(editPos?.shops || []).map((slug) => <option key={slug} value={slug}>{shopName[slug] || slug}</option>)}</select></Field>
            </div>
            <p className="text-[11px] text-[#8795a5]">Changing the workshop takes effect the next time the user signs in.</p>
            <div className="flex justify-end gap-2"><button type="button" className={btnGhost} onClick={() => setEditing(null)}>Cancel</button><button className={btnPrimary} disabled={!editing.shop_slug}>Save changes</button></div>
          </form>
        </div>)}
    </div>
  );
}
