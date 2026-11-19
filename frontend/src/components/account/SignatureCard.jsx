import { useState, useEffect, useRef } from "react";
import { PenTool, Upload, Trash2, CheckCircle2, AlertCircle, Camera, Shield, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { fetchMySignature, previewSignature, saveSignature, removeSignature } from "@/services/accountService";
import { canRoleHoldSignature } from "@/config/sections";
import { apiBlobUrl, getApiToken } from "@/services/apiClient";
import DhrLogo from "@/components/DhrLogo";

const inputCls = "w-full rounded-lg border border-[#dfe6ee] bg-white px-3 py-2 text-[13px] text-[#203246] outline-none focus:border-[#168c8c]";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-bold disabled:cursor-not-allowed disabled:opacity-50 transition-colors";

export default function SignatureCard({ me }) {
  const [sigData, setSigData] = useState(null);
  const [activeSigImgUrl, setActiveSigImgUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [origUrl, setOrigUrl] = useState(null);
  const [cleanPreview, setCleanPreview] = useState(null);
  const [previewStats, setPreviewStats] = useState(null);
  const [processing, setProcessing] = useState(false);

  // Sliders
  const [threshold, setThreshold] = useState(0.14);
  const [thickness, setThickness] = useState(1.0);
  const [darkness, setDarkness] = useState(1.1);
  const [inkColor, setInkColor] = useState("#1b2a4a");

  // Password confirmation modal
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdAction, setPwdAction] = useState("save"); // "save" | "remove"
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  const roleAllowed = canRoleHoldSignature(me?.role);

  const loadSig = async () => {
    if (!roleAllowed) return;
    try {
      const res = await fetchMySignature();
      setSigData(res);
    } catch (e) {
      console.warn("Could not load signature:", e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSig();
  }, [me?.role]);

  useEffect(() => {
    if (sigData?.has_signature && sigData.signature?.url) {
      let cancelled = false;
      const token = getApiToken();
      const fallback = `${sigData.signature.url}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
      apiBlobUrl(sigData.signature.url)
        .then((bUrl) => {
          if (!cancelled) setActiveSigImgUrl(bUrl);
        })
        .catch(() => {
          if (!cancelled) setActiveSigImgUrl(fallback);
        });
      return () => {
        cancelled = true;
      };
    } else {
      setActiveSigImgUrl("");
    }
  }, [sigData]);

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("File is too large. Maximum size is 8 MB.");
      return;
    }
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setOrigUrl(url);
    generatePreview(file, threshold, thickness, darkness, inkColor);
  };

  const generatePreview = async (file, th, tk, dk, col) => {
    if (!file) return;
    setProcessing(true);
    try {
      const fd = new FormData();
      fd.append("signature", file);
      fd.append("threshold", String(th));
      fd.append("thickness", String(tk));
      fd.append("darkness", String(dk));
      fd.append("inkColor", col);

      const res = await previewSignature(fd);
      setCleanPreview(res.previewBase64);
      setPreviewStats(res.stats);
    } catch (err) {
      toast.error(err.message || "Failed to process signature");
    } finally {
      setProcessing(false);
    }
  };

  const triggerLivePreview = (newTh, newTk, newDk, newCol) => {
    if (!selectedFile) return;
    generatePreview(selectedFile, newTh, newTk, newDk, newCol);
  };

  // Open password modal to save
  const handleSaveClick = () => {
    if (!selectedFile) {
      toast.error("Please choose a signature image first.");
      return;
    }
    setPassword("");
    setPwdAction("save");
    setPwdModalOpen(true);
  };

  // Open password modal to remove
  const handleRemoveClick = () => {
    setPassword("");
    setPwdAction("remove");
    setPwdModalOpen(true);
  };

  // Submit action after password entered
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      toast.error("Please enter your password.");
      return;
    }
    setSaving(true);
    try {
      if (pwdAction === "save") {
        const fd = new FormData();
        fd.append("signature", selectedFile);
        fd.append("password", password);
        fd.append("threshold", String(threshold));
        fd.append("thickness", String(thickness));
        fd.append("darkness", String(darkness));
        fd.append("inkColor", inkColor);

        await saveSignature(fd);
        toast.success("Signature uploaded and saved successfully!");
        setDrawerOpen(false);
        setSelectedFile(null);
        setOrigUrl(null);
        setCleanPreview(null);
        await loadSig();
      } else if (pwdAction === "remove") {
        await removeSignature(password);
        toast.success("Signature removed successfully.");
        await loadSig();
      }
      setPwdModalOpen(false);
    } catch (err) {
      toast.error(err.message || "Action failed.");
    } finally {
      setSaving(false);
    }
  };

  if (!roleAllowed) {
    return null; // Only SSE, PCO, IC_TDH, DIRECTOR can hold signatures
  }

  return (
    <div className="rounded-xl border border-[#E9ECEF] bg-white p-5" data-testid="my-signature-card">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PenTool className="h-5 w-5 text-[#147f83]" />
          <div>
            <h2 className="font-bold text-[#0F2747]">My signature</h2>
            <p className="text-[11px] text-[#66788a]">
              Used when digitally signing inter-shop memos and official authorizations.
            </p>
          </div>
        </div>
        {sigData?.has_signature && !drawerOpen && (
          <button
            onClick={() => setDrawerOpen(true)}
            className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f0f4f7] text-xs`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Replace signature
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-[#66788a]">Checking signature status…</p>
      ) : sigData?.has_signature && !drawerOpen ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            {/* Authentic Paper Preview */}
            <div
              className="relative rounded-xl border border-[#e2d8c3] p-4 flex flex-col items-center justify-center min-h-[140px] overflow-hidden"
              style={{ backgroundColor: "#FDFBF7" }}
            >
              <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
                <DhrLogo className="h-28 w-auto text-[#0F2747]" />
              </div>
              <img
                src={activeSigImgUrl || (sigData.signature?.url ? `${sigData.signature.url}${getApiToken() ? `?token=${encodeURIComponent(getApiToken())}` : ""}` : "")}
                alt="Active Signature"
                onError={(e) => {
                  const token = getApiToken();
                  const fb = `${sigData?.signature?.url || '/api/account/signature/image'}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
                  if (e.target.src !== fb) {
                    e.target.src = fb;
                  }
                }}
                className="pointer-events-none select-none max-h-20 max-w-[240px] object-contain z-10"
                style={{
                  mixBlendMode: "multiply",
                  filter: "drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)",
                }}
              />
              <div className="w-48 border-t border-[#0F2747]/60 pt-1 text-center font-serif text-[11px] z-10">
                <b>{me.name}</b>
                <div className="text-[10px] text-[#495057]">{me.designation || me.role}</div>
              </div>
            </div>

            {/* Signature Metadata */}
            <div className="rounded-xl border border-[#dfe6ee] bg-[#f8fafb] p-3 text-xs space-y-2">
              <div>
                <span className="text-[#66788a] font-bold block text-[10px]">STATUS</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active (v{sigData.signature.version})
                </span>
              </div>
              <div>
                <span className="text-[#66788a] font-bold block text-[10px]">INK COLOR</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sigData.signature.ink_color }} />
                  <span className="font-mono text-[11px] text-[#203246]">{sigData.signature.ink_color}</span>
                </div>
              </div>
              <div>
                <span className="text-[#66788a] font-bold block text-[10px]">UPLOADED ON</span>
                <span className="text-[#203246]">{new Date(sigData.signature.created_at).toLocaleDateString("en-GB")}</span>
              </div>
              <button
                onClick={handleRemoveClick}
                className="mt-2 text-[11px] text-rose-700 hover:text-rose-900 font-bold flex items-center gap-1"
              >
                <Trash2 className="h-3 w-3" /> Remove signature
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-[#f0f7f7] border border-[#c4e2e2] p-3 text-[11px] text-[#136868] flex items-start gap-2">
            <Shield className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              <b>Legal Notice:</b> An image of a signature is a visual mark. Legal validity rests on the logged,
              password-confirmed electronic signing record stored tamper-evidently in the audit trail.
            </p>
          </div>
        </div>
      ) : (
        /* Upload & Processing Interface */
        <div className="space-y-4">
          {!drawerOpen && !sigData?.has_signature && (
            <div className="rounded-xl border border-dashed border-[#ccd7e2] bg-[#f8fafb] p-6 text-center">
              <PenTool className="mx-auto h-8 w-8 text-[#66788a] mb-2" />
              <h3 className="text-sm font-bold text-[#0F2747]">No active signature uploaded</h3>
              <p className="text-xs text-[#66788a] max-w-md mx-auto mt-1 mb-4 leading-relaxed">
                Sign on plain white paper with a dark pen and upload a photo or scan. HeritageX automatically strips
                background shadows and extracts clean, realistic pen strokes.
              </p>
              <button
                onClick={() => setDrawerOpen(true)}
                className={`${btn} bg-[#147f83] text-white hover:bg-[#106d70]`}
              >
                <Upload className="h-4 w-4" /> Upload signature
              </button>
            </div>
          )}

          {drawerOpen && (
            <div className="space-y-4 rounded-xl border border-[#147f83]/40 bg-[#fbfdfd] p-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#dfe6ee]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F2747]">
                  {sigData?.has_signature ? "Replace Signature" : "Upload & Clean Signature"}
                </h3>
                <button
                  onClick={() => {
                    setDrawerOpen(false);
                    setSelectedFile(null);
                    setOrigUrl(null);
                    setCleanPreview(null);
                  }}
                  className="text-xs text-[#66788a] hover:text-[#0F2747]"
                >
                  Cancel
                </button>
              </div>

              {/* File Picker & Camera Trigger */}
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  onChange={handleFileChange}
                  className="hidden"
                  id="sig-file-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f0f4f7] text-xs`}
                >
                  <Upload className="h-3.5 w-3.5" /> Choose Photo or Scan
                </button>
                <label
                  htmlFor="sig-camera-input"
                  className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60] hover:bg-[#f0f4f7] text-xs cursor-pointer`}
                >
                  <Camera className="h-3.5 w-3.5" /> Take Photo (Camera)
                  <input
                    id="sig-camera-input"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-[#66788a]">JPG, PNG, WebP, HEIC · Max 8 MB</span>
              </div>

              {/* Side-by-side Live Preview */}
              {selectedFile && (
                <div className="space-y-4 pt-2">
                  <div className="grid gap-4 md:grid-cols-2">
                    {/* Original Photo */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[#66788a]">Original Capture</span>
                      <div className="h-44 rounded-lg border border-[#dfe6ee] bg-[#f0f2f5] p-2 flex items-center justify-center overflow-hidden">
                        {origUrl && (
                          <img
                            src={origUrl}
                            alt="Original"
                            className="max-h-full max-w-full object-contain"
                          />
                        )}
                      </div>
                    </div>

                    {/* Cleaned Result on Memo Paper */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#147f83]">Cleaned Ink (Memo Blend Preview)</span>
                        {processing && <span className="text-[10px] text-[#147f83] animate-pulse">Processing…</span>}
                      </div>
                      <div
                        className="relative h-44 rounded-lg border border-[#e2d8c3] p-3 flex flex-col items-center justify-center overflow-hidden"
                        style={{ backgroundColor: "#FDFBF7" }}
                      >
                        <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
                          <DhrLogo className="h-28 w-auto text-[#0F2747]" />
                        </div>
                        {cleanPreview ? (
                          <img
                            src={cleanPreview}
                            alt="Cleaned Preview"
                            className="pointer-events-none select-none max-h-24 max-w-[220px] object-contain z-10"
                            style={{
                              mixBlendMode: "multiply",
                              filter: "drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)",
                            }}
                          />
                        ) : (
                          <span className="text-xs text-[#66788a]">Processing preview…</span>
                        )}
                        <div className="w-40 border-t border-[#0F2747]/60 pt-1 text-center font-serif text-[10px] z-10 mt-1">
                          <b>{me.name}</b>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tuning Sliders */}
                  <div className="rounded-xl border border-[#dfe6ee] bg-white p-3 space-y-3 text-xs">
                    <span className="font-bold text-[#0F2747] block text-[11px] uppercase tracking-wider">
                      Fine-Tune Ink Extraction
                    </span>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {/* Threshold Slider */}
                      <div>
                        <div className="flex justify-between mb-1">
                          <label className="text-[#66788a] font-semibold text-[11px]">Paper Threshold</label>
                          <span className="font-mono text-[#0F2747]">{threshold.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.04"
                          max="0.30"
                          step="0.01"
                          value={threshold}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setThreshold(val);
                            triggerLivePreview(val, thickness, darkness, inkColor);
                          }}
                          className="w-full"
                        />
                      </div>

                      {/* Thickness Slider */}
                      <div>
                        <div className="flex justify-between mb-1">
                          <label className="text-[#66788a] font-semibold text-[11px]">Stroke Thickness</label>
                          <span className="font-mono text-[#0F2747]">{thickness.toFixed(1)}</span>
                        </div>
                        <input
                          type="range"
                          min="0.6"
                          max="2.0"
                          step="0.1"
                          value={thickness}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setThickness(val);
                            triggerLivePreview(threshold, val, darkness, inkColor);
                          }}
                          className="w-full"
                        />
                      </div>

                      {/* Ink Color Selector */}
                      <div>
                        <label className="text-[#66788a] font-semibold text-[11px] block mb-1">Ink Color</label>
                        <div className="flex gap-2">
                          {[
                            { label: "Blue-Black", hex: "#1b2a4a" },
                            { label: "Black", hex: "#111111" },
                            { label: "Royal Blue", hex: "#1d4ed8" }
                          ].map((c) => (
                            <button
                              type="button"
                              key={c.hex}
                              onClick={() => {
                                setInkColor(c.hex);
                                triggerLivePreview(threshold, thickness, darkness, c.hex);
                              }}
                              className={`flex-1 py-1 px-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 ${inkColor === c.hex ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}
                            >
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.hex }} />
                              {c.label.split("-")[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Button */}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60] text-xs`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveClick}
                      disabled={!cleanPreview || processing}
                      className={`${btn} bg-[#147f83] text-white hover:bg-[#106d70] text-xs`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Save Signature (Password required)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Password Re-Entry Modal */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#dfe6ee] bg-white p-5 shadow-lg">
            <h3 className="font-bold text-[#0F2747] text-sm mb-1">
              {pwdAction === "save" ? "Confirm Signature Save" : "Confirm Signature Removal"}
            </h3>
            <p className="text-xs text-[#66788a] mb-4">
              Enter your account password to authorize this action.
            </p>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-[#66788a] mb-1">Password</label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter current password"
                  className={inputCls}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className={`${btn} border border-[#dfe6ee] bg-white text-[#334b60] text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !password}
                  className={`${btn} ${pwdAction === "save" ? "bg-[#147f83] text-white hover:bg-[#106d70]" : "bg-rose-700 text-white hover:bg-rose-800"} text-xs`}
                >
                  {saving ? "Confirming…" : pwdAction === "save" ? "Save Signature" : "Remove Signature"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

