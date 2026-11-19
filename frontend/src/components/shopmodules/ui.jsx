// Small shared UI pieces for the shop modules (same look as the existing shop workspaces).
export const STATUS_STYLE = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Received: "bg-blue-50 text-blue-700 border-blue-200",
  "In progress": "bg-violet-50 text-violet-700 border-violet-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
export function StatusPill({ status }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLE[status] || "border-slate-200 bg-slate-100 text-slate-600"}`}>{status}</span>;
}
export function Card({ children, className = "" }) {
  return <div className={`rounded-xl border border-[#dfe6ee] bg-white ${className}`}>{children}</div>;
}
export function ModuleHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="text-2xl font-bold text-[#0F2747]">{title}</h2>{subtitle && <p className="mt-1 max-w-2xl text-sm text-[#6C757D]">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
export const btnPrimary = `${btn} bg-[#147f83] text-white hover:bg-[#106d70]`;
export const btnGhost = `${btn} border border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f5f8fa]`;
export const inputCls = "w-full rounded-lg border border-[#dfe6ee] bg-white px-3 py-2 text-[13px] text-[#203246] outline-none focus:border-[#168c8c]";
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");
export const fmtDateTime = (iso) => (iso ? `${fmtDate(iso)} · ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "—");
