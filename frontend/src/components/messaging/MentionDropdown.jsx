/**
 * MentionDropdown — autocomplete for @mentions. "@all" is always offered first.
 */
import { forwardRef } from "react";
import { ALL_SHOPS_MENTION } from "@/services/shopService";

export const MentionDropdown = forwardRef(function MentionDropdown({ shops, onSelect, query }, ref) {
  const q = (query || "").toLowerCase();
  const options = [ALL_SHOPS_MENTION, ...shops].filter((s) => !q || s.name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q));
  if (!options.length) return null;
  return (
    <div ref={ref} className="absolute bottom-full left-0 z-50 mb-1 w-72 overflow-hidden rounded-xl border border-[#E9ECEF] bg-white shadow-xl" role="listbox" aria-label="Mention suggestions">
      <div className="border-b border-[#F8F9FA] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#6C757D]">Mention a shop</div>
      <ul className="max-h-52 overflow-y-auto">
        {options.map((shop) => (
          <li key={shop.id || shop.slug}>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); onSelect(shop); }} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[#F8F9FA]" role="option" aria-selected="false">
              <span className="text-lg leading-none">{shop.logo_emoji || "🔧"}</span>
              <div>
                <div className="text-[13px] font-semibold text-[#0F2747]">{shop.name}</div>
                <div className="text-[11px] text-[#6C757D]">{shop.id === "__all__" ? "@all — notifies every shop" : `@${shop.slug}`}</div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
