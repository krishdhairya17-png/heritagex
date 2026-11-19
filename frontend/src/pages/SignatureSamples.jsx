import { useState } from "react";
import DhrLogo, { DHR_LOGO_SVG } from "@/components/DhrLogo";
import { Sparkles, CheckCircle2, RotateCw } from "lucide-react";

// Synthetic signature SVG for test display
const DEMO_SIGNATURE_SVG = `data:image/svg+xml;utf8,<svg width="400" height="150" xmlns="http://www.w3.org/2000/svg">
  <path d="M 40 100 Q 120 20 180 90 T 260 70 Q 300 130 340 50 Q 370 40 380 90" stroke="%231b2a4a" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <path d="M 80 115 L 360 110" stroke="%231b2a4a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</svg>`;

export default function SignatureSamples() {
  const [rotation, setRotation] = useState(-1.2);
  const [inkColor, setInkColor] = useState("#1b2a4a");
  const [opacity, setOpacity] = useState(0.92);

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6" data-testid="signature-samples-page">
      <div className="border-b border-[#dfe6ee] pb-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#147f83]">
          <Sparkles className="h-4 w-4" /> Visual Inspection Desk
        </div>
        <h1 className="text-2xl font-bold text-[#0F2747]">Signature Realistic Paper Blending Samples</h1>
        <p className="text-sm text-[#66788a] mt-1">
          Verify realistic paper absorption, background show-through, and zero white halo across three authentic papers.
        </p>
      </div>

      {/* Interactive Controls */}
      <div className="flex flex-wrap items-center gap-6 rounded-xl border border-[#dfe6ee] bg-white p-4 text-xs font-semibold">
        <div className="flex items-center gap-2">
          <span>Deterministic Rotation:</span>
          <span className="font-mono text-[#0F2747]">{rotation}°</span>
          <input
            type="range"
            min="-2"
            max="2"
            step="0.2"
            value={rotation}
            onChange={(e) => setRotation(parseFloat(e.target.value))}
            className="w-28"
          />
        </div>
        <div className="flex items-center gap-2">
          <span>Ink Opacity:</span>
          <span className="font-mono text-[#0F2747]">{Math.round(opacity * 100)}%</span>
          <input
            type="range"
            min="0.80"
            max="1.0"
            step="0.02"
            value={opacity}
            onChange={(e) => setOpacity(parseFloat(e.target.value))}
            className="w-28"
          />
        </div>
        <div className="flex items-center gap-2">
          <span>Ink Color:</span>
          <div className="flex gap-2">
            {[
              { label: "Blue-Black", hex: "#1b2a4a" },
              { label: "Black", hex: "#111111" },
              { label: "Royal Blue", hex: "#1d4ed8" }
            ].map((c) => (
              <button
                key={c.hex}
                onClick={() => setInkColor(c.hex)}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 border ${inkColor === c.hex ? "border-[#0F2747] bg-[#0F2747] text-white" : "border-[#dfe6ee] bg-white text-[#334b60]"}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.hex }} />
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Sample 1: Plain Crisp White Paper */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#0F2747] uppercase tracking-wider">1. Plain White Paper</div>
          <div className="relative h-80 rounded-xl border border-[#dfe6ee] bg-white p-6 shadow-sm flex flex-col justify-between overflow-hidden">
            <div className="text-[11px] text-[#66788a] font-serif">
              <div className="font-bold text-[#111]">Tindharia Workshop Office</div>
              <div>Standard Bond 80 GSM · Crisp Surface</div>
            </div>

            <div className="relative my-auto flex flex-col items-center">
              <img
                src={DEMO_SIGNATURE_SVG}
                alt="Signature on Plain White"
                className="pointer-events-none select-none"
                style={{
                  height: "56px",
                  mixBlendMode: "multiply",
                  transform: `rotate(${rotation}deg)`,
                  opacity,
                  filter: `drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)`,
                }}
              />
              <div className="w-44 border-t border-[#111] pt-1 text-center font-serif text-[11px]">
                <b>K. Rai</b>
                <div className="text-[10px] text-[#495057]">SSE / Carriage & Wagon</div>
              </div>
            </div>

            <div className="text-[10px] text-emerald-700 flex items-center gap-1 font-sans">
              <CheckCircle2 className="h-3 w-3" /> Zero white fringe / halo
            </div>
          </div>
        </div>

        {/* Sample 2: Cream Grain Paper */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#0F2747] uppercase tracking-wider">2. Cream Heavy Grain Paper</div>
          <div
            className="relative h-80 rounded-xl border border-[#d6cdb7] p-6 shadow-sm flex flex-col justify-between overflow-hidden"
            style={{
              backgroundColor: "#F7F3E8",
              backgroundImage: `radial-gradient(#d6cbaf 0.75px, transparent 0.75px), radial-gradient(#d6cbaf 0.75px, #F7F3E8 0.75px)`,
              backgroundSize: `30px 30px`,
              backgroundPosition: `0 0, 15px 15px`
            }}
          >
            <div className="text-[11px] text-[#554d3d] font-serif">
              <div className="font-bold text-[#2b251a]">Archival Register Paper</div>
              <div>Natural fiber grain · Warm off-white</div>
            </div>

            <div className="relative my-auto flex flex-col items-center">
              <img
                src={DEMO_SIGNATURE_SVG}
                alt="Signature on Cream Grain"
                className="pointer-events-none select-none"
                style={{
                  height: "56px",
                  mixBlendMode: "multiply",
                  transform: `rotate(${rotation}deg)`,
                  opacity,
                  filter: `drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)`,
                }}
              />
              <div className="w-44 border-t border-[#2b251a] pt-1 text-center font-serif text-[11px] text-[#2b251a]">
                <b>S. Suman</b>
                <div className="text-[10px] text-[#554d3d]">SSE / Machine Shop</div>
              </div>
            </div>

            <div className="text-[10px] text-[#554d3d] flex items-center gap-1 font-sans">
              <CheckCircle2 className="h-3 w-3 text-emerald-700" /> Grain texture shows through ink
            </div>
          </div>
        </div>

        {/* Sample 3: Official Letterhead with Watermark */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#0F2747] uppercase tracking-wider">3. DHR Letterhead with Watermark</div>
          <div
            className="relative h-80 rounded-xl border border-[#e2d8c3] p-6 shadow-sm flex flex-col justify-between overflow-hidden"
            style={{ backgroundColor: "#FDFBF7" }}
          >
            {/* Watermark in background */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.06] pointer-events-none">
              <DhrLogo className="h-44 w-auto text-[#0F2747]" />
            </div>

            <div className="relative text-[10px] text-[#0F2747] font-serif border-b border-[#0F2747]/30 pb-2">
              <div className="font-bold uppercase tracking-wider">Darjeeling Himalayan Railway</div>
              <div className="text-[9px] text-[#495057]">Office Memorandum Letterhead</div>
            </div>

            <div className="relative my-auto flex flex-col items-center z-10">
              <img
                src={DEMO_SIGNATURE_SVG}
                alt="Signature on DHR Letterhead"
                className="pointer-events-none select-none"
                style={{
                  height: "56px",
                  mixBlendMode: "multiply",
                  transform: `rotate(${rotation}deg)`,
                  opacity,
                  filter: `drop-shadow(0 0 0.4px rgba(27,42,74,0.45)) blur(0.2px)`,
                }}
              />
              <div className="w-44 border-t border-[#0F2747] pt-1 text-center font-serif text-[11px]">
                <b>R. Chettri</b>
                <div className="text-[10px] text-[#495057]">In-Charge, Tindharia Workshop</div>
              </div>
            </div>

            <div className="relative text-[10px] text-emerald-800 flex items-center gap-1 font-sans z-10">
              <CheckCircle2 className="h-3 w-3" /> Watermark visibly shows through stroke
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dfe6ee] bg-[#f8fafb] p-5 text-xs text-[#495057] space-y-2">
        <div className="font-bold text-[#0F2747]">Implementation Architecture:</div>
        <p>
          • <b>Alpha extraction curve</b>: Background division eliminates shadows and color casts, generating smooth transparency for pen strokes without binary staircasing.
        </p>
        <p>
          • <b>Multiply blend mode</b>: <code>mix-blend-mode: multiply</code> allows paper fibers and underlying watermarks to transmit directly through the ink particles, creating a genuine handwritten look.
        </p>
        <p>
          • <b>Print consistency</b>: Standardized with <code>print-color-adjust: exact</code> and server-side composited multiply blend for exported PDFs.
        </p>
      </div>
    </div>
  );
}

