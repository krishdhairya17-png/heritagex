import { shopLabel } from "@/services/memoService";
import { DHR_LOGO_SVG } from "@/components/DhrLogo";
import { getApiToken } from "@/services/apiClient";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const longDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
const stamp = (d) => `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

/** Builds the formal office-memorandum letter. The print date/time is taken at the moment of printing. */
export function memoLetterHtml(memo, printedBy = "") {
  const to = memo.recipients.filter((r) => r.role === "to").map((r) => shopLabel(r.shop_id));
  const cc = memo.recipients.filter((r) => r.role === "cc").map((r) => shopLabel(r.shop_id));
  const printed = new Date();
  const body = esc(memo.body).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`).join("");

  const signatures = memo.signatures || [];
  let signersHtml = "";

  if (signatures.length > 0) {
    signersHtml = `<div class="signers-container" style="display:flex; justify-content:flex-end; gap:36px; margin-top:36px; page-break-inside:avoid; break-inside:avoid;">
      ${signatures.map((sig, idx) => {
      const seed = (Number(memo.id || 1) * 31 + Number(sig.id || idx + 1) * 17) % 1000;
      const rot = (((seed % 41) - 20) / 10).toFixed(1);
      const xOff = (((seed % 7) - 3)).toFixed(0);
      return `<div class="sign-block" style="text-align:center; min-width:180px; page-break-inside:avoid; break-inside:avoid;">
          <div style="height:52px; display:flex; align-items:flex-end; justify-content:center; margin-bottom:4px;">
            ${sig.has_image && sig.signature_url
          ? `<img src="${sig.signature_url}${getApiToken() ? `?token=${encodeURIComponent(getApiToken())}` : ''}" alt="Signature" style="height:48px; max-width:160px; object-fit:contain; mix-blend-mode:multiply; -webkit-print-color-adjust:exact; print-color-adjust:exact; transform:rotate(${rot}deg) translateX(${xOff}px); filter:drop-shadow(0 0 0.4px rgba(27,42,74,0.45));" />`
          : `<div style="font-size:9pt; font-style:italic; color:#444; font-family:Arial,sans-serif;">Signed digitally by<br/><b>${esc(sig.signer_name)}</b></div>`}
          </div>
          <div class="line" style="border-top:1px solid #111; padding-top:4px;">
            <b>${esc(sig.signer_name)}</b><br/>
            <span style="font-size:10pt;">${esc(sig.designation || sig.role)}</span><br/>
            <span style="font-size:8pt; color:#555; font-family:Arial,sans-serif;">${new Date(sig.signed_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} ${new Date(sig.signed_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        </div>`;
    }).join("")}
    </div>`;
  } else {
    signersHtml = `<div class="signers-container" style="display:flex; justify-content:flex-end; margin-top:44px; page-break-inside:avoid; break-inside:avoid;">
      <div class="sign-block" style="text-align:center; min-width:200px; page-break-inside:avoid; break-inside:avoid;">
        <div style="height:44px; display:flex; align-items:flex-end; justify-content:center; margin-bottom:4px;">
          <span style="font-size:9pt; font-style:italic; color:#777; font-family:Arial,sans-serif;">Awaiting signature</span>
        </div>
        <div class="line" style="border-top:1px solid #111; padding-top:4px;">
          <b>${esc(memo.from_name || "")}</b><br/>
          ${esc(memo.from_designation || "")}<br/>
          ${esc(shopLabel(memo.from_shop_id))}
        </div>
      </div>
    </div>`;
  }

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${esc(memo.ref_no)}</title>
<style>
  @page { size: A4; margin: 18mm 18mm 20mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Times New Roman", Georgia, serif;
    color: #111;
    font-size: 12pt;
    line-height: 1.5;
    margin: 0;
    background-color: #FDFBF7;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .head { display: flex; align-items: center; justify-content: center; gap: 16px; text-align: center; border-bottom: 2.5px double #0F2747; padding-bottom: 8px; }
  .head svg { height: 60px; width: auto; color: #0F2747; flex: none; }
  .head .rly { font-size: 10.5pt; letter-spacing: .12em; text-transform: uppercase; color: #333; }
  .head h1 { margin: 2px 0; font-size: 18pt; color: #0F2747; letter-spacing: .04em; }
  .head .sub { font-size: 10pt; color: #333; }
  h2 { text-align: center; font-size: 13pt; letter-spacing: .2em; text-decoration: underline; margin: 16px 0 12px; }
  .meta { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11pt; }
  .meta td { vertical-align: top; padding: 2px 0; }
  .meta td.l { width: 90px; font-weight: bold; }
  .subject { margin: 12px 0; font-weight: bold; text-align: justify; font-size: 11.5pt; }
  .subject span { text-decoration: underline; }
  .urgent { display: inline-block; border: 1.5px solid #b00020; color: #b00020; padding: 0 8px; font: bold 9pt Arial; letter-spacing: .1em; margin-left: 8px; }
  p { margin: 0 0 10px; text-align: justify; }
  .cc { clear: both; padding-top: 24px; font-size: 10.5pt; }
  .att { font-size: 10.5pt; margin-top: 8px; }
  .foot { position: fixed; bottom: 0; left: 0; right: 0; border-top: 1px solid #777; padding-top: 4px; font: 8.5pt Arial, sans-serif; color: #444; display: flex; justify-content: space-between; }
  .notice { font-size: 8pt; color: #666; font-family: Arial, sans-serif; margin-top: 16px; border-top: 1px dashed #ccc; padding-top: 4px; }
  @media print {
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .signers-container, .sign-block { page-break-inside: avoid !important; break-inside: avoid !important; }
  }
</style></head><body>
  <div class="head">${DHR_LOGO_SVG}<div><div class="rly">Northeast Frontier Railway</div><h1>Darjeeling Himalayan Railway</h1><div class="sub">Tindharia Workshop · Mechanical Department</div></div></div>
  <h2>OFFICE MEMORANDUM</h2>
  <table class="meta">
    <tr><td class="l">No.</td><td>: ${esc(memo.ref_no)}${memo.priority === "Urgent" ? '<span class="urgent">URGENT</span>' : ""}</td></tr>
    <tr><td class="l">Date</td><td>: ${longDate(memo.created_at)}</td></tr>
    <tr><td class="l">From</td><td>: ${esc(memo.from_designation || "")}${memo.from_designation ? ", " : ""}${esc(shopLabel(memo.from_shop_id))}</td></tr>
    <tr><td class="l">To</td><td>: ${to.map(esc).join("; ")}</td></tr>
  </table>
  <div class="subject">Sub: <span>${esc(memo.subject)}</span></div>
  ${body}
  ${memo.attachments?.length ? `<div class="att"><b>Enclosures:</b> ${memo.attachments.map((a) => esc(a.name)).join("; ")}</div>` : ""}
  ${signersHtml}
  ${cc.length ? `<div class="cc"><b>Copy to:</b> ${cc.map(esc).join("; ")}</div>` : ""}
  <div class="notice">Electronic Office Memorandum generated via HeritageX. Legal validity rests on the logged, password-confirmed signing audit record.</div>
  <div class="foot"><span>Issued ${longDate(memo.created_at)} · ${esc(memo.ref_no)}</span><span>Printed on ${stamp(printed)}${printedBy ? ` by ${esc(printedBy)}` : ""}</span></div>
</body></html>`;
}

export function printHtml(html) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open(); doc.write(html); doc.close();
  const run = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 1500); };
  if (doc.readyState === "complete") setTimeout(run, 150); else frame.onload = run;
}

export const printMemo = (memo, printedBy) => printHtml(memoLetterHtml(memo, printedBy));
export { esc as escapeHtml, stamp as printStamp };
