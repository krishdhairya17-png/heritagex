import { DHR_LOGO_SVG } from "@/components/DhrLogo";

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const blank = (v, n = 18) => (String(v ?? "").trim() ? esc(v) : "_".repeat(n));

/** Opens a print window with the DHR letterhead, the form title and body. Returns false when pop-ups are blocked. */
export function printForm({ title, clause, body }) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4;margin:14mm} body{font:12px/1.45 Arial,Helvetica,sans-serif;color:#111}
    .head{display:flex;align-items:center;gap:14px;border-bottom:2px solid #0F2747;padding-bottom:8px;margin-bottom:10px}
    .head svg{height:56px;width:auto;color:#0F2747} .head h1{margin:0;font-size:16px;color:#0F2747} .head p{margin:2px 0 0;font-size:11px;color:#444}
    table{border-collapse:collapse;width:100%;margin:8px 0} th,td{border:1px solid #333;padding:5px 6px;text-align:left;vertical-align:top} th{background:#eef2f6}
    .row{display:flex;justify-content:space-between;gap:20px;margin:6px 0}.sig{display:flex;justify-content:space-between;margin-top:46px}
    .sig div{border-top:1px solid #000;padding-top:4px;min-width:210px;text-align:center}.nb{font-size:10.5px;margin-top:14px;color:#333}
  </style></head><body>
  <div class="head">${DHR_LOGO_SVG}<div><h1>Darjeeling Himalayan Railway</h1><p>${esc(title)}${clause ? ` &middot; ${esc(clause)}` : ""}</p></div></div>
  ${body}
  <script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
  return true;
}
