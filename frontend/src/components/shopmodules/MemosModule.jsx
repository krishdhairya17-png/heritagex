/**
 * MemosModule — official memos between shops.
 * Create (formal letter format) · tag shops · print with exact date · receiver confirmation ·
 * Pending / Received / In progress / Completed tracking · ask doubts in conversation.
 */
import { Component, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Wrench, CheckCheck, FilePlus2, Inbox, MessageCircleQuestion, Paperclip, Printer, Send, Tag, Bell, X, ShieldCheck, PenTool, Lock } from "lucide-react";
import { toast } from "sonner";
import { fetchShops, LOCAL_SHOPS } from "@/services/shopService";
import { MEMO_STATUSES, confirmReceipt, createMemo, fetchMemo, fetchMemos, openMemoDiscussion, overallStatus, remindPending, shopLabel, tagShops, updateRecipientStatus, signMemo } from "@/services/memoService";
import { uploadAttachment, ACCEPTED_FILES } from "@/services/messageService";
import { subscribeStore } from "@/lib/localDb";
import { getProfile } from "@/lib/rbac";
import { currentRole, currentUser, modulePath, isOfficial } from "@/lib/identity";
import { printMemo } from "@/lib/printMemo";
import { apiBlobUrl, getApiToken } from "@/services/apiClient";
import DhrLogo from "@/components/DhrLogo";
import DefectWorkOrders from "./DefectWorkOrders";
import AttachmentView, { prettySize } from "@/components/messaging/AttachmentView";
import { Card, ModuleHeader, StatusPill, btnGhost, btnPrimary, fmtDate, fmtDateTime, inputCls } from "./ui";

/** A problem inside the memo view must not blank the whole page. */
class MemoBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  render() {
    return this.state.failed
      ? <Card className="p-6 text-sm text-rose-700">This memo could not be displayed. Close it and try another, or reload the page.</Card>
      : this.props.children;
  }
}

function MemoSignatureImage({ url, alt, rot, xOff }) {
  const [imgSrc, setImgSrc] = useState(() => {
    const token = getApiToken();
    return url ? `${url}${token ? `?token=${encodeURIComponent(token)}` : ""}` : "";
  });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    const token = getApiToken();
    const fallback = `${url}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
    apiBlobUrl(url)
      .then((bUrl) => {
        if (!cancelled) setImgSrc(bUrl);
      })
      .catch(() => {
        if (!cancelled) setImgSrc(fallback);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={(e) => {
        const token = getApiToken();
        const fb = `${url}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
        if (e.target.src !== fb) {
          e.target.src = fb;
        }
      }}
      className="pointer-events-none select-none max-h-12 max-w-[150px] object-contain"
      style={{
        mixBlendMode: "multiply",
        transform: `rotate(${rot}deg) translateX(${xOff}px)`,
        opacity: 0.92,
        filter: "drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)",
      }}
    />
  );
}

function ShopPicker({ shops, value, onChange, label, hint }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  const allSelected = shops.length > 0 && shops.every((s) => value.includes(s.id));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-[12px] font-bold text-[#203246]">{label}</label>
        <button type="button" onClick={() => onChange(allSelected ? [] : shops.map((s) => s.id))} className="text-[11px] font-bold text-[#147f83] hover:underline">{allSelected ? "Clear all" : "Select all shops"}</button>
      </div>
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#dfe6ee] bg-[#f8fafb] p-2">
        {shops.map((s) => {
          const on = value.includes(s.id);
          return <button type="button" key={s.id} onClick={() => toggle(s.id)} aria-pressed={on} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${on ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f0f4f7]"}`}>{s.logo_emoji} {s.name}</button>;
        })}
      </div>
      {hint && <p className="mt-1 text-[11px] text-[#66788a]">{hint}</p>}
    </div>
  );
}

function Compose({ shop, shops, profile, onSent }) {
  const [to, setTo] = useState([]); const [cc, setCc] = useState([]);
  const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [priority, setPriority] = useState("Normal");
  const [files, setFiles] = useState([]); const [busy, setBusy] = useState(false);
  const others = shops.filter((s) => s.id !== shop.id);
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

  async function attach(e) {
    const picked = Array.from(e.target.files || []); e.target.value = "";
    try { const saved = await Promise.all(picked.map((f) => uploadAttachment(f, "memos"))); setFiles((p) => [...p, ...saved]); } catch (err) { toast.error(err.message); }
  }
  async function send(e) {
    e.preventDefault(); setBusy(true);
    try {
      const memo = await createMemo({ fromShopId: shop.id, fromName: profile.name, fromDesignation: profile.designation, to, cc, subject, body, priority, attachments: files });
      toast.success(`Memo ${memo.ref_no} sent to ${to.length} shop${to.length > 1 ? "s" : ""}`);
      onSent(memo);
    } catch (err) { toast.error(err.message || "Could not send the memo."); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={send} className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Card className="p-6">
        <div className="mx-auto max-w-2xl font-serif">
          <div className="flex items-center justify-center gap-4 border-b-4 border-double border-[#0F2747] pb-2 text-center">
            <DhrLogo className="h-16 w-auto shrink-0" />
            <div><p className="text-[10px] uppercase tracking-[0.2em] text-[#495057]">Northeast Frontier Railway</p>
              <h3 className="text-xl font-bold tracking-wide text-[#0F2747]">Darjeeling Himalayan Railway</h3>
              <p className="text-[11px] text-[#495057]">Tindharia Workshop · Mechanical Department</p></div>
          </div>
          <p className="my-4 text-center text-sm font-bold tracking-[0.25em] underline">OFFICE MEMORANDUM</p>
          <dl className="grid grid-cols-[70px_1fr] gap-y-1 text-[13px]">
            <dt className="font-bold">No.</dt><dd className="text-[#66788a]">: assigned automatically on sending</dd>
            <dt className="font-bold">Date</dt><dd>: {today}</dd>
            <dt className="font-bold">From</dt><dd>: {profile.designation}, {shop.name}</dd>
            <dt className="font-bold">To</dt><dd>: {to.length ? to.map(shopLabel).join("; ") : <span className="text-[#66788a]">select shops on the right</span>}</dd>
          </dl>
          <div className="mt-4 flex items-start gap-2 text-[13px]"><span className="pt-2 font-bold">Sub:</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={160} placeholder="Subject of the memo" className={`${inputCls} font-semibold`} aria-label="Subject" /></div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={10} placeholder="Write the message in formal language…" className={`${inputCls} mt-3 resize-y font-serif leading-relaxed`} aria-label="Message" />
          {files.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{files.map((f) => <span key={f.id} className="inline-flex items-center gap-1 rounded-full border border-[#dfe6ee] bg-[#f8fafb] px-2 py-0.5 font-sans text-[11px]"><Paperclip className="h-3 w-3" />{f.name} <span className="text-[#66788a]">{prettySize(f.size)}</span><button type="button" onClick={() => setFiles((p) => p.filter((x) => x.id !== f.id))} aria-label="Remove file"><X className="h-3 w-3" /></button></span>)}</div>}
          <div className="mt-6 text-right text-[13px]"><p className="font-bold">{profile.name}</p><p>{profile.designation}</p><p>{shop.name}</p></div>
        </div>
      </Card>
      <div className="space-y-4">
        <Card className="space-y-4 p-4">
          <ShopPicker shops={others} value={to} onChange={setTo} label="Send to (To)" hint="Each shop must confirm receipt." />
          <ShopPicker shops={others.filter((s) => !to.includes(s.id))} value={cc} onChange={setCc} label="Tag / copy to (Cc)" hint="Tagged shops are notified and see the memo." />
          <div><label className="mb-1.5 block text-[12px] font-bold text-[#203246]">Priority</label>
            <div className="flex gap-2">{["Normal", "Urgent"].map((p) => <button type="button" key={p} onClick={() => setPriority(p)} aria-pressed={priority === p} className={`flex-1 rounded-lg border px-3 py-2 text-[12px] font-bold ${priority === p ? (p === "Urgent" ? "border-red-600 bg-red-600 text-white" : "border-[#0F2747] bg-[#0F2747] text-white") : "border-[#dfe6ee] bg-white text-[#334b60]"}`}>{p}</button>)}</div></div>
          <label className={`${btnGhost} w-full cursor-pointer`}><Paperclip className="h-3.5 w-3.5" /> Attach PDF / photo<input type="file" multiple accept={ACCEPTED_FILES} onChange={attach} className="hidden" /></label>
          <button type="submit" disabled={busy || !to.length} className={`${btnPrimary} w-full`}><Send className="h-3.5 w-3.5" /> {busy ? "Sending…" : "Send memo"}</button>
        </Card>
      </div>
    </form>
  );
}

function RecipientTable({ memo, myShopId, canManage }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#dfe6ee]">
      <table className="w-full text-[12px]">
        <thead className="bg-[#f8fafb] text-left font-semibold text-[#66788a]"><tr>{["Shop", "As", "Status", "Receipt confirmed", "Remark"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody>{memo.recipients.map((r) => (
          <tr key={r.shop_id} className={`border-t border-[#f1f4f6] ${r.shop_id === myShopId ? "bg-[#fffbea]" : ""}`}>
            <td className="px-3 py-2 font-semibold text-[#203246]">{shopLabel(r.shop_id)}</td>
            <td className="px-3 py-2 uppercase text-[#66788a]">{r.role === "to" ? "To" : "Cc"}</td>
            <td className="px-3 py-2"><StatusPill status={r.status} /></td>
            <td className="px-3 py-2 text-[#334b60]">{r.received_at ? <>{fmtDateTime(r.received_at)}<br /><span className="text-[10px] text-[#66788a]">by {r.received_by}</span></> : canManage ? <span className="text-amber-700">Awaiting</span> : "—"}</td>
            <td className="px-3 py-2 text-[#66788a]">{r.remark || "—"}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}

function Detail({ memo, shop, shops, profile, onChanged, onClose }) {
  const navigate = useNavigate();
  const mine = memo.recipients.find((r) => r.shop_id === shop.id);
  const isSender = memo.from_shop_id === shop.id;
  const [remark, setRemark] = useState(mine?.remark || "");
  const [tagging, setTagging] = useState(false); const [tagIds, setTagIds] = useState([]);
  const [signModalOpen, setSignModalOpen] = useState(false);
  const [signPassword, setSignPassword] = useState("");
  const [signing, setSigning] = useState(false);
  const overall = overallStatus(memo);
  const pendingCount = memo.recipients.filter((r) => r.status === "Pending").length;

  const role = currentRole();
  const userObj = currentUser();
  const myEmpId = userObj?.employee_id;
  const isSenderSSE = isSender && (role === "SSE" || role.startsWith("SSE_") || role === "MASTER" || role === "ADMIN");
  const isCountersigner = ["IC_TDH", "DIRECTOR", "MASTER", "ADMIN"].includes(role);
  const hasSigned = (memo.signatures || []).some((s) => s.employee_id === myEmpId);
  const canSign = (isSenderSSE || isCountersigner) && !hasSigned;

  const run = async (fn, message) => { try { await fn(); toast.success(message); onChanged(); } catch (err) { toast.error(err.message || "Something went wrong."); } };
  async function discuss() {
    const id = await openMemoDiscussion(memo, shop.id);
    navigate(`${modulePath("coordination")}?conv=${id}`);
  }

  async function handleSign(e) {
    e.preventDefault();
    if (!signPassword) return;
    setSigning(true);
    try {
      await signMemo(memo.id, signPassword);
      toast.success("Memo signed successfully!");
      setSignModalOpen(false);
      setSignPassword("");
      onChanged();
    } catch (err) {
      toast.error(err.message || "Failed to sign the memo.");
    } finally {
      setSigning(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="font-mono text-[11px] text-[#66788a]">{memo.ref_no}</p><h3 className="text-lg font-bold text-[#0F2747]">{memo.subject}{memo.priority === "Urgent" && <span className="ml-2 rounded border border-red-300 bg-red-50 px-1.5 py-0.5 align-middle text-[10px] font-bold text-red-700">URGENT</span>}</h3>
          <p className="mt-0.5 text-[12px] text-[#66788a]">From <b>{shopLabel(memo.from_shop_id)}</b> · {memo.from_name} ({memo.from_designation}) · {fmtDateTime(memo.created_at)}</p></div>
        <div className="flex items-center gap-2"><StatusPill status={overall} /><button onClick={onClose} className="rounded-lg p-1.5 hover:bg-[#f5f8fa]" aria-label="Close memo"><X className="h-4 w-4" /></button></div>
      </div>

      {/* Authentic Memo Paper Container with realistic signature blending */}
      <div
        className="relative mt-4 rounded-xl border border-[#e2d8c3] p-6 shadow-sm overflow-hidden"
        style={{ backgroundColor: "#FDFBF7" }}
      >
        {/* Subtle Watermark in background */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.035] pointer-events-none select-none">
          <DhrLogo className="h-64 w-auto text-[#0F2747]" />
        </div>

        {/* Letterhead Header */}
        <div className="relative border-b-2 border-double border-[#0F2747]/40 pb-3 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DhrLogo className="h-10 w-auto text-[#0F2747]" />
            <div className="font-serif">
              <div className="text-[10px] uppercase tracking-wider text-[#495057]">Northeast Frontier Railway</div>
              <div className="text-sm font-bold text-[#0F2747]">Darjeeling Himalayan Railway</div>
              <div className="text-[10px] text-[#495057]">Tindharia Workshop · Mechanical Department</div>
            </div>
          </div>
          <div className="text-right font-mono text-[11px] text-[#66788a]">
            <b>{memo.ref_no}</b>
            <div className="text-[10px] font-sans text-[#495057]">{fmtDate(memo.created_at)}</div>
          </div>
        </div>

        {/* Memo Body */}
        <div className="relative font-serif text-[13.5px] leading-relaxed text-[#14283d] whitespace-pre-wrap">
          {memo.body}
        </div>

        {/* Signatures on Paper */}
        <div className="relative mt-8 pt-4 border-t border-[#0F2747]/20 flex flex-wrap justify-end gap-8">
          {(memo.signatures || []).length > 0 ? (
            memo.signatures.map((sig, idx) => {
              const seed = (Number(memo.id || 1) * 31 + Number(sig.id || idx + 1) * 17) % 1000;
              const rot = (((seed % 41) - 20) / 10).toFixed(1);
              const xOff = (((seed % 7) - 3)).toFixed(0);
              return (
                <div key={sig.id} className="flex flex-col items-center min-w-[170px] text-center" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                  <div className="h-14 flex items-end justify-center mb-1">
                    {sig.has_image && sig.signature_url ? (
                      <MemoSignatureImage
                        url={sig.signature_url}
                        alt={`Signature of ${sig.signer_name}`}
                        rot={rot}
                        xOff={xOff}
                      />
                    ) : (
                      <div className="font-sans text-[10px] italic text-[#495057] leading-tight">
                        Signed digitally by<br /><b>{sig.signer_name}</b>
                      </div>
                    )}
                  </div>
                  <div className="w-44 border-t border-[#111] pt-1 font-serif text-[11px]">
                    <b>{sig.signer_name}</b>
                    <div className="text-[10px] text-[#495057]">{sig.designation || sig.role}</div>
                    <div className="text-[9px] font-sans text-[#66788a]">{fmtDateTime(sig.signed_at)}</div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center min-w-[170px] text-center opacity-60">
              <div className="h-10 flex items-end justify-center mb-1 text-[10px] font-sans italic text-[#66788a]">
                Awaiting signature
              </div>
              <div className="w-44 border-t border-[#111] pt-1 font-serif text-[11px]">
                <b>{memo.from_name || "SSE"}</b>
                <div className="text-[10px] text-[#495057]">{memo.from_designation || shopLabel(memo.from_shop_id)}</div>
              </div>
            </div>
          )}
        </div>

        <div className="relative mt-4 pt-2 border-t border-dashed border-[#ccc] text-[9.5px] font-sans text-[#66788a] flex items-center justify-between">
          <span>Visual mark; legal validity rests on the password-confirmed electronic record.</span>
          <span>Issued {fmtDate(memo.created_at)} · {memo.ref_no}</span>
        </div>
      </div>

      {memo.attachments?.length > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2">{memo.attachments.map((a) => <AttachmentView key={a.id} att={a} />)}</div>}

      {mine && (
        <div className="mt-4 rounded-lg border border-[#d0e8e6] bg-[#f1f9f8] p-4">
          {mine.status === "Pending" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-[13px] font-bold text-[#146e6c]">Confirm that {shop.name} has received this memo</p><p className="text-[11px] text-[#4d7f7d]">The sender is notified the moment you confirm.</p></div>
              <button className={btnPrimary} onClick={() => run(() => confirmReceipt(memo, shop.id, profile.name), "Receipt confirmed — sender notified")}><CheckCheck className="h-3.5 w-3.5" /> Confirm receipt</button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[12px] text-[#146e6c]"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" />Receipt confirmed {fmtDateTime(mine.received_at)} by {mine.received_by}. Update your progress:</p>
              <div className="flex flex-wrap gap-2">
                <select value={mine.status} onChange={(e) => run(() => updateRecipientStatus(memo, shop.id, e.target.value, remark), `Marked ${e.target.value}`)} className={`${inputCls} !w-auto font-semibold`} aria-label="Update memo status">{MEMO_STATUSES.filter((s) => s !== "Pending").map((s) => <option key={s}>{s}</option>)}</select>
                <input value={remark} onChange={(e) => setRemark(e.target.value)} onBlur={() => remark !== mine.remark && run(() => updateRecipientStatus(memo, shop.id, mine.status, remark), "Remark saved")} placeholder="Remark for the sender (optional)" className={`${inputCls} min-w-[220px] flex-1`} />
              </div>
            </div>
          )}
        </div>
      )}

      <h4 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-[#66788a]">Delivery & status</h4>
      <RecipientTable memo={memo} myShopId={shop.id} canManage={isSender} />

      <div className="mt-4 flex flex-wrap gap-2">
        {canSign && (
          <button
            className={`${btnPrimary} bg-[#147f83] hover:bg-[#106d70]`}
            onClick={() => { setSignPassword(""); setSignModalOpen(true); }}
          >
            <PenTool className="h-3.5 w-3.5" />
            {isCountersigner && !isSender ? "Approve & sign memo" : "Sign memo"}
          </button>
        )}
        <button className={btnGhost} onClick={() => printMemo(memo, `${profile.name}, ${shop.name}`)}><Printer className="h-3.5 w-3.5" /> Print memo</button>
        <button className={btnGhost} onClick={discuss}><MessageCircleQuestion className="h-3.5 w-3.5" /> Ask a doubt in conversation</button>
        <button className={btnGhost} onClick={() => setTagging((v) => !v)}><Tag className="h-3.5 w-3.5" /> Tag another shop</button>
        {isSender && pendingCount > 0 && <button className={btnGhost} onClick={() => run(async () => { await remindPending(memo, shop.id); }, `Reminder sent to ${pendingCount} shop(s)`)}><Bell className="h-3.5 w-3.5" /> Remind {pendingCount} pending</button>}
      </div>

      {tagging && (
        <div className="mt-3 space-y-3 rounded-lg border border-[#dfe6ee] bg-[#f8fafb] p-3">
          <ShopPicker shops={shops.filter((s) => s.id !== shop.id && !memo.recipients.some((r) => r.shop_id === s.id) && s.id !== memo.from_shop_id)} value={tagIds} onChange={setTagIds} label="Tag shops on this memo" />
          <button disabled={!tagIds.length} className={btnPrimary} onClick={() => run(async () => { await tagShops(memo, tagIds, shop.id); setTagIds([]); setTagging(false); }, "Shops tagged and notified")}>Tag & notify</button>
        </div>
      )}

      {/* Password Re-Entry Modal for Memo Signing */}
      {signModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#dfe6ee] bg-white p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-2 text-[#0F2747]">
              <Lock className="h-4 w-4 text-[#147f83]" />
              <h3 className="font-bold text-sm">
                {isCountersigner && !isSender ? "Approve & Countersign Memo" : "Sign Memo as Sender"}
              </h3>
            </div>
            <p className="text-xs text-[#66788a] mb-4">
              Enter your password to apply your electronic signature to memo <b>{memo.ref_no}</b>.
            </p>
            <form onSubmit={handleSign} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-[#66788a] mb-1">Account Password</label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={signPassword}
                  onChange={(e) => setSignPassword(e.target.value)}
                  placeholder="Enter current password"
                  className={inputCls}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSignModalOpen(false)}
                  className={`${btnGhost} text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={signing || !signPassword}
                  className={`${btnPrimary} text-xs`}
                >
                  {signing ? "Signing…" : "Confirm & Sign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Card>
  );
}

function MemoRow({ memo, active, onClick, shop, view }) {
  const mine = memo.recipients.find((r) => r.shop_id === shop.id);
  const status = view === "sent" || view === "all" ? overallStatus(memo) : mine?.status || overallStatus(memo);
  const needsAction = mine?.status === "Pending";
  return (
    <button onClick={onClick} className={`flex w-full items-start gap-3 border-b border-[#f1f4f6] px-4 py-3 text-left transition-colors hover:bg-[#f8fafb] ${active ? "bg-[#eef6f6]" : ""}`}>
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${needsAction ? "bg-[#DC3545]" : "bg-transparent"}`} aria-label={needsAction ? "Needs confirmation" : undefined} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2"><p className="truncate text-[13px] font-bold text-[#203246]">{memo.subject}</p><span className="shrink-0 text-[10px] text-[#66788a]">{fmtDate(memo.created_at)}</span></div>
        <p className="truncate text-[11px] text-[#66788a]">{view === "sent" ? `To ${memo.recipients.filter((r) => r.role === "to").map((r) => shopLabel(r.shop_id)).join(", ")}` : `From ${shopLabel(memo.from_shop_id)}`} · {memo.ref_no}</p>
        <div className="mt-1.5 flex items-center gap-2"><StatusPill status={status} />{memo.priority === "Urgent" && <span className="text-[10px] font-bold text-red-600">URGENT</span>}{memo.attachments?.length > 0 && <Paperclip className="h-3 w-3 text-[#66788a]" />}</div>
      </div>
    </button>
  );
}

export default function MemosModule({ shopSlug }) {
  const [params, setParams] = useSearchParams();
  const [shops, setShops] = useState(LOCAL_SHOPS);
  const [memos, setMemos] = useState([]);
  const [view, setView] = useState("received");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [extra, setExtra] = useState(null);
  const role = currentRole(); const profile = getProfile(role); const official = isOfficial(role);
  const shop = useMemo(() => shops.find((s) => s.slug === shopSlug) || LOCAL_SHOPS.find((s) => s.slug === shopSlug) || LOCAL_SHOPS[0], [shops, shopSlug]);
  const selectedId = params.get("memo");

  const reload = useCallback(async () => {
    try { setMemos(await fetchMemos(shop.id, { all: view === "all" })); setLoadError(""); }
    catch (err) { setLoadError(err.message || "Could not load memos."); }
    finally { setLoading(false); }
  }, [shop.id, view]);
  useEffect(() => { fetchShops().then((s) => s?.length && setShops(s)).catch(() => { }); }, []);
  useEffect(() => { reload(); return subscribeStore("memos", reload); }, [reload]);

  // Opening a memo from a notification lands on the right tab.
  useEffect(() => {
    const target = memos.find((m) => String(m.id) === String(selectedId));
    if (target && view !== "all") setView(target.from_shop_id === shop.id ? "sent" : "received");
  }, [selectedId, memos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const received = memos.filter((m) => m.from_shop_id !== shop.id && m.recipients.some((r) => r.shop_id === shop.id));
  const sent = memos.filter((m) => m.from_shop_id === shop.id);
  const list = view === "received" ? received : view === "sent" ? sent : memos;
  const awaiting = received.filter((m) => m.recipients.find((r) => r.shop_id === shop.id)?.status === "Pending").length;
  const selected = memos.find((m) => String(m.id) === String(selectedId)) || (extra && String(extra.id) === String(selectedId) ? extra : null);

  // A notification can point at a memo the list does not hold (for example it is on another tab, or the list is still loading): fetch it directly.
  useEffect(() => {
    if (!selectedId || loading || memos.some((m) => String(m.id) === String(selectedId)) || (extra && String(extra.id) === String(selectedId))) return;
    let active = true;
    fetchMemo(selectedId, shop.id).then((m) => { if (active) { setExtra(m); setView(m.from_shop_id === shop.id ? "sent" : "received"); } }).catch((err) => active && toast.error(err.message || "Could not open that memo."));
    return () => { active = false; };
  }, [selectedId, loading, memos]); // eslint-disable-line react-hooks/exhaustive-deps
  const select = (id) => { const next = new URLSearchParams(params); id ? next.set("memo", id) : next.delete("memo"); setParams(next, { replace: true }); };

  const tabs = [
    { id: "received", label: "Received", icon: Inbox, count: awaiting, hot: true },
    { id: "sent", label: "Sent", icon: Send, count: sent.length },
    ...(official ? [{ id: "all", label: "All memos", icon: ShieldCheck, count: null }] : []),
    { id: "defects", label: "Defect work orders", icon: Wrench },
    { id: "new", label: "New memo", icon: FilePlus2 },
  ];
  return (
    <section className="space-y-5" data-testid="memos-module">
      <div className="flex items-center gap-4"><DhrLogo className="h-14 w-auto shrink-0" /><div className="min-w-0 flex-1"><ModuleHeader title="Memos" subtitle={`Official memos for ${shop.name}. Receivers confirm receipt so the sender knows it arrived, then keep the status updated until the work is completed.`} /></div></div>
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={view === t.id} onClick={() => { setView(t.id); select(null); }}
            className={`flex items-center gap-1.5 rounded-lg border px-4 py-2 text-[12px] font-bold transition-colors ${view === t.id ? "border-[#57afa4] bg-[#e1f2ef] text-[#126d66]" : "border-[#d1dce5] bg-white text-[#334b60] hover:bg-[#f5f8fa]"}`}>
            <t.icon className="h-3.5 w-3.5" /> {t.label}
            {t.count > 0 && <span className={`rounded-full px-1.5 text-[10px] ${t.hot ? "bg-[#DC3545] text-white" : "bg-[#e8f0f5] text-[#334b60]"}`}>{t.count}</span>}
          </button>
        ))}
      </div>
      {view === "defects" ? (
        <div className="space-y-3"><p className="text-[13px] text-[#6C757D]">Defects raised from inspection checklists and sent to {shop.name}. When you mark one completed it is updated on the coach passport and every shop list.</p><DefectWorkOrders shopSlug={shop.slug} /><h4 className="pt-2 text-sm font-bold text-[#0F2747]">Defects raised by {shop.name}</h4><DefectWorkOrders raisedBy={shop.slug} canAct={false} status="all" /></div>
      ) : view === "new" ? (
        <Compose shop={shop} shops={shops} profile={profile} onSent={(m) => { setView("sent"); select(m.id); reload(); }} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <Card className="overflow-hidden self-start">
            {loading ? <p className="p-6 text-center text-sm text-[#66788a]">Loading…</p> : loadError ? <div className="p-6 text-center text-sm text-rose-700">{loadError}<br /><button onClick={reload} className="mt-2 font-bold text-[#147f83] hover:underline">Try again</button></div> : list.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#66788a]">{view === "received" ? "No memos received yet." : view === "sent" ? "You have not sent any memos." : "No memos yet."}{view !== "received" && <><br /><button onClick={() => setView("new")} className="mt-2 font-bold text-[#147f83] hover:underline">Write a memo</button></>}</div>
            ) : list.map((m) => <MemoRow key={m.id} memo={m} shop={shop} view={view} active={String(m.id) === String(selectedId)} onClick={() => select(m.id)} />)}
          </Card>
          {selected ? <MemoBoundary resetKey={selected.id}><Detail key={selected.id + selected.recipients.map((r) => r.status).join()} memo={selected} shop={shop} shops={shops} profile={profile} onChanged={reload} onClose={() => select(null)} /></MemoBoundary>
            : <Card className="flex min-h-[260px] items-center justify-center p-8 text-center text-sm text-[#66788a]">Select a memo to read it, confirm receipt, print it or ask a doubt in conversation.</Card>}
        </div>
      )}
    </section>
  );
}
